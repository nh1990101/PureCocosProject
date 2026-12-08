/** WebSocket Binary Message 内的游戏包；所有头字段均为大端。 */
export interface GamePacket {
    messageId: number;
    /** 原样保留线路中 64 位 sequence，避免 JS number 精度丢失。 */
    sequenceKey: string;
    body: Uint8Array;
}

export const MAX_WS_MESSAGE = 1024 * 1024;
export const MAX_PAYLOAD = 1024 * 1024;
export const ENCRYPT_FLAG = 0x10000000;
const XOR_KEY = [0x6a, 0x65, 0x64, 0x69, 0, 0x63, 0x63];

export function sequenceKey(sequence: number): string {
    if (!Number.isSafeInteger(sequence) || sequence <= 0) {
        throw new Error('sequence 必须是正的安全整数');
    }
    return `${Math.floor(sequence / 0x100000000)}:${sequence % 0x100000000}`;
}

function xorPayload(payload: Uint8Array): void {
    for (let i = 0; i < payload.length; i++) {
        payload[i] ^= XOR_KEY[i % XOR_KEY.length];
    }
}

/** 上行总长度包含 4 字节前缀，不得超过服务端 WebSocket 聚合上限。 */
export function packPacket(messageId: number, sequence: number,
    body: Uint8Array = new Uint8Array(), encrypted = false): Uint8Array {
    sequenceKey(sequence);
    if (!Number.isInteger(messageId) || messageId <= 0 || messageId > 0x7fffffff) {
        throw new Error('messageId 必须是正的 int32');
    }
    const length = 17 + body.byteLength;
    if (length + 4 > MAX_WS_MESSAGE) throw new Error('上行消息超过 1 MiB');
    const bytes = new Uint8Array(4 + length);
    const view = new DataView(bytes.buffer);
    view.setInt32(0, length + (encrypted ? ENCRYPT_FLAG : 0), false);
    view.setInt32(4, messageId, false);
    view.setUint32(8, Math.floor(sequence / 0x100000000), false);
    view.setUint32(12, sequence % 0x100000000, false);
    view.setInt32(16, body.byteLength, false);
    bytes.set(body, 20);
    // Uint8Array 初始化为 0，最后一个字节是 flags。
    if (encrypted) xorPayload(bytes.subarray(4));
    return bytes;
}

/** 每次回调独立拆包，不跨 WebSocket Message 拼接不完整的逻辑包。 */
export function decodeWsMessage(data: ArrayBuffer | Uint8Array): GamePacket[] {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const packets: GamePacket[] = [];
    let offset = 0;
    if (!bytes.length) throw new Error('空的 WebSocket Binary Message');
    while (offset < bytes.length) {
        if (bytes.length - offset < 4) throw new Error('缺少长度前缀');
        const rawLength = view.getInt32(offset, false);
        const encrypted = rawLength >= ENCRYPT_FLAG;
        const length = encrypted ? rawLength - ENCRYPT_FLAG : rawLength;
        offset += 4;
        if (length < 17 || length > MAX_PAYLOAD || bytes.length - offset < length) {
            throw new Error('非法长度或不完整的游戏包');
        }
        // XOR 只修改独立副本，每个逻辑包从 key[0] 开始。
        const payload = bytes.slice(offset, offset + length);
        if (encrypted) xorPayload(payload);
        const header = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
        const bodyLength = header.getInt32(12, false);
        if (bodyLength < 0 || length !== 17 + bodyLength) throw new Error('bodyLength 与包长度不一致');
        if (payload[16 + bodyLength] !== 0) throw new Error('客户端下行 flags 必须为 0');
        const messageId = header.getInt32(0, false);
        if (messageId <= 0) throw new Error('非法 messageId');
        packets.push({
            messageId,
            sequenceKey: `${header.getUint32(4, false)}:${header.getUint32(8, false)}`,
            body: payload.subarray(16, 16 + bodyLength),
        });
        offset += length;
    }
    return packets;
}
