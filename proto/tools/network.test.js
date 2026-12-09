'use strict';

// 执行真实协议与网络管理器；内存 WebSocket 只替换传输层，不依赖运行中的服务器。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { stripTypeScriptTypes } = require('node:module');
const { test } = require('node:test');

const ROOT = path.resolve(__dirname, '../..');

function load(file, bindings, names) {
    let source = fs.readFileSync(path.join(ROOT, file), 'utf8')
        .replace(/^\s*import\s+[^;]+;\s*$/gm, '')
        .replace(/^\s*@(?:ccclass|property|child|comp)\([^\r\n]*\)\s*$/gm, '');
    source = stripTypeScriptTypes(source, { mode: 'transform' })
        .replace(/^export\s*\{[^}]*\};?\s*$/gm, '')
        .replace(/\bexport\s+(?=(?:class|const|let|var|function)\b)/g, '');
    return new Function(...Object.keys(bindings), source + '\nreturn { ' + names.join(', ') + ' };')(...Object.values(bindings));
}

const packet = load('assets/script/WebSocket/WsPacket.ts', {}, [
    'packPacket', 'decodeWsMessage', 'sequenceKey', 'MAX_WS_MESSAGE', 'MAX_PAYLOAD', 'ENCRYPT_FLAG',
]);

function runtime(options = {}) {
    class MemoryWebSocket {
        static OPEN = 1;
        static instances = [];
        constructor(url) {
            this.url = url;
            this.readyState = 0;
            this.sent = [];
            MemoryWebSocket.instances.push(this);
            if (!options.manualOpen) queueMicrotask(() => this.open());
        }
        open() {
            if (this.readyState !== 0) return;
            this.readyState = 1;
            this.onopen?.({});
        }
        send(data) {
            assert.equal(this.readyState, 1);
            if (this.throwSend) throw new Error('send failure');
            this.sent.push(Uint8Array.from(new Uint8Array(data)));
        }
        receive(bytes) {
            this.onmessage?.({ data: Uint8Array.from(bytes).buffer });
        }
        close(code = 1000, reason = '') {
            this.readyState = 3;
            this.closeCode = code;
            this.onclose?.({ code, reason });
        }
    }

    const { pbType } = load('assets/script/WebSocket/proto/ProtoDefined.ts', {
        $protobuf: require('protobufjs/minimal.js'),
    }, ['pbType']);
    const types = load('assets/script/WebSocket/ProtoMessageType.ts', {}, ['ProtoRequestType', 'ProtoServerMessageType']);
    const routes = load('assets/script/WebSocket/ProtoRoutes.ts', {}, ['PROTO_ROUTES', 'PROTO_ROUTES_TEST_ONLY']);
    const { ProtoConfig } = load('assets/script/WebSocket/ProtoConfig.ts', routes, ['ProtoConfig']);
    ProtoConfig.HEARTBEAT.ENABLED = false;
    ProtoConfig.CONNECTION.CONNECT_TIMEOUT = 100;
    options.setup?.({ pbType, ...types, ProtoConfig });

    const { EventManager } = load('assets/script/Common/EventManager.ts', {}, ['EventManager']);
    const warnings = [];
    const exports = load('assets/script/WebSocket/ProtoNetworkMgr.ts', {
        ...types, ...packet, ProtoConfig, EventManager, protoCodecs: pbType,
        _decorator: { ccclass: () => value => value },
        warn: (...args) => warnings.push(args),
        WebSocket: MemoryWebSocket,
    }, ['ProtoNetworkMgr', 'ProtoRequestError']);
    const network = exports.ProtoNetworkMgr.instance;
    return { ...types, ...exports, network, pbType, ProtoConfig, EventManager, MemoryWebSocket, warnings };
}

async function connected(t, options) {
    const r = runtime(options);
    t.after(() => r.network.disconnect());
    assert.equal(await r.network.connect('ws://memory.test/ws'), true);
    r.socket = r.MemoryWebSocket.instances.at(-1);
    return r;
}

