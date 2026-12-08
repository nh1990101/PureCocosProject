import { director, Director, instantiate, isValid, Node, Prefab, UITransform } from 'cc';
import { AssetMgr } from '../Common/AssetMgr';
import { BaseMgr } from '../Common/BaseMgr';
import { GameUrl } from '../Common/GameUrl';
import { UIMananger } from './UIMananger';
import { FlyNotice } from './FlyNotice';

const NOTICE_PREFAB_NAME = 'FlyNotice';
const NOTICE_SPACING = 60;
const MAX_ACTIVE_NOTICES = 5;

export class FlyNoticeMgr extends BaseMgr {
    private activeNotices: FlyNotice[] = [];
    private noticePool: FlyNotice[] = [];
    private noticeLayer: Node | null = null;
    private noticePrefabPromise: Promise<Prefab> | null = null;
    private sessionVersion = 0;

    /** 启动时初始化事件，登录前也可直接使用飘字。 */
    public initEvent(): void {
        if (this.events.length > 0) {
            return;
        }
        super.initEvent();
    }

    /** 同时到达的提示共享一次加载，恢复后按请求顺序展示。 */
    public async showTexts(text: string): Promise<void> {
        const normalizedText = typeof text === 'string' ? text.trim() : '';
        if (!normalizedText || !isValid(UIMananger.instance?.tipsLayer, true)) {
            return;
        }

        const version = this.sessionVersion;
        let item: FlyNotice | null = null;
        let addedToActive = false;
        try {
            const prefab = await this.loadNoticePrefab();
            if (version !== this.sessionVersion) {
                return;
            }
            const layer = this.ensureNoticeLayer();
            if (!layer) {
                return;
            }

            this.pruneInvalidNotices();
            while (this.activeNotices.length >= MAX_ACTIVE_NOTICES) {
                const oldest = this.activeNotices.shift()!;
                this.recycleNotice(oldest);
            }
            item = this.acquireNotice(prefab, layer);
            for (const notice of this.activeNotices) {
                notice.moveUp(NOTICE_SPACING);
            }
            item.node.setSiblingIndex(layer.children.length - 1);
            item.node.active = true;
            this.activeNotices.push(item);
            addedToActive = true;
            if (this.activeNotices.length === 1) {
                director.on(Director.EVENT_BEFORE_DRAW, this.raiseNoticeLayer, this);
            }
            item.showTips(normalizedText, this.onNoticeComplete, this);
        } catch (error) {
            if (addedToActive) {
                this.onNoticeComplete(item);
            } else if (item) {
                // 挂层后让位或激活失败，节点还未登记，也要归还给本模块。
                this.recycleNotice(item);
            }
            console.warn('展示飘字失败', error);
        }
    }

    /** 共享同一份加载结果，失败时仅清除对应请求，保留新会话的缓存。 */
    private loadNoticePrefab(): Promise<Prefab> {
        if (!this.noticePrefabPromise) {
            const url = GameUrl.Common_Prefab_Url.format(NOTICE_PREFAB_NAME);
            const loading: Promise<Prefab> = AssetMgr.getRes(url, Prefab).catch(
                (error) => {
                    if (this.noticePrefabPromise === loading) {
                        this.noticePrefabPromise = null;
                    }
                    throw error;
                }
            );
            this.noticePrefabPromise = loading;
        }
        return this.noticePrefabPromise;
    }

    /** 加载期间提示层可能被替换，只向当前有效的提示层挂载飘字。 */
    private ensureNoticeLayer(): Node | null {
        const tipsLayer = UIMananger.instance?.tipsLayer;
        if (!isValid(tipsLayer, true)) {
            return null;
        }
        if (isValid(this.noticeLayer, true) && this.noticeLayer.parent === tipsLayer) {
            this.noticeLayer.setSiblingIndex(tipsLayer.children.length - 1);
            return this.noticeLayer;
        }
        if (this.noticeLayer) {
            for (const notice of this.activeNotices) {
                this.recycleNotice(notice);
            }
            this.activeNotices.length = 0;
            this.destroyNoticeLayer();
        }

        const layer = new Node('FlyNoticeLayer');
        layer.layer = tipsLayer.layer;
        layer.addComponent(UITransform);
        layer.setParent(tipsLayer);
        layer.setSiblingIndex(tipsLayer.children.length - 1);
        this.noticeLayer = layer;
        return layer;
    }

