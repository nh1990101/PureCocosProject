# 网络接口使用

## 登录和选服分两步

页面先调用 `LoginMgr.sendLoginReq`，使用预览账号完成 HTTP 鉴权和区服列表请求，返回 `Promise<HttpServerInfo[]>`，供玩家选服。`Loading.connectServer` 优先使用本地缓存的账号，没有有效缓存时使用占位账号 `server-list-preview`。此阶段不读取输入框的新账号，不领取游戏票据，也不连接游戏服。

```typescript
import { LoginMgr } from '../GamePlay/Login/LoginMgr';

const login = LoginMgr.getInstance();
login.configure({
    baseUrl: 'http://192.168.0.9:8080',
    channel: 'internal-dev',
    platform: 'internal',
    clientVersion: '1.0.0',
});
// 以下演示没有有效缓存账号时的占位账号预览。
const servers = await login.sendLoginReq('server-list-preview');
// 将 servers 交给选服界面，保留每个条目的原始 serverId 和 enterable 状态。
// 此时只完成列表预览，login.isLoggedIn() 仍为 false。
```

当前开发登录请求默认发送 `platformToken: ""`；之后接入 SDK 时，提供的非空 `platformToken` 会原样传给登录服。登录响应的 `data.token` 保存在 HTTP 管理器内存中，用于后续接口的 `Authorization: Bearer <token>`。可通过 `deviceId` 传入平台设备标识；省略时使用本地持久化生成的客户端设备 ID。`gameLoginTicket` 单独传给游戏登录消息。

玩家选择区服并点击登录后，读取输入框的真实账号，调用 `loginServer(serverId, userName, options?)`。该方法先以真实账号重新 HTTP 登录并获取该账号的区服列表，重新校验所选区服可见且可进入，再领取真实账号票据，连接最新列表中的完整 `address`，发送 `ReqUserLogin`，并等待 `ResUserLogin.code === 200`：

```typescript
// 放在登录按钮事件中；区服来自玩家选择，真实账号来自 editAcount.string。
const selectedServerId = '2';
const actualAccount = 'tester-001'; // 替换为玩家输入的真实账号。
const result = await login.loginServer(selectedServerId, actualAccount, {
    subChannel: '',
    langId: 0,
    // 即使 2 服合到 1 服，ReqUserLogin.zoneId 仍使用入口 2，不必重复传 zoneId。
});
console.log('业务登录成功', result.account, result.nick, result.uid);
// 在这里继续进入游戏。
```

`loginServer` 必须在 `sendLoginReq` 成功之后调用，传入所选的原始 `serverId` 和非空真实账号。该区服还须出现在真实账号重新获取的列表中且 `enterable=true`。预览列表中的角色摘要属于预览时使用的账号，当前输入账号的可见区服、角色摘要和地址以第二步刷新结果为准；预览 JWT 不直接用于签发真实玩家票据。第一步不接收 `serverId` 或 `selectServer` 回调。

`zoneId` 表示票据对应的逻辑入口区服：读取 `selected.ext.entryZoneId`，缺省时使用纯数字 `serverId`。例如列表为 `serverId="2"`、`ext.entryZoneId=2`、`ext.routeZoneId=1`，HTTP 入服使用 `serverId="2"`，`ReqUserLogin.zoneId` 使用 `2`。`routeZoneId` 是网关实际路由目的地，仅供展示或诊断，也可能因列表缓存而过时；实际路由由服务器处理。

非数字 `serverId` 且没有 `entryZoneId` 时，通过第二步的 `ServerLoginOptions.zoneId` 提供正 int32 入口 ID。该选项与纯数字 `serverId` 或已有 `entryZoneId` 不一致时，在领取票据前失败。`subChannel` 和 `langId` 同样可在第二步传入；未传时沿用第一步配置的默认值。

第一步缓存登录配置以及展示列表，第二步沿用该次的登录服地址、渠道、平台参数、设备和版本信息，并替换为本次输入的真实账号。第二步失败后可以再次调用 `loginServer(serverId, actualAccount, options?)`，每次重新鉴权、获取真实账号列表和领取票据，不复用失败或已消费的 `gameLoginTicket`。重新调用 `sendLoginReq` 会开始新一轮列表预览并替换旧上下文。

