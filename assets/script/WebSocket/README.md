# 网络通信

本目录按服务器 `trunk/proto/index.html` 和 `WebSocket客户端协议接入说明.md` 对接。HTTP 登录服使用 JSON，游戏网关使用带长度前缀的 WebSocket 二进制 Protobuf 消息。

## 文件

| 文件 | 职责 |
| --- | --- |
| `Http/HttpProtocol.ts` | 登录、区服列表、入服的请求与响应类型 |
| `Http/HttpNetworkMgr.ts` | HTTP POST 收发、Bearer JWT、超时、错误与收发事件 |
| `WsPacket.ts` | 大端封包、多包拆解、int64 sequence、普通/XOR 数据和长度校验 |
| `ProtoNetworkMgr.ts` | 编码 Req、解码 Res/Notify、请求匹配、事件与连接生命周期 |
| `GameWebSocket.ts` | 使用所选区服的完整 `address` 建立网关连接 |
| `../GamePlay/Login/LoginMgr.ts` | 使用指定账号预览区服；玩家确认后以真实账号重新鉴权、刷新列表并完成游戏登录 |
| `proto/ProtoDefined.ts`、`proto/ProtoTypes.d.ts` | 生成的协议编解码器与 TypeScript 声明 |
| `ProtoMessageType.ts`、`ProtoRoutes.ts` | 生成的消息枚举和 messageId 映射 |
| `ProtoConfig.ts` | 连接、心跳、封包参数；地址以登录服返回为准 |

## 协议生成

在 Client 根目录运行：

```powershell
npm run proto
npm run proto:watch
npm run proto:check
npm run proto:check -- --strict
```

源文件直接读取同级 `../proto/protocol`，即当前项目的 `D:\Project\trunk\proto\protocol`，递归加载 `.proto` 与其中的 `routes.json`。`Client/proto` 中的旧协议不会参与新产物生成。Cocos 的 protobuf 构建入口也委托同一套工具。

`routes.json` 是消息名到整数 ID 的映射，值直接写入线路的 messageId。当前包括 `ReqUserLogin=131101`、`ResUserLogin=311101`、`ReqClientHeartbeat=120002`、`ResClientHeartbeat=210002` 和 `ErrorResponse=1000`。`Req` 为请求，`Res` 为响应，`Notify` 为接收推送；`ErrorResponse` 是特殊错误接收消息。网络层根据每个下行包的真实 messageId 选择对应解码器，body 直接是该消息的 Protobuf 字节。

运行生成命令后，若 Creator 预览已打开，应完整停止并重新运行预览，或刷新预览页面，让协议模块和网络单例重新加载；只生成磁盘文件不会替换现有运行实例中的协议。

## 登录与选服

使用方法见 [PROTO_USAGE.md](PROTO_USAGE.md)。当前 `LoginMgr` 开发默认 HTTP 地址为 `http://192.168.0.9:8080`，默认渠道为 `internal-dev`；正式渠道通过 `LoginMgr.configure` 配置登录地址、SDK 凭证、设备和版本信息。是否允许内部渠道直登由服务端决定。

`await LoginMgr.sendLoginReq(previewAccount)` 使用指定账号鉴权并请求列表，返回 `HttpServerInfo[]` 供界面选服。`Loading.connectServer` 优先使用本地缓存的账号，没有有效缓存时使用占位账号 `server-list-preview`。玩家点击登录时，调用 `await LoginMgr.loginServer(serverId, userName, options?)`，其中 `userName` 是输入框的真实账号。管理器重新以该账号 HTTP 登录、刷新该账号列表，确认所选区服仍可见且可进入后，才领取匹配真实账号的票据并连接游戏服。预览 JWT 不直接用于真实玩家票据，真实账号的角色摘要和连接地址以刷新结果为准。

HTTP 使用原始 `serverId` 领取票据；WebSocket 地址原样使用列表中选中区服的 `address`。`ReqUserLogin.zoneId` 必须是票据对应的逻辑入口区服 ID，读取 `ext.entryZoneId`，缺省时使用纯数字 `serverId`。例如 2 服合到 1 服，列表 `serverId="2"`、`ext.entryZoneId=2`、`ext.routeZoneId=1`，HTTP 入服仍用 `serverId="2"`，WebSocket 登录也使用 `zoneId=2`。`routeZoneId` 仅表示网关实际路由目的地，可能因列表缓存而过时，不用于改写登录 zoneId；实际合服路由由服务器处理。

只有非数字 `serverId` 且没有 `entryZoneId` 时，才通过 `loginServer` 的 `ServerLoginOptions.zoneId` 明确配置入口 ID。提供的选项与纯数字 `serverId` 或 `entryZoneId` 不一致时，在领取票据前报错；非法入口 ID 同样阻止登录。`zoneId/subChannel/langId` 可在第二步覆盖，未传时沿用本次第一步配置的默认值。

