/**
 * URL 模板类，支持按占位符 {0}、{1} 格式化资源路径。
 */
class UrlTemplate {
    constructor(private template: string) { }

    /** 格式化字符串，替换 {0}, {1}, {2} 等占位符。 */
    format(...args: any[]): string {
        return this.template.replace(/{(\d+)}/g, (match, index) => {
            return args[index] !== undefined ? args[index] : match;
        });
    }

    /** 获取原始模板字符串。 */
    toString(): string {
        return this.template;
    }
}

/** remote Bundle 资源路径配置。 */
export class GameUrl {
    /** 背景音乐路径（Res/Sound/BGM） */
    static Sound_Bgm_Url = new UrlTemplate('Res/Sound/BGM/{0}');
    /** 音效路径（Res/Sound/EFFECT） */
    static Sound_Effect_Url = new UrlTemplate('Res/Sound/EFFECT/{0}');
    /** 公共图集 */
    static Atlas_Common = 'Res/Atlas/CommonUI';
    /** 单图路径 */
    static Single_Image_Url = new UrlTemplate('Res/SingleImage/{0}/spriteFrame');
    /** 通用预制体路径 */
    static Common_Prefab_Url = new UrlTemplate('Common/{0}');
    /** 弹窗预制体路径 */
    static Window_Prefab_Url = new UrlTemplate('Windows/{0}');
}