`Loading.start` 从 `LocalStorageCache.getInstance('login')` 的 `account` 键读取账号，仅接受去除首尾空白后非空的字符串，并回填 `editAcount.string`。在线模式下再等待 `connectServer` 使用缓存账号获取列表，没有有效缓存时回退到 `server-list-preview`。玩家点击登录时，`Loading.login` 校验当前输入后，先将去除首尾空白的账号写回缓存，再将当前输入账号传给第二步；网络登录失败时仍保留账号缓存。入口区服按真实账号最新列表的 `ext.entryZoneId` 或数字 `serverId` 推导，`subChannel/langId` 沿用第一步配置。游戏登录和资源加载都成功后进入游戏；单机模式保持本地加载。

占位账号仍须通过服务器的 HTTP 鉴权；当前开发流程依赖服务器开放 `internal-dev` 渠道。正式渠道须由服务器支持列表预览账号或另行提供预览入口，不能用真实账号的 SDK 凭证假定占位账号也能通过鉴权。

## 单独调用 HTTP

```typescript
import { HttpNetworkMgr, HttpRequestError } from './Http/HttpNetworkMgr';

const http = HttpNetworkMgr.instance;
http.configure({ baseUrl: 'http://192.168.0.9:8080', timeout: 10000 });
const unsubscribe = http.onEvent(event => {
    // event.type: send / receive / error。可以接入调试面板。
    console.log(event.type, event.path, event.requestId);
});
try {
    // 演示没有有效缓存账号时的占位账号预览。
    const auth = await http.login({
        account: 'server-list-preview', channel: 'internal-dev', platform: 'internal',
        deviceId: 'device-001', clientVersion: '1.0.0',
    });
    const list = await http.getServerList({
        accountId: auth.account.accountId, channel: auth.account.channel,
        deviceId: 'device-001', clientVersion: '1.0.0',
    });
    // 展示预览列表。玩家点击登录后，需先以真实账号重新 login/getServerList，
    // 校验所选区服，再使用真实账号 JWT 调用 enterServer。
} catch (error) {
    if (error instanceof HttpRequestError) {
        console.error(error.kind, error.status, error.code);
    }
} finally {
    unsubscribe();
}
```

所有客户端 HTTP 接口使用 JSON POST；列表和入服自动添加 `Authorization: Bearer <login-token>`。HTTP 200 仍校验业务 `code`，只有 `0` 成功。超时、网络失败、非 JSON、非法响应和业务失败分别拒绝 Promise。`http.abortAll()` 取消在途请求。完整类型见 `Http/HttpProtocol.ts`。

## WebSocket 请求与接收

业务层通常从 `GameWebSocket.getInstance().NetWork` 或 `ProtoNetworkMgr.instance` 取得同一网络单例。先连接选中区服的完整 `address`，再发送请求。第二步 `LoginMgr.loginServer` 已实现游戏登录；以下展示底层接口，不重复消费已有票据。

```typescript
import { ProtoNetworkMgr } from './ProtoNetworkMgr';
import { ProtoRequestType, ProtoServerMessageType } from './ProtoMessageType';
import type { pbType } from './proto/ProtoTypes';
import { EventManager } from '../Common/EventManager';

const network = ProtoNetworkMgr.instance;
const receiveLogin = (event: any) => {
    const response = event.detail as pbType.IResUserLogin;
    console.log(event.header.messageId, event.header.sequenceKey, response.code);
};
EventManager.Instance.addListener(ProtoServerMessageType.ResUserLogin, receiveLogin, this);

// request 自动维护 sequence/超时，正常响应还会派发同名事件。
const response = await network.request<pbType.IReqUserLogin, pbType.IResUserLogin>(
    ProtoRequestType.ReqUserLogin,
    loginRequest, // 本次 /api/server/enter 签发的新票据与入口 zoneId 等字段
    ProtoServerMessageType.ResUserLogin,
    10000,
);
if (response.code !== 200) throw new Error(response.message || '游戏服登录失败');

EventManager.Instance.removeListener(ProtoServerMessageType.ResUserLogin, receiveLogin, this);
```

`loginRequest` 类型为 `pbType.IReqUserLogin`，包含 `account`、`zoneId`、`channel`、`subChannel`、`langId`、`gameLoginTicket`。直接 `send(ProtoRequestType.ReqUserLogin, loginRequest)` 只发送并返回 sequenceKey，不等待响应。不要对同一张票据重复发送登录。

所有成功解码的服务器协议都按消息名交给 `EventManager.Instance`。监听键可以从 `ProtoServerMessageType` 统一选择，或分别使用 `ProtoResponseType`、`ProtoNotifyType`；同一消息在这些枚举中的字符串值一致。事件结构为 `{ detail, header: { messageId, sequenceKey }, messageName }`，其中 `detail` 是已解码的普通业务对象。`request` 的 Promise 只提供额外的请求匹配和超时；使用 `send`、收到没有待匹配请求的响应、服务器主动推送，都会派发相应协议事件。业务响应失败时也保留同名事件，处理函数可自行读取返回码。

