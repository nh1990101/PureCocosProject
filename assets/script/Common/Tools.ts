import { _decorator, Component, js, Material, Node, Sprite, SpriteAtlas, SpriteFrame, tween, Tween, UITransform, v2, Vec2, Vec3, view } from 'cc';
import { AssetMgr } from './AssetMgr';
import { GameColor } from './GameColor';
import { lang } from './LangMgr';
import type { ServerData } from './ServerData';
const { ccclass, property } = _decorator;

/**
 * 时间显示层级，数值越大，单位越大。
 * 时长接口只使用 SECOND ~ DAY；时间戳接口可使用 SECOND ~ YEAR。
 * 动态时长的 min_level 表示至少展开到哪一级，静态时长和时间戳的 min_level 表示最小保留单位。
 */
export enum TimeLevel {
    SECOND = 1,
    MINUTE = 2,
    HOUR = 3,
    DAY = 4,
    MONTH = 5,
    YEAR = 6,
}

/** formatTimeStamp 的显示选项。时间戳和基准时间均以秒为单位，不进行时区偏移。 */
export interface TimeStampOptions {
    /**
     * 日期是否使用当前语言的单位文本，默认 false。
     * false："2026/11/17"；true：简中为 "2026年11月17日"。
     * 仅影响日期部分，时分秒始终使用冒号分隔。
     */
    use_word?: boolean;
    /**
     * 是否把相邻自然日的日期替换为当前语言的“昨天/今天/明天”，默认 false。
     * 仅在显示范围包含月和日时生效；仅年、年月或日不替换。
     * 与 use_word 无关，以 now_sec 为基准，按 UTC 自然日比较。
     */
    nearby_date_word?: boolean;
    /** 最小保留单位，默认 SECOND。例：MINUTE 隐藏秒，DAY 只显示日期。限制在 SECOND ~ YEAR。 */
    min_level?: TimeLevel;
    /**
     * 最大显示单位，默认 YEAR。例：MONTH 隐藏年份，HOUR 只显示时间。
     * 限制在 SECOND ~ YEAR；若小于 min_level，则提高到 min_level。
     */
    max_level?: TimeLevel;
    /**
     * 判断“昨天/今天/明天”的当前基准 Unix 时间戳（秒），默认服务器当前时间，未初始化时取本机时间。
     * 可传入服务器当前秒数或固定测试时间；仅 nearby_date_word 开启时使用。
     */
    now_sec?: number;
}

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 86400;
const TIME_LANG_ID = {
    DAY: 390,
    HOUR: 152,
    MINUTE: 153,
    SECOND: 154,
    JOIN_UNIT: 391,
    DAY_CLOCK: 199,
    YESTERDAY: 392,
    TODAY: 393,
    TOMORROW: 394,
};
const DATE_WORD_LANG_IDS: Record<number, Record<number, number>> = {
    [TimeLevel.DAY]: { [TimeLevel.DAY]: 395 },
    [TimeLevel.MONTH]: { [TimeLevel.DAY]: 397, [TimeLevel.MONTH]: 396 },
    [TimeLevel.YEAR]: { [TimeLevel.DAY]: 400, [TimeLevel.MONTH]: 399, [TimeLevel.YEAR]: 398 },
};

@ccclass('Tools')
export class Tools {
    private static serverTimeSource: (() => ServerData | undefined) | null = null;

    /** 由全局数据初始化时注入，避免底层工具导入 GlobalData 后循环加载游戏组件。 */
    public static setServerTimeSource(source: () => ServerData | undefined): void {
        Tools.serverTimeSource = source;
    }

    /** 获取当前服务端 Unix 毫秒时间戳，尚未注入时钟时使用设备时间。 */
    public static getServerTimeMs(): number {
        return Tools.serverTimeSource?.()?.getServerTime() ?? Date.now();
    }

