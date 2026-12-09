import { _decorator, Camera, Component, isValid, js, log, Node, UITransform, Vec2 } from 'cc';
import { AssetMgr } from '../Common/AssetMgr';
import { Tools } from '../Common/Tools';
import { BaseWin } from './BaseWin';
import { FlyNoticeMgr } from './FlyNoticeMgr';
import { CheckBox, type ICheckBoxData } from '../Common/CheckBox';
import { lang } from '../Common/LangMgr';
import { CHECK_TYPE } from '../Common/GameEnum';

const { ccclass, property } = _decorator;

interface IShowWinRequest {
    winName: string;
    winClass: new () => BaseWin;
    params: unknown[];
    token: number;
    loadPromise: Promise<BaseWin>;
    isFullScene: boolean;
    cancelled: boolean;
    cancelPromise: Promise<void>;
    notifyCancelled: () => void;
    resolve: (win: BaseWin) => void;
    reject: (error: unknown) => void;
}

@ccclass('UIMananger')
export class UIMananger extends Component {
    public static instance: UIMananger;
    /** 可回收窗口关闭后默认闲置销毁秒数，到期销毁节点后再按 AssetMgr 延时释放 Prefab。 */
    public static windowIdleDestroyDelay = 30;
    protected win: Map<string, BaseWin>;

    @property(Node)
    parentTemp: Node = null;

    @property(Node)
    winLoading: Node = null;

    @property(Node)
    tipsLayer: Node = null!;

    @property(Node)
    winLayer: Node = null!;

    /** 关闭最后一个普通窗口且该窗口允许空栈通知时的兜底回调（例如由业务层切回主界面）。 */
    public onEmptyWindowStack: (() => void) | null = null;
    private _openingWin: BaseWin[];
    /** 子面板 -> 父面板 */
    private _parentWin: Map<BaseWin, BaseWin>;
    /** 同一窗口的并发打开共享一次加载，避免重复创建实例。 */
    private _loadingWins: Map<string, Promise<BaseWin>>;
    /** 常驻窗口单独挂在提示层，不参与普通窗口栈。 */
    private persistent_wins: Set<BaseWin>;
    /** 关闭后等待闲置销毁的窗口定时器。 */
    private _idleDestroyTimers: Map<string, ReturnType<typeof setTimeout>>;
    private _loadingCount: number;
    private _winShowTokens: Map<string, number>;
    /** 资源并发加载，只有队头可以提交显示。 */
    private _showQueue: IShowWinRequest[];
    private _isDrainingShowQueue: boolean;
    private _activeImmediateShowCount: number;
    private _emptyStackFallbackScheduled: boolean;
    private _needsEmptyStackCheck: boolean;

    onLoad() {
        this.win = new Map<string, BaseWin>();
        this._openingWin = [];
        this._parentWin = new Map<BaseWin, BaseWin>();
        this._loadingWins = new Map<string, Promise<BaseWin>>();
        this.persistent_wins = new Set<BaseWin>();
        this._idleDestroyTimers = new Map<string, ReturnType<typeof setTimeout>>();
        this._loadingCount = 0;
        this._winShowTokens = new Map<string, number>();
        this._showQueue = [];
        this._isDrainingShowQueue = false;
        this._activeImmediateShowCount = 0;
        this._emptyStackFallbackScheduled = false;
        this._needsEmptyStackCheck = false;
        UIMananger.instance = this;
        this.parentTemp = this.node;
        if (this.winLoading) {
            this.winLoading.active = false;
        }
    }

    protected onDestroy(): void {
        this.clearAllIdleDestroyTimers();
        this.cancelAllQueuedShowRequests();
        this._winShowTokens.clear();
        this._loadingWins.clear();
        this._emptyStackFallbackScheduled = false;
        this._activeImmediateShowCount = 0;
        this._loadingCount = 0;
        if (isValid(this.winLoading)) {
            this.winLoading.active = false;
        }
        if (UIMananger.instance === this) {
            UIMananger.instance = null;
        }
    }