沿用项目 `BaseMgr` 的事件接收方式，例如接收已生成的 `ResRoleInfo`：

```typescript
import { BaseMgr } from '../Common/BaseMgr';
import { ProtoServerMessageType } from './ProtoMessageType';
import type { ProtoReceivedMessage } from './ProtoNetworkMgr';
import type { pbType } from './proto/ProtoTypes';

export class RoleInfoReceiver extends BaseMgr {
    private eventsInitialized = false;

    public initEvent(): void {
        if (this.eventsInitialized) return;
        super.initEvent();
        this.eventsInitialized = true;
        this.addEvent(ProtoServerMessageType.ResRoleInfo, this.onRoleInfo, this);
    }

    private onRoleInfo(event: ProtoReceivedMessage<pbType.IResRoleInfo>): void {
        const response = event.detail;
        console.log(response.code, response.nick, response.roleInfo);
        console.log(event.messageName, event.header.messageId, event.header.sequenceKey);
    }
}
```

在管理器启用时调用 `eventRegistor()`，它会调用 `initEvent()` 并注册已声明的监听；不再使用时调用 `unRegistorEvent()` 移除监听。示例中的标记避免重复收集相同事件，取消后仍可重新注册。不继承 `BaseMgr` 时，可直接使用 `EventManager.Instance.addListener/removeListener`，如前面的登录示例。EventTarget 入口也可用：`network.addEventListener(messageName, handler)`，业务对象同样位于 `event.detail`。

新增服务器 Notify 后，重新运行 `npm run proto` 即可生成对应枚举和编解码器。没有已知消息名或编解码器的包只通过 `RAW_MESSAGE` 暴露原始 body，不伪造业务协议事件。

线路 sequence 的匹配键保留全部 64 位，下行业务 `int64` 以十进制字符串呈现。收到 `1000` 时按生成的 `ErrorResponse` 解码并派发同名事件，保留原始 `errorCode/errorMessage/sourceCode/timestamp/params` 字段。网络层另派发一次 `RESULT_ERROR`，保留原字段并增加 `code=errorCode`、`message=errorMessage` 别名。`sequence` 与 `sourceCode` 匹配的请求同时失败。

`GameLogic` 通过项目事件总线直接接收错误对象，按业务码查询 `ServerNoticeData.LangId` 和展示类型。模板的 `{0}`、`{1}` 等占位符对应 `params` 中相同下标的值，`paramType = 1` 的参数先按词条编号翻译。未知码显示本地通用提示和编号。业务页只处理自身的本地提示及恢复操作。

普通游戏响应默认以 `code = 200` 为成功，`ResClientReconnect` 以 `result = 0` 为成功。普通失败的异常和全局事件都携带 `errorCode`。酒馆抽卡及复活的 10502、装备强化的 10735/10736、神器强化的 10755/10758/10777 会在对应协议上正常返回，业务页展示最新报价并在玩家确认后重提。

默认应用心跳已使用生成的 `ReqClientHeartbeat=120002` 和 `ResClientHeartbeat=210002`。连接建立后立即发送一次，之后每 20 秒发送；每次最多等待 10 秒，超时或失败时关闭连接。请求 `timestamp` 使用 `Date.now()` 的毫秒时间，响应 `serverTime` 是 Unix 秒，以十进制字符串呈现。`GameWebSocket` 已监听 `ProtoServerMessageType.ResClientHeartbeat`，将有效的 `data.serverTime` 转成数值秒传给 `GlobalData.serverData.setSeverTimer` 自动校准，并将 `data.timezoneOffsetSeconds` 除以 3600 转成小时偏移以同步服务器时区（0 表示 UTC）；缺失、为零或越界的时间戳会被忽略。业务可直接调用 `GlobalData.serverData.getServerTime()` 获取持续推进的服务器毫秒时间。额外监听时，项目 `EventManager` 回调直接接收 `data`，原生 `EventTarget` 回调则读取 `event.detail`。间隔和超时见 `ProtoConfig.HEARTBEAT.INTERVAL/TIMEOUT`。

离线发送失败，断线中的请求全部失败。请由对应业务决定重试，登录票据重新领取；不自动回放断线前的请求。更新服务器 `.proto/routes.json` 并运行 `npm run proto` 后，完整停止并重启 Creator 预览，或刷新预览页面，使生成模块和网络单例使用新协议；只更新磁盘文件不会刷新已运行的实例。
