import { assetManager, isValid, TTFFont } from 'cc';
import type { Label, RichText } from 'cc';

// assets/remote/Res/font/songti-game.ttf.meta
const GAME_FONT_UUID = '18a0a83e-64a1-4de3-961b-72a484b3bf1e';

export function setGameFontInEditor(component: Label | RichText): void {
    const cachedFont = assetManager.assets.get(GAME_FONT_UUID);
    if (cachedFont instanceof TTFFont) {
        component.font = cachedFont;
        return;
    }

    const previousFont = component.font;
    const usedSystemFont = component.useSystemFont;
    assetManager.loadAny<TTFFont>(GAME_FONT_UUID, (error, font) => {
        if (error) {
            console.warn('无法加载 songti-game.ttf', error);
            return;
        }
        if (isValid(component, true) && component.font === previousFont && component.useSystemFont === usedSystemFont) {
            component.font = font;
        }
    });
}