    update(deltaTime: number) {

    }

    /** 立即预载窗口，按请求顺序提交显示。 */
    public async showWin(winClass: new () => BaseWin, ...params: unknown[]): Promise<BaseWin> {
        // 从类构造函数获取类名作为 winName。不能用 winClass.name，发布版会被压缩
        const winName = Tools.getClsName(winClass);
        const token = this.bumpWinShowToken(winName);
        const isFullScene = this.resolveWindowIsFullScene(winName, winClass);
        for (const existing of this._showQueue) {
            if (existing.winName === winName || (isFullScene && existing.isFullScene)) {
                this.cancelQueuedRequest(existing);
            }
        }

        let notifyCancelled!: () => void;
        const cancelPromise = new Promise<void>((resolve) => {
            notifyCancelled = resolve;
        });
        const loadPromise = this.getOrCreateWin(winName, winClass, this.winLayer, cancelPromise);
        return new Promise<BaseWin>((resolve, reject) => {
            this._showQueue.push({
                winName,
                winClass,
                params,
                token,
                loadPromise,
                isFullScene,
                cancelled: false,
                cancelPromise,
                notifyCancelled,
                resolve,
                reject,
            });
            void this.drainShowQueue();
        });
    }

    /** 新窗口尚无实例时，提前识别可从原型得知的全屏类型。 */
    private resolveWindowIsFullScene(winName: string, winClass: new () => BaseWin): boolean {
        try {
            const cached = this.getWinByName(winName);
            if (cached) {
                return Boolean(cached.Is_FullScene);
            }
            return Boolean((winClass.prototype as Partial<BaseWin> | undefined)?.Is_FullScene);
        } catch {
            return false;
        }
    }

    private bumpWinShowToken(winName: string): number {
        const token = (this._winShowTokens.get(winName) ?? 0) + 1;
        this._winShowTokens.set(winName, token);
        return token;
    }

    private isWinShowTokenCurrent(winName: string, token: number): boolean {
        return this._winShowTokens.get(winName) === token;
    }

    /** 唤醒正在等资源的队头，让后续有效请求继续推进。 */
    private cancelQueuedRequest(request: IShowWinRequest): void {
        if (!request.cancelled) {
            request.cancelled = true;
            request.notifyCancelled();
        }
    }

    private cancelWinShowRequests(winName: string): void {
        this.bumpWinShowToken(winName);
        for (const request of this._showQueue) {
            if (request.winName === winName) {
                this.cancelQueuedRequest(request);
            }
        }
    }

    /** 直通窗口与销毁流程都需要撤销普通队列及其空栈兜底检查。 */
    private cancelAllQueuedShowRequests(): void {
        for (const request of this._showQueue) {
            this.cancelQueuedRequest(request);
        }
        this._needsEmptyStackCheck = false;
    }

    private isActiveQueuedRequest(request: IShowWinRequest): boolean {
        return !request.cancelled && this.isWinShowTokenCurrent(request.winName, request.token);
    }

    private hasActiveQueuedRequest(winName: string): boolean {
        return this._showQueue.some((request) =>
            request.winName === winName && this.isActiveQueuedRequest(request)
        );
    }

    /** 调用时当前请求在队头或刚出队，其余不同请求都比它晚。 */
    private hasLaterActiveFullSceneRequest(request: IShowWinRequest): boolean {
        return this._showQueue.some((later) =>
            later !== request && later.isFullScene && this.isActiveQueuedRequest(later)
        );
    }

    private shouldSkipQueuedRequest(request: IShowWinRequest): boolean {
        if (!isValid(this, true)) {
            return true;
        }
        return !this.isActiveQueuedRequest(request) || (request.isFullScene && this.hasLaterActiveFullSceneRequest(request));
    }

