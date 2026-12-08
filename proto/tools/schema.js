'use strict';

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/** 将 proto 注释渲染为 JSDoc 行；无注释时返回空数组。注释中的 *\/ 会破坏块注释，先转义。 */
function commentLines(comment, indent) {
    if (!comment) return [];
    const lines = String(comment).replace(/\*\//g, '*\\/').split('\n');
    if (lines.length === 1) return [`${indent}/** ${lines[0]} */`];
    return [`${indent}/**`, ...lines.map(line => `${indent} * ${line}`), `${indent} */`];
}

function inferRole(name, routed) {
    if (name.startsWith('Req')) return 'request';
    if (name.startsWith('Res')) return 'response';
    if (name.startsWith('Notify')) return 'notify';
    // 通用错误只在服务端实际导出并提供 ID 时启用。
    if (name === 'ErrorResponse' && routed) return 'notify';
    return 'data';
}

function generateEnumSource(requests, responses, notifications) {
    const enumeration = (name, messages) => [
        `export enum ${name} {`,
        ...messages.flatMap(message => [
            ...commentLines(message.comment, '    '),
            `    ${message.name} = '${message.eventName}',`,
        ]),
        '}',
        '',
    ];
    return [
        '/** 从 proto/protocol 自动生成，请勿手动修改。 */',
        '',
        '/** Req：客户端请求。 */',
        ...enumeration('ProtoRequestType', requests),
        '/** Res：服务器响应。 */',
        ...enumeration('ProtoResponseType', responses),
        '/** Notify 及通用错误：服务器推送。 */',
        ...enumeration('ProtoNotifyType', notifications),
        '/** 所有可接收的消息：响应和推送。 */',
        ...enumeration('ProtoServerMessageType', [...responses, ...notifications].sort((a, b) => a.fullName.localeCompare(b.fullName, 'en'))),
        'export type ProtoMessageType = ProtoRequestType | ProtoServerMessageType;',
        '',
    ].join('\n');
}

/** 分析服务端 protobuf 定义和扁平 routes.json，不修改源文件或分配协议号。 */
function analyzeSchema(root, routesConfig = {}) {
    if (!root || typeof root.lookupType !== 'function') {
        throw new Error('analyzeSchema 需要已解析并 resolveAll 的 protobufjs Root。');
    }
    if (!isRecord(routesConfig)) throw new Error('routes.json 必须是消息名到 messageId 的 JSON 对象。');
    const collected = [];
    function visit(object, segments, insideMessage) {
        const message = object.constructor?.className === 'Type' || object.constructor?.name === 'Type';
        if (message) {
            if (insideMessage && inferRole(object.name, false) !== 'data') {
                throw new Error(`网络消息 ${segments.join('.')} 必须直接定义在 package 下，不能嵌套在 message 内。`);
            }
            if (!insideMessage) collected.push({ name: object.name, fullName: segments.join('.'), eventName: object.name, comment: object.comment || null });
        }
        for (const child of Object.values(object.nested || {}).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
            visit(child, [...segments, child.name], insideMessage || message);
        }
    }
    visit(root, [], false);
    collected.sort((a, b) => a.fullName.localeCompare(b.fullName, 'en'));
    const byFullName = new Map(collected.map(message => [message.fullName, message]));
    const byName = new Map();
    for (const message of collected) {
        const existing = byName.get(message.name);
        if (existing) throw new Error(`统一 pbType 时存在顶层类型同名冲突：${existing.fullName} 与 ${message.fullName}。`);
        byName.set(message.name, message);
    }
    const configured = new Map();
    for (const key of Object.keys(routesConfig).sort()) {
        if (key !== key.trim()) {
            throw new Error(`routes.json 消息名 ${JSON.stringify(key)} 包含首尾空白，请改为 ${JSON.stringify(key.trim())}。`);
        }
        const canonical = key.startsWith('.') ? key.slice(1) : key;
        const full = byFullName.get(canonical);
        const short = key.startsWith('.') ? undefined : byName.get(canonical);
        if (full && short && full !== short) throw new Error(`routes.json.${key} 存在歧义，请使用完整消息名。`);
        const message = full || short;
        if (!message) throw new Error(`routes.json 包含未知的顶层消息：${key}。`);
        if (configured.has(message.fullName)) throw new Error(`routes.json 对消息 ${message.fullName} 重复配置了别名。`);
        const value = routesConfig[key];
        if (value !== null && (!Number.isInteger(value) || value <= 0 || value > 0x7fffffff)) {
            throw new Error(`routes.json.${key} 必须是正 int32 messageId 或 null；不再使用 commandId/moduleId。`);
        }
        configured.set(message.fullName, value);
    }
    const messages = collected.map(message => ({ ...message, role: inferRole(message.name, configured.has(message.fullName)) }));
    for (const message of messages) {
        if (message.role === 'data' && configured.has(message.fullName)) {
            throw new Error(`routes.json.${message.fullName} 是数据结构，网络消息需使用 Req、Res、Notify 前缀。`);
        }
    }
    const requests = messages.filter(message => message.role === 'request');
    const responses = messages.filter(message => message.role === 'response');
    const notifications = messages.filter(message => message.role === 'notify');
    const server = [...responses, ...notifications].sort((a, b) => a.fullName.localeCompare(b.fullName, 'en'));
    const network = messages.filter(message => message.role !== 'data');
    const usedIds = new Map();
    const warnings = [];
    for (const message of network) {
        message.messageId = configured.get(message.fullName) ?? null;
        if (message.messageId === null) {
            warnings.push(`${message.fullName} 未配置 messageId，将生成为 null；请更新 proto/protocol/routes.json。`);
        } else {
            const existing = usedIds.get(message.messageId);
            if (existing) throw new Error(`协议 messageId 重复：${existing} 与 ${message.fullName} 均使用 ${message.messageId}。`);
            usedIds.set(message.messageId, message.fullName);
        }
    }
    const routesSource = [
        '/** 从 proto/protocol/routes.json 自动生成，请勿手动修改。 */',
        "import type { ProtoMessageType, ProtoServerMessageType } from './ProtoMessageType';",
        '',
        '/** 线路中的 int32 messageId。null 表示服务端尚未提供路由。 */',
        'export type IProtoRoute = number;',
        'export const PROTO_ROUTES: Record<ProtoMessageType, IProtoRoute | null> = {',
        ...network.flatMap(message => [
            ...commentLines(message.comment, '    '),
            `    '${message.eventName}': ${message.messageId},`,
        ]),
        '};',
        '',
        '/** 仅包含可接收消息，按真实 messageId 选择解码器。 */',
        'export const PROTO_MESSAGE_NAMES: { [messageId: number]: ProtoServerMessageType } = {',
        ...server.filter(message => message.messageId !== null).flatMap(message => [
            ...commentLines(message.comment, '    '),
            `    ${message.messageId}: '${message.eventName}' as ProtoServerMessageType,`,
        ]),
        '};',
        '',
        '/** 保留旧读取接口；当前 ID 直接来自服务端。 */',
        'export const PROTO_ROUTES_TEST_ONLY = false;',
        '',
    ].join('\n');
    return { messages, requestMessages: requests, responseMessages: responses, serverMessages: server, warnings,
        enumSource: generateEnumSource(requests, responses, notifications), routesSource };
}

module.exports = { analyzeSchema, commentLines };
