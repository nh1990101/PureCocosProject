# 登录服 HTTP 通信

协议依据同级目录 `trunk/proto/index.html`。`HttpNetworkMgr` 使用 XMLHttpRequest，提供 JSON 请求发送、接收解析、Promise 结果和收发事件。

业务层通过 `LoginMgr` 分两步接入：页面先使用 `sendLoginReq(previewAccount, options?)` 获取预览区服列表；`Loading.connectServer` 优先使用本地缓存的账号，没有有效缓存时使用占位账号 `server-list-preview`。玩家点击登录后，调用 `loginServer(serverId, userName, options?)`，使用输入框真实账号重新 HTTP 登录和刷新列表，再领取该真实账号票据并完成 WebSocket 登录。预览 JWT 只服务于预览，不直接领取真实玩家票据。具体示例见 [PROTO_USAGE.md](../PROTO_USAGE.md)。下面展示没有有效缓存账号时直接使用 HTTP 层的等价请求。

`Loading.start` 从 `LocalStorageCache.getInstance('login')` 的 `account` 键读取去除首尾空白后非空的字符串，回填账号输入框。玩家点击登录且校验通过后，`Loading.login` 先缓存去除首尾空白的当前输入账号，再发起实际登录；网络失败仍保留缓存，实际登录始终使用当前输入。

```typescript
import { HttpNetworkMgr, HttpRequestError } from './HttpNetworkMgr';

const http = HttpNetworkMgr.instance;
http.configure({ baseUrl: 'http://192.168.0.9:8080', timeout: 10000 });
const shared = {
    channel: 'internal-dev', platform: 'internal',
    deviceId: 'device-001', clientVersion: '1.0.0',
};
const previewAuth = await http.login({ ...shared, account: 'server-list-preview' });
const preview = await http.getServerList({
    accountId: previewAuth.account.accountId, channel: shared.channel,
    deviceId: shared.deviceId, clientVersion: shared.clientVersion,
});
// 先用 preview.servers 展示列表；以下步骤由玩家点击登录后触发。
const selectedServerId = '2'; // 替换为 UI 选中的原始 serverId。
const actualAccount = 'tester-001'; // 替换为 editAcount.string。
const auth = await http.login({ ...shared, account: actualAccount });
const { servers } = await http.getServerList({
    accountId: auth.account.accountId, channel: auth.account.channel,
    deviceId: 'device-001', clientVersion: '1.0.0',
});
// 用真实账号最新列表重新校验选择，不直接沿用预览列表中的条目。
const selected = servers.find(server => server.serverId === selectedServerId && server.enterable);
if (!selected) throw new Error('没有可进入的区服');
const entry = await http.enterServer({
    serverId: selected.serverId, channel: auth.account.channel,
    deviceId: 'device-001', clientVersion: '1.0.0',
});
// 下一步：连接 selected.address；将 entry.gameLoginTicket 原样传给 ReqUserLogin。
// ReqUserLogin.zoneId 使用票据对应的入口区服 ID：selected.ext.entryZoneId，
// 缺省时使用纯数字 selected.serverId。2 服合到 1 服时，serverId="2"、zoneId=2。
// ext.routeZoneId=1 仅表示实际路由目的地，不改写登录入口 ID。
```

当前开发登录请求默认发送 `platformToken: ""`；之后提供的非空凭证仍会原样传给登录服。`login` 成功后在内存保存响应的 `data.token`；后两个接口自动使用它发送 `Authorization: Bearer <token>`。`gameLoginTicket` 是短期游戏登录票据，不会替换该 JWT。内部开发渠道是否开放由服务端配置决定。

列表预览不是匿名接口，缓存账号或占位账号都须通过服务器的账号和渠道鉴权。当前输入账号登录后必须按新的 `accountId` 再取列表，角色摘要以该次列表为准。第二步失败重试时，`LoginMgr.loginServer` 会重新鉴权、刷新列表并领取新票据。

`LoginMgr` 在非数字 `serverId` 且没有 `ext.entryZoneId` 时，允许通过第二步 `loginServer` 的 `ServerLoginOptions.zoneId` 明确提供入口 ID；选项与纯数字 `serverId` 或已有 `entryZoneId` 不一致时，在领取票据前拒绝。`ext.routeZoneId` 是网关路由信息，可能因列表缓存而过时，客户端不据此改写票据对应的入口区服。

所有接口使用 POST/JSON。HTTP 200 仍检查 `code === 0`，成功 Promise 返回 `data`；失败抛出 `HttpRequestError`，通过 `kind` 区分 `config/network/timeout/abort/http/protocol/business`，通过 `code` 判断业务错误。HTTP 错误保留 `status`，业务错误保留 `response`。JSON long 超出 JavaScript 安全整数范围时拒绝处理，避免静默使用失真的账号/UID。不会自动重试生成登录令牌或入服票据的请求。

`onEvent(listener)` 订阅 `send/receive/error`，返回取消订阅函数。`receive` 包含统一响应（业务失败同样触发），`error` 包含结构化错误；响应中可能有登录凭证，业务层不要直接打印整个事件。`abortAll()` 取消全部在途请求，`clearToken()` 清理内存 JWT 并使尚未提交的登录结果失效。后一次登录会替代前一次登录，前次迟到响应不会覆盖新账号的 JWT。修改登录服地址时会清理旧 JWT；存在在途请求时须先结束或取消再修改地址。

`/api/server/report` 与 `/api/role/report` 是逻辑服内部上报接口，使用 `X-Server-Secret`，不属于客户端登录流程。

离线验证：在 Client 根目录运行 `node --test proto/tools/http.test.js`。实际服务器地址、CORS、HTTPS/WSS 和真机平台需在部署环境联调。
