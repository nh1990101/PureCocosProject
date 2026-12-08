'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const { test } = require('node:test');

test('pbts 成功退出但输出 Creator 日志时保留旧产物，并仅对子进程启用 Node 模式', async t => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'rpgcore-declarations-test-'));
    t.after(() => {
        const resolved = path.resolve(directory);
        assert.equal(path.dirname(resolved), path.resolve(os.tmpdir()));
        assert.ok(path.basename(resolved).startsWith('rpgcore-declarations-test-'));
        fs.rmSync(resolved, { recursive: true, force: true });
    });
    const projectRoot = path.join(directory, 'client with spaces');
    const protocolDirectory = path.join(projectRoot, 'proto/protocol');
    fs.mkdirSync(protocolDirectory, { recursive: true });
    fs.writeFileSync(path.join(protocolDirectory, 'data.proto'), 'syntax = "proto3"; message Item { string name = 1; }');
    fs.writeFileSync(path.join(protocolDirectory, 'routes.json'), '{}');
    const outputDirectory = path.join(projectRoot, 'assets/script/WebSocket');
    const outputs = ['proto/ProtoDefined.ts', 'proto/ProtoTypes.d.ts', 'ProtoMessageType.ts', 'ProtoRoutes.ts'];
    for (const filename of outputs) {
        const target = path.join(outputDirectory, filename);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, 'previous ' + filename);
    }

    const generatorFile = path.join(__dirname, 'generator.js');
    const generatorRequire = createRequire(generatorFile);
    const calls = [];
    function requireWithCreatorOutput(name) {
        if (name === 'child_process') return {
            execFile(executable, args, options, callback) {
                calls.push({ executable, args, options });
                callback(null, 'init **** success\nArguments:\n  CocosCreator.exe: jsdoc.js\n', '');
            },
        };
        return generatorRequire(name);
    }
    requireWithCreatorOutput.resolve = generatorRequire.resolve;
    const generatorModule = { exports: {} };
    vm.runInNewContext(fs.readFileSync(generatorFile, 'utf8'), {
        require: requireWithCreatorOutput,
        module: generatorModule,
        process,
        __dirname,
    }, { filename: generatorFile });

    const hostNodeMode = process.env.ELECTRON_RUN_AS_NODE;
    await assert.rejects(generatorModule.exports.build({ projectRoot, quiet: true }), /pbts 未生成有效的 pbType 类型声明/);
    assert.equal(calls.length, 1);
    const call = calls[0];
    assert.equal(call.executable, process.execPath);
    assert.equal(call.args[0], require.resolve('protobufjs-cli/bin/pbts'));
    assert.equal(path.basename(call.args[1]), 'ProtoDefined.js');
    assert.equal(call.options.windowsHide, true);
    assert.equal(call.options.maxBuffer, 16 * 1024 * 1024);
    assert.notEqual(call.options.env, process.env);
    assert.equal(call.options.env.ELECTRON_RUN_AS_NODE, '1');
    assert.equal(process.env.ELECTRON_RUN_AS_NODE, hostNodeMode);
    for (const filename of outputs) {
        assert.equal(fs.readFileSync(path.join(outputDirectory, filename), 'utf8'), 'previous ' + filename);
    }
});
