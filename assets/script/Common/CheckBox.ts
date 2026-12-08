import { _decorator, Node, NodeEventType, sys, Toggle } from 'cc';
import { BaseWin } from '../Component/BaseWin';
import { BaseLabel } from '../Component/BaseComp/BaseLabel';
import { child, comp } from './Decorator';
import { BaseBtn } from '../Component/BaseComp/BaseBtn';
import { CHECK_TYPE } from './GameEnum';
import { BaseSprite } from '../Component/BaseComp/BaseSprite';

const { ccclass } = _decorator;
const DAY_WARN_STORAGE_PREFIX = 'checkbox_day_warn:';

export interface ICheckBoxData {
    tittle: string;
    content: string;
    showType: CHECK_TYPE;
    /** 同一类提示使用同一个 key；不传则不启用“今日不再提醒”。 */
    day_warn_key?: string;
    /** 服务端保存今日免提示状态；只展示勾选，不读写本地记录。 */
    use_server_day_warn?: boolean;
    /** 确认回调。 */
    confirmFunc?: (day_warn_checked?: boolean) => void;
    /** 取消回调。 */
    cancleFunc?: Function;
}

@ccclass('CheckBox')
export class CheckBox extends BaseWin {
    /** 本地“今日不再提醒”的存储作用域，业务层登录后可注入角色或账号 ID。 */
    private static storageScope = 'default';

    @comp(BaseLabel)
    lb_content: BaseLabel = null!;

    @comp(BaseBtn)
    btn_ok: BaseBtn = null!;

    @comp(BaseBtn)
    btn_cancle: BaseBtn = null!;

    @child()
    title: Node = null!;

    @comp(BaseSprite)
    btn_mask: BaseSprite = null!;

    @comp(BaseBtn)
    btn_close: BaseBtn = null!;

    @comp(Toggle)
    day_warn_toggle: Toggle = null!;

    protected close_on_mask = false;

    /** 设置本地提醒记录的归属作用域（例如账号或角色 ID）。 */
    public static setStorageScope(scope: string): void {
        const trimmed = scope ? scope.trim() : '';
        this.storageScope = trimmed || 'default';
    }

    /** 清除当前作用域下的本地提醒记录，返回清除条数。 */
    public static clearDayWarnRecords(): number {
        const storagePrefix = `${DAY_WARN_STORAGE_PREFIX}${this.storageScope}:`;
        let clearedCount = 0;
        for (let index = sys.localStorage.length - 1; index >= 0; index--) {
            const storageKey = sys.localStorage.key(index);
            if (storageKey && storageKey.startsWith(storagePrefix)) {
                sys.localStorage.removeItem(storageKey);
                clearedCount++;
            }
        }
        return clearedCount;
    }

    public showWin(data: ICheckBoxData): void {
        if (!data.use_server_day_warn && data.day_warn_key
            && sys.localStorage.getItem(this.getDayWarnStorageKey(data.day_warn_key)) === new Date().toDateString()) {
            this.closeWin();
            if (data.confirmFunc) {
                data.confirmFunc();
            }
            return;
        }

        if (this.day_warn_toggle) {
            this.day_warn_toggle.node.active = !!data.use_server_day_warn || !!data.day_warn_key;
            this.day_warn_toggle.isChecked = false;
        }
        super.showWin(data);
    }

    public OnRefreshUI(): void {
        super.OnRefreshUI();
        const data: ICheckBoxData = this.getData();
        if (!data) {
            return;
        }
        const titleLabel = this.title?.getChildByName('text')?.getComponent(BaseLabel);
        if (titleLabel) {
            titleLabel.string = data.tittle;
        }
        this.lb_content.string = data.content;
        this.btn_cancle.node.active = data.showType === CHECK_TYPE.CHECK;
    }

    public initEvent(): void {
        super.initEvent();
        this.addNodeEvent(this.btn_ok.node, NodeEventType.TOUCH_END, this.onClickOk, this);
        this.addNodeEvent(this.btn_cancle.node, NodeEventType.TOUCH_END, this.onClickCancle, this);
        this.addNodeEvent(this.btn_mask.node, NodeEventType.TOUCH_END, this.onClickCancle, this);
    }

    private onClickOk(): void {
        const data: ICheckBoxData = this.getData();
        const checked = this.day_warn_toggle ? this.day_warn_toggle.isChecked : false;
        if (!data.use_server_day_warn && data.day_warn_key && checked) {
            sys.localStorage.setItem(this.getDayWarnStorageKey(data.day_warn_key), new Date().toDateString());
        }
        this.closeWin();
        if (data.confirmFunc) {
            if (data.use_server_day_warn) {
                data.confirmFunc(checked);
            } else {
                data.confirmFunc();
            }
        }
    }

    private onClickCancle(): void {
        const data: ICheckBoxData = this.getData();
        this.closeWin();
        if (data.cancleFunc) {
            data.cancleFunc();
        }
    }

    private getDayWarnStorageKey(dayWarnKey: string): string {
        return `${DAY_WARN_STORAGE_PREFIX}${CheckBox.storageScope}:${dayWarnKey}`;
    }
}
