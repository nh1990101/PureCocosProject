'use strict';

const { syncSingleAsset, syncAllResTextures, formatSummary } = require('./source/compress-sync');

const LOG_PREFIX = '[自动纹理压缩]';

const pendingUrls = new Set();
let processingQueue = false;
let manualSyncing = false;

/** 串行消费导入队列，避免美术批量拖入多张图时并发竞争保存 meta。 */
async function flushPendingQueue() {
    if (processingQueue) {
        return;
    }
    processingQueue = true;
    try {
        for (const assetUrl of pendingUrls) {
            pendingUrls.delete(assetUrl);
            try {
                const result = await syncSingleAsset(Editor, Editor.Project.path, assetUrl);
                if (result.status === 'updated') {
                    console.log(`${LOG_PREFIX} 新资源自动应用预设 ${result.presetName}：${assetUrl}`);
                }
            } catch (error) {
                console.error(`${LOG_PREFIX} 自动应用预设失败：${assetUrl}`, error);
            }
        }
    } finally {
        processingQueue = false;
    }
}

/** 监听资源新增事件：美术往 Res 目录放入新 PNG/JPG 时立即挂上对应预设。 */
async function onAssetAdded(uuid, info) {
    const url = info && info.url ? info.url : await Editor.Message.request('asset-db', 'query-url', uuid);
    if (!url) {
        return;
    }
    pendingUrls.add(url);
    await flushPendingQueue();
}

/** 菜单手动触发：立即全量同步一次 Res 目录下的 PNG/JPG 压缩预设。 */
async function syncResPresets() {
    if (manualSyncing) {
        await Editor.Dialog.info('正在同步 Res 纹理压缩预设，请稍候。');
        return;
    }
    manualSyncing = true;
    try {
        console.log(`${LOG_PREFIX} 开始手动同步 Res 目录纹理压缩预设...`);
        const summary = await syncAllResTextures(Editor, Editor.Project.path);
        const text = formatSummary(summary);
        console.log(`${LOG_PREFIX} ${text}`);
        if (summary.failed > 0) {
            await Editor.Dialog.warn('部分图片同步压缩预设失败', { detail: `${text}\n\n${summary.errors.join('\n')}` });
            return;
        }
        await Editor.Dialog.info('Res 纹理压缩预设同步完成', { detail: text });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`${LOG_PREFIX} 手动同步失败`, error);
        await Editor.Dialog.error('同步 Res 纹理压缩预设失败', { detail: message });
    } finally {
        manualSyncing = false;
    }
}

exports.methods = {
    onAssetAdded,
    syncResPresets,
};
