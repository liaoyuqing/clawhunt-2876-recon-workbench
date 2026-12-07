import { useState } from 'react';
import { Button, Empty, Loading } from 'tdesign-react';
import type { AllocationPayload, BankFlow, Suggestion } from '../services/types';
import { actionAvailability } from '../lib/flowActions';
import { formatYuan } from '../lib/money';
import { MoneyText } from './MoneyText';
import { StatusTag } from './StatusTag';
import { MatchSuggestion } from './MatchSuggestion';
import { SplitAllocationEditor } from './SplitAllocationEditor';
import { IgnoreDialog } from './IgnoreDialog';
import { RevokeDialog } from './RevokeDialog';

export interface FlowDetailProps {
  flow: BankFlow;
  suggestions: Suggestion[];
  suggestionState: 'idle' | 'loading' | 'ready' | 'error';
  onConfirmSuggestion: (installmentId: string) => Promise<void>;
  onSplit: (payload: { allocations: AllocationPayload[]; unallocatedFen: number }) => Promise<void>;
  onIgnore: (reasonCode: string, reasonText: string) => Promise<void>;
  onRevoke: (reason: string) => Promise<void>;
}

function dateTimeText(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString('zh-CN', { hour12: false });
}

export function FlowDetail(props: FlowDetailProps) {
  const { flow, suggestions, suggestionState } = props;
  const [splitOpen, setSplitOpen] = useState(false);
  const [ignoreVisible, setIgnoreVisible] = useState(false);
  const [revokeVisible, setRevokeVisible] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const availability = actionAvailability(flow.status, flow.can_revoke, flow.revoke_block_reason);
  const showSuggestions = flow.status === 'suggested' || flow.status === 'unmatched';

  async function confirm(installmentId: string) {
    setBusyId(installmentId);
    try {
      await props.onConfirmSuggestion(installmentId);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="panel detail-panel" data-testid="flow-detail">
      <header className="detail-head">
        <div className="detail-head-main">
          <div className="detail-title">
            <h2>{flow.counterparty}</h2>
            <StatusTag status={flow.status} />
          </div>
          <p className="detail-meta">
            {flow.summary} · {dateTimeText(flow.txn_at)} · 流水号 {flow.id}
          </p>
        </div>
        <MoneyText fen={flow.amount_fen} direction={flow.direction} className="detail-amount" />
      </header>

      <div className="detail-actions">
        <Button
          theme="primary"
          disabled={!availability.manualSplit}
          onClick={() => setSplitOpen(true)}
          data-testid="open-split"
        >
          手动核销
        </Button>
        <Button
          variant="outline"
          disabled={!availability.ignore}
          onClick={() => setIgnoreVisible(true)}
          data-testid="open-ignore"
        >
          标记忽略
        </Button>
        <span title={availability.revokeHint ?? ''}>
          <Button
            variant="outline"
            theme="danger"
            disabled={!availability.revoke}
            onClick={() => setRevokeVisible(true)}
            data-testid="open-revoke"
          >
            撤销核销
          </Button>
        </span>
        {flow.status === 'matched' && flow.revoke_block_reason ? (
          <span className="action-hint" data-testid="revoke-block-reason">
            {flow.revoke_block_reason}
          </span>
        ) : null}
      </div>

      {flow.status === 'matched' ? (
        <div className="matched-box" data-testid="matched-box">
          <h3>核销结果</h3>
          <div className="matched-grid">
            <div>
              <span>分配期次</span>
              <b>{flow.allocations.length} 个分期</b>
            </div>
            <div>
              <span>未分配余额</span>
              <b data-testid="matched-unallocated">{formatYuan(flow.unallocated_fen)}</b>
            </div>
            <div>
              <span>核销时间</span>
              <b>{flow.matched_at ? dateTimeText(flow.matched_at) : '—'}</b>
            </div>
          </div>
          <p className="matched-note">
            撤销后这些分期的已收金额会回滚到核销前的值；仅当日且分期未开票时可撤销。
          </p>
        </div>
      ) : null}

      {flow.status === 'ignored' ? (
        <div className="ignored-box" data-testid="ignored-box">
          <h3>已标记忽略</h3>
          <p>原因：{flow.ignore_reason_text || '未填写补充说明'}</p>
          <p className="muted">流水不再进入待核销列表，记录保留可追溯。</p>
        </div>
      ) : null}

      {splitOpen && showSuggestions ? (
        <SplitAllocationEditor
          flowAmountFen={flow.amount_fen}
          onSubmit={async (payload) => {
            await props.onSplit(payload);
            setSplitOpen(false);
          }}
          onCancel={() => setSplitOpen(false)}
        />
      ) : null}

      {!splitOpen && showSuggestions ? (
        <div className="suggestions-wrap">
          <div className="section-head">
            <h3>匹配建议</h3>
            <span className="muted">按分数从高到低，最多展示 3 条</span>
          </div>
          {suggestionState === 'loading' ? (
            <div className="suggestion-state">
              <Loading loading text="正在计算匹配建议" />
            </div>
          ) : suggestionState === 'error' ? (
            <div className="suggestion-state" data-testid="suggestion-error">
              匹配建议加载失败，请重新选择流水或稍后重试。
            </div>
          ) : suggestions.length === 0 ? (
            <div className="suggestion-state suggestion-state--empty" data-testid="no-suggestion">
              <Empty description="未找到匹配分期，可手动搜索或标记忽略" />
              <div className="empty-actions">
                <Button theme="primary" onClick={() => setSplitOpen(true)} data-testid="empty-open-split">
                  手动核销
                </Button>
                <Button variant="outline" onClick={() => setIgnoreVisible(true)}>
                  标记忽略
                </Button>
              </div>
            </div>
          ) : (
            <div className="suggestion-list">
              {suggestions.map((suggestion, index) => (
                <MatchSuggestion
                  key={suggestion.installment.id}
                  suggestion={suggestion}
                  recommended={index === 0}
                  busy={busyId === suggestion.installment.id}
                  onConfirm={confirm}
                />
              ))}
            </div>
          )}
        </div>
      ) : null}

      <IgnoreDialog
        visible={ignoreVisible}
        onClose={() => setIgnoreVisible(false)}
        onSubmit={props.onIgnore}
      />
      <RevokeDialog
        visible={revokeVisible}
        onClose={() => setRevokeVisible(false)}
        onSubmit={props.onRevoke}
      />
    </section>
  );
}
