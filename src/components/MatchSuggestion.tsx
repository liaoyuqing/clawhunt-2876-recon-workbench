import { Button, Progress, Tag } from 'tdesign-react';
import type { Suggestion } from '../services/types';
import { formatRatio, formatYuan } from '../lib/money';

export function MatchSuggestion({
  suggestion,
  recommended,
  busy,
  onConfirm,
}: {
  suggestion: Suggestion;
  recommended: boolean;
  busy: boolean;
  onConfirm: (installmentId: string) => void;
}) {
  const inst = suggestion.installment;
  const remaining = Math.max(0, inst.due_fen - inst.received_fen);

  return (
    <article className={recommended ? 'suggestion suggestion--top' : 'suggestion'} data-testid="suggestion-card">
      <header className="suggestion-head">
        <div className="suggestion-rule">
          <span className="rule-name">{suggestion.rule_name}</span>
          {recommended ? (
            <Tag theme="primary" variant="light" size="small">
              推荐
            </Tag>
          ) : null}
        </div>
        <div className="suggestion-score">
          <span className="score-text">匹配度 {formatRatio(suggestion.score)}</span>
          <Progress
            percentage={Math.round(suggestion.score * 100)}
            theme="line"
            strokeWidth={6}
            label={false}
            color={recommended ? '#0052d9' : '#8aa4c8'}
          />
        </div>
      </header>
      <dl className="installment-grid">
        <div>
          <dt>企业</dt>
          <dd>{inst.enterprise}</dd>
        </div>
        <div>
          <dt>合同</dt>
          <dd>{inst.contract_no}</dd>
        </div>
        <div>
          <dt>期次</dt>
          <dd>第 {inst.seq} 期</dd>
        </div>
        <div>
          <dt>应收</dt>
          <dd>{formatYuan(inst.due_fen)}</dd>
        </div>
        <div>
          <dt>已收</dt>
          <dd>{formatYuan(inst.received_fen)}</dd>
        </div>
        <div>
          <dt>到期日</dt>
          <dd>{inst.due_date}</dd>
        </div>
      </dl>
      <footer className="suggestion-foot">
        <span className="remaining">
          本期待收 <b>{formatYuan(remaining)}</b>
        </span>
        <Button
          theme="primary"
          size="small"
          disabled={busy}
          loading={busy}
          onClick={() => onConfirm(inst.id)}
          data-testid={'confirm-' + inst.id}
        >
          确认建议
        </Button>
      </footer>
    </article>
  );
}
