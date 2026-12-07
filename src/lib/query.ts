import type { FlowStatus } from '../services/types';

export interface PageQuery {
  statuses: FlowStatus[];
  dateFrom: string | null;
  dateTo: string | null;
  amountMinYuan: string;
  amountMaxYuan: string;
  counterparty: string;
  flowId: string | null;
  page: number;
}

const STATUSES: FlowStatus[] = ['unmatched', 'suggested', 'matched', 'ignored'];

export function parsePageQuery(params: URLSearchParams): PageQuery {
  return {
    statuses: (params.get('status') ?? '')
      .split(',')
      .filter((item): item is FlowStatus => STATUSES.includes(item as FlowStatus)),
    dateFrom: params.get('date_from'),
    dateTo: params.get('date_to'),
    amountMinYuan: params.get('amount_min') ?? '',
    amountMaxYuan: params.get('amount_max') ?? '',
    counterparty: params.get('counterparty') ?? '',
    flowId: params.get('flow'),
    page: Math.max(1, Number(params.get('page') ?? '1') || 1),
  };
}
