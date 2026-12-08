'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_RULES_PATH = path.join(__dirname, '..', 'rules.json');

/** 统一使用正斜杠并补齐末尾斜杠，便于目录前缀判断。 */
function normalizeDirUrl(dirUrl) {
    const normalized = String(dirUrl || '').replace(/\\/g, '/').trim();
    if (!normalized) {
        return '';
    }
    if (normalized.endsWith('/')) {
        return normalized;
    }
    return normalized + '/';
}

/** 读取并规范化目录与扩展名映射规则，每次动态读取以便改完 rules.json 直接生效。 */
function loadRules(rulesPath = DEFAULT_RULES_PATH) {
    const rawText = fs.readFileSync(rulesPath, 'utf8');
    const raw = JSON.parse(rawText);
    const targetDir = normalizeDirUrl(raw.targetDir);
    if (!targetDir) {
        throw new Error('rules.json 缺少有效的 targetDir 配置');
    }

    const excludeDirs = [];
    if (Array.isArray(raw.excludeDirs)) {
        for (const dir of raw.excludeDirs) {
            const normalized = normalizeDirUrl(dir);
            if (normalized) {
                excludeDirs.push(normalized);
            }
        }
    }

    const extensionPresets = {};
    if (raw.extensionPresets && typeof raw.extensionPresets === 'object') {
        for (const ext of Object.keys(raw.extensionPresets)) {
            const presetName = String(raw.extensionPresets[ext] || '').trim();
            if (!presetName) {
                continue;
            }
            const normalizedExt = ext.startsWith('.') ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
            extensionPresets[normalizedExt] = presetName;
        }
    }

    return {
        targetDir,
        excludeDirs,
        extensionPresets,
        overwriteExisting: raw.overwriteExisting !== false,
    };
}

/** 判断资源路径是否在排除目录中。 */
function isExcludedUrl(assetUrl, rules) {
    const normalizedUrl = String(assetUrl || '').replace(/\\/g, '/');
    return rules.excludeDirs.some((dir) =>
        normalizedUrl.startsWith(dir)
    );
}

/** 根据目录与文件后缀匹配对应的预设名；子资源（如 /spriteFrame）和排除目录返回 null。 */
function matchPresetName(assetUrl, rules) {
    if (!assetUrl || typeof assetUrl !== 'string') {
        return null;
    }
    const normalizedUrl = assetUrl.replace(/\\/g, '/');
    if (!normalizedUrl.startsWith(rules.targetDir)) {
        return null;
    }
    if (isExcludedUrl(normalizedUrl, rules)) {
        return null;
    }
    const lastSlash = normalizedUrl.lastIndexOf('/');
    const fileName = lastSlash >= 0 ? normalizedUrl.slice(lastSlash + 1) : normalizedUrl;
    const ext = path.posix.extname(fileName).toLowerCase();
    if (!ext) {
        return null;
    }
    return rules.extensionPresets[ext] || null;
}

/** 读取项目设置中的压缩纹理预设表，优先走编辑器 Profile API，失败时回退读取 builder.json。 */
async function readUserPresets(editor, projectPath) {
    if (editor && editor.Profile && typeof editor.Profile.getProject === 'function') {
        try {
            const profilePresets = await editor.Profile.getProject('builder', 'textureCompressConfig.userPreset');
            if (profilePresets && typeof profilePresets === 'object' && Object.keys(profilePresets).length > 0) {
                return profilePresets;
            }
        } catch (error) {
            console.warn('[自动纹理压缩] 读取 Profile 压缩纹理预设失败，将回退读取 settings/v2/packages/builder.json：', error);
        }
    }

    const builderConfigPath = path.join(projectPath, 'settings', 'v2', 'packages', 'builder.json');
    if (!fs.existsSync(builderConfigPath)) {
        throw new Error(`找不到项目构建配置文件：${builderConfigPath}`);
    }
    const builderConfig = JSON.parse(fs.readFileSync(builderConfigPath, 'utf8'));
    if (builderConfig && builderConfig.textureCompressConfig && builderConfig.textureCompressConfig.userPreset) {
        return builderConfig.textureCompressConfig.userPreset;
    }
    return {};
}

/** 按预设名称解析对应的 presetId，缺失时给出明确报错。 */
function resolvePresetIdMap(userPresets, requiredNames) {
    const nameToId = {};
    if (userPresets && typeof userPresets === 'object') {
        for (const presetId of Object.keys(userPresets)) {
            const entry = userPresets[presetId];
            if (!entry || typeof entry !== 'object' || !entry.name) {
                continue;
            }
            nameToId[entry.name] = presetId;
        }
    }

    const missingNames = [];
    for (const name of requiredNames) {
        if (!nameToId[name]) {
            missingNames.push(name);
        }
    }
    if (missingNames.length > 0) {
        throw new Error(`找不到纹理压缩预设：${missingNames.join('、')}。请先在「项目设置 → 压缩纹理」中创建同名预设。`);
    }
    return nameToId;
}

