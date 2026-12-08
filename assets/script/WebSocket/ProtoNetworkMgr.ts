import { _decorator, warn } from 'cc';
import { pbType as protoCodecs } from './proto/ProtoDefined';
import { ProtoRequestType, ProtoServerMessageType } from './ProtoMessageType';
import { ProtoConfig } from './ProtoConfig';
import { EventManager } from '../Common/EventManager';
import { decodeWsMessage, packPacket, sequenceKey } from './WsPacket';
import type { GamePacket } from './WsPacket';

const { ccclass } = _decorator;

export interface ProtoMessageHeader { messageId: number; sequenceKey: string; }
export interface ProtoReceivedMessage<T = any> {
    detail: T;
    header: ProtoMessageHeader;
    messageName: string;
}
interface PendingRequest {
    requestId: number;
    responseName: string;
    sentAtMs: number;
    resolve: (data: any) => void;
    reject: (error: Error) => void;
    timer: ReturnType<typeof setTimeout>;
}
export class ProtoRequestError extends Error {
    constructor(message: string, public readonly detail?: any) {
        super(message);
        this.name = 'ProtoRequestError';
    }
}

/** 新网关协议：4 字节长度 + messageId/int64 sequence/bodyLength/body/flags。 */
@ccclass('ProtoNetworkMgr')
export class ProtoNetworkMgr extends EventTarget {
    private static _instance: ProtoNetworkMgr;
    static get instance(): ProtoNetworkMgr {
        if (!this._instance) this._instance = new ProtoNetworkMgr();
        return this._instance;
    }
    static EventType = {
        CONNECTED: 'connected', DISCONNECTED: 'disconnected', ERROR: 'error',
        RESULT_ERROR: 'result-error', RECONNECTING: 'reconnecting', RAW_MESSAGE: 'raw-message',
    };
    private ws: WebSocket | null = null;
    private url = '';
    private connecting: Promise<boolean> | null = null;
    private connectResolve: ((connected: boolean) => void) | null = null;
    private connectTimer: ReturnType<typeof setTimeout> | null = null;
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    private isManualDisconnect = false;
    private isReconnecting = false;
    private reconnectCount = 0;
    private maxReconnectCount = ProtoConfig.RECONNECT.MAX_COUNT;
    private reconnectDelay = ProtoConfig.RECONNECT.DELAY;
    private heartbeatInterval = ProtoConfig.HEARTBEAT.INTERVAL;
    private messageSN = 0;
    private pending = new Map<string, PendingRequest>();
    private codecs = new Map<string, any>();
    private responseSuccessCodes = new Map<string, number>();
    private businessConfirmCodes = new Map<string, Set<number>>();

    private constructor() {
        super();
        for (const name of Object.values(ProtoRequestType)) {
            const codec = this.findProtoType(name);
            if (codec) this.registerProto(name, codec);
        }
    }
    private findProtoType(messageName: string): any {
        const codec = (protoCodecs as any)[messageName.split('.').pop()!];
        return codec && typeof codec.encode === 'function' && typeof codec.decode === 'function' ? codec : null;
    }
    registerProto(reqName: string, reqType: any): void { this.codecs.set(reqName, reqType); }
    /** 普通业务响应按 code 判断，默认成功码为 200。 */
    setResponseSuccessCode(responseName: ProtoServerMessageType, code: number): void {
        if (!Number.isInteger(code)) throw new Error('业务成功码必须是整数');
        this.responseSuccessCodes.set(responseName, code);
    }
    /** 注册指定响应放行的业务确认码，避免被统一视为错误码拦截。 */
    registerBusinessConfirmCodes(responseName: ProtoServerMessageType, codes: readonly number[]): void {
        const set = this.businessConfirmCodes.get(responseName) ?? new Set<number>();
        for (const code of codes) {
            if (!Number.isInteger(code)) {
                throw new Error('业务确认码必须是整数');
            }
            set.add(code);
        }
        this.businessConfirmCodes.set(responseName, set);
    }

