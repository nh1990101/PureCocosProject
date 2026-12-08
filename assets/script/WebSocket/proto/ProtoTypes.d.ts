// 自动生成自 proto/protocol，请勿手动修改。
import type * as $protobuf from "protobufjs";
import type Long from "long";
/** Namespace pbType. */
export namespace pbType {

    /** Properties of an ErrorParamDTO. */
    interface IErrorParamDTO {

        /** 参数类型。0 表示直接显示，1 表示先翻译词条。 */
        paramType?: (number|null);

        /** 参数值。直接显示时为数字或时间，翻译词条时为十进制词条编号。 */
        value?: (string|null);
    }

    /** Represents an ErrorParamDTO. */
    class ErrorParamDTO implements IErrorParamDTO {

        /**
         * Constructs a new ErrorParamDTO.
         * @param [properties] Properties to set
         */
        constructor(properties?: pbType.IErrorParamDTO);

        /** 参数类型。0 表示直接显示，1 表示先翻译词条。 */
        public paramType: number;

        /** 参数值。直接显示时为数字或时间，翻译词条时为十进制词条编号。 */
        public value: string;

        /**
         * Creates a new ErrorParamDTO instance using the specified properties.
         * @param [properties] Properties to set
         * @returns ErrorParamDTO instance
         */
        public static create(properties?: pbType.IErrorParamDTO): pbType.ErrorParamDTO;

        /**
         * Encodes the specified ErrorParamDTO message. Does not implicitly {@link pbType.ErrorParamDTO.verify|verify} messages.
         * @param message ErrorParamDTO message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: pbType.IErrorParamDTO, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Encodes the specified ErrorParamDTO message, length delimited. Does not implicitly {@link pbType.ErrorParamDTO.verify|verify} messages.
         * @param message ErrorParamDTO message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encodeDelimited(message: pbType.IErrorParamDTO, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes an ErrorParamDTO message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns ErrorParamDTO
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): pbType.ErrorParamDTO;

        /**
         * Decodes an ErrorParamDTO message from the specified reader or buffer, length delimited.
         * @param reader Reader or buffer to decode from
         * @returns ErrorParamDTO
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): pbType.ErrorParamDTO;

        /**
         * Verifies an ErrorParamDTO message.
         * @param message Plain object to verify
         * @returns `null` if valid, otherwise the reason why it is not
         */
        public static verify(message: { [k: string]: any }): (string|null);

        /**
         * Creates an ErrorParamDTO message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns ErrorParamDTO
         */
        public static fromObject(object: { [k: string]: any }): pbType.ErrorParamDTO;

