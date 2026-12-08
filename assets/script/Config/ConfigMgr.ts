import { Asset, loader, resources } from 'cc';
import { ParamDefined, ParamValueType } from '../Common/GameEnum';
import { LangMgr } from '../Common/LangMgr';
import type { IIconData } from './Typings/IconData';
import type { IParamData } from './Typings/ParamData';
import type { IServerNoticeData } from './Typings/ServerNoticeData';
import type { ISoundData, ISoundDataIndex } from './Typings/SoundData';
import type { ISoundTypeData } from './Typings/SoundTypeData';

/** 通用配置表解析管理器：解压 ConfigForClient.zip，按主键建 Map 并自动完成多语言替换。 */
export class ConfigMgr {
    private zip: JSZip | null = null;
    private static _instance: ConfigMgr;

    /** 图标资源表，按 id 索引（供 BaseSprite.setIconData 使用）。 */
    public IconData = new Map<number, IIconData>();
    /** 全局参数表，按参数名索引。 */
    public ParamData = new Map<string, IParamData>();
    /** 服务器错误码提示表，按错误码索引（供 ServerErrorUtil 使用）。 */
    public ServerNoticeData = new Map<number, IServerNoticeData>();
    /** 音效表，按行 id 索引（供 SoundMgr 使用）。 */
    public SoundData = new Map<number, ISoundData>();
    /** 音效组到音效 id 列表的索引，解压时整份赋值。 */
    public SoundDataIndex: ISoundDataIndex | undefined;
    /** 音效类型表，按字符串 id 索引。 */
    public SoundTypeData = new Map<string, ISoundTypeData>();

    /**
     * 主键调整表：表名 -> 主键字段名。
     * 未显式登记的表默认取首行对象的第一个属性名作为主键。
     */
    public TABLE_PRIMARY_KEYS: Record<string, string> = {
        IconData: 'id',
        ParamData: 'name',
        ServerNoticeData: 'id',
        SoundData: 'id',
        SoundTypeData: 'id',
    };

    public static get instance(): ConfigMgr {
        if (!this._instance) {
            this._instance = new ConfigMgr();
        }
        return this._instance;
    }

    /** 从 resources Bundle 加载并解压 ConfigForClient.zip。 */
    public async loadConfigZip(zipAssetPath = 'ConfigForClient'): Promise<void> {
        try {
            const file = await this.loadResourceFile<Asset>(zipAssetPath);
            await this.unzip(file);
        } catch (error) {
            console.error('Config load failed:', error);
            throw error;
        }
    }

    public loadResourceFile<T extends Asset>(assetPath: string): Promise<T> {
        return new Promise<T>((resolve, reject) => {
            resources.load(assetPath, Asset, (err, asset) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(asset as T);
                }
            });
        });
    }

    /** 解压配置压缩包，自动识别多语言分包与普通 JSON 配置表。 */
    private async unzip(file: Asset): Promise<void> {
        const arrayBuffer = await this.loadFileArrayBuffer(file);
        this.zip = new JSZip();
        await this.zip.loadAsync(arrayBuffer);

        const files = Object.keys(this.zip.files);
        const language = LangMgr.getInstance().getLanguage();
        let chsCommonRows: object[] | null = null;
        let chsGameRows: object[] | null = null;
        let langCommonRows: object[] | null = null;
        let langGameRows: object[] | null = null;

        while (files.length > 0) {
            const tableName = files.shift()!;
            if (this.zip.files[tableName].dir) {
                continue;
            }
            const fileName = tableName.split('/').pop() ?? tableName;
            const langPack = fileName.match(/^(CommonLangData|GameLangData)_([A-Za-z0-9_]+)\.json$/);
            if (langPack) {
                const packLang = langPack[2];
                if (packLang !== 'chs' && packLang !== language) {
                    continue;
                }
                const content = await this.zip.file(tableName)!.async('text');
                const obj = JSON.parse(content);
                if (!Array.isArray(obj)) {
                    continue;
                }
                const isCommon = langPack[1] === 'CommonLangData';
                if (packLang === 'chs') {
                    if (isCommon) {
                        chsCommonRows = obj;
                    } else {
                        chsGameRows = obj;
                    }
                } else if (isCommon) {
                    langCommonRows = obj;
                } else {
                    langGameRows = obj;
                }
                continue;
            }

            const content = await this.zip.file(tableName)!.async('text');
            const obj = JSON.parse(content);
            const propName = fileName.replace(/\.[^/.]+$/, '');
            const target = (this as Record<string, unknown>)[propName];

            if (target instanceof Map) {
                if (!Array.isArray(obj) || obj.length === 0) {
                    (this as Record<string, unknown>)[propName] = new Map();
                    continue;
                }
                let primaryKey = this.TABLE_PRIMARY_KEYS[propName];
                if (!primaryKey) {
                    primaryKey = Object.keys(obj[0])[0];
                }
                const rows = obj.map((item: Record<string, unknown>) =>
                    [item[primaryKey], item] as const
                );
                (this as Record<string, unknown>)[propName] = new Map(rows);
            } else {
                (this as Record<string, unknown>)[propName] = obj;
            }
        }

        LangMgr.getInstance().setTables(chsCommonRows, chsGameRows, langCommonRows, langGameRows);
        LangMgr.getInstance().replaceConfig(this);
        this.afterConfigInit();
    }

    private loadFileArrayBuffer(file: Asset): Promise<ArrayBuffer> {
        return new Promise<ArrayBuffer>((resolve, reject) => {
            loader.load({ url: file.nativeUrl, type: 'binary' }, (err: Error | null, data: ArrayBuffer) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(data);
                }
            });
        });
    }

    /** 配置解压与多语言替换完成后的扩展钩子。 */
    private afterConfigInit(): void {
    }

    /** 按表名动态读取配置对象或 Map。 */
    public GetConfigByName(configName: string): unknown {
        return (this as Record<string, unknown>)[configName];
    }

    /**
     * 获取全局参数表。
     * @param param 参数名
     * @param type 默认返回数字数组，STRING 返回字符串数组
     * @returns 参数数组，配置不存在时返回 null
     */
    public getParam(param: ParamDefined | string, type?: ParamValueType.INT | ParamValueType.FLOAT): number[] | null;
    public getParam(param: ParamDefined | string, type: ParamValueType.STRING): string[] | null;
    public getParam(param: ParamDefined | string, type?: ParamValueType): number[] | string[] | null;
    public getParam(param: ParamDefined | string, type: ParamValueType = ParamValueType.INT): number[] | string[] | null {
        const paramData = this.ParamData.get(String(param));
        if (!paramData) {
            return null;
        }
        const values = paramData.parm ?? [];
        if (type === ParamValueType.STRING) {
            return values;
        }
        return values.map((value) =>
            value.trim() === '' ? Number.NaN : Number(value)
        );
    }
}