    /** 等待队头就绪或撤销。显示阶段同步提交，窗口内重入开窗可直接入队。 */
    private async drainShowQueue(): Promise<void> {
        if (this._isDrainingShowQueue) {
            return;
        }
        this._isDrainingShowQueue = true;
        // 析构会清空实例字段，保留本批队列以便结算已提交的请求。
        const showQueue = this._showQueue;
        try {
            while (showQueue.length > 0) {
                const request = showQueue[0];
                if (this.shouldSkipQueuedRequest(request)) {
                    showQueue.shift();
                    void this.finishSkippedRequest(request);
                    continue;
                }

                let win: BaseWin | void;
                try {
                    win = await Promise.race([request.loadPromise, request.cancelPromise]);
                } catch (error) {
                    showQueue.shift();
                    this.logShowWinFailure(request.winName, error);
                    request.reject(error);
                    continue;
                }
                showQueue.shift();
                if (!win || this.shouldSkipQueuedRequest(request)) {
                    void this.finishSkippedRequest(request);
                    continue;
                }

                try {
                    if (isValid(win, true) && isValid(win.node, true)) {
                        request.isFullScene = Boolean(win.Is_FullScene);
                        if (this.shouldSkipQueuedRequest(request)) {
                            this.cleanupSkippedWin(request.winName, win);
                        } else {
                            this.cancelIdleDestroy(request.winName);
                            win.showWin(...request.params);
                        }
                    }
                    request.resolve(win);
                } catch (error) {
                    this.logShowWinFailure(request.winName, error);
                    request.reject(error);
                }
            }
        } finally {
            if (isValid(this, true)) {
                this._isDrainingShowQueue = false;
                if (showQueue.length > 0) {
                    void this.drainShowQueue();
                } else {
                    this.flushEmptyStackCheck();
                }
            }
        }
    }

    /** 跳过显示后仍按原约定返回实例或加载错误，善后独立于显示队列。 */
    private async finishSkippedRequest(request: IShowWinRequest): Promise<void> {
        try {
            const win = await request.loadPromise;
            this.cleanupSkippedWin(request.winName, win);
            request.resolve(win);
        } catch (error) {
            this.logShowWinFailure(request.winName, error);
            request.reject(error);
        }
    }

    /** 同名新请求可能共享实例，等它离开队列后才可回收。 */
    private cleanupSkippedWin(winName: string, win: BaseWin): void {
        if (!isValid(this, true) || !isValid(win, true) || !isValid(win.node, true)) {
            return;
        }
        if (this.checkWinIsOpen(win) || this.hasActiveQueuedRequest(winName)) {
            return;
        }
        win.node.active = false;
        this.scheduleIdleDestroy(winName, win);
    }

    private logShowWinFailure(winName: string, error: unknown): void {
        const message = error instanceof Error ? error.message : String(error);
        log(`打开窗口失败${winName}: ${message}`);
    }

    /** 重登弹窗直通普通窗口层，并用同名版本约束加载期间的更新和关闭。 */
    private async showWinImmediate(winClass: new () => BaseWin, ...params: unknown[]): Promise<BaseWin> {
        const winName = Tools.getClsName(winClass);
        const token = this.bumpWinShowToken(winName);
        this._activeImmediateShowCount++;
        try {
            const win = await this.getOrCreateWin(winName, winClass);
            if (!isValid(this, true) || !isValid(win, true) || !isValid(win.node, true)) {
                return win;
            }
            if (!this.isWinShowTokenCurrent(winName, token)) {
                this.cleanupSkippedWin(winName, win);
                return win;
            }

            this.cancelIdleDestroy(winName);
            win.showWin(...params);
            return win;
        } catch (error) {
            this.logShowWinFailure(winName, error);
            throw error;
        } finally {
            this._activeImmediateShowCount = Math.max(0, this._activeImmediateShowCount - 1);
            this.flushEmptyStackCheck();
        }
    }

    /** 打开常驻窗口，复用窗口缓存，切换全屏窗口时保持显示。 */
    public async showPersistentWin(win_class: new () => BaseWin, ...params: unknown[]): Promise<BaseWin> {
        const win_name = Tools.getClsName(win_class);
        const win = await this.getOrCreateWin(win_name, win_class, this.tipsLayer);
        if (!isValid(this, true) || !isValid(win, true) || !isValid(win.node, true)) {
            return win;
        }
        this.cancelIdleDestroy(win_name);
        this.persistent_wins.add(win);
        win.showWin(...params);
        return win;
    }

