// @ts-nocheck
// 自动生成自 proto/protocol，请勿手动修改。
/*eslint-disable*/
import $protobuf from "protobufjs/minimal.js";

// Common aliases
const $Reader = $protobuf.Reader, $Writer = $protobuf.Writer, $util = $protobuf.util;

// Exported root namespace
const $root: typeof import("./ProtoTypes") = {};

export const pbType: typeof $root.pbType = $root.pbType = (() => {

    /**
     * Namespace pbType.
     * @exports pbType
     * @namespace
     */
    const pbType = {};

    pbType.ErrorParamDTO = (function() {

        /**
         * Properties of an ErrorParamDTO.
         * @memberof pbType
         * @interface IErrorParamDTO
         * @property {number|null} [paramType] 参数类型。0 表示直接显示，1 表示先翻译词条。
         * @property {string|null} [value] 参数值。直接显示时为数字或时间，翻译词条时为十进制词条编号。
         */

        /**
         * Constructs a new ErrorParamDTO.
         * @memberof pbType
         * @classdesc Represents an ErrorParamDTO.
         * @implements IErrorParamDTO
         * @constructor
         * @param {pbType.IErrorParamDTO=} [properties] Properties to set
         */
        function ErrorParamDTO(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * 参数类型。0 表示直接显示，1 表示先翻译词条。
         * @member {number} paramType
         * @memberof pbType.ErrorParamDTO
         * @instance
         */
        ErrorParamDTO.prototype.paramType = 0;

        /**
         * 参数值。直接显示时为数字或时间，翻译词条时为十进制词条编号。
         * @member {string} value
         * @memberof pbType.ErrorParamDTO
         * @instance
         */
        ErrorParamDTO.prototype.value = "";

        /**
         * Creates a new ErrorParamDTO instance using the specified properties.
         * @function create
         * @memberof pbType.ErrorParamDTO
         * @static
         * @param {pbType.IErrorParamDTO=} [properties] Properties to set
         * @returns {pbType.ErrorParamDTO} ErrorParamDTO instance
         */
        ErrorParamDTO.create = function create(properties) {
            return new ErrorParamDTO(properties);
        };

        /**
         * Encodes the specified ErrorParamDTO message. Does not implicitly {@link pbType.ErrorParamDTO.verify|verify} messages.
         * @function encode
         * @memberof pbType.ErrorParamDTO
         * @static
         * @param {pbType.IErrorParamDTO} message ErrorParamDTO message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ErrorParamDTO.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.paramType != null && Object.hasOwnProperty.call(message, "paramType"))
                writer.uint32(/* id 1, wireType 0 =*/8).int32(message.paramType);
            if (message.value != null && Object.hasOwnProperty.call(message, "value"))
                writer.uint32(/* id 2, wireType 2 =*/18).string(message.value);
            return writer;
        };

        /**
         * Encodes the specified ErrorParamDTO message, length delimited. Does not implicitly {@link pbType.ErrorParamDTO.verify|verify} messages.
         * @function encodeDelimited
         * @memberof pbType.ErrorParamDTO
         * @static
         * @param {pbType.IErrorParamDTO} message ErrorParamDTO message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ErrorParamDTO.encodeDelimited = function encodeDelimited(message, writer) {
            return this.encode(message, writer && writer.len ? writer.fork() : writer).ldelim();
        };

        /**
         * Decodes an ErrorParamDTO message from the specified reader or buffer.
         * @function decode
         * @memberof pbType.ErrorParamDTO
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {pbType.ErrorParamDTO} ErrorParamDTO
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ErrorParamDTO.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.pbType.ErrorParamDTO();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.paramType = reader.int32();
                        break;
                    }
                case 2: {
                        message.value = reader.string();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Decodes an ErrorParamDTO message from the specified reader or buffer, length delimited.
         * @function decodeDelimited
         * @memberof pbType.ErrorParamDTO
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @returns {pbType.ErrorParamDTO} ErrorParamDTO
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ErrorParamDTO.decodeDelimited = function decodeDelimited(reader) {
            if (!(reader instanceof $Reader))
                reader = new $Reader(reader);
            return this.decode(reader, reader.uint32());
        };

        /**
         * Verifies an ErrorParamDTO message.
         * @function verify
         * @memberof pbType.ErrorParamDTO
         * @static
         * @param {Object.<string,*>} message Plain object to verify
         * @returns {string|null} `null` if valid, otherwise the reason why it is not
         */
        ErrorParamDTO.verify = function verify(message, long) {
            if (typeof message !== "object" || message === null)
                return "object expected";
            if (long === undefined)
                long = 0;
            if (long > $util.recursionLimit)
                return "maximum nesting depth exceeded";
            if (message.paramType != null && Object.hasOwnProperty.call(message, "paramType"))
                if (!$util.isInteger(message.paramType))
                    return "paramType: integer expected";
            if (message.value != null && Object.hasOwnProperty.call(message, "value"))
                if (!$util.isString(message.value))
                    return "value: string expected";
            return null;
        };

        /**
         * Creates an ErrorParamDTO message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof pbType.ErrorParamDTO
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {pbType.ErrorParamDTO} ErrorParamDTO
         */
        ErrorParamDTO.fromObject = function fromObject(object, long) {
            if (object instanceof $root.pbType.ErrorParamDTO)
                return object;
            if (!$util.isObject(object))
                throw TypeError(".pbType.ErrorParamDTO: object expected");
            if (long === undefined)
                long = 0;
            if (long > $util.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let message = new $root.pbType.ErrorParamDTO();
            if (object.paramType != null)
                message.paramType = object.paramType | 0;
            if (object.value != null)
                message.value = String(object.value);
            return message;
        };

        /**
         * Creates a plain object from an ErrorParamDTO message. Also converts values to other types if specified.
         * @function toObject
         * @memberof pbType.ErrorParamDTO
         * @static
         * @param {pbType.ErrorParamDTO} message ErrorParamDTO
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        ErrorParamDTO.toObject = function toObject(message, options, q) {
            if (!options)
                options = {};
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            let object = {};
            if (options.defaults) {
                object.paramType = 0;
                object.value = "";
            }
            if (message.paramType != null && Object.hasOwnProperty.call(message, "paramType"))
                object.paramType = message.paramType;
            if (message.value != null && Object.hasOwnProperty.call(message, "value"))
                object.value = message.value;
            return object;
        };

        /**
         * Converts this ErrorParamDTO to JSON.
         * @function toJSON
         * @memberof pbType.ErrorParamDTO
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        ErrorParamDTO.prototype.toJSON = function toJSON() {
            return this.constructor.toObject(this, $protobuf.util.toJSONOptions);
        };

        /**
         * Gets the default type url for ErrorParamDTO
         * @function getTypeUrl
         * @memberof pbType.ErrorParamDTO
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        ErrorParamDTO.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/ErrorParamDTO";
        };

        return ErrorParamDTO;
    })();

    pbType.ErrorResponse = (function() {

        /**
         * Properties of an ErrorResponse.
         * @memberof pbType
         * @interface IErrorResponse
         * @property {number|null} [errorCode] 错误码，对应 ServerNoticeData.id。
         * @property {string|null} [errorMessage] 服务间的诊断信息。发给玩家时始终为空，客户端按错误码和参数显示提示。
         * @property {number|null} [sourceCode] 来源(客户端或者内部进程通讯请求的协议号，方便排查错误来源)
         * @property {number|Long|null} [timestamp] 时间戳
         * @property {Array.<pbType.IErrorParamDTO>|null} [params] 多语言提示参数。列表位置依次对应翻译模板中的 {0}、{1} 等占位符。
         */

        /**
         * Constructs a new ErrorResponse.
         * @memberof pbType
         * @classdesc 协议号: 1000
         * 描述: 错误通知
         * @implements IErrorResponse
         * @constructor
         * @param {pbType.IErrorResponse=} [properties] Properties to set
         */
        function ErrorResponse(properties) {
            this.params = [];
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * 错误码，对应 ServerNoticeData.id。
         * @member {number} errorCode
         * @memberof pbType.ErrorResponse
         * @instance
         */
        ErrorResponse.prototype.errorCode = 0;

        /**
         * 服务间的诊断信息。发给玩家时始终为空，客户端按错误码和参数显示提示。
         * @member {string} errorMessage
         * @memberof pbType.ErrorResponse
         * @instance
         */
        ErrorResponse.prototype.errorMessage = "";

        /**
         * 来源(客户端或者内部进程通讯请求的协议号，方便排查错误来源)
         * @member {number} sourceCode
         * @memberof pbType.ErrorResponse
         * @instance
         */
        ErrorResponse.prototype.sourceCode = 0;

        /**
         * 时间戳
         * @member {number|Long} timestamp
         * @memberof pbType.ErrorResponse
         * @instance
         */
        ErrorResponse.prototype.timestamp = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * 多语言提示参数。列表位置依次对应翻译模板中的 {0}、{1} 等占位符。
         * @member {Array.<pbType.IErrorParamDTO>} params
         * @memberof pbType.ErrorResponse
         * @instance
         */
        ErrorResponse.prototype.params = $util.emptyArray;

        /**
         * Creates a new ErrorResponse instance using the specified properties.
         * @function create
         * @memberof pbType.ErrorResponse
         * @static
         * @param {pbType.IErrorResponse=} [properties] Properties to set
         * @returns {pbType.ErrorResponse} ErrorResponse instance
         */
        ErrorResponse.create = function create(properties) {
            return new ErrorResponse(properties);
        };

        /**
         * Encodes the specified ErrorResponse message. Does not implicitly {@link pbType.ErrorResponse.verify|verify} messages.
         * @function encode
         * @memberof pbType.ErrorResponse
         * @static
         * @param {pbType.IErrorResponse} message ErrorResponse message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ErrorResponse.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.errorCode != null && Object.hasOwnProperty.call(message, "errorCode"))
                writer.uint32(/* id 1, wireType 0 =*/8).int32(message.errorCode);
            if (message.errorMessage != null && Object.hasOwnProperty.call(message, "errorMessage"))
                writer.uint32(/* id 2, wireType 2 =*/18).string(message.errorMessage);
            if (message.sourceCode != null && Object.hasOwnProperty.call(message, "sourceCode"))
                writer.uint32(/* id 3, wireType 0 =*/24).int32(message.sourceCode);
            if (message.timestamp != null && Object.hasOwnProperty.call(message, "timestamp"))
                writer.uint32(/* id 4, wireType 0 =*/32).int64(message.timestamp);
            if (message.params != null && message.params.length)
                for (let i = 0; i < message.params.length; ++i)
                    $root.pbType.ErrorParamDTO.encode(message.params[i], writer.uint32(/* id 5, wireType 2 =*/42).fork(), q + 1).ldelim();
            return writer;
        };

        /**
         * Encodes the specified ErrorResponse message, length delimited. Does not implicitly {@link pbType.ErrorResponse.verify|verify} messages.
         * @function encodeDelimited
         * @memberof pbType.ErrorResponse
         * @static
         * @param {pbType.IErrorResponse} message ErrorResponse message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ErrorResponse.encodeDelimited = function encodeDelimited(message, writer) {
            return this.encode(message, writer && writer.len ? writer.fork() : writer).ldelim();
        };

        /**
         * Decodes an ErrorResponse message from the specified reader or buffer.
         * @function decode
         * @memberof pbType.ErrorResponse
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {pbType.ErrorResponse} ErrorResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ErrorResponse.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.pbType.ErrorResponse();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.errorCode = reader.int32();
                        break;
                    }
                case 2: {
                        message.errorMessage = reader.string();
                        break;
                    }
                case 3: {
                        message.sourceCode = reader.int32();
                        break;
                    }
                case 4: {
                        message.timestamp = reader.int64();
                        break;
                    }
                case 5: {
                        if (!(message.params && message.params.length))
                            message.params = [];
                        message.params.push($root.pbType.ErrorParamDTO.decode(reader, reader.uint32(), undefined, long + 1));
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Decodes an ErrorResponse message from the specified reader or buffer, length delimited.
         * @function decodeDelimited
         * @memberof pbType.ErrorResponse
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @returns {pbType.ErrorResponse} ErrorResponse
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ErrorResponse.decodeDelimited = function decodeDelimited(reader) {
            if (!(reader instanceof $Reader))
                reader = new $Reader(reader);
            return this.decode(reader, reader.uint32());
        };

        /**
         * Verifies an ErrorResponse message.
         * @function verify
         * @memberof pbType.ErrorResponse
         * @static
         * @param {Object.<string,*>} message Plain object to verify
         * @returns {string|null} `null` if valid, otherwise the reason why it is not
         */
        ErrorResponse.verify = function verify(message, long) {
            if (typeof message !== "object" || message === null)
                return "object expected";
            if (long === undefined)
                long = 0;
            if (long > $util.recursionLimit)
                return "maximum nesting depth exceeded";
            if (message.errorCode != null && Object.hasOwnProperty.call(message, "errorCode"))
                if (!$util.isInteger(message.errorCode))
                    return "errorCode: integer expected";
            if (message.errorMessage != null && Object.hasOwnProperty.call(message, "errorMessage"))
                if (!$util.isString(message.errorMessage))
                    return "errorMessage: string expected";
            if (message.sourceCode != null && Object.hasOwnProperty.call(message, "sourceCode"))
                if (!$util.isInteger(message.sourceCode))
                    return "sourceCode: integer expected";
            if (message.timestamp != null && Object.hasOwnProperty.call(message, "timestamp"))
                if (!$util.isInteger(message.timestamp) && !(message.timestamp && $util.isInteger(message.timestamp.low) && $util.isInteger(message.timestamp.high)))
                    return "timestamp: integer|Long expected";
            if (message.params != null && Object.hasOwnProperty.call(message, "params")) {
                if (!Array.isArray(message.params))
                    return "params: array expected";
                for (let i = 0; i < message.params.length; ++i) {
                    let error = $root.pbType.ErrorParamDTO.verify(message.params[i], long + 1);
                    if (error)
                        return "params." + error;
                }
            }
            return null;
        };

        /**
         * Creates an ErrorResponse message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof pbType.ErrorResponse
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {pbType.ErrorResponse} ErrorResponse
         */
        ErrorResponse.fromObject = function fromObject(object, long) {
            if (object instanceof $root.pbType.ErrorResponse)
                return object;
            if (!$util.isObject(object))
                throw TypeError(".pbType.ErrorResponse: object expected");
            if (long === undefined)
                long = 0;
            if (long > $util.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let message = new $root.pbType.ErrorResponse();
            if (object.errorCode != null)
                message.errorCode = object.errorCode | 0;
            if (object.errorMessage != null)
                message.errorMessage = String(object.errorMessage);
            if (object.sourceCode != null)
                message.sourceCode = object.sourceCode | 0;
            if (object.timestamp != null)
                if ($util.Long)
                    message.timestamp = $util.Long.fromValue(object.timestamp, false);
                else if (typeof object.timestamp === "string")
                    message.timestamp = parseInt(object.timestamp, 10);
                else if (typeof object.timestamp === "number")
                    message.timestamp = object.timestamp;
                else if (typeof object.timestamp === "object")
                    message.timestamp = new $util.LongBits(object.timestamp.low >>> 0, object.timestamp.high >>> 0).toNumber();
            if (object.params) {
                if (!Array.isArray(object.params))
                    throw TypeError(".pbType.ErrorResponse.params: array expected");
                message.params = [];
                for (let i = 0; i < object.params.length; ++i) {
                    if (!$util.isObject(object.params[i]))
                        throw TypeError(".pbType.ErrorResponse.params: object expected");
                    message.params[i] = $root.pbType.ErrorParamDTO.fromObject(object.params[i], long + 1);
                }
            }
            return message;
        };

        /**
         * Creates a plain object from an ErrorResponse message. Also converts values to other types if specified.
         * @function toObject
         * @memberof pbType.ErrorResponse
         * @static
         * @param {pbType.ErrorResponse} message ErrorResponse
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        ErrorResponse.toObject = function toObject(message, options, q) {
            if (!options)
                options = {};
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            let object = {};
            if (options.arrays || options.defaults)
                object.params = [];
            if (options.defaults) {
                object.errorCode = 0;
                object.errorMessage = "";
                object.sourceCode = 0;
                if ($util.Long) {
                    let long = new $util.Long(0, 0, false);
                    object.timestamp = options.longs === String ? long.toString() : options.longs === Number ? long.toNumber() : typeof BigInt !== "undefined" && options.longs === BigInt ? long.toBigInt() : long;
                } else
                    object.timestamp = options.longs === String ? "0" : typeof BigInt !== "undefined" && options.longs === BigInt ? BigInt("0") : 0;
            }
            if (message.errorCode != null && Object.hasOwnProperty.call(message, "errorCode"))
                object.errorCode = message.errorCode;
            if (message.errorMessage != null && Object.hasOwnProperty.call(message, "errorMessage"))
                object.errorMessage = message.errorMessage;
            if (message.sourceCode != null && Object.hasOwnProperty.call(message, "sourceCode"))
                object.sourceCode = message.sourceCode;
            if (message.timestamp != null && Object.hasOwnProperty.call(message, "timestamp"))
                if (typeof BigInt !== "undefined" && options.longs === BigInt)
                    object.timestamp = typeof message.timestamp === "number" ? BigInt(message.timestamp) : $util.Long.fromBits(message.timestamp.low >>> 0, message.timestamp.high >>> 0, false).toBigInt();
                else if (typeof message.timestamp === "number")
                    object.timestamp = options.longs === String ? String(message.timestamp) : message.timestamp;
                else
                    object.timestamp = options.longs === String ? $util.Long.prototype.toString.call(message.timestamp) : options.longs === Number ? new $util.LongBits(message.timestamp.low >>> 0, message.timestamp.high >>> 0).toNumber() : message.timestamp;
            if (message.params && message.params.length) {
                object.params = [];
                for (let j = 0; j < message.params.length; ++j)
                    object.params[j] = $root.pbType.ErrorParamDTO.toObject(message.params[j], options, q + 1);
            }
            return object;
        };

        /**
         * Converts this ErrorResponse to JSON.
         * @function toJSON
         * @memberof pbType.ErrorResponse
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        ErrorResponse.prototype.toJSON = function toJSON() {
            return this.constructor.toObject(this, $protobuf.util.toJSONOptions);
        };

        /**
         * Gets the default type url for ErrorResponse
         * @function getTypeUrl
         * @memberof pbType.ErrorResponse
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        ErrorResponse.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/ErrorResponse";
        };

        return ErrorResponse;
    })();

    pbType.ReqClientHeartbeat = (function() {

        /**
         * Properties of a ReqClientHeartbeat.
         * @memberof pbType
         * @interface IReqClientHeartbeat
         * @property {number|Long|null} [timestamp] 客户端发送心跳时的时间戳（毫秒） 用于服务器检测客户端连接状态和计算网络延迟
         */

        /**
         * Constructs a new ReqClientHeartbeat.
         * @memberof pbType
         * @classdesc 协议号: 120002
         * 描述: 客户端心跳请求
         * @implements IReqClientHeartbeat
         * @constructor
         * @param {pbType.IReqClientHeartbeat=} [properties] Properties to set
         */
        function ReqClientHeartbeat(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * 客户端发送心跳时的时间戳（毫秒） 用于服务器检测客户端连接状态和计算网络延迟
         * @member {number|Long} timestamp
         * @memberof pbType.ReqClientHeartbeat
         * @instance
         */
        ReqClientHeartbeat.prototype.timestamp = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * Creates a new ReqClientHeartbeat instance using the specified properties.
         * @function create
         * @memberof pbType.ReqClientHeartbeat
         * @static
         * @param {pbType.IReqClientHeartbeat=} [properties] Properties to set
         * @returns {pbType.ReqClientHeartbeat} ReqClientHeartbeat instance
         */
        ReqClientHeartbeat.create = function create(properties) {
            return new ReqClientHeartbeat(properties);
        };

        /**
         * Encodes the specified ReqClientHeartbeat message. Does not implicitly {@link pbType.ReqClientHeartbeat.verify|verify} messages.
         * @function encode
         * @memberof pbType.ReqClientHeartbeat
         * @static
         * @param {pbType.IReqClientHeartbeat} message ReqClientHeartbeat message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ReqClientHeartbeat.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.timestamp != null && Object.hasOwnProperty.call(message, "timestamp"))
                writer.uint32(/* id 1, wireType 0 =*/8).int64(message.timestamp);
            return writer;
        };

        /**
         * Encodes the specified ReqClientHeartbeat message, length delimited. Does not implicitly {@link pbType.ReqClientHeartbeat.verify|verify} messages.
         * @function encodeDelimited
         * @memberof pbType.ReqClientHeartbeat
         * @static
         * @param {pbType.IReqClientHeartbeat} message ReqClientHeartbeat message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ReqClientHeartbeat.encodeDelimited = function encodeDelimited(message, writer) {
            return this.encode(message, writer && writer.len ? writer.fork() : writer).ldelim();
        };

        /**
         * Decodes a ReqClientHeartbeat message from the specified reader or buffer.
         * @function decode
         * @memberof pbType.ReqClientHeartbeat
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {pbType.ReqClientHeartbeat} ReqClientHeartbeat
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ReqClientHeartbeat.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.pbType.ReqClientHeartbeat();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.timestamp = reader.int64();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Decodes a ReqClientHeartbeat message from the specified reader or buffer, length delimited.
         * @function decodeDelimited
         * @memberof pbType.ReqClientHeartbeat
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @returns {pbType.ReqClientHeartbeat} ReqClientHeartbeat
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ReqClientHeartbeat.decodeDelimited = function decodeDelimited(reader) {
            if (!(reader instanceof $Reader))
                reader = new $Reader(reader);
            return this.decode(reader, reader.uint32());
        };

        /**
         * Verifies a ReqClientHeartbeat message.
         * @function verify
         * @memberof pbType.ReqClientHeartbeat
         * @static
         * @param {Object.<string,*>} message Plain object to verify
         * @returns {string|null} `null` if valid, otherwise the reason why it is not
         */
        ReqClientHeartbeat.verify = function verify(message, long) {
            if (typeof message !== "object" || message === null)
                return "object expected";
            if (long === undefined)
                long = 0;
            if (long > $util.recursionLimit)
                return "maximum nesting depth exceeded";
            if (message.timestamp != null && Object.hasOwnProperty.call(message, "timestamp"))
                if (!$util.isInteger(message.timestamp) && !(message.timestamp && $util.isInteger(message.timestamp.low) && $util.isInteger(message.timestamp.high)))
                    return "timestamp: integer|Long expected";
            return null;
        };

        /**
         * Creates a ReqClientHeartbeat message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof pbType.ReqClientHeartbeat
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {pbType.ReqClientHeartbeat} ReqClientHeartbeat
         */
        ReqClientHeartbeat.fromObject = function fromObject(object, long) {
            if (object instanceof $root.pbType.ReqClientHeartbeat)
                return object;
            if (!$util.isObject(object))
                throw TypeError(".pbType.ReqClientHeartbeat: object expected");
            if (long === undefined)
                long = 0;
            if (long > $util.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let message = new $root.pbType.ReqClientHeartbeat();
            if (object.timestamp != null)
                if ($util.Long)
                    message.timestamp = $util.Long.fromValue(object.timestamp, false);
                else if (typeof object.timestamp === "string")
                    message.timestamp = parseInt(object.timestamp, 10);
                else if (typeof object.timestamp === "number")
                    message.timestamp = object.timestamp;
                else if (typeof object.timestamp === "object")
                    message.timestamp = new $util.LongBits(object.timestamp.low >>> 0, object.timestamp.high >>> 0).toNumber();
            return message;
        };

        /**
         * Creates a plain object from a ReqClientHeartbeat message. Also converts values to other types if specified.
         * @function toObject
         * @memberof pbType.ReqClientHeartbeat
         * @static
         * @param {pbType.ReqClientHeartbeat} message ReqClientHeartbeat
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        ReqClientHeartbeat.toObject = function toObject(message, options, q) {
            if (!options)
                options = {};
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            let object = {};
            if (options.defaults)
                if ($util.Long) {
                    let long = new $util.Long(0, 0, false);
                    object.timestamp = options.longs === String ? long.toString() : options.longs === Number ? long.toNumber() : typeof BigInt !== "undefined" && options.longs === BigInt ? long.toBigInt() : long;
                } else
                    object.timestamp = options.longs === String ? "0" : typeof BigInt !== "undefined" && options.longs === BigInt ? BigInt("0") : 0;
            if (message.timestamp != null && Object.hasOwnProperty.call(message, "timestamp"))
                if (typeof BigInt !== "undefined" && options.longs === BigInt)
                    object.timestamp = typeof message.timestamp === "number" ? BigInt(message.timestamp) : $util.Long.fromBits(message.timestamp.low >>> 0, message.timestamp.high >>> 0, false).toBigInt();
                else if (typeof message.timestamp === "number")
                    object.timestamp = options.longs === String ? String(message.timestamp) : message.timestamp;
                else
                    object.timestamp = options.longs === String ? $util.Long.prototype.toString.call(message.timestamp) : options.longs === Number ? new $util.LongBits(message.timestamp.low >>> 0, message.timestamp.high >>> 0).toNumber() : message.timestamp;
            return object;
        };

        /**
         * Converts this ReqClientHeartbeat to JSON.
         * @function toJSON
         * @memberof pbType.ReqClientHeartbeat
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        ReqClientHeartbeat.prototype.toJSON = function toJSON() {
            return this.constructor.toObject(this, $protobuf.util.toJSONOptions);
        };

        /**
         * Gets the default type url for ReqClientHeartbeat
         * @function getTypeUrl
         * @memberof pbType.ReqClientHeartbeat
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        ReqClientHeartbeat.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/ReqClientHeartbeat";
        };

        return ReqClientHeartbeat;
    })();

    pbType.ReqClientReconnect = (function() {

        /**
         * Properties of a ReqClientReconnect.
         * @memberof pbType
         * @interface IReqClientReconnect
         * @property {string|null} [reconnectToken] 重连令牌（断线时服务器下发）
         * @property {number|Long|null} [uid] 用户ID
         * @property {string|null} [originalSessionId] 原会话ID（可选，用于快速定位）
         * @property {string|null} [clientVersion] 客户端版本
         * @property {string|null} [deviceId] 设备ID
         */

        /**
         * Constructs a new ReqClientReconnect.
         * @memberof pbType
         * @classdesc 协议号: 120003
         * 描述: 客户端重连请求
         * @implements IReqClientReconnect
         * @constructor
         * @param {pbType.IReqClientReconnect=} [properties] Properties to set
         */
        function ReqClientReconnect(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * 重连令牌（断线时服务器下发）
         * @member {string} reconnectToken
         * @memberof pbType.ReqClientReconnect
         * @instance
         */
        ReqClientReconnect.prototype.reconnectToken = "";

        /**
         * 用户ID
         * @member {number|Long} uid
         * @memberof pbType.ReqClientReconnect
         * @instance
         */
        ReqClientReconnect.prototype.uid = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * 原会话ID（可选，用于快速定位）
         * @member {string} originalSessionId
         * @memberof pbType.ReqClientReconnect
         * @instance
         */
        ReqClientReconnect.prototype.originalSessionId = "";

        /**
         * 客户端版本
         * @member {string} clientVersion
         * @memberof pbType.ReqClientReconnect
         * @instance
         */
        ReqClientReconnect.prototype.clientVersion = "";

        /**
         * 设备ID
         * @member {string} deviceId
         * @memberof pbType.ReqClientReconnect
         * @instance
         */
        ReqClientReconnect.prototype.deviceId = "";

        /**
         * Creates a new ReqClientReconnect instance using the specified properties.
         * @function create
         * @memberof pbType.ReqClientReconnect
         * @static
         * @param {pbType.IReqClientReconnect=} [properties] Properties to set
         * @returns {pbType.ReqClientReconnect} ReqClientReconnect instance
         */
        ReqClientReconnect.create = function create(properties) {
            return new ReqClientReconnect(properties);
        };

        /**
         * Encodes the specified ReqClientReconnect message. Does not implicitly {@link pbType.ReqClientReconnect.verify|verify} messages.
         * @function encode
         * @memberof pbType.ReqClientReconnect
         * @static
         * @param {pbType.IReqClientReconnect} message ReqClientReconnect message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ReqClientReconnect.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.reconnectToken != null && Object.hasOwnProperty.call(message, "reconnectToken"))
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.reconnectToken);
            if (message.uid != null && Object.hasOwnProperty.call(message, "uid"))
                writer.uint32(/* id 2, wireType 0 =*/16).int64(message.uid);
            if (message.originalSessionId != null && Object.hasOwnProperty.call(message, "originalSessionId"))
                writer.uint32(/* id 3, wireType 2 =*/26).string(message.originalSessionId);
            if (message.clientVersion != null && Object.hasOwnProperty.call(message, "clientVersion"))
                writer.uint32(/* id 4, wireType 2 =*/34).string(message.clientVersion);
            if (message.deviceId != null && Object.hasOwnProperty.call(message, "deviceId"))
                writer.uint32(/* id 5, wireType 2 =*/42).string(message.deviceId);
            return writer;
        };

        /**
         * Encodes the specified ReqClientReconnect message, length delimited. Does not implicitly {@link pbType.ReqClientReconnect.verify|verify} messages.
         * @function encodeDelimited
         * @memberof pbType.ReqClientReconnect
         * @static
         * @param {pbType.IReqClientReconnect} message ReqClientReconnect message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ReqClientReconnect.encodeDelimited = function encodeDelimited(message, writer) {
            return this.encode(message, writer && writer.len ? writer.fork() : writer).ldelim();
        };

        /**
         * Decodes a ReqClientReconnect message from the specified reader or buffer.
         * @function decode
         * @memberof pbType.ReqClientReconnect
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {pbType.ReqClientReconnect} ReqClientReconnect
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ReqClientReconnect.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.pbType.ReqClientReconnect();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.reconnectToken = reader.string();
                        break;
                    }
                case 2: {
                        message.uid = reader.int64();
                        break;
                    }
                case 3: {
                        message.originalSessionId = reader.string();
                        break;
                    }
                case 4: {
                        message.clientVersion = reader.string();
                        break;
                    }
                case 5: {
                        message.deviceId = reader.string();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Decodes a ReqClientReconnect message from the specified reader or buffer, length delimited.
         * @function decodeDelimited
         * @memberof pbType.ReqClientReconnect
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @returns {pbType.ReqClientReconnect} ReqClientReconnect
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ReqClientReconnect.decodeDelimited = function decodeDelimited(reader) {
            if (!(reader instanceof $Reader))
                reader = new $Reader(reader);
            return this.decode(reader, reader.uint32());
        };

        /**
         * Verifies a ReqClientReconnect message.
         * @function verify
         * @memberof pbType.ReqClientReconnect
         * @static
         * @param {Object.<string,*>} message Plain object to verify
         * @returns {string|null} `null` if valid, otherwise the reason why it is not
         */
        ReqClientReconnect.verify = function verify(message, long) {
            if (typeof message !== "object" || message === null)
                return "object expected";
            if (long === undefined)
                long = 0;
            if (long > $util.recursionLimit)
                return "maximum nesting depth exceeded";
            if (message.reconnectToken != null && Object.hasOwnProperty.call(message, "reconnectToken"))
                if (!$util.isString(message.reconnectToken))
                    return "reconnectToken: string expected";
            if (message.uid != null && Object.hasOwnProperty.call(message, "uid"))
                if (!$util.isInteger(message.uid) && !(message.uid && $util.isInteger(message.uid.low) && $util.isInteger(message.uid.high)))
                    return "uid: integer|Long expected";
            if (message.originalSessionId != null && Object.hasOwnProperty.call(message, "originalSessionId"))
                if (!$util.isString(message.originalSessionId))
                    return "originalSessionId: string expected";
            if (message.clientVersion != null && Object.hasOwnProperty.call(message, "clientVersion"))
                if (!$util.isString(message.clientVersion))
                    return "clientVersion: string expected";
            if (message.deviceId != null && Object.hasOwnProperty.call(message, "deviceId"))
                if (!$util.isString(message.deviceId))
                    return "deviceId: string expected";
            return null;
        };

        /**
         * Creates a ReqClientReconnect message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof pbType.ReqClientReconnect
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {pbType.ReqClientReconnect} ReqClientReconnect
         */
        ReqClientReconnect.fromObject = function fromObject(object, long) {
            if (object instanceof $root.pbType.ReqClientReconnect)
                return object;
            if (!$util.isObject(object))
                throw TypeError(".pbType.ReqClientReconnect: object expected");
            if (long === undefined)
                long = 0;
            if (long > $util.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let message = new $root.pbType.ReqClientReconnect();
            if (object.reconnectToken != null)
                message.reconnectToken = String(object.reconnectToken);
            if (object.uid != null)
                if ($util.Long)
                    message.uid = $util.Long.fromValue(object.uid, false);
                else if (typeof object.uid === "string")
                    message.uid = parseInt(object.uid, 10);
                else if (typeof object.uid === "number")
                    message.uid = object.uid;
                else if (typeof object.uid === "object")
                    message.uid = new $util.LongBits(object.uid.low >>> 0, object.uid.high >>> 0).toNumber();
            if (object.originalSessionId != null)
                message.originalSessionId = String(object.originalSessionId);
            if (object.clientVersion != null)
                message.clientVersion = String(object.clientVersion);
            if (object.deviceId != null)
                message.deviceId = String(object.deviceId);
            return message;
        };

        /**
         * Creates a plain object from a ReqClientReconnect message. Also converts values to other types if specified.
         * @function toObject
         * @memberof pbType.ReqClientReconnect
         * @static
         * @param {pbType.ReqClientReconnect} message ReqClientReconnect
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        ReqClientReconnect.toObject = function toObject(message, options, q) {
            if (!options)
                options = {};
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            let object = {};
            if (options.defaults) {
                object.reconnectToken = "";
                if ($util.Long) {
                    let long = new $util.Long(0, 0, false);
                    object.uid = options.longs === String ? long.toString() : options.longs === Number ? long.toNumber() : typeof BigInt !== "undefined" && options.longs === BigInt ? long.toBigInt() : long;
                } else
                    object.uid = options.longs === String ? "0" : typeof BigInt !== "undefined" && options.longs === BigInt ? BigInt("0") : 0;
                object.originalSessionId = "";
                object.clientVersion = "";
                object.deviceId = "";
            }
            if (message.reconnectToken != null && Object.hasOwnProperty.call(message, "reconnectToken"))
                object.reconnectToken = message.reconnectToken;
            if (message.uid != null && Object.hasOwnProperty.call(message, "uid"))
                if (typeof BigInt !== "undefined" && options.longs === BigInt)
                    object.uid = typeof message.uid === "number" ? BigInt(message.uid) : $util.Long.fromBits(message.uid.low >>> 0, message.uid.high >>> 0, false).toBigInt();
                else if (typeof message.uid === "number")
                    object.uid = options.longs === String ? String(message.uid) : message.uid;
                else
                    object.uid = options.longs === String ? $util.Long.prototype.toString.call(message.uid) : options.longs === Number ? new $util.LongBits(message.uid.low >>> 0, message.uid.high >>> 0).toNumber() : message.uid;
            if (message.originalSessionId != null && Object.hasOwnProperty.call(message, "originalSessionId"))
                object.originalSessionId = message.originalSessionId;
            if (message.clientVersion != null && Object.hasOwnProperty.call(message, "clientVersion"))
                object.clientVersion = message.clientVersion;
            if (message.deviceId != null && Object.hasOwnProperty.call(message, "deviceId"))
                object.deviceId = message.deviceId;
            return object;
        };

        /**
         * Converts this ReqClientReconnect to JSON.
         * @function toJSON
         * @memberof pbType.ReqClientReconnect
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        ReqClientReconnect.prototype.toJSON = function toJSON() {
            return this.constructor.toObject(this, $protobuf.util.toJSONOptions);
        };

        /**
         * Gets the default type url for ReqClientReconnect
         * @function getTypeUrl
         * @memberof pbType.ReqClientReconnect
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        ReqClientReconnect.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/ReqClientReconnect";
        };

        return ReqClientReconnect;
    })();

    pbType.ResClientHeartbeat = (function() {

        /**
         * Properties of a ResClientHeartbeat.
         * @memberof pbType
         * @interface IResClientHeartbeat
         * @property {number|Long|null} [serverTime] 服务器当前 Unix 时间戳（秒） 用于客户端同步服务器时间，计算网络延迟
         * @property {number|null} [timezoneOffsetSeconds] 服务器时区相对 UTC 的偏移秒数，东为正、西为负，包含夏令时，例如东八区为 28800。
         */

        /**
         * Constructs a new ResClientHeartbeat.
         * @memberof pbType
         * @classdesc 协议号: 210002
         * 描述: 服务器心跳返回
         * @implements IResClientHeartbeat
         * @constructor
         * @param {pbType.IResClientHeartbeat=} [properties] Properties to set
         */
        function ResClientHeartbeat(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * 服务器当前 Unix 时间戳（秒） 用于客户端同步服务器时间，计算网络延迟
         * @member {number|Long} serverTime
         * @memberof pbType.ResClientHeartbeat
         * @instance
         */
        ResClientHeartbeat.prototype.serverTime = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * 服务器时区相对 UTC 的偏移秒数，东为正、西为负，包含夏令时，例如东八区为 28800。
         * @member {number} timezoneOffsetSeconds
         * @memberof pbType.ResClientHeartbeat
         * @instance
         */
        ResClientHeartbeat.prototype.timezoneOffsetSeconds = 0;

        /**
         * Creates a new ResClientHeartbeat instance using the specified properties.
         * @function create
         * @memberof pbType.ResClientHeartbeat
         * @static
         * @param {pbType.IResClientHeartbeat=} [properties] Properties to set
         * @returns {pbType.ResClientHeartbeat} ResClientHeartbeat instance
         */
        ResClientHeartbeat.create = function create(properties) {
            return new ResClientHeartbeat(properties);
        };

        /**
         * Encodes the specified ResClientHeartbeat message. Does not implicitly {@link pbType.ResClientHeartbeat.verify|verify} messages.
         * @function encode
         * @memberof pbType.ResClientHeartbeat
         * @static
         * @param {pbType.IResClientHeartbeat} message ResClientHeartbeat message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ResClientHeartbeat.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.serverTime != null && Object.hasOwnProperty.call(message, "serverTime"))
                writer.uint32(/* id 1, wireType 0 =*/8).int64(message.serverTime);
            if (message.timezoneOffsetSeconds != null && Object.hasOwnProperty.call(message, "timezoneOffsetSeconds"))
                writer.uint32(/* id 2, wireType 0 =*/16).int32(message.timezoneOffsetSeconds);
            return writer;
        };

        /**
         * Encodes the specified ResClientHeartbeat message, length delimited. Does not implicitly {@link pbType.ResClientHeartbeat.verify|verify} messages.
         * @function encodeDelimited
         * @memberof pbType.ResClientHeartbeat
         * @static
         * @param {pbType.IResClientHeartbeat} message ResClientHeartbeat message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ResClientHeartbeat.encodeDelimited = function encodeDelimited(message, writer) {
            return this.encode(message, writer && writer.len ? writer.fork() : writer).ldelim();
        };

        /**
         * Decodes a ResClientHeartbeat message from the specified reader or buffer.
         * @function decode
         * @memberof pbType.ResClientHeartbeat
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {pbType.ResClientHeartbeat} ResClientHeartbeat
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ResClientHeartbeat.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.pbType.ResClientHeartbeat();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.serverTime = reader.int64();
                        break;
                    }
                case 2: {
                        message.timezoneOffsetSeconds = reader.int32();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Decodes a ResClientHeartbeat message from the specified reader or buffer, length delimited.
         * @function decodeDelimited
         * @memberof pbType.ResClientHeartbeat
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @returns {pbType.ResClientHeartbeat} ResClientHeartbeat
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ResClientHeartbeat.decodeDelimited = function decodeDelimited(reader) {
            if (!(reader instanceof $Reader))
                reader = new $Reader(reader);
            return this.decode(reader, reader.uint32());
        };

        /**
         * Verifies a ResClientHeartbeat message.
         * @function verify
         * @memberof pbType.ResClientHeartbeat
         * @static
         * @param {Object.<string,*>} message Plain object to verify
         * @returns {string|null} `null` if valid, otherwise the reason why it is not
         */
        ResClientHeartbeat.verify = function verify(message, long) {
            if (typeof message !== "object" || message === null)
                return "object expected";
            if (long === undefined)
                long = 0;
            if (long > $util.recursionLimit)
                return "maximum nesting depth exceeded";
            if (message.serverTime != null && Object.hasOwnProperty.call(message, "serverTime"))
                if (!$util.isInteger(message.serverTime) && !(message.serverTime && $util.isInteger(message.serverTime.low) && $util.isInteger(message.serverTime.high)))
                    return "serverTime: integer|Long expected";
            if (message.timezoneOffsetSeconds != null && Object.hasOwnProperty.call(message, "timezoneOffsetSeconds"))
                if (!$util.isInteger(message.timezoneOffsetSeconds))
                    return "timezoneOffsetSeconds: integer expected";
            return null;
        };

        /**
         * Creates a ResClientHeartbeat message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof pbType.ResClientHeartbeat
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {pbType.ResClientHeartbeat} ResClientHeartbeat
         */
        ResClientHeartbeat.fromObject = function fromObject(object, long) {
            if (object instanceof $root.pbType.ResClientHeartbeat)
                return object;
            if (!$util.isObject(object))
                throw TypeError(".pbType.ResClientHeartbeat: object expected");
            if (long === undefined)
                long = 0;
            if (long > $util.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let message = new $root.pbType.ResClientHeartbeat();
            if (object.serverTime != null)
                if ($util.Long)
                    message.serverTime = $util.Long.fromValue(object.serverTime, false);
                else if (typeof object.serverTime === "string")
                    message.serverTime = parseInt(object.serverTime, 10);
                else if (typeof object.serverTime === "number")
                    message.serverTime = object.serverTime;
                else if (typeof object.serverTime === "object")
                    message.serverTime = new $util.LongBits(object.serverTime.low >>> 0, object.serverTime.high >>> 0).toNumber();
            if (object.timezoneOffsetSeconds != null)
                message.timezoneOffsetSeconds = object.timezoneOffsetSeconds | 0;
            return message;
        };

        /**
         * Creates a plain object from a ResClientHeartbeat message. Also converts values to other types if specified.
         * @function toObject
         * @memberof pbType.ResClientHeartbeat
         * @static
         * @param {pbType.ResClientHeartbeat} message ResClientHeartbeat
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        ResClientHeartbeat.toObject = function toObject(message, options, q) {
            if (!options)
                options = {};
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            let object = {};
            if (options.defaults) {
                if ($util.Long) {
                    let long = new $util.Long(0, 0, false);
                    object.serverTime = options.longs === String ? long.toString() : options.longs === Number ? long.toNumber() : typeof BigInt !== "undefined" && options.longs === BigInt ? long.toBigInt() : long;
                } else
                    object.serverTime = options.longs === String ? "0" : typeof BigInt !== "undefined" && options.longs === BigInt ? BigInt("0") : 0;
                object.timezoneOffsetSeconds = 0;
            }
            if (message.serverTime != null && Object.hasOwnProperty.call(message, "serverTime"))
                if (typeof BigInt !== "undefined" && options.longs === BigInt)
                    object.serverTime = typeof message.serverTime === "number" ? BigInt(message.serverTime) : $util.Long.fromBits(message.serverTime.low >>> 0, message.serverTime.high >>> 0, false).toBigInt();
                else if (typeof message.serverTime === "number")
                    object.serverTime = options.longs === String ? String(message.serverTime) : message.serverTime;
                else
                    object.serverTime = options.longs === String ? $util.Long.prototype.toString.call(message.serverTime) : options.longs === Number ? new $util.LongBits(message.serverTime.low >>> 0, message.serverTime.high >>> 0).toNumber() : message.serverTime;
            if (message.timezoneOffsetSeconds != null && Object.hasOwnProperty.call(message, "timezoneOffsetSeconds"))
                object.timezoneOffsetSeconds = message.timezoneOffsetSeconds;
            return object;
        };

        /**
         * Converts this ResClientHeartbeat to JSON.
         * @function toJSON
         * @memberof pbType.ResClientHeartbeat
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        ResClientHeartbeat.prototype.toJSON = function toJSON() {
            return this.constructor.toObject(this, $protobuf.util.toJSONOptions);
        };

        /**
         * Gets the default type url for ResClientHeartbeat
         * @function getTypeUrl
         * @memberof pbType.ResClientHeartbeat
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        ResClientHeartbeat.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/ResClientHeartbeat";
        };

        return ResClientHeartbeat;
    })();

    pbType.ResClientReconnect = (function() {

        /**
         * Properties of a ResClientReconnect.
         * @memberof pbType
         * @interface IResClientReconnect
         * @property {number|null} [result] 重连结果：0=成功，其他=失败错误码
         * @property {string|null} [message] 结果消息
         * @property {string|null} [newSessionId] 新的会话ID
         * @property {string|null} [newReconnectToken] 新的重连令牌（用于下次重连）
         * @property {number|Long|null} [serverTime] 服务器时间戳
         * @property {number|Long|null} [disconnectDuration] 断线时长（毫秒）
         */

        /**
         * Constructs a new ResClientReconnect.
         * @memberof pbType
         * @classdesc 协议号: 210003
         * 描述: 服务器重连响应
         * @implements IResClientReconnect
         * @constructor
         * @param {pbType.IResClientReconnect=} [properties] Properties to set
         */
        function ResClientReconnect(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null && keys[i] !== "__proto__")
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * 重连结果：0=成功，其他=失败错误码
         * @member {number} result
         * @memberof pbType.ResClientReconnect
         * @instance
         */
        ResClientReconnect.prototype.result = 0;

        /**
         * 结果消息
         * @member {string} message
         * @memberof pbType.ResClientReconnect
         * @instance
         */
        ResClientReconnect.prototype.message = "";

        /**
         * 新的会话ID
         * @member {string} newSessionId
         * @memberof pbType.ResClientReconnect
         * @instance
         */
        ResClientReconnect.prototype.newSessionId = "";

        /**
         * 新的重连令牌（用于下次重连）
         * @member {string} newReconnectToken
         * @memberof pbType.ResClientReconnect
         * @instance
         */
        ResClientReconnect.prototype.newReconnectToken = "";

        /**
         * 服务器时间戳
         * @member {number|Long} serverTime
         * @memberof pbType.ResClientReconnect
         * @instance
         */
        ResClientReconnect.prototype.serverTime = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * 断线时长（毫秒）
         * @member {number|Long} disconnectDuration
         * @memberof pbType.ResClientReconnect
         * @instance
         */
        ResClientReconnect.prototype.disconnectDuration = $util.Long ? $util.Long.fromBits(0,0,false) : 0;

        /**
         * Creates a new ResClientReconnect instance using the specified properties.
         * @function create
         * @memberof pbType.ResClientReconnect
         * @static
         * @param {pbType.IResClientReconnect=} [properties] Properties to set
         * @returns {pbType.ResClientReconnect} ResClientReconnect instance
         */
        ResClientReconnect.create = function create(properties) {
            return new ResClientReconnect(properties);
        };

        /**
         * Encodes the specified ResClientReconnect message. Does not implicitly {@link pbType.ResClientReconnect.verify|verify} messages.
         * @function encode
         * @memberof pbType.ResClientReconnect
         * @static
         * @param {pbType.IResClientReconnect} message ResClientReconnect message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ResClientReconnect.encode = function encode(message, writer, q) {
            if (!writer)
                writer = $Writer.create();
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            if (message.result != null && Object.hasOwnProperty.call(message, "result"))
                writer.uint32(/* id 1, wireType 0 =*/8).int32(message.result);
            if (message.message != null && Object.hasOwnProperty.call(message, "message"))
                writer.uint32(/* id 2, wireType 2 =*/18).string(message.message);
            if (message.newSessionId != null && Object.hasOwnProperty.call(message, "newSessionId"))
                writer.uint32(/* id 3, wireType 2 =*/26).string(message.newSessionId);
            if (message.newReconnectToken != null && Object.hasOwnProperty.call(message, "newReconnectToken"))
                writer.uint32(/* id 4, wireType 2 =*/34).string(message.newReconnectToken);
            if (message.serverTime != null && Object.hasOwnProperty.call(message, "serverTime"))
                writer.uint32(/* id 5, wireType 0 =*/40).int64(message.serverTime);
            if (message.disconnectDuration != null && Object.hasOwnProperty.call(message, "disconnectDuration"))
                writer.uint32(/* id 6, wireType 0 =*/48).int64(message.disconnectDuration);
            return writer;
        };

        /**
         * Encodes the specified ResClientReconnect message, length delimited. Does not implicitly {@link pbType.ResClientReconnect.verify|verify} messages.
         * @function encodeDelimited
         * @memberof pbType.ResClientReconnect
         * @static
         * @param {pbType.IResClientReconnect} message ResClientReconnect message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        ResClientReconnect.encodeDelimited = function encodeDelimited(message, writer) {
            return this.encode(message, writer && writer.len ? writer.fork() : writer).ldelim();
        };

        /**
         * Decodes a ResClientReconnect message from the specified reader or buffer.
         * @function decode
         * @memberof pbType.ResClientReconnect
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {pbType.ResClientReconnect} ResClientReconnect
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ResClientReconnect.decode = function decode(reader, length, error, long) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            if (long === undefined)
                long = 0;
            if (long > $Reader.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let end, message;
            if (length === undefined)
                end = reader.len;
            else {
                end = reader.pos + length;
                if (end > reader.len)
                    throw RangeError("index out of range");
                length = reader.len;
                reader.len = end;
            }
            message = new $root.pbType.ResClientReconnect();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.result = reader.int32();
                        break;
                    }
                case 2: {
                        message.message = reader.string();
                        break;
                    }
                case 3: {
                        message.newSessionId = reader.string();
                        break;
                    }
                case 4: {
                        message.newReconnectToken = reader.string();
                        break;
                    }
                case 5: {
                        message.serverTime = reader.int64();
                        break;
                    }
                case 6: {
                        message.disconnectDuration = reader.int64();
                        break;
                    }
                default:
                    reader.skipType(tag & 7, long);
                    break;
                }
            }
            if (length !== undefined) {
                if (reader.pos !== end)
                    throw RangeError("index out of range");
                reader.len = length;
            }
            return message;
        };

        /**
         * Decodes a ResClientReconnect message from the specified reader or buffer, length delimited.
         * @function decodeDelimited
         * @memberof pbType.ResClientReconnect
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @returns {pbType.ResClientReconnect} ResClientReconnect
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        ResClientReconnect.decodeDelimited = function decodeDelimited(reader) {
            if (!(reader instanceof $Reader))
                reader = new $Reader(reader);
            return this.decode(reader, reader.uint32());
        };

        /**
         * Verifies a ResClientReconnect message.
         * @function verify
         * @memberof pbType.ResClientReconnect
         * @static
         * @param {Object.<string,*>} message Plain object to verify
         * @returns {string|null} `null` if valid, otherwise the reason why it is not
         */
        ResClientReconnect.verify = function verify(message, long) {
            if (typeof message !== "object" || message === null)
                return "object expected";
            if (long === undefined)
                long = 0;
            if (long > $util.recursionLimit)
                return "maximum nesting depth exceeded";
            if (message.result != null && Object.hasOwnProperty.call(message, "result"))
                if (!$util.isInteger(message.result))
                    return "result: integer expected";
            if (message.message != null && Object.hasOwnProperty.call(message, "message"))
                if (!$util.isString(message.message))
                    return "message: string expected";
            if (message.newSessionId != null && Object.hasOwnProperty.call(message, "newSessionId"))
                if (!$util.isString(message.newSessionId))
                    return "newSessionId: string expected";
            if (message.newReconnectToken != null && Object.hasOwnProperty.call(message, "newReconnectToken"))
                if (!$util.isString(message.newReconnectToken))
                    return "newReconnectToken: string expected";
            if (message.serverTime != null && Object.hasOwnProperty.call(message, "serverTime"))
                if (!$util.isInteger(message.serverTime) && !(message.serverTime && $util.isInteger(message.serverTime.low) && $util.isInteger(message.serverTime.high)))
                    return "serverTime: integer|Long expected";
            if (message.disconnectDuration != null && Object.hasOwnProperty.call(message, "disconnectDuration"))
                if (!$util.isInteger(message.disconnectDuration) && !(message.disconnectDuration && $util.isInteger(message.disconnectDuration.low) && $util.isInteger(message.disconnectDuration.high)))
                    return "disconnectDuration: integer|Long expected";
            return null;
        };

        /**
         * Creates a ResClientReconnect message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof pbType.ResClientReconnect
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {pbType.ResClientReconnect} ResClientReconnect
         */
        ResClientReconnect.fromObject = function fromObject(object, long) {
            if (object instanceof $root.pbType.ResClientReconnect)
                return object;
            if (!$util.isObject(object))
                throw TypeError(".pbType.ResClientReconnect: object expected");
            if (long === undefined)
                long = 0;
            if (long > $util.recursionLimit)
                throw Error("maximum nesting depth exceeded");
            let message = new $root.pbType.ResClientReconnect();
            if (object.result != null)
                message.result = object.result | 0;
            if (object.message != null)
                message.message = String(object.message);
            if (object.newSessionId != null)
                message.newSessionId = String(object.newSessionId);
            if (object.newReconnectToken != null)
                message.newReconnectToken = String(object.newReconnectToken);
            if (object.serverTime != null)
                if ($util.Long)
                    message.serverTime = $util.Long.fromValue(object.serverTime, false);
                else if (typeof object.serverTime === "string")
                    message.serverTime = parseInt(object.serverTime, 10);
                else if (typeof object.serverTime === "number")
                    message.serverTime = object.serverTime;
                else if (typeof object.serverTime === "object")
                    message.serverTime = new $util.LongBits(object.serverTime.low >>> 0, object.serverTime.high >>> 0).toNumber();
            if (object.disconnectDuration != null)
                if ($util.Long)
                    message.disconnectDuration = $util.Long.fromValue(object.disconnectDuration, false);
                else if (typeof object.disconnectDuration === "string")
                    message.disconnectDuration = parseInt(object.disconnectDuration, 10);
                else if (typeof object.disconnectDuration === "number")
                    message.disconnectDuration = object.disconnectDuration;
                else if (typeof object.disconnectDuration === "object")
                    message.disconnectDuration = new $util.LongBits(object.disconnectDuration.low >>> 0, object.disconnectDuration.high >>> 0).toNumber();
            return message;
        };

        /**
         * Creates a plain object from a ResClientReconnect message. Also converts values to other types if specified.
         * @function toObject
         * @memberof pbType.ResClientReconnect
         * @static
         * @param {pbType.ResClientReconnect} message ResClientReconnect
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        ResClientReconnect.toObject = function toObject(message, options, q) {
            if (!options)
                options = {};
            if (q === undefined)
                q = 0;
            if (q > $util.recursionLimit)
                throw Error("max depth exceeded");
            let object = {};
            if (options.defaults) {
                object.result = 0;
                object.message = "";
                object.newSessionId = "";
                object.newReconnectToken = "";
                if ($util.Long) {
                    let long = new $util.Long(0, 0, false);
                    object.serverTime = options.longs === String ? long.toString() : options.longs === Number ? long.toNumber() : typeof BigInt !== "undefined" && options.longs === BigInt ? long.toBigInt() : long;
                } else
                    object.serverTime = options.longs === String ? "0" : typeof BigInt !== "undefined" && options.longs === BigInt ? BigInt("0") : 0;
                if ($util.Long) {
                    let long = new $util.Long(0, 0, false);
                    object.disconnectDuration = options.longs === String ? long.toString() : options.longs === Number ? long.toNumber() : typeof BigInt !== "undefined" && options.longs === BigInt ? long.toBigInt() : long;
                } else
                    object.disconnectDuration = options.longs === String ? "0" : typeof BigInt !== "undefined" && options.longs === BigInt ? BigInt("0") : 0;
            }
            if (message.result != null && Object.hasOwnProperty.call(message, "result"))
                object.result = message.result;
            if (message.message != null && Object.hasOwnProperty.call(message, "message"))
                object.message = message.message;
            if (message.newSessionId != null && Object.hasOwnProperty.call(message, "newSessionId"))
                object.newSessionId = message.newSessionId;
            if (message.newReconnectToken != null && Object.hasOwnProperty.call(message, "newReconnectToken"))
                object.newReconnectToken = message.newReconnectToken;
            if (message.serverTime != null && Object.hasOwnProperty.call(message, "serverTime"))
                if (typeof BigInt !== "undefined" && options.longs === BigInt)
                    object.serverTime = typeof message.serverTime === "number" ? BigInt(message.serverTime) : $util.Long.fromBits(message.serverTime.low >>> 0, message.serverTime.high >>> 0, false).toBigInt();
                else if (typeof message.serverTime === "number")
                    object.serverTime = options.longs === String ? String(message.serverTime) : message.serverTime;
                else
                    object.serverTime = options.longs === String ? $util.Long.prototype.toString.call(message.serverTime) : options.longs === Number ? new $util.LongBits(message.serverTime.low >>> 0, message.serverTime.high >>> 0).toNumber() : message.serverTime;
            if (message.disconnectDuration != null && Object.hasOwnProperty.call(message, "disconnectDuration"))
                if (typeof BigInt !== "undefined" && options.longs === BigInt)
                    object.disconnectDuration = typeof message.disconnectDuration === "number" ? BigInt(message.disconnectDuration) : $util.Long.fromBits(message.disconnectDuration.low >>> 0, message.disconnectDuration.high >>> 0, false).toBigInt();
                else if (typeof message.disconnectDuration === "number")
                    object.disconnectDuration = options.longs === String ? String(message.disconnectDuration) : message.disconnectDuration;
                else
                    object.disconnectDuration = options.longs === String ? $util.Long.prototype.toString.call(message.disconnectDuration) : options.longs === Number ? new $util.LongBits(message.disconnectDuration.low >>> 0, message.disconnectDuration.high >>> 0).toNumber() : message.disconnectDuration;
            return object;
        };

        /**
         * Converts this ResClientReconnect to JSON.
         * @function toJSON
         * @memberof pbType.ResClientReconnect
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        ResClientReconnect.prototype.toJSON = function toJSON() {
            return this.constructor.toObject(this, $protobuf.util.toJSONOptions);
        };

        /**
         * Gets the default type url for ResClientReconnect
         * @function getTypeUrl
         * @memberof pbType.ResClientReconnect
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        ResClientReconnect.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/ResClientReconnect";
        };

        return ResClientReconnect;
    })();

    return pbType;
})();

export { $root as default };
