'use strict';

// 运行真实 HTTP 管理器；只用内存 XHR 替换网络，无需启动登录服。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { stripTypeScriptTypes } = require('node:module');
const { test } = require('node:test');

const source = fs.readFileSync(path.resolve(__dirname,
    '../../assets/script/WebSocket/Http/HttpNetworkMgr.ts'), 'utf8').replace(/^import type[^\n]*\n/gm, '');
const runtime = stripTypeScriptTypes(source, { mode: 'transform' })
    .replace(/\bexport\s+(?=(?:class|const|let|var|function)\b)/g, '');
const { HttpNetworkMgr, HttpRequestError } = new Function(runtime + '\nreturn { HttpNetworkMgr, HttpRequestError };')();

class MemoryXHR {
    constructor() { this.headers = {}; this.status = 0; }
    open(method, url, async) { Object.assign(this, { method, url, async }); }
    setRequestHeader(name, value) { this.headers[name] = value; }
    send(body) { this.body = body; }
    respond(body, status = 200) {
        this.status = status;
        this.responseText = typeof body === 'string' ? body : JSON.stringify(body);
        this.onload?.();
    }
    abort() { this.onabort?.(); }
}

function createClient() {
    const requests = [];
    const events = [];
    const client = new HttpNetworkMgr({ baseUrl: 'http://127.0.0.1:8080/' }, () => {
        const xhr = new MemoryXHR();
        requests.push(xhr);
        return xhr;
    });
    client.onEvent(event => events.push(event));
    return { client, requests, events };
}

const loginRequest = {
    channel: 'internal-dev', platform: 'internal', account: 'tester-001',
    deviceId: 'device-curl-001', clientVersion: '1.0.0', platformToken: '', ext: { source: 'test' },
};
const account = { accountId: 1001, channel: 'internal-dev', platform: 'internal', platformAccount: 'tester-001' };
const loginData = { token: 'login-token', expireAt: '2026-07-01T12:00:00Z', account, needSelectServer: true };
const listRequest = { accountId: 1001, channel: 'internal-dev', deviceId: 'device-curl-001', clientVersion: '1.0.0' };
const enterRequest = { serverId: 's1', channel: 'internal-dev', deviceId: 'device-curl-001', clientVersion: '1.0.0' };
const server = {
    serverId: 's1', serverName: '测试1服', status: 1, recommend: true,
    socketHost: '127.0.0.1', socketPort: 9001, address: 'wss://127.0.0.1:9001/ws',
    gameVersion: '1.0.0', currentOnline: 10, maxOnline: 1000, loadWeight: 1,
    enterable: true, ext: {}, roleSnapshot: null,
};
const enterData = {
    serverId: 's1', socketHost: '127.0.0.1', socketPort: 9001, gameVersion: '1.0.0',
    gameLoginTicket: 'game-ticket', ticketExpireAt: '2026-07-01T10:01:00Z', accountPassThrough: account,
};

test('HTTP 登录/列表/入服按文档发送 JSON、Bearer，保留完整 address 和游戏票据', async () => {
    const { client, requests, events } = createClient();
    const login = client.login(loginRequest, { requestId: 'docs-login-001' });
    assert.equal(requests[0].method, 'POST');
    assert.equal(requests[0].url, 'http://127.0.0.1:8080/api/auth/login');
    assert.equal(requests[0].async, true);
    assert.equal(requests[0].headers['Content-Type'], 'application/json');
    assert.equal(requests[0].headers['X-Request-Id'], 'docs-login-001');
    assert.equal(requests[0].headers.Authorization, undefined);
    assert.deepEqual(JSON.parse(requests[0].body), loginRequest);
    requests[0].respond({ code: 0, msg: 'success', data: loginData });
    assert.deepEqual(await login, loginData);
    assert.equal(client.getToken(), 'login-token');

    const list = client.getServerList(listRequest);
    assert.equal(requests[1].headers.Authorization, 'Bearer login-token');
    assert.equal(requests[1].url, 'http://127.0.0.1:8080/api/server/list');
    assert.deepEqual(JSON.parse(requests[1].body), listRequest);
    requests[1].respond({ code: 0, msg: 'success', data: { servers: [server] } });
    assert.equal((await list).servers[0].address, 'wss://127.0.0.1:9001/ws');

    const enter = client.enterServer(enterRequest, { timeout: 3000 });
    assert.equal(requests[2].timeout, 3000);
    assert.equal(requests[2].headers.Authorization, 'Bearer login-token');
    assert.deepEqual(JSON.parse(requests[2].body), enterRequest);
    requests[2].respond({ code: 0, msg: 'success', data: enterData });
    assert.deepEqual(await enter, enterData);
    assert.equal(client.getToken(), 'login-token', 'gameLoginTicket 不替换 Bearer');
    assert.deepEqual(events.map(e => e.type), ['send', 'receive', 'send', 'receive', 'send', 'receive']);
    client.clearToken();
    assert.equal(client.getToken(), '');
});

