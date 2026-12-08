import { Sprite } from 'cc';

/** 通用色值常量与颜色辅助工具。 */
export class GameColor {
    static DEFAULT = 'ffffff';
    static GAME_GREEN = '6C862B';
    static GAME_RED = 'C0875B';

    static ChangeColor(sp: Sprite, colorHex: string): void {
        sp.color = sp.color.fromHEX(colorHex);
    }
}
