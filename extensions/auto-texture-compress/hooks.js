'use strict';

const { syncAllResTextures, formatSummary } = require('./source/compress-sync');

const PACKAGE_NAME = 'auto-texture-compress';
const LOG_PREFIX = '[自动纹理压缩]';

exports.throwError = true;

/** 构建前兜底同步 Res 目录下所有 PNG/JPG 的压缩纹理预设。 */
exports.onBeforeBuild = async function (options) {
    if (options && options.skipCompressTexture) {
        console.log(`${LOG_PREFIX} 构建任务勾选了跳过压缩纹理，跳过自动同步。`);
        return;
    }
    const pluginOptions = options && options.packages ? options.packages[PACKAGE_NAME] : null;
    if (pluginOptions && pluginOptions.enabled === false) {
        console.log(`${LOG_PREFIX} 构建面板已关闭自动应用选项，跳过。`);
        return;
    }

    console.log(`${LOG_PREFIX} 构建前开始同步 Res 目录纹理压缩预设...`);
    const summary = await syncAllResTextures(Editor, Editor.Project.path);
    console.log(`${LOG_PREFIX} ${formatSummary(summary)}`);
    if (summary.failed > 0) {
        throw new Error(`${LOG_PREFIX} 有 ${summary.failed} 张图片保存压缩预设失败：${summary.errors.join('；')}`);
    }
};