test('HTTP 200 的业务失败以业务码拒绝，包含原始响应', async () => {
    const { client, requests, events } = createClient();
    client.setToken('login-token');
    const promise = client.enterServer(enterRequest);
    requests[0].respond({ code: 12004, msg: '服务器已离线', data: null });
    await assert.rejects(promise, error => error instanceof HttpRequestError
        && error.kind === 'business' && error.code === 12004 && error.status === 200
        && error.response.data === null && error.path === '/api/server/enter');
    assert.deepEqual(events.map(e => e.type), ['send', 'receive', 'error']);
    assert.equal(requests[0].onload, null);
});

test('区分非业务 HTTP 状态、JSON 协议、超时、网络和取消错误', async () => {
    for (const [kind, complete] of [
        ['http', xhr => xhr.respond('Bad gateway', 502)],
        ['protocol', xhr => xhr.respond('<html>not json</html>')],
        ['protocol', xhr => xhr.respond({ code: 0, msg: 'success', data: null })],
        ['protocol', xhr => xhr.respond({ code: 0, msg: 'success', data: { token: 'bad' } })],
        ['protocol', xhr => xhr.respond({ code: 0, msg: 'success', data: { ...loginData, account: { ...account, accountId: 9007199254740992 } } })],
        ['timeout', xhr => xhr.ontimeout()],
        ['network', xhr => xhr.onerror()],
        ['abort', xhr => xhr.abort()],
    ]) {
        const { client, requests } = createClient();
        const promise = client.login(loginRequest);
        complete(requests[0]);
        await assert.rejects(promise, error => error.kind === kind);
        assert.equal(client.getToken(), '');
        assert.equal(requests[0].onerror, null);
    }
});

test('未鉴权、超出 JSON 安全整数、无效配置在发送前失败', async () => {
    const { client, requests } = createClient();
    await assert.rejects(client.getServerList(listRequest), error => error.kind === 'config');
    client.setToken('login-token');
    await assert.rejects(client.getServerList({ ...listRequest, accountId: 9007199254740992 }), error => error.kind === 'config');
    await assert.rejects(client.login(loginRequest, { requestId: 'bad\r\nHeader: value' }), error => error.kind === 'config');
    await assert.rejects(client.login(loginRequest, { timeout: 0 }), error => error.kind === 'config');
    assert.equal(requests.length, 0);
    assert.throws(() => client.configure({ baseUrl: 'ws://localhost:8080' }));
    assert.throws(() => client.setToken('bad\r\nHeader: value'));
});

test('取消全部在途请求，监听者异常不影响收发，换服务地址清理旧 token', async () => {
    const { client, requests } = createClient();
    client.setToken('login-token');
    client.onEvent(() => { throw new Error('listener'); });
    const one = client.getServerList(listRequest);
    const two = client.enterServer(enterRequest);
    assert.throws(() => client.configure({ baseUrl: 'https://another.example' }));
    client.abortAll();
    await assert.rejects(one, error => error.kind === 'abort');
    await assert.rejects(two, error => error.kind === 'abort');
    assert.ok(requests.every(xhr => xhr.onabort === null));
    client.configure({ baseUrl: 'https://another.example' });
    assert.equal(client.getToken(), '');
    client.setToken('restored-token');
    const list = client.getServerList(listRequest);
    requests[2].respond({ code: 0, msg: 'success', data: { servers: [] } });
    assert.deepEqual(await list, { servers: [] });
});

test('迟到的登录响应不会覆盖新登录账号或恢复已清理的 JWT', async () => {
    const { client, requests } = createClient();
    const older = client.login(loginRequest);
    const newer = client.login({ ...loginRequest, account: 'tester-002' });
    const newerData = { ...loginData, token: 'new-login-token',
        account: { ...account, accountId: 1002, platformAccount: 'tester-002' } };
    requests[1].respond({ code: 0, msg: 'success', data: newerData });
    await newer;
    requests[0].respond({ code: 0, msg: 'success', data: loginData });
    await assert.rejects(older, error => error.kind === 'abort');
    assert.equal(client.getToken(), 'new-login-token');
    const cancelled = client.login(loginRequest);
    client.clearToken();
    requests[2].respond({ code: 0, msg: 'success', data: loginData });
    await assert.rejects(cancelled, error => error.kind === 'abort');
    assert.equal(client.getToken(), '');
});
