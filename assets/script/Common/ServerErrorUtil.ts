import { ConfigMgr } from '../Config/ConfigMgr';
import type { pbType } from '../WebSocket/proto/ProtoTypes';
import { lang } from './LangMgr';

/** 通用错误使用 errorCode，具名游戏响应使用 code。 */
export interface ServerErrorLike extends pbType.IErrorResponse {
    code?: number | null;
    message?: string | null;
}

/** 统一读取服务端业务码，保留可能为零的数值。 */
export function resolveServerErrorCode(detail?: ServerErrorLike | null): number | undefined {
    const code = detail?.errorCode ?? detail?.code;
    if (typeof code === 'number' && Number.isFinite(code)) {
        return code;
    }
    return undefined;
}

/** 页面用业务码判断此次异常是否已由全局网络事件处理。 */
export function getRequestErrorCode(error: unknown): number | undefined {
    return resolveServerErrorCode((error as { detail?: ServerErrorLike } | null)?.detail);
}

/** 按回包位置填入参数；兵种等实体名称用当前语言的同一张词条映射查询。 */
function buildErrorLangArgs(params: pbType.IErrorParamDTO[]): Record<string, string> {
    const args: Record<string, string> = {};
    for (let index = 0; index < params.length; index++) {
        const param = params[index];
        const value = param.value ?? '';
        const langId = Number(value);
        if (param.paramType === 1 && /^\d+$/.test(value) && Number.isSafeInteger(langId)) {
            args[index] = lang(langId);
        } else {
            args[index] = value;
        }
    }
    return args;
}

/** 按配置生成玩家可见的提示。未知错误显示通用词条和原始业务码，方便反馈。 */
export function formatServerErrorText(detail?: ServerErrorLike | null): { type: number; content: string } | null {
    const code = resolveServerErrorCode(detail);
    if (code === undefined) {
        return null;
    }
    const notices = ConfigMgr.instance.ServerNoticeData;
    const notice = notices?.get(code);
    if (notice) {
        const type = notice.type ?? 0;
        if (type === 0) {
            return { type, content: '' };
        }
        if (notice.LangId != null) {
            const args = detail?.params?.length ? buildErrorLangArgs(detail.params) : undefined;
            return { type, content: lang(notice.LangId, args) };
        }
    }
    const fallbackId = notices?.get(1000)?.LangId;
    const fallback = fallbackId != null ? lang(fallbackId) : 'Error';
    return { type: notice?.type ?? 2, content: `${fallback} (${code})` };
}
