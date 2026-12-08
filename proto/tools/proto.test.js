'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { stripTypeScriptTypes } = require('node:module');
const { test } = require('node:test');
const { build, getProtoDirectory } = require('./generator');

const OUTPUT_FILES = [
    'assets/script/WebSocket/proto/ProtoDefined.ts',
    'assets/script/WebSocket/proto/ProtoTypes.d.ts',
    'assets/script/WebSocket/ProtoMessageType.ts',
    'assets/script/WebSocket/ProtoRoutes.ts',
];

function write(filename, source) {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
    fs.writeFileSync(filename, source, 'utf8');
    return filename;
}

function createFixture(t) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'rpgcore-proto-test-'));
    const projectRoot = path.join(directory, 'client with spaces');
    const source = getProtoDirectory(projectRoot);
    t.after(() => {
        const resolved = path.resolve(directory);
        assert.ok(resolved.startsWith(path.resolve(os.tmpdir()) + path.sep));
        assert.ok(path.basename(resolved).startsWith('rpgcore-proto-test-'));
        fs.rmSync(resolved, { recursive: true, force: true });
    });
    write(path.join(source, 'shared/common.proto'), `syntax = "proto3";
package common;
enum Quality { COMMON = 0; RARE = 1; }
message Item {
    message Stats { int32 hp = 1; }
    string id = 1;
    Stats stats = 2;
    Quality quality = 3;
}
`);
    const protocol = `syntax = "proto3";
import "shared/common.proto";
// 协议号: 131101
// 描述: 客户端用户登录请求
message ReqUserLogin {
    // 用户账号（唯一标识）
    string account = 1;
    repeated common.Item items = 2;
    map<string, int64> counters = 3;
    string snake_case = 4;
}
message ResUserLogin { string message = 1; int64 uid = 2; }
message NotifyUser { string message = 1; }
`;
    const protocolPath = write(path.join(source, 'user/user.proto'), protocol);
    const routes = { ReqUserLogin: 131101, ResUserLogin: 311101, NotifyUser: 311102 };
    const routesPath = path.join(source, 'routes.json');
    const saveRoutes = () => write(routesPath, JSON.stringify(routes, null, 2) + '\n');
    saveRoutes();
    // 旧 Client/proto 的内容必须完全忽略，即使它包含非法协议和旧格式路由。
    write(path.join(projectRoot, 'proto/legacy.proto'), 'this is not a valid protobuf schema');
    write(path.join(projectRoot, 'proto/routes.json'), '{"routes":{"OldReq":{"moduleId":1,"commandId":1}}}');
    return { projectRoot, source, protocol, protocolPath, routes, routesPath, saveRoutes };
}

const generate = (fixture, options = {}) => build({ projectRoot: fixture.projectRoot, quiet: true, ...options });
const read = (fixture, relativePath) => fs.readFileSync(path.join(fixture.projectRoot, relativePath), 'utf8');
const snapshot = fixture => new Map(OUTPUT_FILES.map(filename => [filename, read(fixture, filename)]));
function unchanged(fixture, previous) {
    for (const [filename, contents] of previous) assert.equal(read(fixture, filename), contents, filename);
}

// 执行真正的生成代码和 protobuf runtime，避免通过桩 codec 掩盖生成错误。
function execute(source, expression) {
    let javascript = stripTypeScriptTypes(source, { mode: 'transform' });
    javascript = javascript
        .replace(/^import\s+\$protobuf\s+from\s+["']protobufjs\/minimal(?:\.js)?["'];?\s*$/m,
            'const $protobuf = __protobuf;')
        .replace(/^export\s+(const|let|var)\s+/gm, '$1 ')
        .replace(/^export\s*\{[^}]*\}\s*;?\s*$/gm, '');
    const sandbox = { __protobuf: require('protobufjs/minimal.js'), module: { exports: {} } };
    vm.runInNewContext(javascript + '\nmodule.exports = ' + expression + ';', sandbox, { timeout: 5000 });
    return sandbox.module.exports;
}