function serverPacket(r, name, data, sequence = 1, encrypted = true) {
    const codec = r.pbType[name];
    return packet.packPacket(
        r.ProtoConfig.PROTO_ROUTES[name],
        sequence,
        codec.encode(codec.fromObject(data)).finish(),
        encrypted,
    );
}

function join(...frames) {
    return Uint8Array.from(frames.flatMap(frame => [...frame]));
}

function subscribeProtocol(r, name) {
    const project = [];
    const native = [];
    const pendingAtDispatch = [];
    r.EventManager.Instance.addListener(name, event => {
        project.push(event);
        pendingAtDispatch.push(r.network.pending.size);
    }, project);
    r.network.addEventListener(name, event => native.push(event));
    return { project, native, pendingAtDispatch };
}

function checkProtocolEvent(events, index, name, messageId, sequenceKey) {
    const project = events.project[index];
    const native = events.native[index];
    assert.ok(project && native, `${name} should reach both event entries`);
    assert.equal(native.messageName, name);
    assert.deepEqual(native.header, { messageId, sequenceKey });
    assert.equal(native.detail, project, 'both entries should share the decoded protobuf object');
    assert.equal(typeof project, 'object');
    return project;
}

test('封包逐字节符合普通与 XOR 固定心跳向量，空 body 为 21 字节', () => {
    const body = Uint8Array.from([0x08, 0x80, 0xd0, 0x95, 0xff, 0xbc, 0x31]);
    const plain = '000000180001d4c20000000000000001000000070880d095ffbc3100';
    const xor = '100000186a64b0ab0063636a6564690163636a626ce9d0f69cd65464';
    for (const [encrypted, hex] of [[false, plain], [true, xor]]) {
        const bytes = packet.packPacket(120002, 1, body, encrypted);
        assert.equal(Buffer.from(bytes).toString('hex'), hex);
        const decoded = packet.decodeWsMessage(bytes)[0];
        assert.equal(decoded.messageId, 120002);
        assert.equal(decoded.sequenceKey, '0:1');
        assert.deepEqual(decoded.body, body);
    }
    assert.equal(packet.packPacket(120002, 1).length, 21);
});

test('同消息多包逐包重置 XOR 密钥，带偏移视图与 64 位下行序列号保持精度', () => {
    const frame = packet.packPacket(210003, 0x100000001, Uint8Array.of(8, 1), true);
    const high = packet.packPacket(210003, 1);
    const view = new DataView(high.buffer);
    view.setUint32(8, 0xffffffff, false);
    view.setUint32(12, 0xfffffffe, false);
    const all = join(Uint8Array.of(99), frame, frame, high, Uint8Array.of(88));
    const messages = packet.decodeWsMessage(all.subarray(1, -1));
    assert.deepEqual(messages.map(m => m.sequenceKey), ['1:1', '1:1', '4294967295:4294967294']);
    assert.deepEqual(messages[0].body, Uint8Array.of(8, 1));
    assert.equal(packet.sequenceKey(Number.MAX_SAFE_INTEGER), '2097151:4294967295');
});