    /**
* 格式化数字，自动选择合适单位（K, M, B, T, Q），保留两位小数
* @param num 输入的数字
* @returns 格式化后的字符串（如 "1.50K", "2.50M", "3.45B"）
*/
    public static getNumberShow(num: number) {

        if (num === 0) return "0"; // 处理 0

        const units = ["", "K", "M", "B", "T", "Q"]; // 单位：千(K), 百万(M), 十亿(B), 万亿(T), 千亿(Q)
        const unitThreshold = 1000; // 单位阈值（每增加一级放大 1000 倍）

        let unitIndex = 0;
        let absNum = Math.abs(num);

        // 计算应该使用的单位
        while (absNum >= unitThreshold && unitIndex < units.length - 1) {
            absNum /= unitThreshold;
            unitIndex++;
        }

        // 保留 2 位小数，并去掉末尾的 ".00"
        let formattedNum = absNum.toFixed(2).replace(/\.?0+$/, "");
        if (formattedNum.endsWith(".")) {
            formattedNum = formattedNum.replace(".", ""); // 处理 "100." -> "100"
        }

        // 添加单位（负数保留符号）
        return (num < 0 ? "-" : "") + formattedNum + units[unitIndex];

    }
    /**数字化格式（1000=1,000） */
    public static formatNumberWithCommas(num: number): string {

        let result = '';
        let count = 0;
        if (isNaN(num)) {
            return ``
        }
        let str = num.toString();

        for (let i = str.length - 1; i >= 0; i--) {
            count++;
            result = str[i] + result;
            if (count % 3 === 0 && i !== 0) {
                result = ',' + result;
            }
        }

        return result;

        // return num.toLocaleString('en-US');
    }

    /**性能化插入数组元素 */
    public static insertArr(arr: Array<any>, item: any) {
        if (!arr) {
            arr = []
        }
        arr[arr.length] = item;
    }
    static async setSprite(targetSprite: Sprite, resName: string, atlasName: string = `UIRes/CommonUI`) {
        return new Promise((resolve, reject) => {

            AssetMgr.getRes(atlasName, SpriteAtlas).then(atlas => {
                const frame = atlas.getSpriteFrame(resName);
                targetSprite.spriteFrame = frame;
                resolve(targetSprite)
            })
        })
    }
    static async setSpriteTexture(targetSprite: Sprite, url: string, isLoadShow: boolean = true) {
        let isUseLoadShow = false;
        if (isLoadShow && targetSprite.node.active) {
            targetSprite.node.active = false;
            isUseLoadShow = true;
        }
        return new Promise((resolve, reject) => {

            AssetMgr.getRes(url, SpriteFrame).then(frame => {
                targetSprite.spriteFrame = frame;
                if (isUseLoadShow) {
                    targetSprite.node.active = true;
                }
                resolve(targetSprite)
            })
        })
    }
    static getPrefabName(path: string): string {
        // 处理空字符串或没有斜杠的情况
        if (!path || path.trim() === '') {
            return '';
        }

        // 移除末尾的斜杠（如果有）
        const trimmedPath = path.endsWith('/') ? path.slice(0, -1) : path;
        const parts = trimmedPath.split('/');

        return parts[parts.length - 1] || '';
    }