test('sibling protocol inputs generate Req/Res/Notify routes and exact protobuf wire bytes', async t => {
    const fixture = createFixture(t);
    const result = await generate(fixture, { strict: true });
    assert.equal(result.changed.length, OUTPUT_FILES.length);
    assert.equal(result.warnings.length, 0);
    assert.ok(result.dependencies.every(filename => filename.startsWith(fixture.source + path.sep)));
    const { pbType } = execute(read(fixture, OUTPUT_FILES[0]), '{ pbType }');
    const input = { account: '测试', items: [{ id: 'item1', stats: { hp: 99 }, quality: 'RARE' }],
        counters: { gold: '9007199254740993' }, snake_case: 'keep_case' };
    const encoded = pbType.ReqUserLogin.encode(pbType.ReqUserLogin.fromObject(input)).finish();
    const decoded = pbType.ReqUserLogin.decode(encoded);
    assert.equal(decoded.account, input.account);
    assert.equal(decoded.items[0].stats.hp, 99);
    assert.equal(decoded.items[0].quality, 1);
    assert.equal(decoded.counters.gold.toString(), '9007199254740993');
    assert.equal(decoded.snake_case, 'keep_case');
    assert.equal(pbType.Item.getTypeUrl(), 'type.googleapis.com/common.Item');
    assert.equal(pbType.Item.Stats.getTypeUrl(), 'type.googleapis.com/common.Item.Stats');
    const original = new (require('protobufjs').Root)();
    const origResolvePath = original.resolvePath.bind(original);
    original.resolvePath = (origin, target) => {
        const resolved = origResolvePath(origin, target);
        if (fs.existsSync(resolved)) return path.resolve(resolved);
        const fromRoot = path.resolve(fixture.source, target);
        return fs.existsSync(fromRoot) ? fromRoot : path.resolve(resolved);
    };
    original.loadSync([path.join(fixture.source, 'shared/common.proto'), fixture.protocolPath], { keepCase: true }).resolveAll();
    const originalType = original.lookupType('ReqUserLogin');
    assert.deepEqual(Buffer.from(encoded), Buffer.from(originalType.encode(originalType.fromObject(input)).finish()));
    const response = pbType.ResUserLogin.fromObject({ uid: '9007199254740993', message: 'ok' });
    assert.equal(pbType.ResUserLogin.decode(pbType.ResUserLogin.encode(response).finish()).uid.toString(), '9007199254740993');
    const enums = execute(read(fixture, OUTPUT_FILES[2]), '{ ProtoRequestType, ProtoResponseType, ProtoNotifyType, ProtoServerMessageType }');
    assert.deepEqual(Object.keys(enums.ProtoRequestType), ['ReqUserLogin']);
    assert.deepEqual(Object.keys(enums.ProtoResponseType), ['ResUserLogin']);
    assert.deepEqual(Object.keys(enums.ProtoNotifyType), ['NotifyUser']);
    assert.deepEqual(Object.keys(enums.ProtoServerMessageType).sort(), ['NotifyUser', 'ResUserLogin']);
    const { PROTO_ROUTES, PROTO_MESSAGE_NAMES } = execute(read(fixture, OUTPUT_FILES[3]), '{ PROTO_ROUTES, PROTO_MESSAGE_NAMES }');
    assert.equal(PROTO_ROUTES.ReqUserLogin, 131101);
    assert.equal(PROTO_ROUTES.ResUserLogin, 311101);
    assert.equal(PROTO_MESSAGE_NAMES[311101], 'ResUserLogin');
    assert.equal(PROTO_MESSAGE_NAMES[311102], 'NotifyUser');
    assert.equal(PROTO_MESSAGE_NAMES[131101], undefined);
    const enumSource = read(fixture, OUTPUT_FILES[2]);
    // proto 中的 // 注释必须以 JSDoc 形式出现在枚举成员和路由条目上，无注释的消息不生成空注释。
    assert.match(enumSource, /\/\*\*\n     \* 协议号: 131101\n     \* 描述: 客户端用户登录请求\n     \*\/\n    ReqUserLogin = 'ReqUserLogin',/);
    assert.match(enumSource, /\n    ResUserLogin = 'ResUserLogin',/);
    const routesSource = read(fixture, OUTPUT_FILES[3]);
    assert.match(routesSource, /协议号: 131101\n     \* 描述: 客户端用户登录请求\n     \*\/\n    'ReqUserLogin': 131101,/);
    assert.match(routesSource, /\n    311101: 'ResUserLogin' as ProtoServerMessageType,/);
    assert.match(read(fixture, OUTPUT_FILES[1]), /\/\*\* 用户账号（唯一标识） \*\/\n        account\?/);
    assert.deepEqual([...read(fixture, OUTPUT_FILES[1]).matchAll(/^export namespace (\w+)/gm)].map(match => match[1]), ['pbType']);
    assert.match(read(fixture, OUTPUT_FILES[1]), /interface IReqUserLogin/);
});

