import type { HttpEnterServerData, HttpEnterServerRequest, HttpLoginData, HttpLoginRequest, HttpProtocol, HttpResponse, HttpServerListData, HttpServerListRequest } from './HttpProtocol';

export type HttpErrorKind = 'config' | 'network' | 'timeout' | 'abort' | 'http' | 'protocol' | 'business';

/** 保留 HTTP 状态与业务码，业务层按 code 判断，不匹配 msg 文本。 */
export class HttpRequestError extends Error {
    readonly kind: HttpErrorKind;
    readonly path: string;
    readonly requestId: string;
    readonly status: number;
    readonly code: number | undefined;
    readonly response: HttpResponse<unknown> | undefined;

    constructor(kind: HttpErrorKind, message: string, path: string, requestId: string,
        status = 0, response?: HttpResponse<unknown>) {
        super(message);
        this.name = 'HttpRequestError';
        this.kind = kind;
        this.path = path;
        this.requestId = requestId;
        this.status = status;
        this.code = response?.code;
        this.response = response;
    }
}

export interface HttpRequestOptions {
    /** 本次请求超时，毫秒；不自动重试登录、入服等可能生成票据的请求。 */
    timeout?: number;
    requestId?: string;
}

export interface HttpNetworkConfig {
    baseUrl?: string;
    timeout?: number;
}

export type HttpNetworkEvent =
    | { type: 'send'; path: string; requestId: string; }
    | { type: 'receive'; path: string; requestId: string; response: HttpResponse<unknown>; }
    | { type: 'error'; path: string; requestId: string; error: HttpRequestError; };

/**
 * 登录服 HTTP 发送/接收层。使用 Cocos 浏览器及原生均提供的 XMLHttpRequest。
 * JWT 仅保存在内存；登录服 token 与游戏服票据分别使用。
 */
export class HttpNetworkMgr {
    private static _instance: HttpNetworkMgr;
    static get instance(): HttpNetworkMgr {
        if (!this._instance) this._instance = new HttpNetworkMgr();
        return this._instance;
    }

    private baseUrl = 'http://127.0.0.1:8080';
    private timeout = 10000;
    private token = '';
    private authRevision = 0;
    private requestSequence = 0;
    private listeners = new Set<(event: HttpNetworkEvent) => void>();
    private activeRequests = new Set<XMLHttpRequest>();

    constructor(config: HttpNetworkConfig = {}, private readonly xhrFactory: () => XMLHttpRequest = () => new XMLHttpRequest()) {
        this.configure(config);
    }