test('上行与下行遵守 1MiB 上限，非法字段及截断均拒绝', () => {
    const max = packet.packPacket(1, 1, new Uint8Array(packet.MAX_WS_MESSAGE - 21));
    assert.equal(max.length, packet.MAX_WS_MESSAGE);
    assert.throws(() => packet.packPacket(1, 1, new Uint8Array(packet.MAX_WS_MESSAGE - 20)));
    for (const seq of [0, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => packet.packPacket(1, seq));
    for (const id of [0, -1, 1.5, 0x80000000]) assert.throws(() => packet.packPacket(id, 1));
    const down = new Uint8Array(packet.MAX_PAYLOAD + 4);
    const v = new DataView(down.buffer);
    v.setInt32(0, packet.MAX_PAYLOAD, false);
    v.setInt32(4, 1, false);
    v.setInt32(16, packet.MAX_PAYLOAD - 17, false);
    assert.equal(packet.decodeWsMessage(down)[0].body.length, packet.MAX_PAYLOAD - 17);
    const base = packet.packPacket(1, 1);
    const bad = [new Uint8Array(), base.slice(0, 3), base.slice(0, -1), join(base, Uint8Array.of(0))];
    for (const [offset, value] of [[0, -1], [0, 16], [0, packet.MAX_PAYLOAD + 1], [16, -1], [16, 1], [4, 0]]) {
        const bytes = base.slice();
        new DataView(bytes.buffer).setInt32(offset, value, false);
        bad.push(bytes);
    }
    const flags = base.slice();
    flags[20] = 1;
    bad.push(flags);
    for (const bytes of bad) assert.throws(() => packet.decodeWsMessage(bytes));
});

test('请求按序列号匹配并从双事件入口派发，支持乱序回包与未知推送', async t => {
    const r = await connected(t);
    const events = subscribeProtocol(r, 'ResClientReconnect');
    const raw = [];
    r.network.addEventListener(r.ProtoNetworkMgr.EventType.RAW_MESSAGE, e => raw.push(e.detail));

    const first = r.network.request(r.ProtoRequestType.ReqClientReconnect, { uid: '9007199254740993', reconnectToken: 't1' });
    const second = r.network.request(r.ProtoRequestType.ReqClientReconnect, { uid: '9007199254740995', reconnectToken: 't2' });
    assert.equal(r.socket.binaryType, 'arraybuffer');

    const sentFirst = packet.decodeWsMessage(r.socket.sent[0])[0];
    assert.equal(sentFirst.messageId, 120003);
    assert.equal(sentFirst.sequenceKey, '0:1');
    assert.equal(r.pbType.ReqClientReconnect.decode(sentFirst.body).uid.toString(), '9007199254740993');

    r.socket.receive(join(
        serverPacket(r, 'ResClientReconnect', { result: 0, newSessionId: 'second', serverTime: '1700000002' }, 2, true),
        packet.packPacket(700001, 1, Uint8Array.of(8, 9)),
        serverPacket(r, 'ResClientReconnect', { result: 0, newSessionId: 'first', serverTime: '1700000001' }, 1, false),
    ));

    const firstRes = await first;
    const secondRes = await second;
    assert.equal(firstRes.newSessionId, 'first');
    assert.equal(secondRes.newSessionId, 'second');
    assert.equal(firstRes.serverTime, '1700000001');
    assert.equal(raw.length, 1);
    assert.equal(raw[0].header.messageId, 700001);
    assert.equal(events.project.length, 2);
    assert.equal(events.native.length, 2);
    assert.equal(checkProtocolEvent(events, 0, 'ResClientReconnect', 210003, '0:2'), secondRes);
    assert.equal(checkProtocolEvent(events, 1, 'ResClientReconnect', 210003, '0:1'), firstRes);
    assert.equal(r.network.pending.size, 0);
});

test('支持 registerBusinessConfirmCodes 放行业务确认码与自定义成功码', async t => {
    const r = await connected(t);
    const errors = subscribeProtocol(r, r.ProtoNetworkMgr.EventType.RESULT_ERROR);

    const rejected = r.network.request(r.ProtoRequestType.ReqClientReconnect, {});
    const rejection = assert.rejects(rejected, err => err.detail?.code === 501);
    r.socket.receive(serverPacket(r, 'ResClientReconnect', { result: 501, message: 'retry needed' }, 1));
    await rejection;
    assert.equal(errors.project.length, 1);

    r.network.registerBusinessConfirmCodes(r.ProtoServerMessageType.ResClientReconnect, [10502]);
    const confirmReq = r.network.request(r.ProtoRequestType.ReqClientReconnect, {});
    r.socket.receive(serverPacket(r, 'ResClientReconnect', { result: 10502, message: 'confirm price' }, 2));
    const confirmRes = await confirmReq;
    assert.equal(confirmRes.result, 10502);
    assert.equal(errors.project.length, 1);
});

test('ErrorResponse 按 sourceCode 与 sequence 匹配并兼容 code/message 字段', async t => {
    const r = await connected(t);
    const errors = [];
    const projectErrors = [];
    const decodedErrors = subscribeProtocol(r, r.ProtoServerMessageType.ErrorResponse);
    r.network.addEventListener(r.ProtoNetworkMgr.EventType.RESULT_ERROR, e => errors.push(e.detail));
    r.EventManager.Instance.addListener(r.ProtoNetworkMgr.EventType.RESULT_ERROR, data => projectErrors.push(data), projectErrors);

    const promise = r.network.request(r.ProtoRequestType.ReqClientReconnect, {});
    let rejected;
    const rejection = assert.rejects(promise, error => {
        rejected = error;
        return error.message === 'token expired'
            && error.detail.code === 501
            && error.detail.errorCode === 501
            && error.detail.sourceCode === 120003;
    });

    r.socket.receive(serverPacket(r, 'ErrorResponse', {
        errorCode: 501, errorMessage: 'other source', sourceCode: 9, timestamp: '1700000000000',
    }, 1));
    assert.equal(r.network.pending.size, 1);
    assert.equal(errors.length, 1);

    r.socket.receive(serverPacket(r, 'ErrorResponse', {
        errorCode: 501, errorMessage: 'token expired', sourceCode: 120003, timestamp: '1700000000000',
    }, 1));
    await rejection;
    assert.equal(r.network.pending.size, 0);
    assert.equal(errors.length, 2);
    assert.equal(projectErrors.length, 2);
    assert.equal(errors[1], rejected.detail);
    assert.equal(decodedErrors.project.length, 2);
});

function installErrorUI(t, r, notices, commonRows, gameRows = []) {
    const _decorator = { ccclass: () => value => value };
    const Component = class {};
    const Tools = { insertArr: (array, value) => array.push(value), getClsName: type => type.name };
    const { BaseComp } = load('assets/script/Component/BaseComp.ts', {
        _decorator, Component, EventManager: r.EventManager, Tools,
    }, ['BaseComp']);
    const { BaseMgr } = load('assets/script/Common/BaseMgr.ts', { _decorator, EventManager: r.EventManager }, ['BaseMgr']);
    const { LangMgr, lang } = load('assets/script/Common/LangMgr.ts', { BaseMgr }, ['LangMgr', 'lang']);
    LangMgr.getInstance().setTables(null, null, commonRows, gameRows);
    const ConfigMgr = { instance: { ServerNoticeData: notices } };
    const utils = load('assets/script/Common/ServerErrorUtil.ts', { ConfigMgr, lang }, ['formatServerErrorText', 'resolveServerErrorCode']);
    const windows = [];
    const flyNotices = [];
    const CHECK_TYPE = { CONFIRM: 0, CHECK: 1 };
    class CheckBox {
        node = { active: false };
        showWin(data) {
            this.data = data;
            this.node.active = true;
            ui.SetOpeningWin(this, true);
            windows.push(data);
        }
        getData() { return this.data; }
    }
    const { UIMananger } = load('assets/script/Component/UIMananger.ts', {
        _decorator, Component, Tools, CheckBox, CHECK_TYPE, lang, isValid: () => true,
    }, ['UIMananger']);
    const ui = new UIMananger();
    ui.onLoad();
    ui.win.set('CheckBox', new CheckBox());
    ui.showFlyNotice = content => flyNotices.push(content);
    const { GameLogic } = load('assets/script/Component/GameLogic.ts', {
        _decorator, BaseComp, ProtoNetworkMgr: r.ProtoNetworkMgr, CheckBox, CHECK_TYPE, ConfigMgr, UIMananger, lang, ...utils,
    }, ['GameLogic']);
    const logic = new GameLogic();
    logic.CheckAndRegister();
    t.after(() => logic.clear());
    return { logic, windows, flyNotices, UIMananger, BaseMgr };
}

test('ErrorResponse 经 GameLogic 使用当前语言弹窗、飘字、8002 重登与兜底', async t => {
    const r = await connected(t);
    const notices = new Map([
        [501, { type: 1, LangId: 10009 }],
        [1000, { type: 2, LangId: 10000 }],
        [503, { type: 0 }],
        [8002, { type: 1, LangId: 10010 }],
        [10817, { type: 2, LangId: 10484 }],
    ]);
    const ui = installErrorUI(t, r, notices, [
        { id: 211, text: 'Notice' },
        { id: 10009, text: 'Server unavailable' },
        { id: 10010, text: 'Logged in elsewhere' },
        { id: 10000, text: 'Unknown error' },
        { id: 10484, text: 'Requires {0}, current {1}' },
    ], [{ id: 20001, text: 'Gold' }]);

    r.socket.receive(serverPacket(r, 'ErrorResponse', { errorCode: 501, errorMessage: '' }, 1));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(ui.windows.length, 1);
    assert.equal(ui.windows[0].content, 'Server unavailable');

    r.socket.receive(serverPacket(r, 'ErrorResponse', {
        errorCode: 10817,
        params: [{ paramType: 1, value: '20001' }, { paramType: 0, value: '5' }],
    }, 2));
    r.socket.receive(serverPacket(r, 'ErrorResponse', { errorCode: 99999 }, 3));
    r.socket.receive(serverPacket(r, 'ErrorResponse', { errorCode: 503 }, 4));
    assert.deepEqual(ui.flyNotices, ['Requires Gold, current 5', 'Unknown error (99999)']);

    r.socket.receive(serverPacket(r, 'ErrorResponse', { errorCode: 8002 }, 5));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(ui.windows.length, 2);
    assert.equal(ui.windows[1].content, 'Logged in elsewhere');
    assert.equal(typeof ui.windows[1].confirmFunc, 'function');
});

function createWindowManagerForDestroyTest(createManagedPrefab) {
    const { UIMananger } = load('assets/script/Component/UIMananger.ts', {
        _decorator: { ccclass: () => value => value },
        Component: class {},
        Tools: { getClsName: type => type.name },
        Vec2: { ZERO: {} },
        AssetMgr: { createManagedPrefab },
        isValid: (value, strictMode) => value != null && !value.destroyed && !(strictMode && value.toDestroy),
        log() {},
    }, ['UIMananger']);
    const ui = new UIMananger();
    ui.onLoad();
    return ui;
}

function destroyWindowManager(ui) {
    ui.toDestroy = true;
    ui.onDestroy();
    // 模拟 Cocos 析构时清除实例持有的队列和 Map 引用。
    ui._showQueue = null;
    ui._loadingWins = null;
    ui._winShowTokens = null;
    ui.win = null;
    ui.destroyed = true;
}

test('管理器销毁后共享加载的开窗请求仍返回实例或原加载错误', { timeout: 1000 }, async () => {
    class SharedWin {}
    class FailedWin {}
    const sharedLoad = Promise.withResolvers();
    const failedLoad = Promise.withResolvers();
    const loadError = new Error('prefab load failed');
    const loadPaths = [];
    const ui = createWindowManagerForDestroyTest(url => {
        loadPaths.push(url);
        return url === 'Windows/SharedWin' ? sharedLoad.promise : failedLoad.promise;
    });
    let showCount = 0;
    let destroyCount = 0;
    const win = {
        node: {
            destroy() {
                destroyCount++;
            },
        },
        showWin() {
            showCount++;
        },
    };
    const requests = [ui.showWin(SharedWin), ui.showWin(SharedWin), ui.showWin(FailedWin)];
    const settled = Promise.allSettled(requests);
    destroyWindowManager(ui);
    sharedLoad.resolve(win);
    failedLoad.reject(loadError);

    assert.deepEqual(loadPaths, ['Windows/SharedWin', 'Windows/FailedWin']);
    assert.deepEqual(await settled, [
        { status: 'fulfilled', value: win },
        { status: 'fulfilled', value: win },
        { status: 'rejected', reason: loadError },
    ]);
    assert.equal(showCount, 0);
    assert.equal(destroyCount, 1);
});

test('开窗队列在管理器销毁后仍传回已先发生的加载失败', { timeout: 1000 }, async () => {
    class FailingWin {}
    const loading = Promise.withResolvers();
    const loadError = new Error('queue head load failed');
    const ui = createWindowManagerForDestroyTest();
    ui.getOrCreateWin = () => loading.promise;
    const request = ui.showWin(FailingWin);
    loading.reject(loadError);
    destroyWindowManager(ui);

    await assert.rejects(request, error => error === loadError);
});

test('管理器销毁后预制体加载清理保留原异常', { timeout: 1000 }, async () => {
    class FailingWin {}
    const loading = Promise.withResolvers();
    const loadError = new Error('managed prefab load failed');
    const ui = createWindowManagerForDestroyTest(() => loading.promise);
    const request = ui.createWin('FailingWin', FailingWin, null);
    destroyWindowManager(ui);
    loading.reject(loadError);

    await assert.rejects(request, error => error === loadError);
});

test('超时、离线、缺失路由、发送失败和坏帧均及时处理', async t => {
    const r = await connected(t);
    await assert.rejects(r.network.request(r.ProtoRequestType.ReqClientReconnect, {}, undefined, 5), /超时/);
    assert.equal(r.network.pending.size, 0);
    assert.throws(() => r.network.send('ResClientReconnect', {}), /不是请求/);

    const route = r.ProtoConfig.PROTO_ROUTES.ReqClientReconnect;
    r.ProtoConfig.PROTO_ROUTES.ReqClientReconnect = null;
    assert.throws(() => r.network.send(r.ProtoRequestType.ReqClientReconnect, {}), /messageId/);
    r.ProtoConfig.PROTO_ROUTES.ReqClientReconnect = route;

    r.socket.throwSend = true;
    await assert.rejects(r.network.request(r.ProtoRequestType.ReqClientReconnect, {}), /发送失败/);
    assert.equal(r.network.isOnline(), false);
    assert.throws(() => r.network.send(r.ProtoRequestType.ReqClientReconnect, {}), /尚未连接/);
});

test('心跳立即发送毫秒 timestamp，回包校准服务器时间与时区', async t => {
    let localNow = 1800000000000;
    t.mock.method(Date, 'now', () => localNow);
    const r = runtime({
        setup: ({ ProtoConfig }) => {
            ProtoConfig.HEARTBEAT.ENABLED = true;
            ProtoConfig.HEARTBEAT.INTERVAL = 60000;
        },
    });
    const _decorator = { ccclass: () => value => value };
    const { BaseMgr } = load('assets/script/Common/BaseMgr.ts', { _decorator, EventManager: r.EventManager }, ['BaseMgr']);
    const { ServerData } = load('assets/script/Common/ServerData.ts', {}, ['ServerData']);
    const GlobalData = { serverData: new ServerData() };
    GlobalData.serverData.initData();
    const { GameWebSocket } = load('assets/script/WebSocket/GameWebSocket.ts', {
        _decorator, BaseMgr, GlobalData,
        ProtoNetworkMgr: r.ProtoNetworkMgr,
        ProtoConfig: r.ProtoConfig,
        ProtoServerMessageType: r.ProtoServerMessageType,
        UIMananger: { instance: { ShowReloginNotice() {} } },
        console: { ...console, warn: (...args) => r.warnings.push(args) },
    }, ['GameWebSocket']);
    const game = GameWebSocket.getInstance();
    t.after(() => game.unRegistorEvent());

    const origSend = r.MemoryWebSocket.prototype.send;
    t.mock.method(r.MemoryWebSocket.prototype, 'send', function (data) {
        origSend.call(this, data);
        const req = packet.decodeWsMessage(this.sent.at(-1))[0];
        assert.equal(req.messageId, 120002);
        this.receive(serverPacket(r, 'ResClientHeartbeat', { serverTime: '1700000000', timezoneOffsetSeconds: 28800 }, this.sent.length));
    });

    await game.initNetwork('ws://memory.test/ws');
    assert.equal(GlobalData.serverData.getServerTime(), 1700000000000);
    assert.equal(GlobalData.serverData.getTimezoneOffsetSeconds(), 28800);
    localNow += 1250;
    assert.equal(GlobalData.serverData.getServerTime(), 1700000001250);
    assert.equal(r.warnings.length, 0);
});
