'use strict';

// Creator 菜单和 CLI 共用同一生成器，统一由 proto/tools/generator.js 处理。
const { build } = require('./proto/tools/generator');

module.exports = {
    // 扩展已支持此模式：跳过旧的源文件备份/还原及时间戳缓存，统一由生成器处理。
    managed_build_b: true,
    proto_list: [{
        proto_ss: ['./proto/protocol/**/*.proto'],
        ts_output_path_s: './assets/script/WebSocket/proto/ProtoDefined.ts',
        dts_output_path_s: './assets/script/WebSocket/proto/ProtoTypes.d.ts',
    }],
    automatic_build_b: false,
    automatic_build_delay_s_n: 2,
    async build_f() {
        try {
            await build({ projectRoot: __dirname });
            return true;
        } catch (error) {
            console.error('[Proto] ' + error.message);
            return false;
        }
    },
};