    /**
     * 去除资源路径的文件后缀
     * @param path 资源路径（如 "res/images/icon.png"）
     * @returns 去除后缀的路径（如 "res/images/icon"）
     */
    static removeFileExtension(path: string, replace = "/spriteFrame"): string {
        if (!path || path.trim() === '') {
            return '';
        }

        // 匹配常见的图片和资源文件后缀
        const extensionPattern = /\.(png|jpg|jpeg|gif|webp|bmp|svg|ico|tiff|psd|prefab|json|atlas|mp3|wav|ogg|mp4|avi|mov)$/i;

        // 如果路径匹配到后缀，则替换；否则直接返回原路径
        if (extensionPattern.test(path)) {
            return path.replace(extensionPattern, replace);
        }

        return path + replace;
    }
    /**格式化资源单图图标 */
    static formatIconResUrl(res_Path: string, res_name: string) {
        return `${res_Path}/${res_name}/spriteFrame`
    }
    static setCostFormat(own: number, need: number, enoughColor = GameColor.GAME_GREEN, notEnoughColor = GameColor.GAME_RED) {
        return [`${own}/${need}`, own >= need ? enoughColor : notEnoughColor]
    }
    /**把节点设置到最上层 */
    static setNodeTopLayer(node: Node) {
        if (node.parent) {
            node.setSiblingIndex(node.parent.children.length - 1);
        }
    }
    /**
 * 高性能的数字补零函数（避免不必要的类型转换）
 */
    static fastPadNumber(num: number, length: number = 2): string {
        const numStr = num.toString();
        const zerosNeeded = length - numStr.length;

        if (zerosNeeded <= 0) {
            return numStr;
        }

        return '0'.repeat(zerosNeeded) + numStr;
    }
    /**
 * 将数组转换为 Map
 * @param array 输入数组
 * @param keySelector 键选择函数
 * @returns 生成的 Map
 */
    static arrayToMap<T, K>(
        array: T[],
        keySelector: (item: T) => K
    ): Map<K, T> {
        return array.reduce((map, item) => {
            map.set(keySelector(item), item);
            return map;
        }, new Map<K, T>());
    }
    static mapArrInsert<T>(map: Map<number | string, T[]>, item: { key: number | string, value: T }) {
        var list = map.get(item.key)
        if (!list) {
            map.set(item.key, [])
            list = map.get(item.key)
        }
        Tools.insertArr(list, item.value)

    }
    /**
     * array：要操作的数组
     * indicesToDelete:要删除的下标元素
     */
    static removeItemByIndexs(array: Array<any>, indicesToDelete: number[]) {


        // 创建要删除索引的 Set 用于快速查找
        const indicesSet = new Set(indicesToDelete);

        const newArray = array.filter((_, index) => !indicesSet.has(index));
        return newArray;
    }
    /**交换数组元素位置 */
    static swapElements<T>(array: T[], index1: number, index2: number): void {
        if (index1 < 0 || index1 >= array.length ||
            index2 < 0 || index2 >= array.length) {
            return; // 索引越界检查
        }

        const temp = array[index1];
        array[index1] = array[index2];
        array[index2] = temp;
    }


    /**
    * 获取UI节点的世界坐标（考虑锚点）
    * @param node UI节点
    */
    public static getUIWorldPosition(node: Node, worldPos: Vec3): Vec2 {
        if (!node) return v2(0, 0);
        return node.getComponent(UITransform)?.convertToWorldSpaceAR(worldPos).toVec2();
    }

    /**
     * 将世界坐标转换为屏幕坐标
     * @param worldPos 世界坐标
     */
    public static worldToScreenPosition(worldPos: Vec2): Vec2 {
        const screenPos = v2();
        // 将世界坐标转换为屏幕坐标
        // 注意：Cocos Creator 2.x 中需要手动计算
        const canvas = view.getCanvasSize();
        const designResolution = view.getDesignResolutionSize();

        // 计算比例
        const scaleX = canvas.width / designResolution.width;
        const scaleY = canvas.height / designResolution.height;

        screenPos.x = (worldPos.x + designResolution.width / 2) * scaleX;
        screenPos.y = (worldPos.y + designResolution.height / 2) * scaleY;

        return screenPos;
    }


    private static scheduledCallbacks: Map<Node, () => void> = new Map();





    /**
     * 停止指定节点的所有自定义动画
     */
    public static stopCustomAnimation(component: Component, node: Node): void {
        const callback = this.scheduledCallbacks.get(node);
        if (callback) {
            component.unschedule(callback);
            this.scheduledCallbacks.delete(node);
        }
    }

