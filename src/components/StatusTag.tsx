import { Tag } from 'tdesign-react';
import type { FlowStatus } from '../services/types';

const STATUS_META: Record<FlowStatus, { label: string; theme: 'danger' | 'primary' | 'success' | 'default' }> = {
  unmatched: { label: '未匹配', theme: 'danger' },
  suggested: { label: '有建议', theme: 'primary' },
  matched: { label: '已核销', theme: 'success' },
  ignored: { label: '已忽略', theme: 'default' },
};

export function StatusTag({ status }: { status: FlowStatus }) {
  const meta = STATUS_META[status];
  return (
    <Tag theme={meta.theme} variant="light" size="small">
      {meta.label}
    </Tag>
  );
}

export function statusText(status: FlowStatus): string {
  return STATUS_META[status].label;
}