    configure(config: HttpNetworkConfig): void {
        if (config.baseUrl !== undefined) {
            const url = config.baseUrl.replace(/\/+$/, '');
            if (!/^https?:\/\/[^\s/?#]+(?::\d+)?(?:\/[^\s?#]*)?$/i.test(url)) {
                throw new Error('HTTP baseUrl 必须为 http:// 或 https:// 地址');
            }
            if (this.activeRequests.size > 0 && url !== this.baseUrl) {
                throw new Error('HTTP 请求未完成时不能修改 baseUrl');
            }
            if (url !== this.baseUrl) this.clearToken();
            this.baseUrl = url;
        }
        if (config.timeout !== undefined) {
            this.validateTimeout(config.timeout);
            this.timeout = config.timeout;
        }
    }

    setToken(token: string): void {
        if (typeof token !== 'string' || !token.trim() || token.length > 6144 || /[\r\n]/.test(token)) {
            throw new Error('登录服 JWT 格式非法');
        }
        this.token = token;
        this.authRevision++;
    }

    clearToken(): void { this.token = ''; this.authRevision++; }
    getToken(): string { return this.token; }

    /** 订阅发送、响应、失败；返回取消函数。监听器异常不影响请求本身。 */
    onEvent(listener: (event: HttpNetworkEvent) => void): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    /** 主动取消所有在途请求，每个 Promise 以 kind=abort 结束。 */
    abortAll(): void {
        for (const xhr of Array.from(this.activeRequests)) xhr.abort();
    }

    async login(data: HttpLoginRequest, options?: HttpRequestOptions): Promise<HttpLoginData> {
        // 新登录开始后不再使用前一个账号的凭证，失败时不会恢复旧 token。
        this.clearToken();
        const revision = this.authRevision;
        const requestOptions = { ...options, requestId: options?.requestId ?? this.nextRequestId() };
        const result = await this.request('/api/auth/login', {
            ...data,
            platformToken: data.platformToken ?? '',
        }, requestOptions);
        if (this.authRevision !== revision) {
            const error = new HttpRequestError('abort', '登录结果已被后续登录或退出操作替代',
                '/api/auth/login', requestOptions.requestId);
            this.emit({ type: 'error', path: '/api/auth/login', requestId: requestOptions.requestId, error });
            throw error;
        }
        this.setToken(result.token);
        return result;
    }

    getServerList(data: HttpServerListRequest, options?: HttpRequestOptions): Promise<HttpServerListData> {
        return this.request('/api/server/list', data, options);
    }

    enterServer(data: HttpEnterServerRequest, options?: HttpRequestOptions): Promise<HttpEnterServerData> {
        return this.request('/api/server/enter', data, options);
    }

    /** 发送 JSON 并校验接收的统一业务信封；HTTP 200 仍检查 code。 */
    request<P extends keyof HttpProtocol>(path: P, data: HttpProtocol[P]['request'],
        options: HttpRequestOptions = {}): Promise<HttpProtocol[P]['response']> {
        const requestId = options.requestId ?? this.nextRequestId();
        return new Promise((resolve, reject) => {
            let xhr: XMLHttpRequest | undefined;
            let settled = false;
            const fail = (kind: HttpErrorKind, message: string, response?: HttpResponse<unknown>) => {
                if (settled) return;
                settled = true;
                if (xhr) this.cleanup(xhr);
                const error = new HttpRequestError(kind, message, path, requestId, xhr?.status || 0, response);
                this.emit({ type: 'error', path, requestId, error });
                reject(error);
            };
            try {
                if (path !== '/api/auth/login' && path !== '/api/server/list' && path !== '/api/server/enter') {
                    throw new Error('未知 HTTP 客户端协议');
                }
                if (typeof requestId !== 'string' || !requestId.trim() || /[\r\n]/.test(requestId)) {
                    throw new Error('X-Request-Id 格式非法');
                }
                const timeout = options.timeout ?? this.timeout;
                this.validateTimeout(timeout);
                const authenticated = path !== '/api/auth/login';
                if (authenticated && !this.token) throw new Error('请先完成登录服登录');
                this.validateNumbers(data);
                const body = JSON.stringify(data);
                if (body === undefined) throw new Error('HTTP 请求体不能为空');
                xhr = this.xhrFactory();
                xhr.open('POST', this.baseUrl + path, true);
                xhr.timeout = timeout;
                xhr.setRequestHeader('Content-Type', 'application/json');
                xhr.setRequestHeader('Accept', 'application/json');
                xhr.setRequestHeader('X-Request-Id', requestId);
                if (authenticated) xhr.setRequestHeader('Authorization', `Bearer ${this.token}`);
                xhr.onload = () => {
                    if (settled) return;
                    if (xhr!.status < 200 || xhr!.status >= 300) {
                        fail('http', `HTTP ${xhr!.status}`);
                        return;
                    }
                    let response: HttpResponse<unknown>;
                    try {
                        response = JSON.parse(xhr!.responseText);
                        if (!response || typeof response !== 'object' || !Number.isSafeInteger(response.code)
                            || typeof response.msg !== 'string' || !Object.prototype.hasOwnProperty.call(response, 'data')) {
                            throw new Error('响应缺少合法 code/msg/data');
                        }
                        this.validateNumbers(response);
                        if (response.code === 0) this.validateResponseData(path, response.data);
                    } catch (error) {
                        fail('protocol', `HTTP 响应解析失败: ${this.errorMessage(error)}`);
                        return;
                    }
                    // 业务失败也属于已接收的响应，通知监听者后再结束失败请求。
                    this.emit({ type: 'receive', path, requestId, response });
                    if (response.code !== 0) {
                        fail('business', response.msg, response);
                        return;
                    }
                    settled = true;
                    this.cleanup(xhr!);
                    resolve(response.data as HttpProtocol[P]['response']);
                };
                xhr.onerror = () => fail('network', 'HTTP 网络连接失败');
                xhr.ontimeout = () => fail('timeout', 'HTTP 请求超时');
                xhr.onabort = () => fail('abort', 'HTTP 请求已取消');
                this.activeRequests.add(xhr);
                this.emit({ type: 'send', path, requestId });
                xhr.send(body);
            } catch (error) {
                fail(xhr ? 'network' : 'config', this.errorMessage(error));
            }
        });
    }

    private cleanup(xhr: XMLHttpRequest): void {
        this.activeRequests.delete(xhr);
        xhr.onload = null;
        xhr.onerror = null;
        xhr.ontimeout = null;
        xhr.onabort = null;
    }

    private nextRequestId(): string {
        return `client-${Date.now()}-${++this.requestSequence}`;
    }

    private validateTimeout(timeout: number): void {
        if (!Number.isSafeInteger(timeout) || timeout <= 0 || timeout > 0x7fffffff) {
            throw new Error('HTTP timeout 必须为正 int32 毫秒数');
        }
    }

    private validateResponseData(path: keyof HttpProtocol, data: unknown): void {
        const isObject = (value: unknown): value is Record<string, unknown> =>
            value !== null && typeof value === 'object' && !Array.isArray(value);
        const isText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
        const isAccount = (value: unknown): boolean => isObject(value)
            && Number.isSafeInteger(value.accountId) && (value.accountId as number) > 0
            && isText(value.channel) && typeof value.platform === 'string' && isText(value.platformAccount);
        if (!isObject(data)) throw new Error('成功响应缺少 data 对象');
        if (path === '/api/auth/login') {
            if (!isText(data.token) || data.token.length > 6144 || /[\r\n]/.test(data.token)
                || !isText(data.expireAt) || !isAccount(data.account) || typeof data.needSelectServer !== 'boolean') {
                throw new Error('登录响应字段非法');
            }
        } else if (path === '/api/server/list') {
            if (!Array.isArray(data.servers) || data.servers.some(server => !isObject(server)
                || !isText(server.serverId) || !isText(server.address) || !/^wss?:\/\//i.test(server.address)
                || typeof server.enterable !== 'boolean')) {
                throw new Error('区服列表响应字段非法');
            }
        } else if (path === '/api/server/enter') {
            if (!isText(data.serverId) || !isText(data.gameLoginTicket) || !isText(data.ticketExpireAt)
                || !isAccount(data.accountPassThrough)) {
                throw new Error('入服响应字段非法');
            }
        }
    }

    private validateNumbers(value: unknown, ancestors = new Set<object>()): void {
        if (typeof value === 'number' && (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)))) {
            throw new Error('JSON 数值超出 JavaScript 安全范围');
        }
        if (typeof value !== 'object' || value === null) return;
        if (ancestors.has(value)) throw new Error('JSON 请求包含循环引用');
        ancestors.add(value);
        for (const key of Object.keys(value)) this.validateNumbers(value[key], ancestors);
        ancestors.delete(value);
    }

    private emit(event: HttpNetworkEvent): void {
        for (const listener of Array.from(this.listeners)) {
            try { listener(event); } catch { /* 业务监听器不影响传输回调。 */ }
        }
    }

    private errorMessage(error: unknown): string {
        return error instanceof Error ? error.message : String(error);
    }
}