    /** 奖励层也会主动置顶，在绘制前按最终兄弟顺序校正飘字层。 */
    private raiseNoticeLayer(): void {
        const layer = this.noticeLayer;
        if (!isValid(layer, true) || !layer.parent || layer.children.length === 0) {
            director.off(Director.EVENT_BEFORE_DRAW, this.raiseNoticeLayer, this);
            return;
        }
        const siblings = layer.parent.children;
        const lastIndex = siblings.length - 1;
        if (siblings[lastIndex] !== layer) {
            layer.setSiblingIndex(lastIndex);
        }
    }

    /** 外部销毁的组件或节点不再占用展示名额。 */
    private pruneInvalidNotices(): void {
        this.activeNotices = this.activeNotices.filter((notice) =>
            isValid(notice, true) && isValid(notice.node, true)
        );
    }

    /** 优先复用最近回池的有效节点，池为空时补挂预制体缺省的表现组件。 */
    private acquireNotice(prefab: Prefab, layer: Node): FlyNotice {
        let notice = this.noticePool.pop();
        while (notice && (!isValid(notice, true) || !isValid(notice.node, true))) {
            notice = this.noticePool.pop();
        }
        const node = notice ? notice.node : instantiate(prefab);
        try {
            if (!notice) {
                notice = node.getComponent(FlyNotice) || node.addComponent(FlyNotice);
            }
            node.setParent(layer);
            return notice;
        } catch (error) {
            // 挂组件或挂层失败时，销毁尚未交给展示列表的节点。
            node.destroy();
            throw error;
        }
    }

    /** 只有仍在展示列表中的提示可以回池，忽略重复完成通知。 */
    private onNoticeComplete(notice: FlyNotice): void {
        const index = this.activeNotices.indexOf(notice);
        if (index === -1) {
            return;
        }
        this.activeNotices.splice(index, 1);
        if (this.activeNotices.length === 0) {
            director.off(Director.EVENT_BEFORE_DRAW, this.raiseNoticeLayer, this);
        }
        this.recycleNotice(notice);
    }

    /** 先作废旧回调，再停用、摘下节点，供下条提示复用。 */
    private recycleNotice(notice: FlyNotice): void {
        if (!isValid(notice, true) || !isValid(notice.node, true)) {
            return;
        }
        notice.stopAnimations();
        notice.node.active = false;
        notice.node.removeFromParent();
        if (!this.noticePool.includes(notice)) {
            this.noticePool.push(notice);
        }
    }

    /** 清除在场与池中节点，并让上一轮未完成的加载退出。 */
    public resetData(): void {
        this.sessionVersion += 1;
        for (const notice of this.activeNotices) {
            if (isValid(notice, true) && isValid(notice.node, true)) {
                notice.stopAnimations();
                notice.node.destroy();
            }
        }
        this.activeNotices.length = 0;
        for (const notice of this.noticePool) {
            if (isValid(notice, true) && isValid(notice.node, true)) {
                notice.node.destroy();
            }
        }
        this.noticePool.length = 0;
        this.noticePrefabPromise = null;
        this.destroyNoticeLayer();
    }

    /** 释放专用层及其绘制监听，供重置或更换提示层使用。 */
    private destroyNoticeLayer(): void {
        director.off(Director.EVENT_BEFORE_DRAW, this.raiseNoticeLayer, this);
        if (isValid(this.noticeLayer, true)) {
            this.noticeLayer.destroy();
        }
        this.noticeLayer = null;
    }
}

