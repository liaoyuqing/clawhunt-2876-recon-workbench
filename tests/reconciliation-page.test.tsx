import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp, setRole } from './utils';

describe('人工核对工作台 · 财务视角', () => {
  it('渲染筛选区、流水表与匹配建议明细', async () => {
    setRole('finance');
    renderApp('/finance/reconciliation?flow=FL-2026-0001');

    expect(await screen.findByTestId('flow-filters')).toBeInTheDocument();
    expect((await screen.findAllByText('星桥智造有限公司')).length).toBeGreaterThan(0);
    const detail = await screen.findByTestId('flow-detail');
    expect(detail.querySelector('.detail-amount')?.textContent).toContain('10,000.00');

    const cards = await screen.findAllByTestId('suggestion-card');
    // I-2003 已全额收讫（且已开票），被建议过滤掉，只剩两条可核销建议。
    expect(cards).toHaveLength(2);
    const top = cards[0];
    expect(within(top).getByText('金额 + 到期日窗口')).toBeInTheDocument();
    expect(within(top).getByText('推荐')).toBeInTheDocument();
    expect(within(top).getByText('匹配度 0.92')).toBeInTheDocument();
    expect(within(top).getByText('HT-2026-0142')).toBeInTheDocument();
    expect(within(top).getByText('第 1 期')).toBeInTheDocument();
    expect(within(top).getByText('¥10,000.00', { selector: 'dd' })).toBeInTheDocument();
    expect(within(top).getByText('¥4,000.00', { selector: 'dd' })).toBeInTheDocument();
    expect(within(top).getByText('2026-11-30', { selector: 'dd' })).toBeInTheDocument();
    expect(within(top).getByText('¥6,000.00')).toBeInTheDocument();
  });

  it('AC2：拆分合计超过流水金额时提交按钮不可用，改小后可提交并落库', async () => {
    setRole('finance');
    const user = userEvent.setup();
    renderApp('/finance/reconciliation?flow=FL-2026-0001');

    await screen.findAllByTestId('suggestion-card');
    await user.click(screen.getByTestId('open-split'));
    const editor = await screen.findByTestId('split-editor');

    await user.click(await within(editor).findByTestId('add-I-2001'));
    await user.click(await within(editor).findByTestId('add-I-2002'));

    const row1 = within(editor).getByTestId('split-row-I-2001');
    const row2 = within(editor).getByTestId('split-row-I-2002');
    await user.type(within(row1).getByPlaceholderText('分配金额（元）'), '6000');
    await user.type(within(row2).getByPlaceholderText('分配金额（元）'), '6000');

    const submit = within(editor).getByTestId('split-submit');
    await waitFor(() => {
      expect(submit).toBeDisabled();
    });
    expect(within(editor).getByTestId('split-overflow').textContent).toBe(
      '已分配 ¥12,000.00，超出流水 ¥2,000.00',
    );

    const amount1 = within(row1).getByPlaceholderText('分配金额（元）');
    await user.clear(amount1);
    await user.type(amount1, '4000');

    await waitFor(() => {
      expect(within(editor).getByTestId('split-submit')).toBeEnabled();
    });
    expect(within(editor).queryByTestId('split-overflow')).toBeNull();
    expect(within(editor).getByTestId('split-unallocated').textContent).toBe('¥0.00');

    await user.click(within(editor).getByTestId('split-submit'));
    expect(await screen.findByTestId('matched-box')).toBeInTheDocument();
    expect(screen.getByTestId('matched-unallocated').textContent).toBe('¥0.00');
  });

  it('忽略原因未选择时确认按钮不可用，选择误转账后给出线下退回提示', async () => {
    setRole('finance');
    const user = userEvent.setup();
    renderApp('/finance/reconciliation?flow=FL-2026-0005');

    await screen.findByTestId('flow-detail');
    await user.click(screen.getByTestId('open-ignore'));

    const dialog = await screen.findByText('忽略原因（必填）');
    const panel = dialog.closest('.t-dialog') as HTMLElement;
    expect(within(panel).getByText('确认忽略').closest('button')).toBeDisabled();

    await user.click(within(panel).getByPlaceholderText('请选择原因'));
    await user.click(await screen.findByText('非客户收入的误转账'));
    expect(await screen.findByTestId('ignore-offline-hint')).toHaveTextContent('走线下退回流程');
    await waitFor(() => {
      expect(within(panel).getByText('确认忽略').closest('button')).toBeEnabled();
    });
  });
});

describe('人工核对工作台 · 非财务角色', () => {
  it('AC4：非财务角色只看到无权限页，不渲染筛选与表格，也不请求流水列表', async () => {
    setRole('sales');
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    renderApp('/finance/reconciliation');

    expect(await screen.findByTestId('no-permission')).toBeInTheDocument();
    expect(screen.getByText('该页面仅财务角色可用')).toBeInTheDocument();
    expect(screen.queryByTestId('flow-filters')).toBeNull();
    expect(screen.queryByTestId('flow-detail')).toBeNull();
    expect(document.querySelector('table')).toBeNull();
    expect(screen.queryByText('回款对账')).toBeNull();

    await waitFor(() => {
      expect(fetchSpy.mock.calls.some(([input]) => String(input).includes('/api/iam/me'))).toBe(true);
    });
    const listCalls = fetchSpy.mock.calls.filter(([input]) =>
      /\/api\/finance\/recon\/flows(\?|$)/.test(String(input)),
    );
    expect(listCalls).toHaveLength(0);
  });
});