    /**
     * 停止所有自定义动画
     */
    public static stopAllCustomAnimations(component: Component): void {
        this.scheduledCallbacks.forEach((callback, node) => {
            component.unschedule(callback);
        });
        this.scheduledCallbacks.clear();
    }
    /**坐标索引字符串格式化 */
    public static formatPosKey(x: number, y: number) {
        return `${x},${y}`;
    }
    /**根据数组权重获取随机数组元素 */
    public static getRandomForWeight<T extends { weight: number }>(arr: T[]): T {
        if (!arr || arr.length === 0) {
            return null;
        }
        if (arr.length === 1) {
            return arr[0];
        }

        let total = 0;
        for (let i = 0; i < arr.length; i++) {
            total += arr[i].weight;
        }

        // 权重全部无效时，退化为等概率随机
        if (total <= 0) {
            return arr[Math.floor(Math.random() * arr.length)];
        }

        let rand = Math.random() * total;
        for (let i = 0; i < arr.length; i++) {
            rand -= arr[i].weight;
            if (rand < 0) {
                return arr[i];
            }
        }

        // 浮点误差兜底：返回最后一个有效权重的元素
        for (let i = arr.length - 1; i >= 0; i--) {
            if (arr[i].weight > 0) {
                return arr[i];
            }
        }
        return arr[arr.length - 1];
    }
    /**
     * 获取一个随机范围数据
     * @param min 最小值
     * @param max 最大值
     * @param isFloat 是否返回浮点数，默认 false 返回整数
     * @returns 整数时为闭区间 [min, max]，浮点数时为 [min, max)
     */
    public static getRandomRange(min: number, max: number, isFloat: boolean = false): number {
        if (min > max) {
            const temp = min;
            min = max;
            max = temp;
        }
        if (isFloat) {
            return min + Math.random() * (max - min);
        }
        return Math.floor(min + Math.random() * (max - min + 1));
    }
    /**
     * 数组乱序（Fisher-Yates 洗牌），不修改原数组
     * @param arr 原数组
     * @param out 可选的目标数组（复用已有数组可避免频繁 GC），会先清空
     * @returns 乱序后的新数组；out 传入时返回 out 本身
     */
    public static shuffle<T>(arr: T[], out?: T[]): T[] {
        const result = out || [];
        result.length = 0;
        if (!arr || arr.length === 0) {
            return result;
        }

        for (let i = 0; i < arr.length; i++) {
            result[i] = arr[i];
        }

        // 从后往前，把当前元素与前面随机位置的元素交换
        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const temp = result[i];
            result[i] = result[j];
            result[j] = temp;
        }

