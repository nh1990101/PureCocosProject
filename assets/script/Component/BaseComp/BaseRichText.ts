import { _decorator, Color, RichText } from 'cc';
import { EDITOR_NOT_IN_PREVIEW } from 'cc/env';
import { lang, LangMgr } from '../../Common/LangMgr';
import { setGameFontInEditor } from './GameFont';
const { ccclass, executeInEditMode } = _decorator;

@ccclass('BaseRichText')
@executeInEditMode
export class BaseRichText extends RichText {

    /** 在编辑器添加或重置组件时设置默认样式。 */
    resetInEditor() {
        this.fontSize = 32;
        this.fontColor = new Color(255, 255, 255, 255);
        this.lineHeight = 28;
        this.string = 'RichText';
        this.verticalAlign = RichText.VerticalAlign.CENTER;
        setGameFontInEditor(this);
    }

    onLoad() {
        super.onLoad();
        if (EDITOR_NOT_IN_PREVIEW) {
            return;
        }
        this.applyPrefabLang();
    }

    /**
     * 设置显示文本，保留富文本标签。
     * 传入翻译表 id 时按当前语言取文案，args 用来替换 {name}。
     */
    public setText(content: string | number, args?: Record<string, string | number>) {
        if (typeof content === 'number') {
            this.string = lang(content, args);
            return;
        }
        this.string = content;
    }

    /** 预制体上直接写的 $Lang$原文。未播放时保留原文，避免存盘时被译文盖掉。 */
    private applyPrefabLang() {
        const current = this.string;
        if (!current.includes('$Lang$')) {
            return;
        }
        this.string = LangMgr.getInstance().translateText(current);
    }
}
