import { _decorator, Component, Label, ResolutionPolicy, TTFFont, view } from 'cc';
import { AssetMgr } from '../Common/AssetMgr';
import { GlobalData } from '../Common/GlobalData';
import { lang, LangMgr } from '../Common/LangMgr';
import { ConfigMgr } from '../Config/ConfigMgr';

const { ccclass, property } = _decorator;

/** 框架入口启动器：完成屏幕适配、remote Bundle 加载、配置解压、默认字体预加载与全局管理器初始化。 */
@ccclass('Loading')
export class Loading extends Component {
    @property(Label)
    lb_notice: Label = null!;

    private resourcesLoaded = false;

    public onLoad(): void {
        if (typeof JSZip !== 'undefined') {
            (window as unknown as { JSZip: typeof JSZip }).JSZip = JSZip;
        }
    }

    public async start(): Promise<void> {
        this.checkViewDesign();
        LangMgr.getInstance().getLanguage();

        try {
            await this.bootstrapFramework();
            if (!this.isValid) {
                return;
            }
            this.onBootstrapReady();
        } catch (error) {
            console.error('[Pure] 框架启动失败:', error);
            this.setNotice('框架启动失败，请查看控制台日志');
        }
    }

    /** 按 720x1280 设计分辨率自动选择定高或定宽适配策略。 */
    public checkViewDesign(): void {
        const visibleSize = view.getVisibleSize();
        const visibleRatio = visibleSize.width / visibleSize.height;
        const designRatio = 720 / 1280;
        if (visibleRatio >= designRatio) {
            view.setDesignResolutionSize(720, 1280, ResolutionPolicy.FIXED_HEIGHT);
            GlobalData.ResolutionPolicy = ResolutionPolicy.FIXED_HEIGHT;
        } else {
            view.setDesignResolutionSize(720, 1280, ResolutionPolicy.FIXED_WIDTH);
            GlobalData.ResolutionPolicy = ResolutionPolicy.FIXED_WIDTH;
        }
    }

    /** 加载框架基础资源并初始化核心管理器。 */
    private async bootstrapFramework(): Promise<void> {
        if (this.resourcesLoaded) {
            return;
        }
        this.setNotice(lang(9));
        await AssetMgr.preloadBundle();

        this.setNotice(lang(7));
        await ConfigMgr.instance.loadConfigZip();

        this.setNotice(lang(10));
        await AssetMgr.getRes('Res/font/songti-game', TTFFont);
        if (!this.isValid) {
            return;
        }

        GlobalData.initData();
        this.resourcesLoaded = true;
    }

    /** 框架就绪后的业务接入点：可在此打开首个业务窗口或发起登录。 */
    protected onBootstrapReady(): void {
        this.setNotice('Pure Framework Ready');
        console.log('[Pure] 框架初始化完成，可通过 UIMananger.instance.showWin(...) 打开首个界面');
    }

    private setNotice(content: string): void {
        if (this.isValid && this.lb_notice) {
            this.lb_notice.string = content;
        }
    }
}
