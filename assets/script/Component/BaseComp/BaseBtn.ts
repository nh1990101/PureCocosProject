import { _decorator, Button, Color, Node } from 'cc';
import { BaseSprite } from './BaseSprite';
import { BaseLabel } from './BaseLabel';
import { SoundMgr } from '../../Common/SoundMgr';
const { ccclass, property } = _decorator;

@ccclass('BaseBtn')
export class BaseBtn extends Button {
    /** 是否在点击时自动播放音效，静音按钮可在编辑器关闭。 */
    @property({ tooltip: '是否在点击时播放音效' })
    public enableClickSound: boolean = true;

    /** 相对于 Res/Sound/EFFECT 的自定义音效名，留空时按默认点击音效配置 ID 读取路径播放。 */
    @property({ tooltip: '自定义点击音效名（留空使用全局默认点击音效）' })
    public clickSoundName: string = '';

    /**
     * 按钮图片
     */
    private _btnBg: BaseSprite | null = null;
    /**
     * 按钮文本
     */
    private _lb_text: BaseLabel | null = null;
    /** 首次置灰前的文本颜色，按钮恢复可用时还原。 */
    private origin_label_color: Color | null = null;

    /** 监听按钮确认的点击，让置灰或取消的触摸保持静音。 */
    public onEnable(): void {
        super.onEnable();
        this.node.on(Button.EventType.CLICK, this.onPlayClickSound, this);
    }

    /** 回池或停用时解除监听，防止下次启用时重复播放。 */
    public onDisable(): void {
        if (this.node && this.node.isValid) {
            this.node.off(Button.EventType.CLICK, this.onPlayClickSound, this);
        }
        super.onDisable();
    }

    /** 优先使用按钮自身指定的音效，未指定时按 SoundData 配置读取默认点击音效路径。 */
    private onPlayClickSound(): void {
        if (!this.enableClickSound) {
            return;
        }
        const soundName = this.clickSoundName.trim();
        if (soundName) {
            void SoundMgr.getInstance().playEffect(soundName);
            return;
        }
        void SoundMgr.getInstance().playEffectById(SoundMgr.defaultButtonClickSound);
    }

    /**
     * 只在编辑器中首次添加组件时调用，用于设置默认值
     * 之后用户修改属性后，不会再被覆盖
     */
    resetInEditor() {
        // 自动添加 BaseSprite 组件到按钮节点（如果没有）
        this._btnBg = this.node.getComponent(BaseSprite);
        if (!this._btnBg) {
            this._btnBg = this.node.addComponent(BaseSprite);
        }

        // 查找或创建 Label 子节点
        let labelNode = this.node.getChildByName('Label');
        if (!labelNode) {
            labelNode = new Node('Label');
            this.node.addChild(labelNode);
        }

        // 自动添加 BaseLabel 组件到子节点（如果没有）
        this._lb_text = labelNode.getComponent(BaseLabel);
        if (!this._lb_text) {
            this._lb_text = labelNode.addComponent(BaseLabel);
        }

        // 设置默认按钮点击缩放
        this.transition = Button.Transition.SCALE;
        this.zoomScale = 0.9;

        // 设置默认可交互
        this.interactable = true;

        // 设置目标节点为自身
        this.target = this.node;
    }

    /** 懒获取按钮自身的 BaseSprite，避免运行时未触发 resetInEditor 导致引用为空。 */
    private getBtnBg(): BaseSprite | null {
        if (!this._btnBg && this.node) {
            this._btnBg = this.node.getComponent(BaseSprite);
        }
        return this._btnBg;
    }

    /** 懒获取默认 Label 子节点文本组件。 */
    private getLabel(): BaseLabel | null {
        if (!this._lb_text && this.node) {
            const labelNode = this.node.getChildByName('Label');
            this._lb_text = labelNode ? labelNode.getComponent(BaseLabel) : null;
        }
        return this._lb_text;
    }

    /** 更新按钮预制体中默认 Label 的文字。 */
    SetText(content: string): void {
        const label = this.getLabel();
        if (label) {
            label.setText(content);
        }
    }

    /** 优先使用按钮挂载的图集帧，显式指定图集或缺帧时交给资源加载器。 */
    SetSprite(resName: string, atlasName?: string): void {
        const btnBg = this.getBtnBg();
        if (!btnBg) {
            return;
        }
        if (!atlasName && btnBg.spriteAtlas) {
            const frame = btnBg.spriteAtlas.getSpriteFrame(resName);
            if (frame) {
                btnBg.spriteFrame = frame;
                return;
            }
        }
        btnBg.setSprite(resName, atlasName);
    }

    /**
     * 设置按钮置灰状态
     * @param isGray 是否置灰，true 为置灰不可用，false 为正常可用
     * @param disableInteractable 置灰时是否禁用点击交互，默认 true；需置灰并允许点击弹提示时传 false
     */
    SetGray(isGray: boolean, disableInteractable = true): void {
        // 设置按钮可交互状态
        this.interactable = disableInteractable ? !isGray : true;

        // 设置背景 Sprite 灰度
        const btnBg = this.getBtnBg();
        if (btnBg) {
            btnBg.grayscale = isGray;
        }

        // 设置文字 Label 颜色（模拟置灰效果）
        const label = this.getLabel();
        if (label) {
            if (isGray) {
                if (!this.origin_label_color) {
                    this.origin_label_color = label.color.clone();
                }
                label.color = new Color(150, 150, 150, 255);
            } else if (this.origin_label_color) {
                label.color = this.origin_label_color.clone();
            }
        }
    }

    /**
     * 获取当前按钮是否为置灰状态
     * @returns 是否置灰
     */
    IsGray(): boolean {
        return !this.interactable;
    }
}