test('protocol-root imports and enumerated files share a canonical path', async t => {
    const fixture = createFixture(t);
    write(path.join(fixture.source, 'dto/AHero.proto'), `syntax = "proto3";
import "dto/ZAttribute.proto";
message HeroDetailDTO { repeated HeroAttributeDTO attributes = 1; }
`);
    write(path.join(fixture.source, 'dto/ZAttribute.proto'), `syntax = "proto3";
message HeroAttributeDTO { int32 attrId = 1; }
`);
    const result = await generate(fixture, { strict: true });
    assert.equal(result.messages.filter(message => message.name === 'HeroAttributeDTO').length, 1);
    const { pbType } = execute(read(fixture, OUTPUT_FILES[0]), '{ pbType }');
    const input = { attributes: [{ attrId: 42 }] };
    const message = pbType.HeroDetailDTO.fromObject(input);
    const decoded = pbType.HeroDetailDTO.decode(pbType.HeroDetailDTO.encode(message).finish());
    assert.equal(decoded.attributes[0].attrId, 42);
});

test('proto comments survive TS generation and comment-only edits invalidate check mode', async t => {
    const fixture = createFixture(t);
    write(path.join(fixture.source, 'shared/common.proto'), `syntax = "proto3";
package common;
// 物品品质
enum Quality {
    // 普通物品
    COMMON = 0;
    RARE = 1; // 稀有物品
}
/* 物品资料 */
message Item {
    /** 属性数据 */
    message Stats {
        // 生命值
        int32 hp = 1;
        // 属性品质
        enum Quality {
            // 基础属性品质
            COMMON = 0;
            RARE = 1; // 稀有属性品质
        }
    }
    string id = 1;
    Stats stats = 2;
    Quality quality = 3;
}
`);
    const protocol = fixture.protocol
        .replace('repeated common.Item items = 2;', '/* 物品列表 */\n    repeated common.Item items = 2;')
        .replace('map<string, int64> counters = 3;', '/**\n     * 计数器\n     * 按键记录数量\n     */\n    map<string, int64> counters = 3;')
        .replace('string snake_case = 4;', 'string snake_case = 4; // 原始字段名');
    write(fixture.protocolPath, protocol);
    await generate(fixture, { strict: true });
    const implementation = read(fixture, OUTPUT_FILES[0]);
    const declarations = read(fixture, OUTPUT_FILES[1]);
    assert.match(implementation, /@classdesc 协议号: 131101\n\s*\* 描述: 客户端用户登录请求/);
    assert.match(implementation, /@property \{string\|null\} \[account\] 用户账号（唯一标识）/);
    assert.match(implementation, /\* 物品列表\n\s*\* @member[^]*?ReqUserLogin\.prototype\.items/);
    assert.match(implementation, /\* 计数器\n\s*\* 按键记录数量\n\s*\* @member[^]*?ReqUserLogin\.prototype\.counters/);
    assert.match(implementation, /\* 原始字段名\n\s*\* @member[^]*?ReqUserLogin\.prototype\.snake_case/);
    assert.match(declarations, /描述: 客户端用户登录请求\n\s*\*\/\n\s*class ReqUserLogin/);
    for (const [comment, field] of [['用户账号（唯一标识）', 'account'], ['物品列表', 'items'], ['原始字段名', 'snake_case'], ['生命值', 'hp']]) {
        assert.ok(declarations.includes(`/** ${comment} */\n        ${field}?:`)
            || declarations.includes(`/** ${comment} */\n            ${field}?:`), field + ' interface comment');
        assert.match(declarations, new RegExp(`\\/\\*\\* ${comment} \\*\\/\\n\\s*public ${field}:`));
    }
    assert.match(declarations, /\* 计数器\n\s*\* 按键记录数量\n\s*\*\/\n\s*counters\?:/);
    assert.match(declarations, /\n            enum Quality \{\n                \/\*\* 基础属性品质 \*\/\n                COMMON = 0,\n                \/\*\* 稀有属性品质 \*\/\n                RARE = 1\n            \}/);
    assert.match(declarations, /\n    enum Quality \{\n        \/\*\* 普通物品 \*\/\n        COMMON = 0,\n        \/\*\* 稀有物品 \*\/\n        RARE = 1\n    \}/);
    for (const source of [implementation, declarations]) {
        for (const comment of ['物品资料', '属性数据', '物品品质', '普通物品', '稀有物品']) {
            assert.ok(source.includes(comment), comment);
        }
    }
    const { pbType } = execute(implementation, '{ pbType }');
    assert.equal(pbType.Item.Stats.decode(pbType.Item.Stats.encode({ hp: 99 }).finish()).hp, 99);
    assert.equal(pbType.Quality.RARE, 1);

    const before = snapshot(fixture);
    write(fixture.protocolPath, protocol.replace('用户账号（唯一标识）', '更新后的账号说明'));
    await assert.rejects(generate(fixture, { check: true, strict: true }), /过期/);
    unchanged(fixture, before);
    const result = await generate(fixture, { strict: true });
    assert.deepEqual(result.changed.map(filename => path.basename(filename)), ['ProtoDefined.ts', 'ProtoTypes.d.ts']);
    for (const filename of OUTPUT_FILES.slice(0, 2)) {
        assert.ok(read(fixture, filename).includes('更新后的账号说明'));
        assert.ok(!read(fixture, filename).includes('用户账号（唯一标识）'));
    }
    await generate(fixture, { check: true, strict: true });
});

