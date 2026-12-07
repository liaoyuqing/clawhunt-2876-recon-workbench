import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Empty, Input, Loading, MessagePlugin } from 'tdesign-react';
import type { AllocationPayload, Installment } from '../services/types';
import { searchInstallments } from '../services/reconciliation';
import { validateAllocations, type AllocationDraft } from '../lib/allocate';
import { fenToInput, formatYuan, parseYuanInput } from '../lib/money';
import { useDebouncedValue } from '../hooks/useDebouncedValue';

function draftFromInstallment(inst: Installment): AllocationDraft {
  return {
    key: inst.id,
    installmentId: inst.id,
    enterprise: inst.enterprise,
    contractNo: inst.contract_no,
    seq: inst.seq,
    dueFen: inst.due_fen,
    receivedFen: inst.received_fen,
    amountText: '',
  };
}

export interface SplitAllocationEditorProps {
  flowAmountFen: number;
  onSubmit: (payload: { allocations: AllocationPayload[]; unallocatedFen: number }) => Promise<void>;
  onCancel: () => void;
}

export function SplitAllocationEditor({ flowAmountFen, onSubmit, onCancel }: SplitAllocationEditorProps) {
  const [keyword, setKeyword] = useState('');
  const debouncedKeyword = useDebouncedValue(keyword, 300);
  const [results, setResults] = useState<Installment[]>([]);
  const [searchState, setSearchState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [rows, setRows] = useState<AllocationDraft[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    setSearchState('loading');
    searchInstallments(debouncedKeyword)
      .then((items) => {
        if (!alive) return;
        setResults(items);
        setSearchState('ready');
      })
      .catch(() => {
        if (alive) setSearchState('error');
      });
    return () => {
      alive = false;
    };
  }, [debouncedKeyword, reloadKey]);

  const check = useMemo(() => validateAllocations(rows, flowAmountFen), [rows, flowAmountFen]);
  const addedIds = useMemo(() => new Set(rows.map((row) => row.installmentId)), [rows]);

  function addRow(inst: Installment) {
    setRows((prev) => (prev.some((row) => row.installmentId === inst.id) ? prev : [...prev, draftFromInstallment(inst)]));
    setKeyword('');
  }

  function updateAmount(installmentId: string, text: string) {
    setRows((prev) => prev.map((row) => (row.installmentId === installmentId ? { ...row, amountText: text } : row)));
  }

  function formatOnBlur(installmentId: string) {
    setRows((prev) =>
      prev.map((row) => {
        if (row.installmentId !== installmentId) return row;
        const trimmed = row.amountText.trim();
        if (!trimmed) return row;
        const parsed = parseYuanInput(trimmed);
        // 非法输入原样保留，交给 validateAllocations 报错，不能借失焦四舍五入洗掉三位小数。
        if (!parsed.ok) return row;
        return { ...row, amountText: fenToInput(parsed.fen) };
      }),
    );
  }

  function removeRow(installmentId: string) {
    setRows((prev) => prev.filter((row) => row.installmentId !== installmentId));
  }

  async function submit() {
    // 同步 ref 挡住双击：setSubmitting 要等一次渲染，光靠 disabled 拦不住同一帧的第二次点击。
    if (!check.ok || submittingRef.current) return;
    submittingRef.current = true;
    const allocations: AllocationPayload[] = check.rows
      .filter((row) => row.amountFen !== null)
      .map((row) => {
        const draft = rows.find((item) => item.key === row.key);
        return { installment_id: draft?.installmentId ?? '', amount_fen: row.amountFen ?? 0 };
      });
    setSubmitting(true);
    try {
      await onSubmit({ allocations, unallocatedFen: check.unallocatedFen });
    } catch {
      // 失败时保留已填分配列表，用户改一个数字即可重试。
      MessagePlugin.error('核销提交失败，已保留当前分配内容');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <section className="split-editor" data-testid="split-editor">
      <div className="split-head">
        <div>
          <h3>拆分核销</h3>
          <p>可分配到多个分期，合计不得超过流水金额 {formatYuan(flowAmountFen)}。</p>
        </div>
        <Button variant="text" onClick={onCancel} data-testid="split-cancel">
          取消
        </Button>
      </div>

      <div className="split-search">
        <Input
          value={keyword}
          placeholder="搜索企业、合同号或期次"
          clearable
          onChange={(value) => setKeyword(String(value))}
        />
        <div className="search-results" data-testid="split-search-results">
          {searchState === 'loading' ? <Loading loading text="搜索中" /> : null}
          {searchState === 'error' ? (
            <div className="search-error">
              分期搜索失败，请重试。
              <button type="button" className="link-button" onClick={() => setReloadKey((value) => value + 1)}>
                重试
              </button>
            </div>
          ) : null}
          {searchState === 'ready' && results.length === 0 ? <span className="muted">没有匹配分期</span> : null}
          {searchState === 'ready'
            ? results.map((inst) => {
                const added = addedIds.has(inst.id);
                return (
                  <div className="search-item" key={inst.id}>
                    <div className="search-item-main">
                      <b>{inst.enterprise}</b>
                      <span className="muted">
                        {inst.contract_no} · 第 {inst.seq} 期 · 剩余应收 {formatYuan(inst.due_fen - inst.received_fen)}
                      </span>
                    </div>
                    <Button
                      size="small"
                      variant="outline"
                      disabled={added}
                      onClick={() => addRow(inst)}
                      data-testid={'add-' + inst.id}
                    >
                      {added ? '已添加' : '加入分配'}
                    </Button>
                  </div>
                );
              })
            : null}
        </div>
      </div>

      <div className="split-rows">
        {rows.length === 0 ? (
          <Empty description="尚未选择分期，请先搜索并加入分配" />
        ) : (
          rows.map((row) => {
            const rowCheck = check.rows.find((item) => item.key === row.key);
            return (
              <div className="split-row" key={row.key} data-testid={'split-row-' + row.installmentId}>
                <div className="split-row-main">
                  <div className="split-row-title">
                    <b>{row.enterprise}</b>
                    <span className="muted">
                      {row.contractNo} · 第 {row.seq} 期 · 剩余应收 {formatYuan(row.dueFen - row.receivedFen)}
                    </span>
                  </div>
                  <div className="split-row-input">
                    <Input
                      value={row.amountText}
                      placeholder="分配金额（元）"
                      status={rowCheck?.error ? 'error' : undefined}
                      onChange={(value) => updateAmount(row.installmentId, String(value))}
                      onBlur={() => formatOnBlur(row.installmentId)}
                    />
                    <span className="unit">元</span>
                    <Button variant="text" theme="danger" size="small" onClick={() => removeRow(row.installmentId)}>
                      删除
                    </Button>
                  </div>
                  {rowCheck?.error ? <div className="row-error">{rowCheck.error}</div> : null}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="split-summary">
        <div className="summary-line">
          <span>流水金额</span>
          <b>{formatYuan(flowAmountFen)}</b>
        </div>
        <div className="summary-line">
          <span>已分配</span>
          <b data-testid="split-allocated">{formatYuan(check.allocatedFen)}</b>
        </div>
        {check.overflowFen > 0 ? (
          <div className="summary-overflow" data-testid="split-overflow">
            已分配 {formatYuan(check.allocatedFen)}，超出流水 {formatYuan(check.overflowFen)}
          </div>
        ) : (
          <div className="summary-line summary-line--rest">
            <span>未分配余额</span>
            <b data-testid="split-unallocated">{formatYuan(check.unallocatedFen)}</b>
          </div>
        )}
      </div>

      <div className="split-actions">
        <span className="split-hint">提交后未分配部分留作该流水的未分配余额，不会自动摊到某一期。</span>
        <Button
          theme="primary"
          tag="button"
          disabled={!check.ok || submitting}
          loading={submitting}
          onClick={submit}
          data-testid="split-submit"
        >
          提交核销
        </Button>
      </div>
    </section>
  );
}
