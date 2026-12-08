import { _decorator } from 'cc';
import { ProtoNetworkMgr } from './ProtoNetworkMgr';
import { ProtoConfig } from './ProtoConfig';
import { BaseMgr } from '../Common/BaseMgr';
import { GlobalData } from '../Common/GlobalData';
import { ProtoServerMessageType } from './ProtoMessageType';
import type { ProtoRequestType } from './ProtoMessageType';
import type { pbType } from './proto/ProtoTypes';
import { UIMananger } from '../Component/UIMananger';

const { ccclass } = _decorator;

/** 游戏 WebSocket 连接入口。业务登录由上层模块获取地址或票据后建立连接。 */
@ccclass('GameWebSocket')
export class GameWebSocket extends BaseMgr {
    private network = ProtoNetworkMgr.instance;
    private lastUrl = '';
    private eventsInitialized = false;

    public initEvent(): void {
        if (this.eventsInitialized) return;
        super.initEvent();
        this.eventsInitialized = true;
        this.addEvent(ProtoNetworkMgr.EventType.CONNECTED, this.onConnected, this);
        this.addEvent(ProtoNetworkMgr.EventType.DISCONNECTED, this.onDisconnected, this);
        this.addEvent(ProtoNetworkMgr.EventType.RECONNECTING, this.onReconnecting, this);
        this.addEvent(ProtoNetworkMgr.EventType.ERROR, this.onError, this);
        this.addEvent(ProtoNetworkMgr.EventType.RESULT_ERROR, this.onError, this);
        this.addEvent(ProtoServerMessageType.ResClientHeartbeat, this.onHeartbeat, this);
    }

    /** address 应原样使用 /api/server/list 中选中区服的 address。 */
    public async initNetwork(address?: string): Promise<void> {
        this.eventRegistor();
        const config = ProtoConfig.getConfig('dev');
        const url = address || config.serverUrl;
        if (!/^wss?:\/\//i.test(url)) {
            throw new Error('区服 address 必须是完整的 ws:// 或 wss:// 地址');
        }
        // 断线后须重新向登录服领取票据，不能自动重连后重放旧登录或业务包。
        this.network.setReconnectConfig(0, config.reconnectDelay);
        this.network.setHeartbeatConfig(config.heartbeatInterval);
        if (this.network.isOnline() && this.lastUrl !== url) this.network.disconnect();
        this.lastUrl = url;
        if (!await this.network.connect(url)) {
            throw new Error(`连接服务器失败: ${url}`);
        }
    }

    private onConnected(): void {
        console.log('[网络事件] 网关已连接，等待业务登录');
    }

    private onHeartbeat(data: pbType.IResClientHeartbeat): void {
        // EventManager 直接传协议数据，int64 在网络层解码为十进制字符串，单位为秒。
        const serverTime = Number(data?.serverTime);
        // Protobuf 缺失字段会补为 0；同时排除超出 Date 有效范围的时间戳。
        if (!Number.isSafeInteger(serverTime) || serverTime <= 0 || serverTime > 8_640_000_000_000) {
            console.warn('[网络事件] 忽略无效的心跳服务器时间:', data?.serverTime);
            return;
        }
        // 协议时区单位为秒，setSeverTimer 的数值时区参数单位为小时。
        const timezoneHours = data.timezoneOffsetSeconds == null ? undefined : data.timezoneOffsetSeconds / 3600;
        GlobalData.serverData?.setSeverTimer(serverTime, timezoneHours);
    }

    private onDisconnected(event: { code: number; reason: string }): void {
        // 登录失败或主动切服会清理旧连接，保留该流程自己的提示。
        if (event.code === 1000 && event.reason === 'client disconnect') {
            return;
        }
        console.log('[网络事件] 连接断开，请重新登录');
        UIMananger.instance?.ShowReloginNotice();
    }

    private onReconnecting(event: { detail: { count: number; max: number } }): void {
        console.log(`[网络事件] 正在重连... (${event.detail.count}/${event.detail.max})`);
    }

    private onError(event: { detail: unknown }): void {
        console.error('[网络事件] 发生错误:', event.detail);
    }

    public unRegistorEvent(): void {
        super.unRegistorEvent();
        this.network.disconnect();
    }

    public isConnected(): boolean {
        return this.network.isOnline();
    }

    /** 仅重建传输连接；恢复业务会话由上层登录流程处理。 */
    public async reconnect(): Promise<boolean> {
        if (!this.lastUrl) return false;
        this.network.disconnect();
        try {
            await this.initNetwork(this.lastUrl);
            return true;
        } catch {
            return false;
        }
    }

    public disconnect(): void {
        this.network.disconnect();
    }
    public sendMsg<TReq>(reqName: ProtoRequestType, data: TReq): string {
        return this.NetWork.send<TReq>(reqName, data);
    }
    public requestMsg<TReq, TRes = any>(
        reqName: ProtoRequestType,
        data: TReq,
        responseName?: ProtoServerMessageType,
        timeoutMs?: number,
    ): Promise<TRes> {
        return this.NetWork.request<TReq, TRes>(reqName, data, responseName, timeoutMs);
    }
    public get NetWork(): ProtoNetworkMgr {
        return this.network;
    }
}