test('unchanged builds and check preserve timestamps, original inputs and existing Cocos metadata', async t => {
    const fixture = createFixture(t);
    const meta = write(path.join(fixture.projectRoot, OUTPUT_FILES[0] + '.meta'), '{"uuid":"existing-uuid"}\n');
    await generate(fixture);
    const before = snapshot(fixture);
    const timestamp = new Date('2000-01-01T00:00:00Z');
    for (const filename of OUTPUT_FILES) fs.utimesSync(path.join(fixture.projectRoot, filename), timestamp, timestamp);
    const originalInputs = fs.readFileSync(fixture.routesPath, 'utf8');
    assert.deepEqual((await generate(fixture)).changed, []);
    await generate(fixture, { check: true, strict: true });
    unchanged(fixture, before);
    assert.equal(fs.readFileSync(meta, 'utf8'), '{"uuid":"existing-uuid"}\n');
    assert.equal(fs.readFileSync(fixture.routesPath, 'utf8'), originalInputs);
    for (const filename of OUTPUT_FILES) assert.equal(fs.statSync(path.join(fixture.projectRoot, filename)).mtimeMs, timestamp.getTime());
});

test('missing routes are null with warnings and strict/check modes never overwrite outputs', async t => {
    const fixture = createFixture(t);
    await generate(fixture);
    const before = snapshot(fixture);
    fs.appendFileSync(fixture.protocolPath, '\nmessage ReqExtra {}\n');
    await assert.rejects(generate(fixture, { check: true }), /过期/);
    unchanged(fixture, before);
    await assert.rejects(generate(fixture, { strict: true }), /ReqExtra/);
    unchanged(fixture, before);
    const result = await generate(fixture);
    assert.ok(result.warnings.some(message => message.includes('ReqExtra')));
    assert.match(read(fixture, OUTPUT_FILES[3]), /'ReqExtra': null/);
    fixture.routes.ReqExtra = 131102;
    fixture.saveRoutes();
    await generate(fixture, { strict: true });
    await generate(fixture, { check: true, strict: true });
});

test('invalid schemas and route changes preserve the previous complete output set', async t => {
    const cases = [
        ['syntax', fixture => fs.appendFileSync(fixture.protocolPath, '\nmessage Broken { string noNumber; }'), /illegal|expected/i],
        ['old route object', fixture => { fixture.routes.ReqUserLogin = { commandId: 1, moduleId: 1 }; }, /messageId/],
        ['zero', fixture => { fixture.routes.ReqUserLogin = 0; }, /int32/],
        ['negative', fixture => { fixture.routes.ReqUserLogin = -1; }, /int32/],
        ['fraction', fixture => { fixture.routes.ReqUserLogin = 1.5; }, /int32/],
        ['overflow', fixture => { fixture.routes.ReqUserLogin = 0x80000000; }, /int32/],
        ['duplicate', fixture => { fixture.routes.NotifyUser = fixture.routes.ResUserLogin; }, /重复/],
        ['unknown', fixture => { fixture.routes.Removed = 1; }, /未知/],
        ['data structure', fixture => { fixture.routes.Item = 1; }, /数据结构/],
        ['whitespace', fixture => { fixture.routes['ReqUserLogin '] = 1; }, /首尾空白/],
        ['nested request', fixture => fs.appendFileSync(fixture.protocolPath, '\nmessage Outer { message ReqNested {} }'), /嵌套/],
    ];
    for (const [name, modify, pattern] of cases) await t.test(name, async child => {
        const fixture = createFixture(child);
        await generate(fixture);
        const before = snapshot(fixture);
        modify(fixture);
        fixture.saveRoutes();
        const routeInput = fs.readFileSync(fixture.routesPath, 'utf8');
        await assert.rejects(generate(fixture), pattern);
        unchanged(fixture, before);
        assert.equal(fs.readFileSync(fixture.routesPath, 'utf8'), routeInput);
    });
});

