/** 从 proto/protocol 自动生成，请勿手动修改。 */

/** Req：客户端请求。 */
export enum ProtoRequestType {
    /**
     * 协议号: 120002
     * 描述: 客户端心跳请求
     */
    ReqClientHeartbeat = 'ReqClientHeartbeat',
    /**
     * 协议号: 120003
     * 描述: 客户端重连请求
     */
    ReqClientReconnect = 'ReqClientReconnect',
}

/** Res：服务器响应。 */
export enum ProtoResponseType {
    /**
     * 协议号: 210002
     * 描述: 服务器心跳返回
     */
    ResClientHeartbeat = 'ResClientHeartbeat',
    /**
     * 协议号: 210003
     * 描述: 服务器重连响应
     */
    ResClientReconnect = 'ResClientReconnect',
}

/** Notify 及通用错误：服务器推送。 */
export enum ProtoNotifyType {
    /**
     * 协议号: 1000
     * 描述: 错误通知
     */
    ErrorResponse = 'ErrorResponse',
}

/** 所有可接收的消息：响应和推送。 */
export enum ProtoServerMessageType {
    /**
     * 协议号: 1000
     * 描述: 错误通知
     */
    ErrorResponse = 'ErrorResponse',
    /**
     * 协议号: 210002
     * 描述: 服务器心跳返回
     */
    ResClientHeartbeat = 'ResClientHeartbeat',
    /**
     * 协议号: 210003
     * 描述: 服务器重连响应
     */
    ResClientReconnect = 'ResClientReconnect',
}

export type ProtoMessageType = ProtoRequestType | ProtoServerMessageType;
