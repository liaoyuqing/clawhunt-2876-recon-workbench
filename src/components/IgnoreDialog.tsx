import { useMemo, useState } from 'react';
import { Dialog, Select, Textarea } from 'tdesign-react';

const REASON_OPTIONS = [
  { label: '非客户收入的误转账', value: 'non_customer_transfer' },
  { label: '重复入账', value: 'duplicate' },
  { label: '测试流水', value: 'test_flow' },
  { label: '其他', value: 'other' },
];

export interface IgnoreDialogProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (reasonCode: string, reasonText: string) => Promise<void>;
}

export function IgnoreDialog({ visible, onClose, onSubmit }: IgnoreDialogProps) {
  const [reasonCode, setReasonCode] = useState('');
  const [reasonText, setReasonText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const textOk = reasonCode === 'other' ? reasonText.trim().length >= 5 && reasonText.trim().length <= 200 : true;
  const canSubmit = useMemo(() => Boolean(reasonCode) && textOk, [reasonCode, textOk]);

  async function confirm() {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await onSubmit(reasonCode, reasonText.trim());
      onClose();
    } catch {
      // 失败原因由页面统一提示，弹窗保持输入内容。
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      visible={visible}
      header="标记忽略"
      width={520}
      onClose={onClose}
      onCancel={onClose}
      onConfirm={confirm}
      confirmBtn={{ content: '确认忽略', tag: 'button', disabled: !canSubmit, loading: submitting }}
      cancelBtn="取消"
    >
      <div className="dialog-field">
        <span className="dialog-label">忽略原因（必填）</span>
        <Select
          value={reasonCode}
          options={REASON_OPTIONS}
          placeholder="请选择原因"
          onChange={(value) => setReasonCode(String(value))}
        />
        {reasonCode === 'non_customer_transfer' ? (
          <p className="dialog-hint" data-testid="ignore-offline-hint">
            此类流水请走线下退回流程，核对无误后在工单留存退回凭证。
          </p>
        ) : null}
      </div>
      <div className="dialog-field">
        <span className="dialog-label">
          补充说明{reasonCode === 'other' ? '（5 到 200 字，必填）' : '（选填）'}
        </span>
        <Textarea
          rows={3}
          maxlength={200}
          value={reasonText}
          placeholder={reasonCode === 'other' ? '请说明该笔流水不计入回款的原因' : '可留空'}
          onChange={(value) => setReasonText(String(value))}
        />
        <p className="dialog-counter">{reasonText.trim().length} / 200</p>
      </div>
      <p className="dialog-note">忽略后流水不再进入待核销列表，操作记录保留在流水中。</p>
    </Dialog>
  );
}