    /** 按注册的窗口类名打开，与传入窗口类共用加载和缓存。 */
    public async showWinByName(win_name: string, ...params: unknown[]): Promise<BaseWin> {
        const win_class = js.getClassByName(win_name);
        if (!win_class || !js.isChildClassOf(win_class, BaseWin)) {
            throw new Error(`未注册的窗口类：${win_name}`);
        }
        return this.showWin(win_class as new () => BaseWin, ...params);
    }

    private getOrCreateWin(winName: string, winClass: new () => BaseWin, parentNode: Node = this.winLayer, cancelPromise?: Promise<void>): Promise<BaseWin> {
        const cached = this.getWinByName(winName);
        if (cached) {
            this.cancelIdleDestroy(winName);
            return Promise.resolve(cached);
        }

        let loading = this._loadingWins.get(winName);
        if (!loading) {
            loading = this.createWin(winName, winClass, parentNode);
            this._loadingWins.set(winName, loading);
        }
        // 撤销请求即归还它的遮罩计数，即使共享的资源仍在后台加载。
        void this.trackWindowLoading(cancelPromise ? Promise.race([loading, cancelPromise]) : loading);
        return loading;
    }

    private async trackWindowLoading(loading: Promise<BaseWin | void>): Promise<void> {
        this.beginLoading();
        try {
            await loading;
        } catch {
            // 实际开窗流程负责记录错误并把原始异常返回给调用方。
        } finally {
            if (isValid(this)) {
                this.endLoading();
            }
        }
    }

    private async createWin(winName: string, winClass: new () => BaseWin, parentNode: Node): Promise<BaseWin> {
        // 加载完成时管理器可能已析构，只清理本次加载所属的 Map。
        const loadingWins = this._loadingWins;
        try {
            const win = await AssetMgr.createManagedPrefab(`Windows/${winName}`, Vec2.ZERO, parentNode, winClass);
            if (!win) {
                throw new Error(`创建窗口失败${winName}`);
            }
            if (isValid(win, true) && isValid(win.node, true)) {
                if (isValid(this, true)) {
                    win.name = winName;
                    if (parentNode === this.winLayer) {
                        // 普通预制体已挂到窗口层，提交显示前先隐藏节点。
                        win.node.active = false;
                    }
                    this.win.set(winName, win);
                } else {
                    win.node.destroy();
                }
            }
            return win;
        } finally {
            loadingWins.delete(winName);
        }
    }

    /** 开始一项加载。必须与 endLoading 成对调用。 */
    public beginLoading(): void {
        this._loadingCount++;
        if (this.winLoading) {
            this.winLoading.active = true;
            Tools.setNodeTopLayer(this.winLoading);
        }
    }

    /** 结束一项加载。所有加载结束后才关闭 loading。 */
    public endLoading(): void {
        this._loadingCount = Math.max(0, this._loadingCount - 1);
        if (this._loadingCount === 0 && this.winLoading) {
            this.winLoading.active = false;
        }
    }