        return result;
    }

    /**
     * 取类的稳定名称。
     * 发布版本压缩后 cls.name 会被改成 a/b/t 之类的短名，两个类可能重名，不能当 key 用。
     * js.getClassName 读的是 @ccclass('Xxx') 里写死的字符串，各版本一致。
     */
    public static getClsName(cls: Function): string {
        return js.getClassName(cls);
    }

    /**
     * 克隆对象（深拷贝）
     * 支持：基本类型、普通对象、数组、Map、Set、Date、TypedArray/ArrayBuffer
     * 处理循环引用与共享引用（同一个源对象在结果里仍然指向同一个副本）
     * 注意：只用于纯数据，Node/Component/Asset 等引擎对象请用 instantiate
     * @param obj 源对象，如 BattleTeamData
     * @returns 结构完全独立的新对象
     */
    public static cloneObj<T>(obj: T): T {
        return Tools.cloneDeepImpl(obj as any, new Map()) as T;
    }

    private static cloneDeepImpl(obj: any, memo: Map<any, any>): any {
        if (obj === null || typeof obj !== 'object') {
            return obj;
        }

        // 已经克隆过（循环引用 / 共享引用）
        if (memo.has(obj)) {
            return memo.get(obj);
        }

        // 数组
        if (Array.isArray(obj)) {
            const newArr: any[] = new Array(obj.length);
            memo.set(obj, newArr);
            for (let i = 0; i < obj.length; i++) {
                newArr[i] = Tools.cloneDeepImpl(obj[i], memo);
            }
            return newArr;
        }

        // Date
        if (obj instanceof Date) {
            const newDate = new Date(obj.getTime());
            memo.set(obj, newDate);
            return newDate;
        }

        // Map（键和值都深拷贝，和 JSON 方案不同，这里不会丢数据）
        if (obj instanceof Map) {
            const newMap = new Map();
            memo.set(obj, newMap);
            obj.forEach((value: any, key: any) => {
                newMap.set(Tools.cloneDeepImpl(key, memo), Tools.cloneDeepImpl(value, memo));
            });
            return newMap;
        }

        // Set
        if (obj instanceof Set) {
            const newSet = new Set();
            memo.set(obj, newSet);
            obj.forEach((value: any) => {
                newSet.add(Tools.cloneDeepImpl(value, memo));
            });
            return newSet;
        }

        // TypedArray / DataView / ArrayBuffer：直接走原生 copy，否则只复制属性会得到不可用的对象
        if (ArrayBuffer.isView(obj)) {
            const newView = (obj as any).slice
                ? (obj as any).slice()
                : new (obj.constructor as any)(obj.buffer.slice(0));
            memo.set(obj, newView);
            return newView;
        }
        if (obj instanceof ArrayBuffer) {
            const newBuf = obj.slice(0);
            memo.set(obj, newBuf);
            return newBuf;
        }

        // 普通对象 / 类实例：保留原型，只复制自身可枚举属性
        const result = Object.create(Object.getPrototypeOf(obj));
        memo.set(obj, result);
        const keys = Object.keys(obj);
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            result[key] = Tools.cloneDeepImpl(obj[key], memo);
        }
        return result;
    }

    /**
     * 常用倒计时入口，固定返回 HH:MM:SS，适合建造、招募、研究等每秒刷新的倒计时。
     * 小数秒向上取整，负数按 0 处理；超过一天继续累计小时，小时至少两位。
     * 需要自动显示天数时使用 formatTimeDiffDynamic。
     * @param seconds 剩余秒数。毫秒数据需由调用方先除以 1000。
     * @returns 冒号分隔的小时、分钟、秒文本，不带单位文字。
     * @example
     * Tools.formatTime(0);     // "00:00:00"
     * Tools.formatTime(0.1);   // "00:00:01"
     * Tools.formatTime(59.1);  // "00:01:00"
     * Tools.formatTime(90061); // "25:01:01"
     */
    public static formatTime(seconds: number): string {
        return Tools.formatTimeDiffDynamic(seconds, TimeLevel.HOUR, TimeLevel.HOUR);
    }

    /**
     * 动态时长：按秒跳动，达到进位条件时自动增加分钟、小时或天。
     * 小数秒向上取整，负数按 0 处理，确保不足一秒时仍显示最后一秒。
     * 输出始终保留秒；只有纯秒模式不补零，带天模式使用当前语言拼接。
     * @param time_diff 时长（秒），可用于剩余时间或已用时间。
     * @param min_level 至少从哪一级开始显示，默认 HOUR，即至少 HH:MM:SS；SECOND 可只显示 "5"。
     * @param max_level 允许进位的最大单位，默认 DAY；设为 HOUR 时超过一天累计小时。
     * 两个层级均限制在 SECOND ~ DAY；若 max_level 小于 min_level，则提高到 min_level。
     * @returns 根据实际进位层级返回秒、MM:SS、HH:MM:SS 或带天数的文本。
     * @example 以下带单位示例为简中，英文的天数前缀为 "1d "。
     * Tools.formatTimeDiffDynamic(5, TimeLevel.SECOND);                  // "5"
     * Tools.formatTimeDiffDynamic(5, TimeLevel.MINUTE);                  // "00:05"
     * Tools.formatTimeDiffDynamic(5);                                    // "00:00:05"
     * Tools.formatTimeDiffDynamic(90061);                                // "1天01:01:01"
     * Tools.formatTimeDiffDynamic(90061, TimeLevel.HOUR, TimeLevel.HOUR); // "25:01:01"
     */
    public static formatTimeDiffDynamic(time_diff: number, min_level: TimeLevel = TimeLevel.HOUR, max_level: TimeLevel = TimeLevel.DAY): string {
        min_level = Math.max(TimeLevel.SECOND, Math.min(TimeLevel.DAY, min_level));
        max_level = Math.max(min_level, Math.min(TimeLevel.DAY, max_level));
        let sec = Math.max(0, Math.ceil(time_diff));
        let min = 0;
        let hour = 0;
        let day = 0;
        let level = min_level;
        // min_level 保证显示层级，max_level 限制进位；到达上限后，累计值保留在该单位中。
        if (min_level >= TimeLevel.MINUTE || (sec >= SECONDS_PER_MINUTE && max_level >= TimeLevel.MINUTE)) {
            min = Math.floor(sec / SECONDS_PER_MINUTE);
            sec %= SECONDS_PER_MINUTE;
            level = TimeLevel.MINUTE;
        }
        if (min_level >= TimeLevel.HOUR || (min >= 60 && max_level >= TimeLevel.HOUR)) {
            hour = Math.floor(min / 60);
            min %= 60;
            level = TimeLevel.HOUR;
        }
        if (min_level >= TimeLevel.DAY || (hour >= 24 && max_level >= TimeLevel.DAY)) {
            day = Math.floor(hour / 24);
            hour %= 24;
            level = TimeLevel.DAY;
        }
        if (level === TimeLevel.SECOND) return String(sec);
        const minute_clock = `${Tools.fastPadNumber(min)}:${Tools.fastPadNumber(sec)}`;
        if (level === TimeLevel.MINUTE) return minute_clock;
        const hour_clock = `${Tools.fastPadNumber(hour)}:${minute_clock}`;
        if (level === TimeLevel.HOUR) return hour_clock;
        return lang(TIME_LANG_ID.DAY_CLOCK, { day, time: hour_clock });
    }

    /**
     * 静态时长：适合总耗时、Buff 持续时间等说明，按“天、小时、分钟、秒”降序显示。
     * 小数秒向下取整，负数按 0 处理，所有值为 0 的单位都会省略。
     * 单位文字及片段间隔使用当前语言，例如简中 "1天5秒"、英文 "1d 5s"。
     * @param time_diff 时长（秒）。
     * @param min_level 最小保留单位，更小单位的尾数舍弃；不传时取常规拆分后最小的非零单位。
     * @param max_level 最大显示单位，更大单位的时长归并到这一层；不传时取最大的非零单位。
     * 两个层级均限制在 SECOND ~ DAY；若 min_level 大于 max_level，则降低到 max_level。
     * @returns 非零单位拼接的文本；若没有可显示的非零单位，返回最小保留单位的 0 值。
     * @example 以下示例为简中。
     * Tools.formatTimeDiffStatic(86405.9);                              // "1天5秒"
     * Tools.formatTimeDiffStatic(3600);                                 // "1小时"
     * Tools.formatTimeDiffStatic(0);                                    // "0秒"
     * Tools.formatTimeDiffStatic(30, TimeLevel.MINUTE, TimeLevel.HOUR);  // "0分钟"
     * Tools.formatTimeDiffStatic(3600, undefined, TimeLevel.MINUTE);     // "60分钟"
     * Tools.formatTimeDiffStatic(3665, TimeLevel.HOUR, TimeLevel.HOUR);  // "1小时"，舍去分钟和秒
     */
    public static formatTimeDiffStatic(time_diff: number, min_level?: TimeLevel, max_level?: TimeLevel): string {
        const total = Math.max(0, Math.floor(time_diff));
        // 先按常规进位拆分，用非零单位推导调用方省略的显示边界。
        let sec = total % SECONDS_PER_MINUTE;
        let min = Math.floor(total / SECONDS_PER_MINUTE) % 60;
        let hour = Math.floor(total / SECONDS_PER_HOUR) % 24;
        let day = Math.floor(total / SECONDS_PER_DAY);
        const resolved_max = max_level === undefined
            ? (day > 0 ? TimeLevel.DAY : (hour > 0 ? TimeLevel.HOUR : (min > 0 ? TimeLevel.MINUTE : TimeLevel.SECOND)))
            : Math.max(TimeLevel.SECOND, Math.min(TimeLevel.DAY, max_level));
        let resolved_min = min_level === undefined
            ? (sec > 0 ? TimeLevel.SECOND : (min > 0 ? TimeLevel.MINUTE : (hour > 0 ? TimeLevel.HOUR : (day > 0 ? TimeLevel.DAY : TimeLevel.SECOND))))
            : Math.max(TimeLevel.SECOND, Math.min(TimeLevel.DAY, min_level));
        if (resolved_min > resolved_max) resolved_min = resolved_max;

        // 再从总秒数按最终边界归并，避免限制最大单位时丢失天数或小时数。
        sec = total;
        min = 0;
        hour = 0;
        day = 0;
        if (resolved_min >= TimeLevel.MINUTE || (sec >= SECONDS_PER_MINUTE && resolved_max >= TimeLevel.MINUTE)) {
            min = Math.floor(sec / SECONDS_PER_MINUTE);
            sec %= SECONDS_PER_MINUTE;
        }
        if (resolved_min >= TimeLevel.HOUR || (min >= 60 && resolved_max >= TimeLevel.HOUR)) {
            hour = Math.floor(min / 60);
            min %= 60;
        }
        if (resolved_min >= TimeLevel.DAY || (hour >= 24 && resolved_max >= TimeLevel.DAY)) {
            day = Math.floor(hour / 24);
            hour %= 24;
        }
        // 只收集范围内的非零单位；范围以下的尾数不参与输出。
        const values = [0, sec, min, hour, day];
        const unit_lang_ids = [0, TIME_LANG_ID.SECOND, TIME_LANG_ID.MINUTE, TIME_LANG_ID.HOUR, TIME_LANG_ID.DAY];
        const parts: string[] = [];
        for (let level = resolved_max; level >= resolved_min; level--) {
            if (values[level] > 0) parts.push(lang(unit_lang_ids[level], { n: values[level] }));
        }
        if (parts.length === 0) return lang(unit_lang_ids[resolved_min], { n: 0 });
        let result = parts[0];
        for (let i = 1; i < parts.length; i++) {
            result = lang(TIME_LANG_ID.JOIN_UNIT, { a: result, b: parts[i] });
        }
        return result;
    }

    /**
     * 简短时长：只显示最大的非零单位，适合概览，或填入“{time}前/后结束”等文案。
     * 小数秒向下取整，负数按 0 处理；按 60 秒、60 分钟、24 小时逐级选择单位。
     * @param time_diff 时长（秒）。
     * @returns 当前语言的单个单位文本；零时长返回 "0秒"（英文为 "0s"）。
     * @example 以下示例为简中。
     * Tools.formatTimeDiffShort(59);    // "59秒"
     * Tools.formatTimeDiffShort(65);    // "1分钟"
     * Tools.formatTimeDiffShort(3665);  // "1小时"
     * Tools.formatTimeDiffShort(90061); // "1天"
     */
    public static formatTimeDiffShort(time_diff: number): string {
        const total = Math.max(0, Math.floor(time_diff));
        if (total < SECONDS_PER_MINUTE) return lang(TIME_LANG_ID.SECOND, { n: total });
        if (total < SECONDS_PER_HOUR) return lang(TIME_LANG_ID.MINUTE, { n: Math.floor(total / SECONDS_PER_MINUTE) });
        if (total < SECONDS_PER_DAY) return lang(TIME_LANG_ID.HOUR, { n: Math.floor(total / SECONDS_PER_HOUR) });
        return lang(TIME_LANG_ID.DAY, { n: Math.floor(total / SECONDS_PER_DAY) });
    }

    /**
     * 获取目标时区中，指定时间戳所在自然日的 00:00:00 对应的 Unix 秒级时间戳。
     * 适合判断是否跨天或取得当天起点；返回值仍是 Unix 时间戳，可直接比较或相减。
     * @param timestamp_sec 要查询的 Unix 时间戳（秒），默认取当前秒数；Date.now() 需先除以 1000。
     * @param timezone_offset_sec 相对 UTC 的固定秒偏移，默认本机当前偏移；UTC+8 传 8 * 3600。
     * @returns 当天零点对应的 Unix 秒数，支持 1970 年之前的负时间戳。
     * @example
     * Tools.getDayZeroTime();              // 本机当前时区的今天零点
     * Tools.getDayZeroTime(0, 0);          // 0，即 UTC 的 1970/1/1 00:00:00
     * Tools.getDayZeroTime(0, 8 * 3600);   // -28800，即 UTC+8 的 1970/1/1 00:00:00
     * Tools.getDayZeroTime(-1, 0);         // -86400，即 UTC 的 1969/12/31 00:00:00
     */
    public static getDayZeroTime(timestamp_sec?: number, timezone_offset_sec?: number): number {
        const tz_offset = timezone_offset_sec ?? (-new Date().getTimezoneOffset() * 60);
        const ts = timestamp_sec ?? Math.floor(Date.now() / 1000);
        const shifted = ts + tz_offset;
        // 把余数规范到 [0, 一天秒数)，使负时间戳也能正确回退到所在日的零点。
        return shifted - (((shifted % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY) - tz_offset;
    }

    /**
     * 日期时间点：将 Unix 秒级时间戳四舍五入到整秒，直接读取 UTC 日期字段，不进行时区偏移。
     * 默认显示完整年月日时分秒，例如 "2026/11/17 02:30:05"。
     * 日期数字不补零，时分秒补两位；日期和时间都有时用一个空格连接。
     * @param time_stamp Unix 时间戳（秒），如 Date.now() / 1000。
     * @param options 日期样式、最小/最大单位及相对日期基准，详见 TimeStampOptions。
     * 不传时使用 SECOND ~ YEAR 范围、斜杠日期，并关闭相对日期替换。
     * @returns 指定范围内的日期、时间或两者拼接；带单位日期和相对日期使用当前语言。
     * @example 以下示例为简中；Date.UTC 的月份从 0 开始，10 表示 11 月。
     * const ts_sec = Date.UTC(2026, 10, 17, 2, 30, 5) / 1000;
     * Tools.formatTimeStamp(ts_sec); // "2026/11/17 02:30:05"
     * Tools.formatTimeStamp(ts_sec, {
     *     min_level: TimeLevel.MINUTE, max_level: TimeLevel.HOUR,
     * }); // "02:30"，仅时分
     * Tools.formatTimeStamp(ts_sec, {
     *     min_level: TimeLevel.DAY, max_level: TimeLevel.MONTH,
     * }); // "11/17"，仅月日
     * Tools.formatTimeStamp(ts_sec, {
     *     min_level: TimeLevel.DAY, use_word: true,
     * }); // "2026年11月17日"，仅文字日期
     * Tools.formatTimeStamp(ts_sec, {
     *     nearby_date_word: true, now_sec: ts_sec,
     * }); // "今天 02:30:05"，与基准时间在同一个自然日
     */
    public static formatTimeStamp(time_stamp: number, options?: TimeStampOptions): string {
        const min_level = Math.max(TimeLevel.SECOND, Math.min(TimeLevel.YEAR, options?.min_level ?? TimeLevel.SECOND));
        const max_level = Math.max(min_level, Math.min(TimeLevel.YEAR, options?.max_level ?? TimeLevel.YEAR));
        const serverData = Tools.serverTimeSource?.();
        const rounded_time_stamp = Math.round(time_stamp);
        // 直接读取 UTC 字段，避免引入服务器或设备的时区偏移。
        const date = new Date(rounded_time_stamp * 1000);

        const year = date.getUTCFullYear();
        const month = date.getUTCMonth() + 1;
        const day = date.getUTCDate();
        const hour = date.getUTCHours();
        const min = date.getUTCMinutes();
        const sec = date.getUTCSeconds();
        const values = [0, sec, min, hour, day, month, year];
        let time_str = '';
        // 显示范围与 SECOND ~ HOUR 的交集组成时间段；范围最小为 DAY 时不显示时间。
        if (min_level <= TimeLevel.HOUR) {
            const time_max = Math.min(max_level, TimeLevel.HOUR);
            const time_parts: string[] = [];
            for (let level = time_max; level >= min_level; level--) {
                time_parts.push(Tools.fastPadNumber(values[level], 2));
            }
            time_str = time_parts.join(':');
        }

        let date_str = '';
        if (max_level >= TimeLevel.DAY) {
            const date_min = Math.max(min_level, TimeLevel.DAY);
            const date_max = max_level;
            // 相对日期与显示字段统一按 UTC 自然日比较。
            if (options?.nearby_date_word && date_min === TimeLevel.DAY && date_max >= TimeLevel.MONTH) {
                const now_sec = options.now_sec ?? Math.floor((serverData?.getServerTime() ?? Date.now()) / 1000);
                const day_diff = Math.round((Tools.getDayZeroTime(rounded_time_stamp, 0) - Tools.getDayZeroTime(now_sec, 0)) / SECONDS_PER_DAY);
                if (day_diff === -1) date_str = lang(TIME_LANG_ID.YESTERDAY);
                else if (day_diff === 0) date_str = lang(TIME_LANG_ID.TODAY);
                else if (day_diff === 1) date_str = lang(TIME_LANG_ID.TOMORROW);
            }
            if (!date_str) {
                if (options?.use_word === true) {
                    date_str = lang(DATE_WORD_LANG_IDS[date_max][date_min], { year, month, day });
                } else {
                    const date_parts: string[] = [];
                    for (let level = date_max; level >= date_min; level--) {
                        date_parts.push(String(values[level]));
                    }
                    date_str = date_parts.join('/');
                }
            }
        }
        return date_str && time_str ? `${date_str} ${time_str}` : (date_str || time_str);
    }
}


type ComponentConstructor<T> = new (...args: any[]) => T;

export function safeGetComponent<T extends Component>(node: Node, type: ComponentConstructor<T>): T {
    const existing = node.getComponent(type);
    if (existing) return existing;
    return node.addComponent(type);
}



