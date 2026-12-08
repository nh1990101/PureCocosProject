/** 从 proto/protocol/routes.json 自动生成，请勿手动修改。 */
import type { ProtoMessageType, ProtoServerMessageType } from './ProtoMessageType';

/** 线路中的 int32 messageId。null 表示服务端尚未提供路由。 */
export type IProtoRoute = number;
export const PROTO_ROUTES: Record<ProtoMessageType, IProtoRoute | null> = {
    /**
     * 协议号: 1000
     * 描述: 错误通知
     */
    'ErrorResponse': 1000,
    /**
     * 协议号: 120002
     * 描述: 客户端心跳请求
     */
    'ReqClientHeartbeat': 120002,
    /**
     * 协议号: 120003
     * 描述: 客户端重连请求
     */
    'ReqClientReconnect': 120003,
    /**
     * 协议号: 210002
     * 描述: 服务器心跳返回
     */
    'ResClientHeartbeat': 210002,
    /**
     * 协议号: 210003
     * 描述: 服务器重连响应
     */
    'ResClientReconnect': 210003,
};

/** 仅包含可接收消息，按真实 messageId 选择解码器。 */
export const PROTO_MESSAGE_NAMES: { [messageId: number]: ProtoServerMessageType } = {
    /**
     * 协议号: 1000
     * 描述: 错误通知
     */
    1000: 'ErrorResponse' as ProtoServerMessageType,
    /**
     * 协议号: 210002
     * 描述: 服务器心跳返回
     */
    210002: 'ResClientHeartbeat' as ProtoServerMessageType,
    /**
     * 协议号: 210003
     * 描述: 服务器重连响应
     */
    210003: 'ResClientReconnect' as ProtoServerMessageType,
};

/** 保留旧读取接口；当前 ID 直接来自服务端。 */
export const PROTO_ROUTES_TEST_ONLY = false;
