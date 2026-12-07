import { http, HttpResponse } from 'msw';
import type { FlowQuery, FlowStatus } from '../services/types';
import { getMockSession } from './session';
import {
  MockError,
  getMe,
  getSuggestions,
  ignoreFlow,
  listFlows,
  matchFlow,
  revokeFlow,
  searchInstallments,
  splitFlow,
} from './db';

const STATUSES: FlowStatus[] = ['unmatched', 'suggested', 'matched', 'ignored'];

function requireFinance(): Response | null {
  if (getMockSession().roles.includes('finance')) return null;
  return HttpResponse.json({ code: 'forbidden', message: '需要财务权限' }, { status: 403 });
}

function toError(error: unknown): Response {
  if (error instanceof MockError) {
    return HttpResponse.json({ code: error.code, message: error.message }, { status: error.status });
  }
  const message = error instanceof Error ? error.message : '未知错误';
  return HttpResponse.json({ code: 'internal_error', message }, { status: 500 });
}

function intOrNull(raw: string | null): number | null {
  if (raw === null || raw === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) ? Math.trunc(value) : null;
}

export const handlers = [
  http.get('*/api/iam/me', () => HttpResponse.json(getMe())),

  http.get('*/api/finance/recon/flows', ({ request }) => {
    try {
      const denied = requireFinance();
      if (denied) return denied;
      const url = new URL(request.url);
      const statusRaw = url.searchParams.get('status');
      const statuses = (statusRaw ? statusRaw.split(',') : []).filter((item): item is FlowStatus =>
        STATUSES.includes(item as FlowStatus),
      );
      const query: FlowQuery = {
        statuses,
        dateFrom: url.searchParams.get('date_from'),
        dateTo: url.searchParams.get('date_to'),
        amountMinFen: intOrNull(url.searchParams.get('amount_min_fen')),
        amountMaxFen: intOrNull(url.searchParams.get('amount_max_fen')),
        counterparty: url.searchParams.get('counterparty') ?? '',
        page: intOrNull(url.searchParams.get('page')) ?? 1,
        pageSize: intOrNull(url.searchParams.get('page_size')) ?? 20,
      };
      return HttpResponse.json(listFlows(query));
    } catch (error) {
      return toError(error);
    }
  }),

  http.get('*/api/finance/recon/flows/:id/suggestions', ({ params }) => {
    try {
      const denied = requireFinance();
      if (denied) return denied;
      return HttpResponse.json({ items: getSuggestions(String(params.id)) });
    } catch (error) {
      return toError(error);
    }
  }),

  http.get('*/api/finance/recon/installments/search', ({ request }) => {
    try {
      const denied = requireFinance();
      if (denied) return denied;
      const url = new URL(request.url);
      return HttpResponse.json({ items: searchInstallments(url.searchParams.get('q') ?? '') });
    } catch (error) {
      return toError(error);
    }
  }),

  http.post('*/api/finance/recon/flows/:id/match', async ({ params, request }) => {
    try {
      const denied = requireFinance();
      if (denied) return denied;
      const body = (await request.json()) as { installment_id?: string };
      if (!body.installment_id) {
        return HttpResponse.json({ code: 'invalid_body', message: '缺少 installment_id' }, { status: 400 });
      }
      return HttpResponse.json(matchFlow(String(params.id), body.installment_id));
    } catch (error) {
      return toError(error);
    }
  }),

  http.post('*/api/finance/recon/flows/:id/split', async ({ params, request }) => {
    try {
      const denied = requireFinance();
      if (denied) return denied;
      const body = (await request.json()) as {
        allocations?: { installment_id: string; amount_fen: number }[];
        unallocated_fen?: number;
      };
      return HttpResponse.json(
        splitFlow(String(params.id), body.allocations ?? [], body.unallocated_fen ?? 0),
      );
    } catch (error) {
      return toError(error);
    }
  }),

  http.post('*/api/finance/recon/flows/:id/ignore', async ({ params, request }) => {
    try {
      const denied = requireFinance();
      if (denied) return denied;
      const body = (await request.json()) as { reason_code?: string; reason_text?: string };
      return HttpResponse.json(
        ignoreFlow(String(params.id), body.reason_code ?? '', body.reason_text ?? ''),
      );
    } catch (error) {
      return toError(error);
    }
  }),

  http.post('*/api/finance/recon/flows/:id/revoke', async ({ params, request }) => {
    try {
      const denied = requireFinance();
      if (denied) return denied;
      const body = (await request.json()) as { reason?: string };
      return HttpResponse.json(revokeFlow(String(params.id), body.reason ?? ''));
    } catch (error) {
      return toError(error);
    }
  }),
];