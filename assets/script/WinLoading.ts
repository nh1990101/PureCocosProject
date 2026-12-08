import { _decorator, Component, Sprite } from 'cc';

const { ccclass, property } = _decorator;

/** 全局窗口加载遮罩转圈组件。 */
@ccclass('WinLoading')
export class WinLoading extends Component {
    @property(Sprite)
    loadingIcon: Sprite = null!;

    update(deltaTime: number): void {
        if (this.loadingIcon && this.loadingIcon.node) {
            this.loadingIcon.node.angle += deltaTime * 300;
        }
    }
}
