import type {
  AllocationPayload,
  BankFlow,
  FlowPage,
  FlowQuery,
  Installment,
  Me,
  MutationResult,
  Suggestion,
} from './types';

export class ApiError extends Error {
  status: number;
  code: string | null;
  constructor(status: number, message: string, code: string | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }
  if (!response.ok) {
    const payload = body as { message?: string; code?: string } | null;
    throw new ApiError(response.status, payload?.message ?? '请求失败（' + response.status + '）', payload?.code ?? null);
  }
  return body as T;
}

export function buildFlowsQuery(query: FlowQuery, counterparty: string): string {
  const params = new URLSearchParams();
  if (query.statuses.length > 0) params.set('status', query.statuses.join(','));
  if (query.dateFrom) params.set('date_from', query.dateFrom);
  if (query.dateTo) params.set('date_to', query.dateTo);
  if (query.amountMinFen !== null) params.set('amount_min_fen', String(query.amountMinFen));
  if (query.amountMaxFen !== null) params.set('amount_max_fen', String(query.amountMaxFen));
  if (counterparty) params.set('counterparty', counterparty);
  params.set('page', String(query.page));
  params.set('page_size', String(query.pageSize));
  return params.toString();
}

export function fetchMe(): Promise<Me> {
  return request<Me>('/api/iam/me');
}

export function fetchFlows(query: FlowQuery, counterparty: string): Promise<FlowPage> {
  return request<FlowPage>('/api/finance/recon/flows?' + buildFlowsQuery(query, counterparty));
}

export function fetchSuggestions(flowId: string): Promise<Suggestion[]> {
  return request<{ items: Suggestion[] }>('/api/finance/recon/flows/' + encodeURIComponent(flowId) + '/suggestions').then(
    (data) => data.items,
  );
}

export function searchInstallments(keyword: string): Promise<Installment[]> {
  return request<{ items: Installment[] }>(
    '/api/finance/recon/installments/search?q=' + encodeURIComponent(keyword),
  ).then((data) => data.items);
}

export function matchFlow(flowId: string, installmentId: string): Promise<MutationResult> {
  return request<MutationResult>('/api/finance/recon/flows/' + encodeURIComponent(flowId) + '/match', {
    method: 'POST',
    body: JSON.stringify({ installment_id: installmentId }),
  });
}

export function splitFlow(
  flowId: string,
  allocations: AllocationPayload[],
  unallocatedFen: number,
): Promise<MutationResult> {
  return request<MutationResult>('/api/finance/recon/flows/' + encodeURIComponent(flowId) + '/split', {
    method: 'POST',
    body: JSON.stringify({ allocations, unallocated_fen: unallocatedFen }),
  });
}

export function ignoreFlow(flowId: string, reasonCode: string, reasonText: string): Promise<MutationResult> {
  return request<MutationResult>('/api/finance/recon/flows/' + encodeURIComponent(flowId) + '/ignore', {
    method: 'POST',
    body: JSON.stringify({ reason_code: reasonCode, reason_text: reasonText }),
  });
}

export function revokeFlow(flowId: string, reason: string): Promise<MutationResult> {
  return request<MutationResult>('/api/finance/recon/flows/' + encodeURIComponent(flowId) + '/revoke', {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export type { BankFlow };
