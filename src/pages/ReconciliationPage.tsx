import { useCallback, useEffect, useState } from 'react';
import { Button, Empty, MessagePlugin } from 'tdesign-react';
import { useSearchParams } from 'react-router-dom';
import type { AllocationPayload, BankFlow, FlowStatus, Suggestion } from '../services/types';
import {
  ApiError,
  fetchFlows,
  fetchSuggestions,
  ignoreFlow,
  matchFlow,
  revokeFlow,
  splitFlow,
} from '../services/reconciliation';
import { parsePageQuery } from '../lib/query';
import { fenToYuanText, parseYuanInput } from '../lib/money';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { FlowFilters } from '../components/FlowFilters';
import { BankFlowList } from '../components/BankFlowList';
import { FlowDetail } from '../components/FlowDetail';

const PAGE_SIZE = 20;

export default function ReconciliationPage() {
  const [params, setParams] = useSearchParams();
  const query = parsePageQuery(params);

  const [counterpartyInput, setCounterpartyInput] = useState(query.counterparty);
  const debouncedCounterparty = useDebouncedValue(counterpartyInput, 300);

  const [flows, setFlows] = useState<BankFlow[]>([]);
  const [total, setTotal] = useState(0);
  const [listState, setListState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);

  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [suggestionState, setSuggestionState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [suggestionRefresh, setSuggestionRefresh] = useState(0);

  useEffect(() => {
    setCounterpartyInput(query.counterparty);
  }, [query.counterparty]);

  const updateParams = useCallback(
    (patch: Record<string, string | null>, options?: { resetPage?: boolean }) => {
      const next = new URLSearchParams(params);
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === '') next.delete(key);
        else next.set(key, value);
      }
      if (options?.resetPage !== false) next.delete('page');
      setParams(next, { replace: true });
    },
    [params, setParams],
  );

  const minParsed = query.amountMinYuan.trim() ? parseYuanInput(query.amountMinYuan) : null;
  const maxParsed = query.amountMaxYuan.trim() ? parseYuanInput(query.amountMaxYuan) : null;
  const amountMinError = minParsed && !minParsed.ok ? '最低金额：' + minParsed.error : null;
  const amountMaxError =
    (maxParsed && !maxParsed.ok ? '最高金额：' + maxParsed.error : null) ??
    (minParsed?.ok && maxParsed?.ok && minParsed.fen > maxParsed.fen ? '最低金额不能大于最高金额' : null);

  const filterKey = [
    query.statuses.join(','),
    query.dateFrom ?? '',
    query.dateTo ?? '',
    query.amountMinYuan,
    query.amountMaxYuan,
    debouncedCounterparty,
    query.page,
  ].join('|');

  useEffect(() => {
    if (amountMinError || amountMaxError) {
      setListState('ready');
      return;
    }
    let alive = true;
    setListState('loading');
    fetchFlows(
      {
        statuses: query.statuses,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        amountMinFen: minParsed?.ok ? minParsed.fen : null,
        amountMaxFen: maxParsed?.ok ? maxParsed.fen : null,
        counterparty: debouncedCounterparty,
        page: query.page,
        pageSize: PAGE_SIZE,
      },
      debouncedCounterparty,
    )
      .then((page) => {
        if (!alive) return;
        setFlows(page.items);
        setTotal(page.total);
        setListState('ready');
      })
      .catch(() => {
        if (alive) setListState('error');
      });
    return () => {
      alive = false;
    };
    // filterKey 已包含全部筛选条件，避免每次渲染都重新请求。
  }, [filterKey, reloadKey, amountMinError, amountMaxError]);

  const selected = flows.find((flow) => flow.id === query.flowId) ?? null;

  useEffect(() => {
    if (listState !== 'ready' || flows.length === 0) return;
    if (query.flowId && flows.some((flow) => flow.id === query.flowId)) return;
    const next = new URLSearchParams(params);
    next.set('flow', flows[0].id);
    setParams(next, { replace: true });
  }, [flows, listState, query.flowId, params, setParams]);

  useEffect(() => {
    if (!selected) {
      setSuggestions([]);
      setSuggestionState('idle');
      return;
    }
    if (selected.status !== 'suggested' && selected.status !== 'unmatched') {
      setSuggestions([]);
      setSuggestionState('ready');
      return;
    }
    let alive = true;
    setSuggestionState('loading');
    fetchSuggestions(selected.id)
      .then((items) => {
        if (!alive) return;
        setSuggestions(items);
        setSuggestionState('ready');
      })
      .catch(() => {
        if (alive) setSuggestionState('error');
      });
    return () => {
      alive = false;
    };
  }, [selected, suggestionRefresh]);

  function applyFlow(flow: BankFlow) {
    setFlows((prev) => prev.map((item) => (item.id === flow.id ? flow : item)));
  }

  async function handleConfirmSuggestion(installmentId: string) {
    if (!selected) return;
    try {
      const result = await matchFlow(selected.id, installmentId);
      applyFlow(result.flow);
      MessagePlugin.success('已按匹配建议核销，未分配部分留作余额');
      setSuggestionRefresh((value) => value + 1);
    } catch (error) {
      const message = error instanceof ApiError ? error.message : '核销失败';
      MessagePlugin.error(message);
      if (error instanceof ApiError && error.status === 409) {
        setReloadKey((value) => value + 1);
      }
      throw error;
    }
  }

  async function handleSplit(payload: { allocations: AllocationPayload[]; unallocatedFen: number }) {
    if (!selected) return;
    try {
      const result = await splitFlow(selected.id, payload.allocations, payload.unallocatedFen);
      applyFlow(result.flow);
      MessagePlugin.success('拆分核销已提交，未分配余额 ' + fenToYuanText(result.flow.unallocated_fen) + ' 元');
    } catch (error) {
      MessagePlugin.error(error instanceof ApiError ? error.message : '核销失败');
      throw error;
    }
  }

  async function handleIgnore(reasonCode: string, reasonText: string) {
    if (!selected) return;
    try {
      const result = await ignoreFlow(selected.id, reasonCode, reasonText);
      applyFlow(result.flow);
      MessagePlugin.success('已标记忽略');
    } catch (error) {
      MessagePlugin.error(error instanceof ApiError ? error.message : '标记忽略失败');
      throw error;
    }
  }

  async function handleRevoke(reason: string) {
    if (!selected) return;
    try {
      const result = await revokeFlow(selected.id, reason);
      applyFlow(result.flow);
      MessagePlugin.success('已撤销核销，分期已收金额已回滚');
    } catch (error) {
      MessagePlugin.error(error instanceof ApiError ? error.message : '撤销失败');
      throw error;
    }
  }

  const statusesHandler = (statuses: FlowStatus[]) => updateParams({ status: statuses.join(',') || null });

  return (
    <div className="recon-page">
      <div className="page-head">
        <div>
          <h1>人工核对工作台</h1>
          <p>未匹配流水处理与拆分核销 · 金额以元展示、以分提交</p>
        </div>
        <Button variant="outline" onClick={() => setReloadKey((value) => value + 1)} data-testid="refresh-list">
          刷新
        </Button>
      </div>

      <FlowFilters
        query={query}
        counterparty={counterpartyInput}
        amountMinError={amountMinError}
        amountMaxError={amountMaxError}
        onStatusesChange={statusesHandler}
        onDateChange={(from, to) => updateParams({ date_from: from, date_to: to })}
        onAmountMinChange={(text) => updateParams({ amount_min: text })}
        onAmountMaxChange={(text) => updateParams({ amount_max: text })}
        onCounterpartyChange={(text) => {
          setCounterpartyInput(text);
          updateParams({ counterparty: text || null });
        }}
        onReset={() => {
          setCounterpartyInput('');
          setParams(new URLSearchParams(), { replace: true });
        }}
      />

      <div className="recon-body">
        <BankFlowList
          flows={flows}
          total={total}
          page={query.page}
          pageSize={PAGE_SIZE}
          selectedId={selected?.id ?? null}
          state={listState}
          onSelect={(id) => updateParams({ flow: id }, { resetPage: false })}
          onPageChange={(page) => updateParams({ page: String(page) }, { resetPage: false })}
          onRetry={() => setReloadKey((value) => value + 1)}
        />
        {selected ? (
          <FlowDetail
            key={selected.id}
            flow={selected}
            suggestions={suggestions}
            suggestionState={suggestionState}
            onConfirmSuggestion={handleConfirmSuggestion}
            onSplit={handleSplit}
            onIgnore={handleIgnore}
            onRevoke={handleRevoke}
          />
        ) : (
          <section className="panel detail-panel detail-panel--empty">
            <Empty description="选择左侧一条流水查看匹配建议" />
          </section>
        )}
      </div>
    </div>
  );
}
