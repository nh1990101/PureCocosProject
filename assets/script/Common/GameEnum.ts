import type Long from 'long';

export type NUMBER_VALUE = number | Long | string | null;

/** 框架级通用事件名，业务模块可在此扩展或自行维护业务事件枚举。 */
export enum GameEvent {
    /** 背景音乐音量变更，参数为归一化音量（0 ~ 1）。 */
    MUSIC_VOLUME_CHANGE = 'MUSIC_VOLUME_CHANGE',
    /** 音效音量变更，参数为归一化音量（0 ~ 1）。 */
    SOUND_VOLUME_CHANGE = 'SOUND_VOLUME_CHANGE',
    /** 网络连接事件。 */
    Connect = 'Connect',
}

/** 全局参数表（ParamData）键名枚举模板，按业务需要补充。 */
export enum ParamDefined {
}

/** 全局参数表解析值类型。 */
export enum ParamValueType {
    INT,
    FLOAT,
    STRING,
}

/** 通用确认弹窗按钮模式。 */
export enum CHECK_TYPE {
    /** 只有确认按钮 */
    CONFIRM,
    /** 有取消有确认 */
    CHECK,
}

/** 音频配置 ID（对应 SoundData.id / group_id）。 */
export enum SOUND {
    /** 通用界面点击音效 */
    UI_CLICK = 103001001,
}