    /** 设置窗口打开和关闭状态。 */
    public SetOpeningWin(win: BaseWin, status: boolean) {
        if (!status && win.name) {
            this.cancelWinShowRequests(win.name);
        }
        if (this.persistent_wins.has(win)) {
            return;
        }
        if (status) {
            this.cancelIdleDestroy(win.name);
            if (!this.checkWinIsOpen(win)) {
                this.rememberParentWin(win);
                // 全屏界面需要隐藏掉其它打开的窗口。
                if (win.Is_FullScene) {
                    this._openingWin.forEach((opened) => {
                        opened.node.active = false;
                    });
                }
                this._openingWin.push(win);
            }
        } else {
            this.closeChildWins(win);
            const index = this._openingWin.indexOf(win);
            if (index > -1) {
                this._openingWin.splice(index, 1);
            }
            // 只让一个全屏窗口显示。
            if (win.Is_FullScene) {
                const openLen = this._openingWin.length;
                for (let i = openLen - 1; i >= 0; i--) {
                    const openWin = this._openingWin[i];
                    if (openWin && openWin.Is_FullScene) {
                        openWin.node.active = true;
                        openWin.OnCheckRefreshUI();
                        break;
                    }
                }
            }
            // 检测父窗口显示状态。
            this.showParentWin(win);
            // 关闭最后一个窗口时延迟到当前批次结束后检查空栈回调。
            if (this._openingWin.length === 0 && win.notifyEmptyStack && this.onEmptyWindowStack) {
                this.scheduleEmptyStackFallback();
            }
            this.scheduleIdleDestroy(win.name, win);
        }
    }

    /** 允许同一个同步流程先关旧窗，再提交替代窗口。 */
    private scheduleEmptyStackFallback(): void {
        this._needsEmptyStackCheck = true;
        if (this._emptyStackFallbackScheduled) {
            return;
        }
        this._emptyStackFallbackScheduled = true;
        void Promise.resolve().then(() =>
            this.runScheduledEmptyStackFallback()
        );
    }

    private runScheduledEmptyStackFallback(): void {
        this._emptyStackFallbackScheduled = false;
        this.flushEmptyStackCheck();
    }

    private hasPendingShowWork(): boolean {
        return this._showQueue.length > 0 || this._isDrainingShowQueue || this._activeImmediateShowCount > 0;
    }

    /** 当前批次开窗结束后仍然空栈时才通知上层空栈回调。 */
    private flushEmptyStackCheck(): void {
        if (!isValid(this, true) || !this._needsEmptyStackCheck || this._emptyStackFallbackScheduled) {
            return;
        }
        if (this._openingWin.length > 0) {
            this._needsEmptyStackCheck = false;
            return;
        }
        if (this.hasPendingShowWork()) {
            return;
        }
        this._needsEmptyStackCheck = false;
        if (this.onEmptyWindowStack) {
            this.onEmptyWindowStack();
        }
    }

    /** 藏起其它窗口之前记下父面板。 */
    private rememberParentWin(win: BaseWin) {
        const parentName = win.parentWinName;
        if (!parentName) {
            return;
        }
        const parent = this.getWinByName(parentName);
        if (parent && parent.node.active && this.checkWinIsOpen(parent)) {
            this._parentWin.set(win, parent);
        }
    }

    /** 先清掉父记录再关。子面板关掉时不会把正在关的父面板又显示出来。 */
    private closeChildWins(win: BaseWin) {
        const children: BaseWin[] = [];
        this._parentWin.forEach((parent, child) => {
            if (parent === win) {
                children.push(child);
            }
        });
        for (const child of children) {
            this._parentWin.delete(child);
            child.closeWin();
        }
    }

    /** 父面板还在打开列表里才显示。已被切走关掉的不再打开。 */
    private showParentWin(win: BaseWin) {
        const parent = this._parentWin.get(win);
        this._parentWin.delete(win);
        if (parent && this._openingWin.indexOf(parent) > -1) {
            parent.node.active = true;
            parent.OnCheckRefreshUI();
        }
    }

    public checkWinIsOpen(win: BaseWin): boolean {
        if (win) {
            if (this.persistent_wins.has(win)) {
                return win.node.active;
            }
            return this._openingWin.indexOf(win) > -1;
        }
        return false;
    }

    public checkWinIsOpenByClass(winClass: new () => BaseWin) {
        const win = this.getWinByName(Tools.getClsName(winClass));
        return this.checkWinIsOpen(win);
    }

    public showFlyNotice(content: string) {
        void FlyNoticeMgr.getInstance().showTexts(content);
    }

