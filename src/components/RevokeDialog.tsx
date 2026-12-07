import { useState } from 'react';
import { Dialog, Textarea } from 'tdesign-react';

export interface RevokeDialogProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
}

export function RevokeDialog({ visible, onClose, onSubmit }: RevokeDialogProps) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const trimmed = reason.trim();
  const canSubmit = trimmed.length >= 5 && trimmed.length <= 200;

  async function confirm() {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      await onSubmit(trimmed);
      onClose();
    } catch {
      // 失败原因由页面统一提示。
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      visible={visible}
      header="撤销核销"
      width={520}
      onClose={onClose}
      onCancel={onClose}
      onConfirm={confirm}
      confirmBtn={{ content: '确认撤销', tag: 'button', disabled: !canSubmit, loading: submitting, theme: 'danger' }}
      cancelBtn="取消"
    >
      <p className="dialog-note" data-testid="revoke-note">
        撤销后该笔流水回到「有建议」状态，已核销分期的已收金额回滚到核销前的值。仅支持当日、且分期未开票时撤销。
      </p>
      <div className="dialog-field">
        <span className="dialog-label">撤销原因（5 到 200 字，必填）</span>
        <Textarea
          rows={3}
          maxlength={200}
          value={reason}
          placeholder="例如：误核销到相邻期次，重新分配"
          onChange={(value) => setReason(String(value))}
        />
        <p className="dialog-counter">{trimmed.length} / 200</p>
      </div>
    </Dialog>
  );
}
