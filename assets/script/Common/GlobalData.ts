import { _decorator, isValid, Node } from 'cc';
import { BaseMgr } from './BaseMgr';
import { SoundMgr } from './SoundMgr';
import { ServerData } from './ServerData';
import { Tools } from './Tools';
import { TimerMgr } from './TimerMgr';
import { RedPointMgr } from './RedPointMgr';
import { GameLogic } from '../Component/GameLogic';
import { UIMananger } from '../Component/UIMananger';
import { FlyNoticeMgr } from '../Component/FlyNoticeMgr';

const { ccclass } = _decorator;

/** 框架全局数据与基础管理器初始化入口。 */
@ccclass('GlobalData')
export class GlobalData {
    protected static mgrList: (typeof BaseMgr)[] = [];
    public static serverDate: Date;
    public static ResolutionPolicy: number;
    public static serverData: ServerData;
    public static GameLogic: GameLogic;

    /** 注册额外业务管理器；若框架已初始化则立即注册其事件监听。 */
    public static registerMgr(mgrClass: typeof BaseMgr): void {
        if (this.mgrList.indexOf(mgrClass) < 0) {
            this.mgrList.push(mgrClass);
        }
        const instance = mgrClass.getInstance();
        instance.eventRegistor();
    }

    /** 初始化框架级基础管理器、服务端时钟、红点树与全局逻辑驱动组件。 */
    public static initData(extraMgrs: (typeof BaseMgr)[] = []): void {
        const baseMgrs: (typeof BaseMgr)[] = [TimerMgr, SoundMgr, FlyNoticeMgr];
        this.mgrList = baseMgrs.concat(extraMgrs);
        this.serverDate = new Date();
        this.mgrList.forEach((cls) => {
            const instance = cls.getInstance();
            instance.eventRegistor();
        });

        // 初始化全局逻辑驱动节点（定时器 update 与协议错误监听）。
        if (!isValid(this.GameLogic, true)) {
            const gameLogicNode = new Node('GameLogic');
            this.GameLogic = gameLogicNode.addComponent(GameLogic);
            const parent = UIMananger.instance?.node?.parent;
            if (parent) {
                gameLogicNode.parent = parent;
            }
        }
        this.GameLogic.CheckAndRegister();

        this.serverData = new ServerData();
        this.serverData.initData();
        Tools.setServerTimeSource(() =>
            this.serverData
        );

        RedPointMgr.getInstance().initData();
    }

    public static getSoundDenyState(): boolean {
        return false;
    }
}
