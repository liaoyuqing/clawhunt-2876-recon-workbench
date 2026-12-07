import { Empty, Loading, Pagination, Table } from 'tdesign-react';
import type { PrimaryTableCol } from 'tdesign-react';
import type { BankFlow } from '../services/types';
import { MoneyText } from './MoneyText';
import { StatusTag, statusText } from './StatusTag';

function timeText(iso: string): string {
  const date = new Date(iso);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  return month + '-' + day + ' ' + hour + ':' + minute;
}

const columns: PrimaryTableCol<BankFlow>[] = [
  {
    colKey: 'txn_at',
    title: '交易时间',
    width: 104,
    cell: ({ row }) => <span className="muted">{timeText(row.txn_at)}</span>,
  },
  {
    colKey: 'counterparty',
    title: '对方户名',
    width: 168,
    ellipsis: true,
    cell: ({ row }) => <span title={row.counterparty}>{row.counterparty}</span>,
  },
  {
    colKey: 'amount_fen',
    title: '金额',
    width: 132,
    align: 'right',
    cell: ({ row }) => <MoneyText fen={row.amount_fen} direction={row.direction} />,
  },
  {
    colKey: 'status',
    title: '状态',
    width: 84,
    cell: ({ row }) => <StatusTag status={row.status} />,
  },
];

export interface BankFlowListProps {
  flows: BankFlow[];
  total: number;
  page: number;
  pageSize: number;
  selectedId: string | null;
  state: 'loading' | 'ready' | 'error';
  onSelect: (id: string) => void;
  onPageChange: (page: number) => void;
  onRetry: () => void;
}

export function BankFlowList(props: BankFlowListProps) {
  const { flows, total, page, pageSize, selectedId, state } = props;

  return (
    <section className="panel flow-panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">银行流水</h2>
          <p className="panel-sub">共 {total} 条 · 点击行查看匹配建议</p>
        </div>
        <span className="panel-badge">对账日 {new Date().toLocaleDateString('zh-CN')}</span>
      </div>
      <div className="flow-table" data-testid="flow-table-wrap">
        {state === 'loading' ? (
          <div className="list-state">
            <Loading loading text="正在加载流水" />
          </div>
        ) : state === 'error' ? (
          <div className="list-state" data-testid="flow-list-error">
            <p>流水列表加载失败，筛选条件已保留。</p>
            <button type="button" className="link-button" onClick={props.onRetry}>
              重新加载
            </button>
          </div>
        ) : flows.length === 0 ? (
          <Empty description="没有符合筛选条件的流水" />
        ) : (
          <Table
            rowKey="id"
            data={flows}
            columns={columns}
            size="small"
            hover
            onRowClick={(context) => props.onSelect((context.row as BankFlow).id)}
            rowClassName={(context) =>
              (context.row as BankFlow).id === selectedId ? 'flow-row flow-row--active' : 'flow-row'
            }
          />
        )}
      </div>
      {total > pageSize ? (
        <div className="pagination-wrap">
          <Pagination
            total={total}
            current={page}
            pageSize={pageSize}
            showPageSize={false}
            onChange={(info) => props.onPageChange(info.current)}
          />
        </div>
      ) : null}
      <div className="flow-legend">
        {(['unmatched', 'suggested', 'matched', 'ignored'] as const).map((status) => (
          <span key={status} className="legend-item">
            <StatusTag status={status} /> {statusText(status)}
          </span>
        ))}
      </div>
    </section>
  );
}