        /**
         * Creates a plain object from an ErrorParamDTO message. Also converts values to other types if specified.
         * @param message ErrorParamDTO
         * @param [options] Conversion options
         * @returns Plain object
         */
        public static toObject(message: pbType.ErrorParamDTO, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this ErrorParamDTO to JSON.
         * @returns JSON object
         */
        public toJSON(): { [k: string]: any };

        /**
         * Gets the default type url for ErrorParamDTO
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of an ErrorResponse. */
    interface IErrorResponse {

        /** 错误码，对应 ServerNoticeData.id。 */
        errorCode?: (number|null);

        /** 服务间的诊断信息。发给玩家时始终为空，客户端按错误码和参数显示提示。 */
        errorMessage?: (string|null);

        /** 来源(客户端或者内部进程通讯请求的协议号，方便排查错误来源) */
        sourceCode?: (number|null);

        /** 时间戳 */
        timestamp?: (number|Long|null);

        /** 多语言提示参数。列表位置依次对应翻译模板中的 {0}、{1} 等占位符。 */
        params?: (pbType.IErrorParamDTO[]|null);
    }

    /**
     * 协议号: 1000
     * 描述: 错误通知
     */
    class ErrorResponse implements IErrorResponse {

        /**
         * Constructs a new ErrorResponse.
         * @param [properties] Properties to set
         */
        constructor(properties?: pbType.IErrorResponse);

        /** 错误码，对应 ServerNoticeData.id。 */
        public errorCode: number;

        /** 服务间的诊断信息。发给玩家时始终为空，客户端按错误码和参数显示提示。 */
        public errorMessage: string;

        /** 来源(客户端或者内部进程通讯请求的协议号，方便排查错误来源) */
        public sourceCode: number;

        /** 时间戳 */
        public timestamp: (number|Long);

        /** 多语言提示参数。列表位置依次对应翻译模板中的 {0}、{1} 等占位符。 */
        public params: pbType.IErrorParamDTO[];

        /**
         * Creates a new ErrorResponse instance using the specified properties.
         * @param [properties] Properties to set
         * @returns ErrorResponse instance
         */
        public static create(properties?: pbType.IErrorResponse): pbType.ErrorResponse;

        /**
         * Encodes the specified ErrorResponse message. Does not implicitly {@link pbType.ErrorResponse.verify|verify} messages.
         * @param message ErrorResponse message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: pbType.IErrorResponse, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Encodes the specified ErrorResponse message, length delimited. Does not implicitly {@link pbType.ErrorResponse.verify|verify} messages.
         * @param message ErrorResponse message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encodeDelimited(message: pbType.IErrorResponse, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes an ErrorResponse message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns ErrorResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): pbType.ErrorResponse;

        /**
         * Decodes an ErrorResponse message from the specified reader or buffer, length delimited.
         * @param reader Reader or buffer to decode from
         * @returns ErrorResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): pbType.ErrorResponse;

        /**
         * Verifies an ErrorResponse message.
         * @param message Plain object to verify
         * @returns `null` if valid, otherwise the reason why it is not
         */
        public static verify(message: { [k: string]: any }): (string|null);

        /**
         * Creates an ErrorResponse message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns ErrorResponse
         */
        public static fromObject(object: { [k: string]: any }): pbType.ErrorResponse;

        /**
         * Creates a plain object from an ErrorResponse message. Also converts values to other types if specified.
         * @param message ErrorResponse
         * @param [options] Conversion options
         * @returns Plain object
         */
        public static toObject(message: pbType.ErrorResponse, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this ErrorResponse to JSON.
         * @returns JSON object
         */
        public toJSON(): { [k: string]: any };

        /**
         * Gets the default type url for ErrorResponse
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a ReqClientHeartbeat. */
    interface IReqClientHeartbeat {

        /** 客户端发送心跳时的时间戳（毫秒） 用于服务器检测客户端连接状态和计算网络延迟 */
        timestamp?: (number|Long|null);
    }

    /**
     * 协议号: 120002
     * 描述: 客户端心跳请求
     */
    class ReqClientHeartbeat implements IReqClientHeartbeat {

        /**
         * Constructs a new ReqClientHeartbeat.
         * @param [properties] Properties to set
         */
        constructor(properties?: pbType.IReqClientHeartbeat);

        /** 客户端发送心跳时的时间戳（毫秒） 用于服务器检测客户端连接状态和计算网络延迟 */
        public timestamp: (number|Long);

        /**
         * Creates a new ReqClientHeartbeat instance using the specified properties.
         * @param [properties] Properties to set
         * @returns ReqClientHeartbeat instance
         */
        public static create(properties?: pbType.IReqClientHeartbeat): pbType.ReqClientHeartbeat;

        /**
         * Encodes the specified ReqClientHeartbeat message. Does not implicitly {@link pbType.ReqClientHeartbeat.verify|verify} messages.
         * @param message ReqClientHeartbeat message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: pbType.IReqClientHeartbeat, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Encodes the specified ReqClientHeartbeat message, length delimited. Does not implicitly {@link pbType.ReqClientHeartbeat.verify|verify} messages.
         * @param message ReqClientHeartbeat message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encodeDelimited(message: pbType.IReqClientHeartbeat, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a ReqClientHeartbeat message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns ReqClientHeartbeat
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): pbType.ReqClientHeartbeat;

        /**
         * Decodes a ReqClientHeartbeat message from the specified reader or buffer, length delimited.
         * @param reader Reader or buffer to decode from
         * @returns ReqClientHeartbeat
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): pbType.ReqClientHeartbeat;

        /**
         * Verifies a ReqClientHeartbeat message.
         * @param message Plain object to verify
         * @returns `null` if valid, otherwise the reason why it is not
         */
        public static verify(message: { [k: string]: any }): (string|null);

        /**
         * Creates a ReqClientHeartbeat message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns ReqClientHeartbeat
         */
        public static fromObject(object: { [k: string]: any }): pbType.ReqClientHeartbeat;

        /**
         * Creates a plain object from a ReqClientHeartbeat message. Also converts values to other types if specified.
         * @param message ReqClientHeartbeat
         * @param [options] Conversion options
         * @returns Plain object
         */
        public static toObject(message: pbType.ReqClientHeartbeat, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this ReqClientHeartbeat to JSON.
         * @returns JSON object
         */
        public toJSON(): { [k: string]: any };

        /**
         * Gets the default type url for ReqClientHeartbeat
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a ReqClientReconnect. */
    interface IReqClientReconnect {

        /** 重连令牌（断线时服务器下发） */
        reconnectToken?: (string|null);

        /** 用户ID */
        uid?: (number|Long|null);

        /** 原会话ID（可选，用于快速定位） */
        originalSessionId?: (string|null);

        /** 客户端版本 */
        clientVersion?: (string|null);

        /** 设备ID */
        deviceId?: (string|null);
    }

    /**
     * 协议号: 120003
     * 描述: 客户端重连请求
     */
    class ReqClientReconnect implements IReqClientReconnect {

        /**
         * Constructs a new ReqClientReconnect.
         * @param [properties] Properties to set
         */
        constructor(properties?: pbType.IReqClientReconnect);

        /** 重连令牌（断线时服务器下发） */
        public reconnectToken: string;

        /** 用户ID */
        public uid: (number|Long);

        /** 原会话ID（可选，用于快速定位） */
        public originalSessionId: string;

        /** 客户端版本 */
        public clientVersion: string;

        /** 设备ID */
        public deviceId: string;

        /**
         * Creates a new ReqClientReconnect instance using the specified properties.
         * @param [properties] Properties to set
         * @returns ReqClientReconnect instance
         */
        public static create(properties?: pbType.IReqClientReconnect): pbType.ReqClientReconnect;

        /**
         * Encodes the specified ReqClientReconnect message. Does not implicitly {@link pbType.ReqClientReconnect.verify|verify} messages.
         * @param message ReqClientReconnect message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: pbType.IReqClientReconnect, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Encodes the specified ReqClientReconnect message, length delimited. Does not implicitly {@link pbType.ReqClientReconnect.verify|verify} messages.
         * @param message ReqClientReconnect message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encodeDelimited(message: pbType.IReqClientReconnect, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a ReqClientReconnect message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns ReqClientReconnect
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): pbType.ReqClientReconnect;

        /**
         * Decodes a ReqClientReconnect message from the specified reader or buffer, length delimited.
         * @param reader Reader or buffer to decode from
         * @returns ReqClientReconnect
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): pbType.ReqClientReconnect;

        /**
         * Verifies a ReqClientReconnect message.
         * @param message Plain object to verify
         * @returns `null` if valid, otherwise the reason why it is not
         */
        public static verify(message: { [k: string]: any }): (string|null);

        /**
         * Creates a ReqClientReconnect message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns ReqClientReconnect
         */
        public static fromObject(object: { [k: string]: any }): pbType.ReqClientReconnect;

        /**
         * Creates a plain object from a ReqClientReconnect message. Also converts values to other types if specified.
         * @param message ReqClientReconnect
         * @param [options] Conversion options
         * @returns Plain object
         */
        public static toObject(message: pbType.ReqClientReconnect, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this ReqClientReconnect to JSON.
         * @returns JSON object
         */
        public toJSON(): { [k: string]: any };

        /**
         * Gets the default type url for ReqClientReconnect
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a ResClientHeartbeat. */
    interface IResClientHeartbeat {

        /** 服务器当前 Unix 时间戳（秒） 用于客户端同步服务器时间，计算网络延迟 */
        serverTime?: (number|Long|null);

        /** 服务器时区相对 UTC 的偏移秒数，东为正、西为负，包含夏令时，例如东八区为 28800。 */
        timezoneOffsetSeconds?: (number|null);
    }

    /**
     * 协议号: 210002
     * 描述: 服务器心跳返回
     */
    class ResClientHeartbeat implements IResClientHeartbeat {

        /**
         * Constructs a new ResClientHeartbeat.
         * @param [properties] Properties to set
         */
        constructor(properties?: pbType.IResClientHeartbeat);

        /** 服务器当前 Unix 时间戳（秒） 用于客户端同步服务器时间，计算网络延迟 */
        public serverTime: (number|Long);

        /** 服务器时区相对 UTC 的偏移秒数，东为正、西为负，包含夏令时，例如东八区为 28800。 */
        public timezoneOffsetSeconds: number;

        /**
         * Creates a new ResClientHeartbeat instance using the specified properties.
         * @param [properties] Properties to set
         * @returns ResClientHeartbeat instance
         */
        public static create(properties?: pbType.IResClientHeartbeat): pbType.ResClientHeartbeat;

        /**
         * Encodes the specified ResClientHeartbeat message. Does not implicitly {@link pbType.ResClientHeartbeat.verify|verify} messages.
         * @param message ResClientHeartbeat message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: pbType.IResClientHeartbeat, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Encodes the specified ResClientHeartbeat message, length delimited. Does not implicitly {@link pbType.ResClientHeartbeat.verify|verify} messages.
         * @param message ResClientHeartbeat message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encodeDelimited(message: pbType.IResClientHeartbeat, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a ResClientHeartbeat message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns ResClientHeartbeat
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): pbType.ResClientHeartbeat;

        /**
         * Decodes a ResClientHeartbeat message from the specified reader or buffer, length delimited.
         * @param reader Reader or buffer to decode from
         * @returns ResClientHeartbeat
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): pbType.ResClientHeartbeat;

        /**
         * Verifies a ResClientHeartbeat message.
         * @param message Plain object to verify
         * @returns `null` if valid, otherwise the reason why it is not
         */
        public static verify(message: { [k: string]: any }): (string|null);

        /**
         * Creates a ResClientHeartbeat message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns ResClientHeartbeat
         */
        public static fromObject(object: { [k: string]: any }): pbType.ResClientHeartbeat;

        /**
         * Creates a plain object from a ResClientHeartbeat message. Also converts values to other types if specified.
         * @param message ResClientHeartbeat
         * @param [options] Conversion options
         * @returns Plain object
         */
        public static toObject(message: pbType.ResClientHeartbeat, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this ResClientHeartbeat to JSON.
         * @returns JSON object
         */
        public toJSON(): { [k: string]: any };

        /**
         * Gets the default type url for ResClientHeartbeat
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a ResClientReconnect. */
    interface IResClientReconnect {

        /** 重连结果：0=成功，其他=失败错误码 */
        result?: (number|null);

        /** 结果消息 */
        message?: (string|null);

        /** 新的会话ID */
        newSessionId?: (string|null);

        /** 新的重连令牌（用于下次重连） */
        newReconnectToken?: (string|null);

        /** 服务器时间戳 */
        serverTime?: (number|Long|null);

        /** 断线时长（毫秒） */
        disconnectDuration?: (number|Long|null);
    }

    /**
     * 协议号: 210003
     * 描述: 服务器重连响应
     */
    class ResClientReconnect implements IResClientReconnect {

        /**
         * Constructs a new ResClientReconnect.
         * @param [properties] Properties to set
         */
        constructor(properties?: pbType.IResClientReconnect);

        /** 重连结果：0=成功，其他=失败错误码 */
        public result: number;

        /** 结果消息 */
        public message: string;

        /** 新的会话ID */
        public newSessionId: string;

        /** 新的重连令牌（用于下次重连） */
        public newReconnectToken: string;

        /** 服务器时间戳 */
        public serverTime: (number|Long);

        /** 断线时长（毫秒） */
        public disconnectDuration: (number|Long);

        /**
         * Creates a new ResClientReconnect instance using the specified properties.
         * @param [properties] Properties to set
         * @returns ResClientReconnect instance
         */
        public static create(properties?: pbType.IResClientReconnect): pbType.ResClientReconnect;

        /**
         * Encodes the specified ResClientReconnect message. Does not implicitly {@link pbType.ResClientReconnect.verify|verify} messages.
         * @param message ResClientReconnect message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: pbType.IResClientReconnect, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Encodes the specified ResClientReconnect message, length delimited. Does not implicitly {@link pbType.ResClientReconnect.verify|verify} messages.
         * @param message ResClientReconnect message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encodeDelimited(message: pbType.IResClientReconnect, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a ResClientReconnect message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns ResClientReconnect
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): pbType.ResClientReconnect;

        /**
         * Decodes a ResClientReconnect message from the specified reader or buffer, length delimited.
         * @param reader Reader or buffer to decode from
         * @returns ResClientReconnect
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): pbType.ResClientReconnect;

        /**
         * Verifies a ResClientReconnect message.
         * @param message Plain object to verify
         * @returns `null` if valid, otherwise the reason why it is not
         */
        public static verify(message: { [k: string]: any }): (string|null);

        /**
         * Creates a ResClientReconnect message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns ResClientReconnect
         */
        public static fromObject(object: { [k: string]: any }): pbType.ResClientReconnect;

        /**
         * Creates a plain object from a ResClientReconnect message. Also converts values to other types if specified.
         * @param message ResClientReconnect
         * @param [options] Conversion options
         * @returns Plain object
         */
        public static toObject(message: pbType.ResClientReconnect, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this ResClientReconnect to JSON.
         * @returns JSON object
         */
        public toJSON(): { [k: string]: any };

        /**
         * Gets the default type url for ResClientReconnect
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }
}