    /** token 不拼接到 URL；游戏认证通过 ReqUserLogin.gameLoginTicket 完成。 */
    connect(url: string, _token?: string): Promise<boolean> {
        if (this.isOnline() && this.url === url) return Promise.resolve(true);
        if (this.connecting && this.url === url) return this.connecting;
        this.disconnect();
        this.url = url;
        this.isManualDisconnect = false;
        this.reconnectCount = 0;
        return this.openSocket();
    }
    private openSocket(): Promise<boolean> {
        this.connecting = new Promise(resolve => { this.connectResolve = resolve; });
        const result = this.connecting;
        try {
            if (!/^wss?:\/\//i.test(this.url)) throw new Error('游戏地址必须以 ws:// 或 wss:// 开头');
            const socket = new WebSocket(this.url);
            this.ws = socket;
            socket.binaryType = 'arraybuffer';
            this.connectTimer = setTimeout(() => {
                if (this.ws !== socket || this.isOnline()) return;
                this.emitError(new Error('WebSocket 连接超时'));
                this.closeSocket(socket, 4000, 'connect timeout');
            }, ProtoConfig.CONNECTION.CONNECT_TIMEOUT);
            socket.onopen = () => {
                if (this.ws !== socket) return;
                this.finishConnect(true);
                this.messageSN = 0;
                this.reconnectCount = 0;
                this.isReconnecting = false;
                this.startHeartbeat();
                this.emit(ProtoNetworkMgr.EventType.CONNECTED, { url: this.url });
            };
            socket.onmessage = event => { if (this.ws === socket) this.handleMessage(event, socket); };
            socket.onerror = error => {
                if (this.ws !== socket) return;
                this.emitError(error);
                this.closeSocket(socket, 4000, 'transport error');
            };
            socket.onclose = event => { if (this.ws === socket) this.handleDisconnect(socket, event); };
        } catch (error) {
            this.finishConnect(false);
            this.emitError(error);
            this.scheduleReconnect();
        }
        return result;
    }
    private finishConnect(value: boolean): void {
        if (this.connectTimer !== null) clearTimeout(this.connectTimer);
        this.connectTimer = null;
        const resolve = this.connectResolve;
        this.connectResolve = null;
        this.connecting = null;
        resolve?.(value);
    }
    private handleDisconnect(socket: WebSocket, detail: any): void {
        if (this.ws !== socket) return;
        this.ws = null;
        socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
        this.finishConnect(false);
        this.stopHeartbeat();
        // WebSocket 关闭状态与服务端业务码使用独立字段，便于业务页提示本地断线。
        this.rejectPending(new ProtoRequestError('WebSocket 连接已断开', { closeCode: detail.code, reason: detail.reason }));
        this.emit(ProtoNetworkMgr.EventType.DISCONNECTED, detail);
        this.scheduleReconnect();
    }
    private closeSocket(socket: WebSocket, code: number, reason: string): void {
        try { socket.close(code, reason); } catch (error) { this.emitError(error); }
        this.handleDisconnect(socket, { code, reason });
    }
    private scheduleReconnect(): void {
        // DISCONNECTED 监听者可能已经发起替代连接。
        if (this.ws || this.connecting) return;
        if (this.isManualDisconnect || this.reconnectTimer !== null || this.reconnectCount >= this.maxReconnectCount) {
            this.isReconnecting = this.reconnectTimer !== null;
            return;
        }
        this.isReconnecting = true;
        const count = ++this.reconnectCount;
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            if (!this.isManualDisconnect) this.openSocket();
        }, this.reconnectDelay);
        this.emit(ProtoNetworkMgr.EventType.RECONNECTING, {
            count, max: this.maxReconnectCount, attempt: count, maxAttempts: this.maxReconnectCount,
        });
    }
    /** 断线后不保留/重放业务包，重新登录及业务重试由上层决定。 */
    disconnect(): void {
        this.isManualDisconnect = true;
        if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
        this.reconnectCount = 0;
        this.isReconnecting = false;
        this.stopHeartbeat();
        this.finishConnect(false);
        if (this.ws) this.closeSocket(this.ws, 1000, 'client disconnect');
        this.rejectPending(new ProtoRequestError('客户端已断开连接'));
    }
    private prepare<TReq>(reqName: ProtoRequestType, data: TReq) {
        if (!this.isOnline()) throw new ProtoRequestError('WebSocket 尚未连接');
        if (!Object.values(ProtoRequestType).includes(reqName)) throw new Error(`不是请求协议: ${reqName}`);
        const messageId = ProtoConfig.PROTO_ROUTES[reqName];
        const codec = this.codecs.get(reqName);
        if (!codec || !Number.isInteger(messageId) || messageId <= 0) throw new Error(`缺少请求类型或 messageId: ${reqName}`);
        const message = codec.fromObject ? codec.fromObject(data) : codec.create(data);
        const invalid = codec.verify?.(message);
        if (invalid) throw new Error(`${reqName}: ${invalid}`);
        const body = codec.encode(message).finish();
        const sequence = this.messageSN + 1;
        const packet = packPacket(messageId, sequence, body, ProtoConfig.PROTO.ENCRYPT_OUTBOUND);
        this.messageSN = sequence;
        return { packet, key: sequenceKey(sequence), messageId };
    }
    /** 返回序列号匹配键。离线时直接抛错；事件接收 Res 和 Notify。 */
    send<TReq>(reqName: ProtoRequestType, data: TReq): string {
        const { packet, key, messageId } = this.prepare(reqName, data);
        try { this.ws!.send(packet.buffer as ArrayBuffer); }
        catch (error) {
            if (this.ws) this.closeSocket(this.ws, 4000, 'send failed');
            throw error;
        }
        console.log(`%c[ProtoNetwork][request] ${reqName} messageId=${messageId} sequence=${key}`, 'color: blue;', data);
        return key;
    }
    /** 同 sequence + 预期 Res 消息名匹配；Notify 不结束请求等待。 */
    request<TReq, TRes = any>(reqName: ProtoRequestType, data: TReq,
        responseName?: ProtoServerMessageType, timeoutMs = ProtoConfig.MESSAGE.DEFAULT_TIMEOUT): Promise<TRes> {
        return new Promise<TRes>((resolve, reject) => {
            const expected = responseName || reqName.replace(/^Req/, 'Res');
            if (!Object.values(ProtoServerMessageType).includes(expected as ProtoServerMessageType) || !expected.startsWith('Res')) {
                throw new Error(`缺少响应协议: ${expected}`);
            }
            if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error('请求超时必须为正数');
            const { packet, key, messageId } = this.prepare(reqName, data);
            const timer = setTimeout(() => {
                this.pending.delete(key);
                reject(new ProtoRequestError(`请求超时: ${reqName}`, { sequenceKey: key, messageId }));
            }, timeoutMs);
            this.pending.set(key, { requestId: messageId, responseName: expected, resolve, reject, timer, sentAtMs: Date.now() });
            try {
                this.ws!.send(packet.buffer as ArrayBuffer);
                console.log(`%c[ProtoNetwork][request] ${reqName} messageId=${messageId} sequence=${key}`, 'color: blue;', data);
            }
            catch (error) {
                this.finishRequest(key, new ProtoRequestError('发送失败', { cause: error }));
                if (this.ws) this.closeSocket(this.ws, 4000, 'send failed');
            }
        });
    }
    private finishRequest(key: string, error?: Error, data?: any): void {
        const pending = this.pending.get(key);
        if (!pending) return;
        clearTimeout(pending.timer);
        this.pending.delete(key);
        if (error) pending.reject(error); else pending.resolve(data);
    }
    private rejectPending(error: Error): void {
        for (const key of Array.from(this.pending.keys())) this.finishRequest(key, error);
    }
    private handleMessage(event: MessageEvent, socket: WebSocket): void {
        const receivedAtMs = Date.now();
        let messages: Array<{ packet: GamePacket; name: string; data: any }>;
        try {
            if (!(event.data instanceof ArrayBuffer)) throw new Error('期望 WebSocket Binary ArrayBuffer');
            messages = decodeWsMessage(event.data).map(packet => {
                const name = Object.values(ProtoServerMessageType)
                    .find(candidate => ProtoConfig.PROTO_ROUTES[candidate] === packet.messageId)
                    || (packet.messageId === 1000 ? 'ErrorResponse' : '');
                const codec = name && this.findProtoType(name);
                const data = codec ? codec.toObject(codec.decode(packet.body), {
                    longs: String, enums: String, bytes: String, defaults: true,
                }) : null;
                return { packet, name, data };
            });
        } catch (error) {
            this.emitError(error);
            // 浏览器主动 close 只允许 1000 或 3000~4999。
            this.closeSocket(socket, 4002, 'invalid game packet');
            return;
        }
        for (const { packet, name, data } of messages) {
            if (this.ws !== socket) break;
            const header = { messageId: packet.messageId, sequenceKey: packet.sequenceKey };
            const pending = this.pending.get(packet.sequenceKey);
            const matchesRequest = pending && (packet.messageId === 1000
                ? data?.sourceCode === undefined || Number(data.sourceCode) === pending.requestId
                : name === pending.responseName && data !== null);
            const timing = matchesRequest ? ` elapsed=${receivedAtMs - pending.sentAtMs}ms` : '';
            console.log(`%c[ProtoNetwork][response] ${name || 'Unknown'} messageId=${header.messageId} sequence=${header.sequenceKey}${timing}`, 'color: green;', data ?? packet.body);
            if (packet.messageId === 1000) {
                const error = {
                    ...data,
                    // 保留 ErrorResponse 原字段，并兼容业务层已有的 code/message 接口。
                    code: data?.errorCode ?? data?.code,
                    message: data?.errorMessage ?? data?.message,
                    messageName: name, header, body: data ? undefined : packet.body,
                };
                if (matchesRequest) {
                    this.finishRequest(packet.sequenceKey, new ProtoRequestError(error.message || `Server error (${error.code ?? 'unknown'})`, error));
                }
                this.emit(ProtoNetworkMgr.EventType.RESULT_ERROR, error);
                if (!data) this.emit(ProtoNetworkMgr.EventType.RAW_MESSAGE, { header, body: packet.body });
                else this.emit(name, data, header);
                continue;
            }
            if (!name || data === null) {
                this.emit(ProtoNetworkMgr.EventType.RAW_MESSAGE, { header, body: packet.body });
                continue;
            }
            const isReconnect = name === ProtoServerMessageType.ResClientReconnect;
            const code = isReconnect ? data.result : data.code;
            const successCode = isReconnect ? 0 : (this.responseSuccessCodes.get(name) ?? ProtoConfig.ERROR_CODE.SUCCESS);
            if (typeof code === 'number' && code !== successCode && !this.businessConfirmCodes.get(name)?.has(code)) {
                const error = { ...data, code, errorCode: code, messageName: name, header };
                if (matchesRequest) {
                    this.finishRequest(packet.sequenceKey, new ProtoRequestError(data.message || `Server error (${code})`, error));
                }
                this.emit(ProtoNetworkMgr.EventType.RESULT_ERROR, error);
            } else if (matchesRequest) {
                this.finishRequest(packet.sequenceKey, undefined, data);
            }
            // 无论业务层使用 send、request 还是接收 Notify，均按协议名派发给对应 Mgr。
            this.emit(name, data, header);
        }
    }
    /** 协议事件使用消息名作 key；数据位于 detail，header 保留消息 ID 与序列号。 */
    private emit(type: string, detail: any, header?: ProtoMessageHeader): void {
        const event = { detail, ...(header ? { header, messageName: type } : {}) };
        try { EventManager.Instance.dispatch(type, event.detail); }
        catch (error) { warn('[ProtoNetwork] 事件处理异常', error); }
        // Cocos 原生提供 Event/EventTarget，但部分平台没有 CustomEvent。
        const nativeEvent = new Event(type);
        Object.assign(nativeEvent, { detail });
        if (header) Object.assign(nativeEvent, { header, messageName: type });
        this.dispatchEvent(nativeEvent);
    }
    private emitError(error: unknown): void {
        warn('[ProtoNetwork]', error);
        this.emit(ProtoNetworkMgr.EventType.ERROR, error);
    }
    private startHeartbeat(): void {
        this.stopHeartbeat();
        if (!ProtoConfig.HEARTBEAT.ENABLED || this.heartbeatInterval <= 0) return;
        const request = ProtoConfig.HEARTBEAT.MESSAGE_NAME as ProtoRequestType;
        const response = request.replace(/^Req/, 'Res') as ProtoServerMessageType;
        // 重新连接时刷新单例缓存，接入本次生成的心跳编解码器。
        const requestCodec = this.findProtoType(request);
        if (requestCodec) this.registerProto(request, requestCodec);
        if (!this.codecs.has(request) || !ProtoConfig.PROTO_ROUTES[request]
            || !this.findProtoType(response) || !ProtoConfig.PROTO_ROUTES[response]) {
            warn('[ProtoNetwork] 心跳 schema/route 尚未提供，补充协议并运行 npm run proto 后启用应用心跳');
            return;
        }
        let waiting = false;
        const heartbeat = () => {
            if (waiting || !this.isOnline()) return;
            waiting = true;
            const socket = this.ws;
            this.request(request, { timestamp: Date.now() }, response, ProtoConfig.HEARTBEAT.TIMEOUT)
                .catch(error => {
                    if (this.ws !== socket || !socket) return;
                    this.emitError(error);
                    this.closeSocket(socket, 4000, 'heartbeat failed');
                }).finally(() => { waiting = false; });
        };
        this.heartbeatTimer = setInterval(heartbeat, this.heartbeatInterval);
        heartbeat();
    }
    private stopHeartbeat(): void {
        if (this.heartbeatTimer !== null) clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
    }
    isOnline(): boolean { return this.ws !== null && this.ws.readyState === WebSocket.OPEN; }
    getReconnecting(): boolean { return this.isReconnecting; }
    /** 自动重连仅恢复传输连接，重新登录由上层处理；默认关闭。 */
    setReconnectConfig(maxCount: number, delay: number): void {
        if (!Number.isInteger(maxCount) || maxCount < 0 || !Number.isFinite(delay) || delay < 0) throw new Error('重连配置无效');
        this.maxReconnectCount = maxCount;
        this.reconnectDelay = delay;
        if (maxCount === 0 && this.reconnectTimer !== null) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
            this.isReconnecting = false;
        }
    }
    setHeartbeatConfig(interval: number): void {
        if (!Number.isFinite(interval) || interval < 0) throw new Error('心跳间隔无效');
        this.heartbeatInterval = interval;
        if (this.isOnline()) this.startHeartbeat();
    }
}
