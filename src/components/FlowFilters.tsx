import { Button, DateRangePicker, Input, Select } from 'tdesign-react';
import type { FlowStatus } from '../services/types';
import type { PageQuery } from '../lib/query';

const STATUS_OPTIONS = [
  { label: '未匹配', value: 'unmatched' },
  { label: '有建议', value: 'suggested' },
  { label: '已核销', value: 'matched' },
  { label: '已忽略', value: 'ignored' },
];

function toDateText(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  if (value instanceof Date) {
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return value.getFullYear() + '-' + month + '-' + day;
  }
  const candidate = value as { format?: (pattern: string) => string };
  if (typeof candidate.format === 'function') return candidate.format('YYYY-MM-DD');
  return null;
}

export interface FlowFiltersProps {
  query: PageQuery;
  counterparty: string;
  amountMinError: string | null;
  amountMaxError: string | null;
  onStatusesChange: (statuses: FlowStatus[]) => void;
  onDateChange: (from: string | null, to: string | null) => void;
  onAmountMinChange: (text: string) => void;
  onAmountMaxChange: (text: string) => void;
  onCounterpartyChange: (text: string) => void;
  onReset: () => void;
}

export function FlowFilters(props: FlowFiltersProps) {
  const { query } = props;
  const rangeValue = query.dateFrom && query.dateTo ? [query.dateFrom, query.dateTo] : [];

  return (
    <div className="filters" data-testid="flow-filters">
      <div className="filters-row">
        <div className="filter-field" data-testid="filter-status">
          <span className="filter-label">状态</span>
          <Select
            multiple
            clearable
            value={query.statuses}
            options={STATUS_OPTIONS}
            placeholder="全部状态"
            onChange={(value) => props.onStatusesChange(value as FlowStatus[])}
          />
        </div>
        <label className="filter-field filter-field--date">
          <span className="filter-label">交易日期</span>
          <DateRangePicker
            value={rangeValue}
            format="YYYY-MM-DD"
            clearable
            placeholder={['开始日期', '结束日期']}
            onChange={(value: unknown) => {
              const list = (value ?? []) as unknown[];
              props.onDateChange(toDateText(list[0]), toDateText(list[1]));
            }}
          />
        </label>
      </div>
      <div className="filters-row">
        <div className="filter-field filter-field--amount" data-testid="filter-amount">
          <span className="filter-label">金额（元）</span>
          <div className="amount-range">
            <Input
              value={query.amountMinYuan}
              placeholder="最低"
              status={props.amountMinError ? 'error' : undefined}
              onChange={(value) => props.onAmountMinChange(String(value))}
            />
            <span className="amount-sep">至</span>
            <Input
              value={query.amountMaxYuan}
              placeholder="最高"
              status={props.amountMaxError ? 'error' : undefined}
              onChange={(value) => props.onAmountMaxChange(String(value))}
            />
          </div>
        </div>
        <div className="filter-field filter-field--grow" data-testid="filter-counterparty">
          <span className="filter-label">对方户名</span>
          <Input
            value={props.counterparty}
            placeholder="输入户名关键词"
            clearable
            onChange={(value) => props.onCounterpartyChange(String(value))}
          />
        </div>
        <Button variant="outline" onClick={props.onReset} data-testid="filter-reset">
          重置
        </Button>
      </div>
      {props.amountMinError ? <div className="filter-error">{props.amountMinError}</div> : null}
      {props.amountMaxError ? <div className="filter-error">{props.amountMaxError}</div> : null}
    </div>
  );
}