    /** 关闭可回收窗口后启动闲置销毁倒计时；常驻或未开启释放策略的窗口保持缓存。 */
    private scheduleIdleDestroy(winName: string, win: BaseWin): void {
        if (!winName || !win.releaseOnClose || this.persistent_wins.has(win) || this.checkWinIsOpen(win)) {
            return;
        }
        this.cancelIdleDestroy(winName);

        const delaySeconds = win.idleDestroyDelay;
        if (!Number.isFinite(delaySeconds) || delaySeconds <= 0) {
            this.destroyIdleWindow(winName, win);
            return;
        }

        const timer = setTimeout(() => {
            this._idleDestroyTimers.delete(winName);
            this.destroyIdleWindow(winName, win);
        }, delaySeconds * 1000);
        this._idleDestroyTimers.set(winName, timer);
    }

    private cancelIdleDestroy(winName: string): void {
        if (!winName) {
            return;
        }
        const timer = this._idleDestroyTimers.get(winName);
        if (timer !== undefined) {
            clearTimeout(timer);
            this._idleDestroyTimers.delete(winName);
        }
    }

    private clearAllIdleDestroyTimers(): void {
        this._idleDestroyTimers.forEach((timer) => {
            clearTimeout(timer);
        });
        this._idleDestroyTimers.clear();
    }

    /** 销毁已关闭且超时闲置的窗口实例，使其触发受管 Prefab 归还。 */
    private destroyIdleWindow(winName: string, win: BaseWin): void {
        if (!isValid(this, true)) {
            return;
        }
        if (this.win.get(winName) !== win || this.persistent_wins.has(win) || this.checkWinIsOpen(win)) {
            return;
        }
        this.win.delete(winName);
        this.removeParentWinRefs(win);
        if (isValid(win.node)) {
            win.node.destroy();
        }
    }

    /** 销毁窗口前清理父子窗口映射，避免保留已销毁窗口引用。 */
    private removeParentWinRefs(win: BaseWin): void {
        this._parentWin.delete(win);
        const linkedChildren: BaseWin[] = [];
        this._parentWin.forEach((parent, child) => {
            if (parent === win) {
                linkedChildren.push(child);
            }
        });
        for (const child of linkedChildren) {
            this._parentWin.delete(child);
        }
    }

    public getWinByName(name: string): BaseWin {
        const cached = this.win.get(name);
        if (cached && (!isValid(cached, true) || !isValid(cached.node, true))) {
            this.win.delete(name);
            return undefined;
        }
        return cached;
    }

    /** 关窗前取消同名在途请求，包括还未生成实例的窗口。 */
    public closeWin(winClass: new () => BaseWin) {
        const winName = Tools.getClsName(winClass);
        this.cancelWinShowRequests(winName);
        const win = this.getWinByName(winName);
        if (win) {
            win.closeWin();
        }
    }

    public GetUIRatio(camera: Camera) {
        // 获取相机视口大小
        const rootTransform = this.getComponent(UITransform);
        if (!rootTransform) {
            return;
        }
        const screenHeight = rootTransform.height * camera.rect.height;
        // 计算正交相机的世界坐标视口
        const viewHeight = camera.orthoHeight * 2;
        // UI坐标到世界坐标的转换比例
        return viewHeight / screenHeight;
    }

    public addTipsLayer(target: Node) {
        target.setParent(this.tipsLayer);
    }

    // 刷新界面
    public RefreshWin(winClass: new () => BaseWin) {
        const win = this.getWinByName(Tools.getClsName(winClass));
        if (win && this.checkWinIsOpen(win)) {
            win.OnRefreshUI();
        }
    }

    /** 提示玩家确认后刷新当前页面；支持传入自定义原因文案。 */
    public ShowReloginNotice(content?: string): void {
        const winData: ICheckBoxData = { tittle: lang(211), content: content ?? lang(462), showType: CHECK_TYPE.CONFIRM, confirmFunc: this.reloadPage };
        this.cancelAllQueuedShowRequests();
        void this.showWinImmediate(CheckBox, winData).catch(() => {
            // 重登入口保持同步，错误已由直通开窗流程记录。
        });
    }

    private reloadPage(): void {
        window.location.reload();
    }
}
