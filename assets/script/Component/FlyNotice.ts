import { _decorator, isValid, Node, tween, Tween, UIOpacity, Vec3, Widget } from 'cc';
import { comp } from '../Common/Decorator';
import { BaseComp } from './BaseComp';
import { BaseLabel } from './BaseComp/BaseLabel';

const { ccclass } = _decorator;
const SCALE_IN_DURATION = 0.2;
const SCALE_SETTLE_DURATION = 0.1;
const FLOAT_UP_DURATION = 1.5;
const FLOAT_UP_DISTANCE = 100;
const FADE_DELAY = 0.8;
const FADE_OUT_DURATION = 0.7;
const MOVE_UP_DURATION = 0.25;

@ccclass('FlyNotice')
export class FlyNotice extends BaseComp {
    @comp(BaseLabel, 'lb_notice', true)
    private noticeLabel: BaseLabel | null = null;

    private uiOpacity: UIOpacity | null = null;
    private floatState = { y: 0 };
    private stackState = { y: 0 };
    private stackTargetY = 0;
    private playToken = 0;

    private scaleTween: Tween<Node> | null = null;
    private opacityTween: Tween<UIOpacity> | null = null;
    private floatTween: Tween<{ y: number }> | null = null;
    private stackTween: Tween<{ y: number }> | null = null;

    /** 从原点播放本条提示，淡出后只通知本轮播放的调用方。 */
    public showTips(showText: string, onComplete?: (notice: FlyNotice) => void, target?: unknown): void {
        this.stopAnimations();
        this.disableRootWidget();
        const label = this.getNoticeLabel();
        if (!label) {
            console.warn('飘字缺少 lb_notice 文本组件');
            onComplete?.call(target, this);
            return;
        }

        label.setText(showText);
        this.uiOpacity = this.node.getComponent(UIOpacity) || this.node.addComponent(UIOpacity);
        this.floatState.y = 0;
        this.stackState.y = 0;
        this.stackTargetY = 0;
        this.applyPosition();
        this.node.setScale(0.5, 0.5, 1);
        this.uiOpacity.opacity = 255;

        const token = ++this.playToken;
        this.scaleTween = tween(this.node)
            .to(SCALE_IN_DURATION, { scale: new Vec3(1.2, 1.2, 1) }, { easing: 'backOut' })
            .to(SCALE_SETTLE_DURATION, { scale: new Vec3(1, 1, 1) }, { easing: 'sineOut' })
            .start();
        this.floatTween = tween(this.floatState)
            .to(FLOAT_UP_DURATION, { y: FLOAT_UP_DISTANCE }, { easing: 'sineOut', onUpdate: this.applyPosition.bind(this) })
            .start();
        this.opacityTween = tween(this.uiOpacity)
            .delay(FADE_DELAY)
            .to(FADE_OUT_DURATION, { opacity: 0 }, { easing: 'sineIn' })
            .call(this.completePlayback.bind(this, token, onComplete, target))
            .start();
    }

    /** 回池或复用后，上一轮淡出的回调不能回收当前节点。 */
    private completePlayback(token: number, onComplete?: (notice: FlyNotice) => void, target?: unknown): void {
        if (token !== this.playToken) {
            return;
        }
        onComplete?.call(target, this);
    }

    /** 新提示占用一个槽位，连续让位时从当前进度追向累计目标。 */
    public moveUp(distance: number): void {
        if (!isValid(this.node, true)) {
            return;
        }
        this.stackTargetY += distance;
        this.stackTween?.stop();
        this.stackTween = tween(this.stackState)
            .to(MOVE_UP_DURATION, { y: this.stackTargetY }, { easing: 'sineOut', onUpdate: this.applyPosition.bind(this) })
            .start();
    }

    /** 上漂与让位独立计时，合并两个偏移后再写入节点。 */
    private applyPosition(): void {
        this.node.setPosition(0, this.stackState.y + this.floatState.y, 0);
    }

    /** 动态挂载组件时可能尚未执行装饰器的 onLoad，按预制体节点名补取文本。 */
    private getNoticeLabel(): BaseLabel | null {
        if (isValid(this.noticeLabel, true) && isValid(this.noticeLabel.node, true)) {
            return this.noticeLabel;
        }
        const child = this.node.getChildByName('lb_notice');
        const label = isValid(child, true) ? child.getComponent(BaseLabel) : null;
        this.noticeLabel = isValid(label, true) ? label : null;
        return this.noticeLabel;
    }

    /** 根节点只由飘字动画定位，避免布局刷新时覆盖动画位移。 */
    private disableRootWidget(): void {
        const widget = this.node.getComponent(Widget);
        if (widget?.enabled) {
            widget.enabled = false;
        }
    }

    /** 作废本轮回调，停止状态对象、节点和透明度组件上的旧动画。 */
    public stopAnimations(): void {
        this.playToken += 1;
        this.scaleTween?.stop();
        this.scaleTween = null;
        this.opacityTween?.stop();
        this.opacityTween = null;
        this.floatTween?.stop();
        this.floatTween = null;
        this.stackTween?.stop();
        this.stackTween = null;

        if (isValid(this.node, true)) {
            Tween.stopAllByTarget(this.node);
        }
        if (this.uiOpacity) {
            Tween.stopAllByTarget(this.uiOpacity);
        }
    }

    /** 节点停用或销毁时同步结束本轮表现。 */
    public clear(): void {
        super.clear();
        this.stopAnimations();
    }

    /** 单独移除表现组件时，一并释放它拥有的飘字节点。 */
    protected onDestroy(): void {
        super.onDestroy();
        const node = this.node;
        if (!isValid(this, true) && isValid(node, true)) {
            node.destroy();
        }
    }
}
