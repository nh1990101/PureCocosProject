export class ServerData {
    /** 服务器与本机时间的差值，单位：毫秒。 */
    private _timeOffset = 0;
    /** 相对 UTC 的固定秒偏移，东区为正；同步前使用本机时区。 */
    private _timezoneOffsetSeconds = -new Date().getTimezoneOffset() * 60;

    public initData() {
        this._timeOffset = 0;
        this._timezoneOffsetSeconds = -new Date().getTimezoneOffset() * 60;
    }

    /** 获取当前服务器 Unix 时间戳（毫秒），不叠加时区偏移。 */
    public getServerTime(): number {
        return Date.now() + this._timeOffset;
    }

    /** 当前服务器时间点的副本；Date 的本地 getter 仍使用设备时区。 */
    public getDate(): Date {
        return new Date(this.getServerTime());
    }

    /** 服务器时区相对 UTC 的秒偏移，可传给 Tools.getDayZeroTime。 */
    public getTimezoneOffsetSeconds(): number {
        return this._timezoneOffsetSeconds;
    }

    /**
     * 同步服务器时间，之后按本机经过的时间持续推进。
     * @param timer 服务器 Unix 时间戳（秒），心跳字符串需先用 Number 转换。
     * @param utc 固定时区：数值为相对 UTC 的小时偏移，如 8、-5、5.5；
     * 字符串支持 UTC、GMT、Z、UTC+8、GMT-05:00、+08:00、-0530。
     * 不传时保留当前时区，适用于不携带时区的心跳校准。
     * 不支持 IANA 地区名称（如 Asia/Shanghai），也不自动切换夏令时。
     * @example serverData.setSeverTimer(Number(heartbeat.serverTime), 'UTC+8');
     */
    public setSeverTimer(timer: number, utc?: number | string): void {
        const serverTime = new Date(timer * 1000).getTime();
        if (!Number.isFinite(timer) || !Number.isFinite(serverTime)) {
            throw new RangeError('服务器时间必须是有效的 Unix 秒级时间戳');
        }
        const timezoneOffset = utc === undefined ? this._timezoneOffsetSeconds : this.parseTimezoneOffset(utc);
        this._timeOffset = serverTime - Date.now();
        this._timezoneOffsetSeconds = timezoneOffset;
    }

    private parseTimezoneOffset(utc: number | string): number {
        let minutes = NaN;
        if (typeof utc === 'number') {
            minutes = utc * 60;
        } else if (typeof utc === 'string') {
            const value = utc.trim().toUpperCase();
            if (value === 'UTC' || value === 'GMT' || value === 'Z') return 0;
            const match = /^(?:UTC|GMT)?([+-]?)(\d{1,2})(?::?(\d{2}))?$/.exec(value);
            if (!match || Number(match[3] ?? 0) >= 60) {
                throw new RangeError('时区格式无效，请使用小时偏移或 UTC+8、+05:30 等固定偏移');
            }
            minutes = (Number(match[2]) * 60 + Number(match[3] ?? 0)) * (match[1] === '-' ? -1 : 1);
        }
        if (!Number.isInteger(minutes) || minutes < -12 * 60 || minutes > 14 * 60) {
            throw new RangeError('时区偏移必须介于 UTC-12:00 和 UTC+14:00 之间，且精确到分钟');
        }
        return minutes * 60;
    }
}


