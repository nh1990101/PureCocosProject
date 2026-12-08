import { _decorator } from 'cc';
import { BaseComp } from './BaseComp';
import { TimerMgr } from '../Common/TimerMgr';
import { ProtoNetworkMgr } from '../WebSocket/ProtoNetworkMgr';
import { lang } from '../Common/LangMgr';
import { UIMananger } from './UIMananger';
import { CheckBox, ICheckBoxData } from '../Common/CheckBox';
import { CHECK_TYPE } from '../Common/GameEnum';
import { formatServerErrorText, resolveServerErrorCode, type ServerErrorLike } from '../Common/ServerErrorUtil';

const { ccclass } = _decorator;
export type ServerErrorDetail = ServerErrorLike;

/**游戏全局逻辑管理 */
@ccclass('GameLogic')
export class GameLogic extends BaseComp {

    /**游戏主逻辑帧 */
    protected update(dt: number): void {
        TimerMgr.getInstance().update(dt);
    }
    public initEvent(): void {
        super.initEvent();
        this.addEvent(ProtoNetworkMgr.EventType.RESULT_ERROR, this.OnHandleResultErrow, this);
    }
    /** 玩家提示取自本地配置，顶号原因随重登操作在同一个弹窗中展示。 */
    OnHandleResultErrow(data: ServerErrorDetail): void {
        const notice = formatServerErrorText(data);
        if (!notice || notice.type === 0) {
            return;
        }
        if (resolveServerErrorCode(data) === 8002) {
            UIMananger.instance.ShowReloginNotice(notice.content);
        } else if (notice.type === 1) {
            const winData: ICheckBoxData = { tittle: lang(211), content: notice.content, showType: CHECK_TYPE.CONFIRM };
            UIMananger.instance.showWin(CheckBox, winData);
        } else if (notice.type === 2) {
            UIMananger.instance.showFlyNotice(notice.content);
        }
    }
}


