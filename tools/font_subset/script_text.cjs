// Parse authored TS/JS without executing it. Input: JSON array of file paths on stdin.
const fs = require('node:fs');
const path = require('node:path');
let parse;
try {
    ({ parse } = require('@babel/parser'));
} catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    console.error('Missing @babel/parser. Run npm ci --include=dev in the Client directory.');
    process.exit(1);
}

const texts = new Set();

function memberName(node) {
    if (node?.type !== 'MemberExpression' && node?.type !== 'OptionalMemberExpression') return;
    return node.computed ? node.property.value : node.property.name;
}

function collect(node, inText = false) {
    if (!node?.type) return;
    // These contexts are types, editor metadata, module paths and diagnostic logging.
    if (['Decorator', 'ImportDeclaration', 'TSLiteralType'].includes(node.type)) return;
    const isCall = node.type === 'CallExpression' || node.type === 'OptionalCallExpression';
    if (isCall && node.callee.object?.name === 'console') return;

    let value;
    if (node.type === 'StringLiteral') value = node.value;
    if (node.type === 'TemplateElement') value = node.value.cooked ?? node.value.raw;
    if (typeof value === 'string') {
        // Outside a direct Label write, non-ASCII literals can reach UI through
        // helpers, tables and variables. Printable ASCII is retained by the font tool.
        if (value && (inText || /[^\x00-\x7f]/u.test(value))) texts.add(value);
        return;
    }
    const writesString = node.type === 'AssignmentExpression' && memberName(node.left) === 'string';
    const setsText = isCall && memberName(node.callee) === 'setText';
    for (const [key, child] of Object.entries(node)) {
        const isText = inText || (writesString && key === 'right') || (setsText && key === 'arguments');
        if (Array.isArray(child)) {
            for (const item of child) collect(item, isText);
        } else {
            collect(child, isText);
        }
    }
}

for (const file of JSON.parse(fs.readFileSync(0, 'utf8'))) {
    const plugins = ['decorators-legacy'];
    const ext = path.extname(file).toLowerCase();
    if (ext === '.ts' || ext === '.tsx') plugins.push('typescript');
    if (ext === '.jsx' || ext === '.tsx') plugins.push('jsx');
    try {
        collect(parse(fs.readFileSync(file, 'utf8'), {
            sourceType: 'unambiguous',
            plugins,
            attachComment: false,
        }).program);
    } catch (error) {
        console.error(`Cannot read game script ${file}: ${error.message}`);
        process.exit(1);
    }
}
process.stdout.write(JSON.stringify([...texts]));
