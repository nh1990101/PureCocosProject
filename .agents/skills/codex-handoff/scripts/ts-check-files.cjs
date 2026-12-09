'use strict';

/**
 * Targeted TypeScript checker for Cocos Creator 3.8.8 Client.
 * Runs tsc diagnostics using tsconfig.json (with skipLibCheck) and filters
 * errors strictly to the specified modified/added .ts files, avoiding noise
 * from pre-existing errors in unrelated files or Cocos engine declarations.
 *
 * Usage:
 *   node .agents/skills/codex-handoff/scripts/ts-check-files.cjs <file1.ts> [file2.ts ...]
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '../../../..');

function findTypeScript() {
    const candidates = [
        'typescript',
        process.env.TYPESCRIPT_PATH,
        process.env.COCOS_CREATOR_ROOT &&
            path.join(process.env.COCOS_CREATOR_ROOT, 'resources/app.asar.unpacked/node_modules/typescript'),
        'C:/ProgramData/cocos/editors/Creator/3.8.8/resources/app.asar.unpacked/node_modules/typescript',
    ];
    for (const candidate of candidates.filter(Boolean)) {
        try {
            return require(candidate);
        } catch (err) {
            if (err.code !== 'MODULE_NOT_FOUND') throw err;
        }
    }
    throw new Error(
        'Cannot find TypeScript compiler. Set TYPESCRIPT_PATH or COCOS_CREATOR_ROOT, or verify Cocos Creator 3.8.8 installation.'
    );
}

function normalizePath(p) {
    return path.resolve(p).replace(/\\/g, '/').toLowerCase();
}

function main() {
    const args = process.argv.slice(2).filter((arg) => !arg.startsWith('-'));
    if (args.length === 0) {
        console.error('Usage: node .agents/skills/codex-handoff/scripts/ts-check-files.cjs <file1.ts> [file2.ts ...]');
        process.exit(2);
    }

    const targetAbsList = args.map((arg) => path.resolve(ROOT_DIR, arg));
    const missing = targetAbsList.filter((abs) => !fs.existsSync(abs));
    if (missing.length > 0) {
        for (const m of missing) {
            console.error(`[ts-check] File not found: ${path.relative(ROOT_DIR, m)}`);
        }
        process.exit(1);
    }

    const targetSet = new Set(targetAbsList.map(normalizePath));
    const ts = findTypeScript();

    const tsconfigPath = path.join(ROOT_DIR, 'tsconfig.json');
    if (!fs.existsSync(tsconfigPath)) {
        console.error(`[ts-check] tsconfig.json not found at ${tsconfigPath}`);
        process.exit(2);
    }

    const configFile = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
    if (configFile.error) {
        console.error(ts.flattenDiagnosticMessageText(configFile.error.messageText, '\n'));
        process.exit(2);
    }

    const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, ROOT_DIR);
    const options = {
        ...parsed.options,
        noEmit: true,
        skipLibCheck: true,
    };

    const existingSet = new Set(parsed.fileNames.map(normalizePath));
    const rootNames = [...parsed.fileNames];
    for (const targetAbs of targetAbsList) {
        if (!existingSet.has(normalizePath(targetAbs))) {
            rootNames.push(targetAbs);
        }
    }

    const program = ts.createProgram(rootNames, options);
    const matchedDiagnostics = [];

    for (const sourceFile of program.getSourceFiles()) {
        if (!targetSet.has(normalizePath(sourceFile.fileName))) continue;
        matchedDiagnostics.push(
            ...program.getSyntacticDiagnostics(sourceFile),
            ...program.getSemanticDiagnostics(sourceFile)
        );
    }

    if (matchedDiagnostics.length === 0) {
        console.log(`[ts-check] PASS (${targetAbsList.length} file(s) checked, 0 errors)`);
        for (const abs of targetAbsList) {
            console.log(`  - ${path.relative(ROOT_DIR, abs).replace(/\\/g, '/')}`);
        }
        process.exit(0);
    }

    const formatHost = {
        getCanonicalFileName: (f) => f,
        getCurrentDirectory: () => ROOT_DIR,
        getNewLine: () => '\n',
    };
    console.error(`[ts-check] FAIL (${matchedDiagnostics.length} diagnostic(s) in target file(s)):\n`);
    console.error(ts.formatDiagnosticsWithColorAndContext(matchedDiagnostics, formatHost));
    process.exit(1);
}

main();
