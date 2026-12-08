/** 登录服 JSON 协议。与游戏服 Protobuf 的成功码 200 分开：HTTP code=0 才成功。 */
export interface HttpResponse<T> {
    code: number;
    msg: string;
    data: T | null;
}

export type HttpJsonValue = string | number | boolean | null | HttpJsonValue[] | HttpJsonObject;
export interface HttpJsonObject { [key: string]: HttpJsonValue; }

export interface HttpLoginRequest {
    channel: string;
    account: string;
    deviceId: string;
    clientVersion: string;
    platform?: string;
    platformToken?: string;
    ext?: HttpJsonObject | null;
}

export interface HttpAccount {
    /** JSON long 只能在 JavaScript 安全整数范围内使用。 */
    accountId: number;
    channel: string;
    platform: string;
    platformAccount: string;
}

export interface HttpLoginData {
    token: string;
    /** ISO-8601 */
    expireAt: string;
    account: HttpAccount;
    needSelectServer: boolean;
}

export interface HttpServerListRequest {
    accountId: number;
    channel: string;
    deviceId: string;
    clientVersion: string;
}

export interface HttpRoleSnapshot {
    accountId: number;
    roleId: string;
    uid: number;
    roleName: string;
    level: number;
    combatPower: number;
    avatar: string | null;
    avatarFrame: string | null;
    allianceName: string | null;
    updateTime: string;
}

export enum HttpServerStatus {
    Normal = 1,
    Maintenance = 2,
    Full = 3,
}

export interface HttpServerInfo {
    serverId: string;
    serverName: string;
    status: HttpServerStatus;
    recommend: boolean;
    socketHost: string;
    socketPort: number;
    /** 使用此完整 ws/wss 地址连接；不要根据 socketHost/socketPort 重组。 */
    address: string;
    gameVersion: string;
    currentOnline: number;
    maxOnline: number;
    loadWeight: number;
    enterable: boolean;
    ext: HttpJsonObject;
    roleSnapshot: HttpRoleSnapshot | null;
}

export interface HttpServerListData { servers: HttpServerInfo[]; }

export interface HttpEnterServerRequest {
    serverId: string;
    channel: string;
    deviceId: string;
    clientVersion: string;
}

export interface HttpEnterServerData {
    serverId: string;
    socketHost: string;
    socketPort: number;
    gameVersion: string;
    /** 短期、一次性游戏登录票据，原样放入 ReqUserLogin.gameLoginTicket。 */
    gameLoginTicket: string;
    ticketExpireAt: string;
    accountPassThrough: HttpAccount;
}

/** 只包含客户端接口；内部区服/角色上报接口不在客户端保存内部密钥。 */
export interface HttpProtocol {
    '/api/auth/login': { request: HttpLoginRequest; response: HttpLoginData; };
    '/api/server/list': { request: HttpServerListRequest; response: HttpServerListData; };
    '/api/server/enter': { request: HttpEnterServerRequest; response: HttpEnterServerData; };
}

export enum HttpBusinessCode {
    Success = 0,
    ParamInvalid = 10001,
    Unauthorized = 10002,
    LoginTokenInvalid = 10003,
    LoginTokenExpired = 10004,
    LoginSessionInvalid = 10005,
    ThirdPartyTokenInvalid = 11001,
    AccountNotFound = 11002,
    AccountBanned = 11003,
    ChannelClosed = 11004,
    InternalTestChannelDenied = 11005,
    ServerNotFound = 12001,
    ServerMaintenance = 12002,
    ServerFull = 12003,
    ServerOffline = 12004,
    ClientVersionIncompatible = 12005,
    GameTicketInvalid = 13001,
    GameTicketExpired = 13002,
    GameTicketUsed = 13003,
    InternalSecretInvalid = 90001,
    SystemError = 99999,
}
