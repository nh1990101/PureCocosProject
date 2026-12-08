'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

function failure(message) {
    return { code: 1, stdout: '', stderr: message };
}

function run(executable, args, cwd, env) {
    return new Promise((resolve) => {
        const child = spawn(executable, args, {
            cwd, env, windowsHide: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'],
        });
        let stdout = '';
        let stderr = '';
        child.stdout.setEncoding('utf8').on('data', (text) => { stdout += text; });
        child.stderr.setEncoding('utf8').on('data', (text) => { stderr += text; });
        child.once('error', (error) => resolve(failure(error.message)));
        child.once('close', (code, signal) => resolve({
            code: code ?? 1,
            stdout: stdout.trim(),
            stderr: (stderr || (signal ? `进程收到信号 ${signal}` : '')).trim(),
        }));
    });
}

async function findPython(project, env) {
    const probe = 'import sys; sys.exit(1) if sys.version_info < (3, 11) else print(sys.executable)';
    const candidates = process.platform === 'win32' ? [['py', '-3'], ['python']] : [['python3'], ['python']];
    for (const [command, ...args] of candidates) {
        const result = await run(command, [...args, '-c', probe], project, env);
        if (result.code === 0 && path.isAbsolute(result.stdout)) return result.stdout;
    }
    throw new Error('未找到 Python 3.11 或更高版本。请安装 Python 并重启 Creator。');
}

/** Run the same project tools as the batch menu. Only build.py can return missing-glyph code 3. */
async function runFontTool(projectPath, action, options = {}) {
    try {
        const project = path.resolve(projectPath);
        const tools = path.join(project, 'tools', 'font_subset');
        const env = { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' };
        if (!['apply', 'generate', 'replace'].includes(action)) return failure('未知的游戏字体操作。');
        if (action === 'replace' && !path.isAbsolute(options.fontPath || '')) {
            return failure('请选择完整的字体文件路径。');
        }

        // The label scanner launches node. Creator can inherit a different PATH from a terminal.
        const nodeRuntime = path.resolve(project, '../Config/sharedata/tools/runtime');
        if (process.platform === 'win32' && fs.existsSync(path.join(nodeRuntime, 'node.exe'))) {
            const key = Object.keys(env).find((name) => name.toUpperCase() === 'PATH') || 'PATH';
            env[key] = nodeRuntime + path.delimiter + (env[key] || '');
        }
        const venv = path.join(project, 'local', 'font-subset-venv');
        const venvPython = path.join(venv, process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
        let python = venvPython;
        if (!fs.existsSync(venvPython)) {
            python = await findPython(project, env);
            if (action !== 'apply') {
                const setup = await run(python, ['-m', 'venv', venv], project, env);
                if (setup.code !== 0) return failure('创建字体工具环境失败：\n' + (setup.stderr || setup.stdout));
                python = venvPython;
            }
        }
        if (action === 'apply') {
            return await run(python, ['-B', path.join(tools, 'apply_game_font.py'), '--editor-json'], project, env);
        }

        const install = await run(python, ['-m', 'pip', 'install', '--disable-pip-version-check',
            '--no-input', '-q', '-r', path.join(tools, 'requirements.txt')], project, env);
        if (install.code !== 0) return failure('准备字体工具依赖失败：\n' + (install.stderr || install.stdout));
        const args = ['-B', path.join(tools, 'build.py'), '--editor-json'];
        if (action === 'replace') {
            args.push('--replace-source', options.fontPath);
            if (options.allowMissing) args.push('--allow-missing');
        }
        return await run(python, args, project, env);
    } catch (error) {
        return failure(error.message);
    }
}

module.exports = { runFontTool };