第一步不传 `serverId/selectServer`，实际登录必须在玩家确认后调用第二步，并传入真实账号。第二步沿用预览时的地址、渠道、设备、平台和版本配置；失败后再次调用 `loginServer` 会重新鉴权、刷新真实账号列表并领取新票据，不重放旧票据。当前占位账号预览依赖服务器开放相应开发渠道；正式渠道需服务端提供匹配的预览鉴权方式。

`Loading.start` 从 `LocalStorageCache.getInstance('login')` 的 `account` 键读取账号，仅接受去除首尾空白后非空的字符串，并回填 `editAcount.string`。在线模式下随后调用 `connectServer`，优先使用缓存账号获取预览列表，无有效缓存时使用 `server-list-preview`；`Loading.login` 在玩家点击后读取当前输入，校验通过后先缓存去除首尾空白的账号，再按当前选服调用第二步，因此网络登录失败也会保留该账号。实际登录以当前输入为准。游戏登录和资源加载都成功后进入游戏。单机模式保持本地加载。

## 线路与生命周期

游戏逻辑包为 `rawLength:int32 + messageId:int32 + sequence:int64 + bodyLength:int32 + body + flags:uint8`，头部大端，`flags=0`。`rawLength` 不包含自身 4 字节；payload 长度为 `17+bodyLength`。带 `0x10000000` 标记的 payload 按服务器固定 XOR 密钥逐包还原。每条完整 WebSocket Message 独立解析，支持多逻辑包；坏包关闭连接。

`send` 返回 `高32位:低32位` 的 sequence 匹配键；`request` 按 sequence 和预期 Res 名完成 Promise。Notify 独立派发。下行 Protobuf int64 转为十进制字符串，避免精度损失。HTTP JSON long 超出 JavaScript 安全整数范围时拒绝处理。

每条成功解码的服务器消息都按协议名派发给 `EventManager.Instance`，事件为 `{ detail: 解码业务对象, header: { messageId, sequenceKey }, messageName }`。`BaseMgr` 可在 `initEvent` 中用 `this.addEvent(ProtoServerMessageType.ResRoleInfo, handler, this)` 接收；完整示例及 `eventRegistor/unRegistorEvent` 生命周期见 [PROTO_USAGE.md](PROTO_USAGE.md)。`ProtoResponseType/ProtoNotifyType` 也可作为监听键。即使业务使用 `send`、没有匹配中的 `request` 或收到主动推送，协议事件仍会派发；未知消息或缺少编解码器时只派发 `RAW_MESSAGE`。

离线发送直接失败。断线结束当前连接全部待响应请求，不缓存、不重发旧业务包。`GameWebSocket` 关闭自动重连；可再次调用 `LoginMgr.loginServer(serverId, userName)`，重新进行真实账号鉴权并领取新票据。若需重建预览列表与配置上下文，先调用 `sendLoginReq` 再选服。手动 `GameWebSocket.reconnect` 只恢复传输连接，不代表已完成业务登录。

HTTP 业务成功码为 `0`，游戏登录成功码为 `200`。`1000` 通用错误按生成的 `ErrorResponse` 解码，同名协议事件保留原始 `errorCode/errorMessage/sourceCode/timestamp/params` 字段。另通过 `RESULT_ERROR` 派发兼容错误对象，增加 `code=errorCode`、`message=errorMessage`。这两个事件各派发一次，同时接入项目 EventManager 和 EventTarget。`sequence` 与 `sourceCode` 匹配当前待响应请求时，还会结束该请求。`timestamp` 等下行 int64 保持十进制字符串。

当前已生成 `ReqClientHeartbeat/ResClientHeartbeat` 及路由。连接建立后立即发送一次应用心跳，之后默认每 20 秒发送，响应等待超时为 10 秒，失败时关闭该连接。请求的 `timestamp` 为客户端毫秒时间；响应的 `serverTime` 是 Unix 秒，下行对象中为十进制字符串，不要直接当毫秒使用。间隔和超时分别由 `ProtoConfig.HEARTBEAT.INTERVAL/TIMEOUT` 配置。WebSocket 控制帧 Ping/Pong 由平台 WebSocket 实现处理。

`GameWebSocket` 在连接前注册心跳响应监听，每次有效回包自动调用 `GlobalData.serverData.setSeverTimer` 校准服务器时间；`getServerTime()` 仍返回毫秒并持续推进。心跳的 `timezoneOffsetSeconds` 是相对 UTC 的秒偏移（东为正），调用时除以 3600 转为接口要求的小时偏移；0 表示 UTC。缺失、为零或超出有效范围的时间值不会覆盖当前时间。

## 本地验证

```powershell
npm run proto:check
npm run proto:test
```

这些检查覆盖协议生成、二进制封包、HTTP 收发及登录编排的离线传输桩。实际服务端鉴权、选服配置、Cocos 预览和原生设备仍需联调。
