'use strict';

const { runFontTool } = require('./source/font-process');

const titles = {
    replace: '替换游戏字体',
    apply: '统一场景和预制体字体',
    generate: '重新生成当前字体',
};
let running = false;

async function saveEdits() {
    if (!await Editor.Message.request('scene', 'query-dirty')) return true;
    const choice = await Editor.Dialog.warn('当前场景或预制体有尚未保存的修改。', {
        detail: '字体工具会读取磁盘上的文案和组件设置。',
        buttons: ['取消', '保存并继续'], default: 0, cancel: 0,
    });
    if (choice.response !== 1) return false;
    await Editor.Message.request('scene', 'save-scene');
    if (!await Editor.Message.request('scene', 'query-dirty')) return true;
    await Editor.Dialog.warn('当前编辑内容尚未保存，字体操作已取消。');
    return false;
}

async function execute(action) {
    if (running) {
        await Editor.Dialog.info('游戏字体工具正在运行。');
        return;
    }
    running = true;
    const title = titles[action];
    try {
        const options = {};
        if (action === 'replace') {
            const pick = await Editor.Dialog.select({
                title: '选择新的游戏字体母版', type: 'file',
                filters: [{ name: 'TTF / OTF 字体', extensions: ['ttf', 'otf'] }],
            });
            if (pick.canceled || !pick.filePaths.length) return;
            options.fontPath = pick.filePaths[0];
        }
        if (!await saveEdits()) return;
        console.log(`[游戏字体] 开始${title}`);
        let result = await runFontTool(Editor.Project.path, action, options);
        if (action === 'replace' && result.code === 3) {
            const answer = await Editor.Dialog.warn('新字体缺少部分游戏文字。是否仍然替换？', {
                detail: result.stderr, buttons: ['保留当前字体', '接受缺字并替换'], default: 0, cancel: 0,
            });
            if (answer.response !== 1 || !await saveEdits()) return;
            result = await runFontTool(Editor.Project.path, action, { ...options, allowMissing: true });
        }
        if (result.code !== 0) throw new Error(result.stderr || result.stdout || `退出码 ${result.code}`);

        const { summary, assetUrls } = JSON.parse(result.stdout);
        console.log(`[游戏字体] ${summary}`);
        try {
            // Refresh the font before the scenes and prefabs that reference it.
            const urls = [...assetUrls.filter(url => url.endsWith('.ttf')), ...assetUrls.filter(url => !url.endsWith('.ttf'))];
            for (const url of urls) {
                await Editor.Message.request('asset-db', 'refresh-asset', url);
            }
        } catch (error) {
            await Editor.Dialog.warn('文件已更新，编辑器资源刷新失败。', {
                title, detail: `${summary}\n\n${error.message}\n请在资源管理器中刷新受影响的资源。`,
            });
            return;
        }
        await Editor.Dialog.info(title + '完成', { detail: summary });
    } catch (error) {
        console.error(`[游戏字体] ${title}失败`, error);
        await Editor.Dialog.error(title + '失败', { detail: error.message });
    } finally {
        running = false;
    }
}

exports.methods = {
    replaceFont: () => execute('replace'),
    applyFont: () => execute('apply'),
    generateFont: () => execute('generate'),
};
