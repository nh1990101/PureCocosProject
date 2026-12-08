import { _decorator } from 'cc';
import { EDITOR_NOT_IN_PREVIEW } from 'cc/env';
import { TimeLevel, Tools } from '../../Common/Tools';
import { BaseLabel } from './BaseLabel';

const { ccclass, executeInEditMode } = _decorator;

export type CountdownFormatMode = 'time' | 'dynamic' | 'short';

export interface CountdownOptions {
    /** 默认 time；dynamic 可显示天数，short 只显示最大非零单位。 */
    mode?: CountdownFormatMode;
    /** dynamic 模式最小展开单位，默认 HOUR。 */
    min_level?: TimeLevel;
    /** dynamic 模式最大进位单位，默认 DAY。 */
    max_level?: TimeLevel;
    /** 外层多语言文案 ID，不传时只显示时间。 */
    lang_id?: number;
    /** 外层文案中的时间占位符，默认 time。 */
    lang_arg_key?: string;
    /** 自定义毫秒时钟，优先用于对齐截止时间所属的时间源。 */
    get_now_ms?: () => number;
    /** 使用已同步的服务端毫秒时钟。 */
    use_server_time?: boolean;
    /** 开始时间之前维持起算时的显示值，单位为毫秒。 */
    start_at_ms?: number;
    /** 限制展示的最大剩余时长，单位为毫秒。 */
    duration_ms?: number;
    /** 展示秒数变化时调用，包含首次渲染与归零。 */
    on_tick?: (shown_seconds: number) => void;
    /** 每次刷新时传入未取整的剩余秒，供进度条使用。 */
    on_update?: (remaining_seconds: number) => void;
    /** 从正数走到到期时调用一次，初始已到期不会调用。 */
    on_finish?: () => void;
}

@ccclass('CountdownLabel')
@executeInEditMode
export class CountdownLabel extends BaseLabel {
    private end_at_ms = 0;
    private active_countdown = false;
    private last_shown_sec = -1;
    private current_options: CountdownOptions = {};

    /** 按给定时钟将剩余秒数转换为截止时间。 */
    public startCountdown(leftSeconds: number, options?: CountdownOptions): void {
        const countdownOptions = options ?? {};
        const nowMs = this.getNowMs(countdownOptions);
        this.startWithDeadline(nowMs + leftSeconds * 1000, nowMs, countdownOptions);
    }

    /** 直接从绝对截止时间续跑，可用于重连后恢复。 */
    public startUntil(endTimeMs: number, options?: CountdownOptions): void {
        const countdownOptions = options ?? {};
        this.startWithDeadline(endTimeMs, this.getNowMs(countdownOptions), countdownOptions);
    }

    public stopCountdown(): void {
        this.active_countdown = false;
        this.end_at_ms = 0;
        this.last_shown_sec = -1;
        this.current_options = {};
    }

    /** 展示值可受总时长限制，到期回调始终以实际截止时间为准。 */
    public refreshDisplay(): void {
        if (EDITOR_NOT_IN_PREVIEW || !this.active_countdown) {
            return;
        }
        const options = this.current_options;
        const remaining = this.calcRemainingMs(this.getNowMs(options), options);
        const leftSeconds = remaining.display_remaining_ms / 1000;
        const expired = remaining.raw_remaining_ms <= 0;
        const shownSeconds = options.mode === 'short' ? Math.floor(leftSeconds) : Math.ceil(leftSeconds);
        const changed = shownSeconds !== this.last_shown_sec;
        this.last_shown_sec = shownSeconds;
        if (expired) {
            // 回调可直接启动下一轮，旧轮不能再清理新轮的状态。
            this.stopCountdown();
        }
        if (changed) {
            this.setCountdownText(shownSeconds, options);
        }
        options.on_update?.(leftSeconds);
        if (changed) {
            options.on_tick?.(shownSeconds);
        }
        if (expired) {
            options.on_finish?.();
        }
    }

    /** 起算、刷新和到期判定使用同一时间源。 */
    private getNowMs(options: CountdownOptions): number {
        if (options.get_now_ms) {
            return options.get_now_ms();
        }
        if (options.use_server_time) {
            return Tools.getServerTimeMs?.() ?? Date.now();
        }
        return Date.now();
    }

    /** 心跳时钟略早于起点时仍展示完整时长，进度条与文本使用同一上限。 */
    private calcRemainingMs(nowMs: number, options: CountdownOptions): { raw_remaining_ms: number; display_remaining_ms: number } {
        const rawRemainingMs = Math.max(0, this.end_at_ms - nowMs);
        if (rawRemainingMs <= 0) {
            return { raw_remaining_ms: 0, display_remaining_ms: 0 };
        }
        let displayRemainingMs = rawRemainingMs;
        const startAtMs = options.start_at_ms;
        if (Number.isFinite(startAtMs) && startAtMs > 0 && nowMs < startAtMs) {
            displayRemainingMs = this.end_at_ms - startAtMs;
        }
        const durationMs = options.duration_ms;
        if (Number.isFinite(durationMs) && durationMs > 0) {
            displayRemainingMs = Math.min(displayRemainingMs, durationMs);
        }
        return { raw_remaining_ms: rawRemainingMs, display_remaining_ms: Math.max(0, displayRemainingMs) };
    }

    public setText(content: string | number, args?: Record<string, string | number>): void {
        this.stopCountdown();
        super.setText(content, args);
    }

    public onEnable(): void {
        super.onEnable();
        this.refreshDisplay();
    }

    public onDisable(): void {
        super.onDisable();
    }

    protected update(_dt: number): void {
        this.refreshDisplay();
    }

    private startWithDeadline(end_at_ms: number, now_ms: number, options: CountdownOptions = {}): void {
        if (!Number.isFinite(end_at_ms) || end_at_ms <= now_ms) {
            this.finishImmediately(options);
            return;
        }
        this.end_at_ms = end_at_ms;
        this.active_countdown = true;
        this.last_shown_sec = -1;
        this.current_options = options;
        this.refreshDisplay();
    }

    private finishImmediately(options: CountdownOptions = {}): void {
        this.stopCountdown();
        if (EDITOR_NOT_IN_PREVIEW) {
            return;
        }
        this.setCountdownText(0, options);
        options.on_update?.(0);
        options.on_tick?.(0);
    }

    private setCountdownText(shown_sec: number, options: CountdownOptions): void {
        let time_text: string;
        switch (options.mode ?? 'time') {
            case 'dynamic':
                time_text = Tools.formatTimeDiffDynamic(shown_sec,
                    options.min_level ?? TimeLevel.HOUR, options.max_level ?? TimeLevel.DAY);
                break;
            case 'short':
                time_text = Tools.formatTimeDiffShort(shown_sec);
                break;
            default:
                time_text = Tools.formatTime(shown_sec);
        }
        if (options.lang_id != null && options.lang_id > 0) {
            super.setText(options.lang_id, { [options.lang_arg_key ?? 'time']: time_text });
        } else {
            super.setText(time_text);
        }
    }
}
