import type { FlowStatus } from '../services/types';

export interface ActionAvailability {
  confirmSuggestion: boolean;
  manualSplit: boolean;
  ignore: boolean;
  revoke: boolean;
  revokeHint: string | null;
}

/** 四种流水状态的操作可用性矩阵，页面按钮与测试共用同一份判断。 */
export function actionAvailability(
  status: FlowStatus,
  canRevoke: boolean,
  revokeBlockReason: string | null,
): ActionAvailability {
  const revokable = status === 'matched' && canRevoke;
  return {
    confirmSuggestion: status === 'suggested',
    manualSplit: status === 'suggested' || status === 'unmatched',
    ignore: status !== 'ignored' && status !== 'matched',
    revoke: revokable,
    revokeHint: revokable ? null : status === 'matched' ? revokeBlockReason ?? '当前不可撤销' : '仅已核销流水可撤销',
  };
}
