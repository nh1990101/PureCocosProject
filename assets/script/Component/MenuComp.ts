import { _decorator, Canvas, EventTouch, Node, NodeEventType, UITransform } from 'cc';
import { BaseComp } from './BaseComp';
import { BaseBtn } from './BaseComp/BaseBtn';
import { ScrollList } from './BaseComp/ScrollList';
import { child, comp } from '../Common/Decorator';
import { MenuCell } from './MenuCell';
import { BaseLabel } from './BaseComp/BaseLabel';

const { ccclass } = _decorator;

@ccclass('MenuComp')
export class MenuComp extends BaseComp {
    @comp(BaseLabel)
    lb_select: BaseLabel = null!;

    @comp(BaseBtn)
    select: BaseBtn = null!;

    @comp(ScrollList)
    MenuList: ScrollList = null!;

    @child()
    cancleTouch: Node = null!;

    private callBack: Function;
    private touch_root: Node | null = null;
    private swallowed_touch_id: number | null = null;

    public initEvent(): void {
        super.initEvent();
        this.addNodeEvent(this.select.node, NodeEventType.TOUCH_END, this.OpenMenu, this);
        this.MenuList.node.active = false;
        this.cancleTouch.active = false;
    }

    public clear(): void {
        this.unbindGlobalTouch();
        if (this.MenuList?.node?.isValid) {
            this.MenuList.node.active = false;
        }
        if (this.cancleTouch?.isValid) {
            this.cancleTouch.active = false;
        }
        super.clear();
    }

    private OpenMenu(): void {
        this.MenuList.node.active = true;
        this.cancleTouch.active = false;
        this.swallowed_touch_id = null;
        this.bindGlobalTouch();
    }

    private CloseMenu(): void {
        this.MenuList.node.active = false;
        this.cancleTouch.active = false;
        if (this.swallowed_touch_id === null) {
            this.unbindGlobalTouch();
        }
    }

    /** 展开下拉列表时在所属 Canvas 上监听全屏捕获触摸。 */
    private bindGlobalTouch(): void {
        if (this.touch_root) {
            return;
        }
        const root = this.findTouchRoot();
        if (!root) {
            return;
        }
        this.touch_root = root;
        root.on(NodeEventType.TOUCH_START, this.onGlobalTouchStart, this, true);
        root.on(NodeEventType.TOUCH_END, this.onGlobalTouchEnd, this, true);
        root.on(NodeEventType.TOUCH_CANCEL, this.onGlobalTouchEnd, this, true);
    }

    /** 收起或停用时卸载 Canvas 上的全屏捕获监听。 */
    private unbindGlobalTouch(): void {
        if (this.touch_root && this.touch_root.isValid) {
            this.touch_root.targetOff(this);
        }
        this.touch_root = null;
        this.swallowed_touch_id = null;
    }

    /** 沿节点树向上查找所属全屏 Canvas 根节点。 */
    private findTouchRoot(): Node | null {
        let current: Node | null = this.node;
        while (current) {
            if (current.getComponent(Canvas)) {
                return current;
            }
            current = current.parent;
        }
        return null;
    }

    /** 点击下拉列表外部任意区域时立即收起并拦截本次触摸传播。 */
    private onGlobalTouchStart(event: EventTouch): void {
        if (!this.MenuList.node.active) {
            this.unbindGlobalTouch();
            return;
        }
        const menu_ui = this.MenuList.node.getComponent(UITransform);
        if (menu_ui.hitTest(event.getLocation(), event.windowId)) {
            return;
        }
        this.swallowed_touch_id = event.getID();
        event.propagationStopped = true;
        this.CloseMenu();
    }

    /** 同一次外部点击抬起时拦截冒泡并清理全屏监听，防止误触只监听 TOUCH_END 的节点。 */
    private onGlobalTouchEnd(event: EventTouch): void {
        if (this.swallowed_touch_id === null || event.getID() !== this.swallowed_touch_id) {
            return;
        }
        event.propagationStopped = true;
        this.unbindGlobalTouch();
    }
    public setSelectCallBack(callBack: Function) {
        this.callBack = callBack;
    }
    /** 收起菜单并恢复首项，仅在选项变化时通知业务。 */
    public reset(): void {
        this.CloseMenu();
        const datas = this.MenuList.getDatas();
        if (datas && datas.length > 0) {
            if (this.MenuList.selectIndex !== 0) {
                this.MenuList.setSelectedIndex(0, false);
            }
            this.MenuList.resetScroll();
        }
    }

    public updateList(content: string[], callBack?: Function) {
        this.MenuList.autoScrollToSelected = true;
        this.MenuList.autoSelectIndex = 0;
        // 必须在 updateList 之前设置：ScrollList 只在创建 cell 时、且已有 selectFunc 才给 cell 绑定点击
        this.MenuList.setSelectFunc(this.selectFunc.bind(this));
        this.MenuList.updateList(content, MenuCell);
        // ScrollView 的点击区域是 MenuList 自身尺寸，和内容高度对齐，避免选项下方多出一片把点击吃掉的空白
        const contentUIT = this.MenuList.content?.getComponent(UITransform);
        if (contentUIT) {
            this.MenuList.node.getComponent(UITransform)!.height = contentUIT.height;
        }
        if (callBack) {
            this.setSelectCallBack(callBack);
        }
    }
    protected selectFunc() {
        if (this.callBack) {
            this.callBack();
        }
        this.lb_select.string = this.MenuList.selectedData;
        this.CloseMenu();
    }
    public get selectIndex() {
        return this.MenuList.selectIndex;
    }

}