/** 给单张图片资源写入压缩纹理预设，已一致时跳过保存避免无谓重导。 */
async function applyPresetToAsset(editor, assetUrl, presetId, overwriteExisting) {
    const meta = await editor.Message.request('asset-db', 'query-asset-meta', assetUrl);
    if (!meta || meta.importer !== 'image') {
        return 'skipped';
    }
    if (!meta.userData || typeof meta.userData !== 'object') {
        meta.userData = {};
    }

    const current = meta.userData.compressSettings;
    if (current && current.useCompressTexture === true && current.presetId === presetId) {
        return 'unchanged';
    }
    if (!overwriteExisting && current && current.useCompressTexture === true && current.presetId) {
        return 'kept';
    }

    meta.userData.compressSettings = Object.assign({}, current, {
        useCompressTexture: true,
        presetId,
    });
    const saved = await editor.Message.request('asset-db', 'save-asset-meta', meta.uuid, JSON.stringify(meta));
    if (!saved) {
        throw new Error(`保存图片压缩设置失败：${assetUrl}`);
    }
    return 'updated';
}

/** 供导入事件调用：检查并同步单张新增图片的压缩预设。 */
async function syncSingleAsset(editor, projectPath, assetUrl, rulesPath = DEFAULT_RULES_PATH) {
    const rules = loadRules(rulesPath);
    const presetName = matchPresetName(assetUrl, rules);
    if (!presetName) {
        return { status: 'ignored', assetUrl };
    }
    const userPresets = await readUserPresets(editor, projectPath);
    const presetIdMap = resolvePresetIdMap(userPresets, [presetName]);
    const presetId = presetIdMap[presetName];
    const status = await applyPresetToAsset(editor, assetUrl, presetId, rules.overwriteExisting);
    return { status, assetUrl, presetName, presetId };
}

/** 供构建前钩子与菜单调用：全量扫描并同步 Res 目录下所有匹配的 PNG/JPG 资源。 */
async function syncAllResTextures(editor, projectPath, rulesPath = DEFAULT_RULES_PATH) {
    const rules = loadRules(rulesPath);
    const requiredNames = Array.from(new Set(Object.values(rules.extensionPresets)));
    const userPresets = await readUserPresets(editor, projectPath);
    const presetIdMap = resolvePresetIdMap(userPresets, requiredNames);

    const assets = await editor.Message.request('asset-db', 'query-assets', {
        pattern: `${rules.targetDir}**`,
        importer: 'image',
    });

    const updatedByPreset = {};
    for (const name of requiredNames) {
        updatedByPreset[name] = 0;
    }

    const summary = {
        total: Array.isArray(assets) ? assets.length : 0,
        matched: 0,
        updated: 0,
        unchanged: 0,
        kept: 0,
        excluded: 0,
        skipped: 0,
        failed: 0,
        updatedByPreset,
        errors: [],
    };

    if (!Array.isArray(assets) || assets.length === 0) {
        return summary;
    }

    for (const asset of assets) {
        const assetUrl = asset && asset.url;
        if (!assetUrl) {
            summary.skipped += 1;
            continue;
        }
        if (isExcludedUrl(assetUrl, rules)) {
            summary.excluded += 1;
            continue;
        }
        const presetName = matchPresetName(assetUrl, rules);
        if (!presetName) {
            summary.skipped += 1;
            continue;
        }

        summary.matched += 1;
        const presetId = presetIdMap[presetName];
        try {
            const status = await applyPresetToAsset(editor, assetUrl, presetId, rules.overwriteExisting);
            if (status === 'updated') {
                summary.updated += 1;
                summary.updatedByPreset[presetName] = (summary.updatedByPreset[presetName] || 0) + 1;
            } else if (status === 'unchanged') {
                summary.unchanged += 1;
            } else if (status === 'kept') {
                summary.kept += 1;
            } else {
                summary.skipped += 1;
            }
        } catch (error) {
            summary.failed += 1;
            summary.errors.push(`${assetUrl}: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    return summary;
}

/** 格式化同步统计摘要，便于日志与弹窗展示。 */
function formatSummary(summary) {
    const presetParts = Object.keys(summary.updatedByPreset).map((name) =>
        `${name} ${summary.updatedByPreset[name]} 张`
    );
    const detail = presetParts.length > 0 ? `（${presetParts.join('，')}）` : '';
    return `共扫描 ${summary.total} 张图片：更新 ${summary.updated} 张${detail}，已是最新 ${summary.unchanged} 张，排除 ${summary.excluded} 张，跳过 ${summary.skipped + summary.kept} 张，失败 ${summary.failed} 张。`;
}

module.exports = {
    DEFAULT_RULES_PATH,
    loadRules,
    matchPresetName,
    readUserPresets,
    resolvePresetIdMap,
    applyPresetToAsset,
    syncSingleAsset,
    syncAllResTextures,
    formatSummary,
};
