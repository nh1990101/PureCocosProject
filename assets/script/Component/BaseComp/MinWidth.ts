import { _decorator, CCFloat, Component, Label, Layout, Node, UITransform } from 'cc';

const { ccclass, executeInEditMode, property, requireComponent } = _decorator;

/** 浮点数比较容差，避免精度抖动重复触发尺寸修改。 */
const WIDTH_EPSILON = 1e-4;

/**
 * 节点最小宽度限制组件。
 * 挂在 Label、RichText、Layout 或普通 UI 节点上后，节点宽度不会小于 minWidth；
 * 当内容实际宽度大于 minWidth 时仍保持内容自身宽度。
 */
@ccclass('MinWidth')
@executeInEditMode
@requireComponent(UITransform)
export class MinWidth extends Component {
    @property({ visible: false })
    private _minWidth = 0;

    private uiTransform: UITransform | null = null;
    private isApplying = false;
    private naturalWidth: number | null = null;

    @property({ type: CCFloat, min: 0, tooltip: '节点最小宽度，小于等于 0 时不限制' })
    public get minWidth(): number {
        return this._minWidth;
    }

    public set minWidth(value: number) {
        const nextMinWidth = Number.isFinite(value) && value > 0 ? value : 0;
        if (Math.abs(this._minWidth - nextMinWidth) <= WIDTH_EPSILON) {
            return;
        }
        const previousMinWidth = this._minWidth;
        this._minWidth = nextMinWidth;
        if (!this.enabledInHierarchy) {
            return;
        }
        if (nextMinWidth < previousMinWidth) {
            this.refreshContentWidth();
        } else {
            this.clampWidth();
        }
    }

    protected onEnable(): void {
        const uiTransform = this.getComponent(UITransform);
        this.uiTransform = uiTransform;
        if (!uiTransform) {
            return;
        }
        this.naturalWidth = uiTransform.width;
        this.node.on(Node.EventType.SIZE_CHANGED, this.onSizeChanged, this);
        this.clampWidth();
    }

    protected onDisable(): void {
        this.node.off(Node.EventType.SIZE_CHANGED, this.onSizeChanged, this);
        if (this.node.isValid && this.node.activeInHierarchy) {
            this.refreshContentWidth();
        }
        this.naturalWidth = null;
    }

    /** 主动重新应用最小宽度约束，适用于外部修改内容后希望立即校正宽度的场景。 */
    public applyMinWidth(): void {
        if (!this.enabledInHierarchy) {
            return;
        }
        this.clampWidth();
    }

    /** 监听节点尺寸变化，记录自然宽度并在小于最小宽度时补齐。 */
    private onSizeChanged(): void {
        if (this.isApplying) {
            return;
        }
        const uiTransform = this.uiTransform;
        if (!uiTransform) {
            return;
        }
        this.naturalWidth = uiTransform.width;
        this.clampWidth();
    }

    /** 当前宽度小于 minWidth 时将其撑大至 minWidth。 */
    private clampWidth(): void {
        const uiTransform = this.uiTransform;
        if (!uiTransform || this._minWidth <= 0) {
            return;
        }
        if (uiTransform.width + WIDTH_EPSILON < this._minWidth) {
            this.setNodeWidth(uiTransform, this._minWidth);
        }
    }

    /** 最小宽度调小或组件停用时，恢复内容自然宽度并按当前生效状态重新约束。 */
    private refreshContentWidth(): void {
        const label = this.getComponent(Label);
        if (label && label.enabledInHierarchy) {
            label.updateRenderData(true);
            return;
        }
        const layout = this.getComponent(Layout);
        if (layout && layout.enabledInHierarchy) {
            layout.updateLayout(true);
            return;
        }
        const uiTransform = this.uiTransform;
        if (!uiTransform || this.naturalWidth === null) {
            return;
        }
        let targetWidth = this.naturalWidth;
        if (this.enabledInHierarchy && this._minWidth > 0) {
            targetWidth = Math.max(this.naturalWidth, this._minWidth);
        }
        this.setNodeWidth(uiTransform, targetWidth);
    }

    /** 带重入保护地修改节点宽度，避免触发 SIZE_CHANGED 死循环。 */
    private setNodeWidth(uiTransform: UITransform, targetWidth: number): void {
        if (Math.abs(uiTransform.width - targetWidth) <= WIDTH_EPSILON) {
            return;
        }
        this.isApplying = true;
        try {
            uiTransform.width = targetWidth;
        } finally {
            this.isApplying = false;
        }
    }
}