test('new ErrorResponse is enabled only after server exports the schema and route', async t => {
    const fixture = createFixture(t);
    await generate(fixture);
    assert.doesNotMatch(read(fixture, OUTPUT_FILES[0]), /ErrorResponse|ClientHeartbeat/);
    write(path.join(fixture.source, 'error/error.proto'), 'syntax="proto3"; message ErrorResponse { int32 sourceCode = 1; }');
    await generate(fixture);
    assert.doesNotMatch(read(fixture, OUTPUT_FILES[2]), /ErrorResponse/);
    fixture.routes.ErrorResponse = 1000;
    fixture.saveRoutes();
    await generate(fixture, { strict: true });
    const { PROTO_MESSAGE_NAMES } = execute(read(fixture, OUTPUT_FILES[3]), '{ PROTO_MESSAGE_NAMES }');
    assert.equal(PROTO_MESSAGE_NAMES[1000], 'ErrorResponse');
    const enums = execute(read(fixture, OUTPUT_FILES[2]), '{ ProtoServerMessageType }');
    assert.equal(enums.ProtoServerMessageType.ErrorResponse, 'ErrorResponse');
});

test('package-qualified routes use flat client names and reject duplicate aliases and type collisions', async t => {
    const fixture = createFixture(t);
    fs.writeFileSync(fixture.protocolPath, fixture.protocol.replace('syntax = "proto3";', 'syntax = "proto3"; package game.user;'));
    fixture.routes['game.user.ReqUserLogin'] = fixture.routes.ReqUserLogin;
    delete fixture.routes.ReqUserLogin;
    fixture.saveRoutes();
    await generate(fixture, { strict: true });
    const { pbType } = execute(read(fixture, OUTPUT_FILES[0]), '{ pbType }');
    assert.equal(pbType.ReqUserLogin.getTypeUrl(), 'type.googleapis.com/game.user.ReqUserLogin');
    const before = snapshot(fixture);
    fixture.routes.ReqUserLogin = 131102;
    fixture.saveRoutes();
    await assert.rejects(generate(fixture), /重复配置/);
    unchanged(fixture, before);
    delete fixture.routes.ReqUserLogin;
    fixture.saveRoutes();
    write(path.join(fixture.source, 'other/collision.proto'), 'syntax="proto3"; package other; message Item {}');
    await assert.rejects(generate(fixture), /同名冲突/);
    unchanged(fixture, before);
});

test('deleting a server protocol removes generated enum, route and codec entries', async t => {
    const fixture = createFixture(t);
    const extra = write(path.join(fixture.source, 'extra/extra.proto'), 'syntax="proto3"; message ReqExtra {} message NotifyExtra {}');
    fixture.routes.ReqExtra = 131102;
    fixture.routes.NotifyExtra = 311103;
    fixture.saveRoutes();
    await generate(fixture, { strict: true });
    assert.match(read(fixture, OUTPUT_FILES[0]), /NotifyExtra/);
    fs.unlinkSync(extra);
    delete fixture.routes.ReqExtra;
    delete fixture.routes.NotifyExtra;
    fixture.saveRoutes();
    await generate(fixture, { strict: true });
    for (const filename of OUTPUT_FILES) assert.doesNotMatch(read(fixture, filename), /ReqExtra|NotifyExtra/);
});

test('shared DTO imports from sibling directories resolve to one canonical file', async t => {
    const fixture = createFixture(t);
    write(path.join(fixture.source, 'dto/Attribute.proto'), 'syntax="proto3"; message Attribute { double value = 1; }');
    write(path.join(fixture.source, 'dto/Hero.proto'), 'syntax="proto3"; import "dto/Attribute.proto"; message Hero { repeated Attribute attributes = 1; }');
    write(path.join(fixture.source, 'hero/hero.proto'), 'syntax="proto3"; import "dto/Hero.proto"; import "dto/Attribute.proto"; message ResHero { Hero hero = 1; repeated Attribute changes = 2; }');
    fixture.routes.ResHero = 311841;
    fixture.saveRoutes();
    await generate(fixture, { strict: true });
    const { pbType } = execute(read(fixture, OUTPUT_FILES[0]), '{ pbType }');
    const data = { hero: { attributes: [{ value: 12.5 }] }, changes: [{ value: 0.25 }] };
    const decoded = pbType.ResHero.decode(pbType.ResHero.encode(data).finish());
    assert.equal(decoded.hero.attributes[0].value, 12.5);
    assert.equal(decoded.changes[0].value, 0.25);
    await generate(fixture, { check: true, strict: true });
});
