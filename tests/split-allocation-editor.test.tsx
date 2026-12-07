import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SplitAllocationEditor } from '../src/components/SplitAllocationEditor';
import type { AllocationPayload } from '../src/services/types';
import { signIn } from './utils';

const FLOW_FEN = 1000000; // 流水 10,000.00 元

interface SubmitPayload {
  allocations: AllocationPayload[];
  unallocatedFen: number;
}

function mount(onSubmit: (payload: SubmitPayload) => Promise<void> = async () => {}) {
  const spy = vi.fn(onSubmit);
  const view = render(
    <SplitAllocationEditor flowAmountFen={FLOW_FEN} onSubmit={spy} onCancel={() => {}} />,
  );
  return { spy, ...view };
}

async function addInstallment(user: ReturnType<typeof userEvent.setup>, id: string) {
  await user.click(await screen.findByTestId('add-' + id));
}

function amountInput(id: string): HTMLInputElement {
  const row = screen.getByTestId('split-row-' + id);
  return within(row).getByPlaceholderText('分配金额（元）') as HTMLInputElement;
}

describe('SplitAllocationEditor · 组件级', () => {
  beforeEach(() => {
    signIn('finance');
  });

  it('搜索到分期后可进入编辑态：加入一行后出现金额输入框，空态消失', async () => {
    const user = userEvent.setup();
    mount();

    expect(screen.getByTestId('split-editor')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '拆分核销' })).toBeInTheDocument();
    expect(await screen.findByText('尚未选择分期，请先搜索并加入分配')).toBeInTheDocument();

    await addInstallment(user, 'I-2001');

    expect(screen.getByTestId('split-row-I-2001')).toBeInTheDocument();
    expect(amountInput('I-2001')).toBeInTheDocument();
    expect(screen.queryByText('尚未选择分期，请先搜索并加入分配')).toBeNull();
    expect(screen.getByTestId('split-submit')).toBeDisabled();
  });

  it('输入三位小数 6000.123 被拒绝，失焦也不四舍五入', async () => {
    const user = userEvent.setup();
    mount();
    await addInstallment(user, 'I-2001');

    const input = amountInput('I-2001');
    await user.type(input, '6000.123');
    fireEvent.blur(input);

    expect(await screen.findByText('金额最多两位小数（精确到分）')).toBeInTheDocument();
    expect(input.value).toBe('6000.123');
    expect(screen.getByTestId('split-allocated').textContent).toBe('¥0.00');
    expect(screen.getByTestId('split-submit')).toBeDisabled();
  });

  it('负数 -1 与 0 都被拒绝并提示需大于 0', async () => {
    const user = userEvent.setup();
    mount();
    await addInstallment(user, 'I-2001');

    const input = amountInput('I-2001');
    await user.type(input, '-1');
    expect(await screen.findByText('金额需大于 0')).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, '0');
    expect(await screen.findByText('分配金额需大于 0')).toBeInTheDocument();
    expect(screen.getByTestId('split-submit')).toBeDisabled();
  });

  it('超过该期剩余应收 6000.00 元时整行报错且不计入合计', async () => {
    const user = userEvent.setup();
    mount();
    await addInstallment(user, 'I-2001');

    await user.type(amountInput('I-2001'), '6000.01');

    expect(await screen.findByText('超出该期剩余应收 ¥6,000.00')).toBeInTheDocument();
    expect(screen.getByTestId('split-allocated').textContent).toBe('¥0.00');
    expect(screen.getByTestId('split-submit')).toBeDisabled();
  });

  it('拆成 4,000 + 6,000 两份时合计守恒，提交回调收到两笔分金额', async () => {
    const user = userEvent.setup();
    const { spy } = mount();
    await addInstallment(user, 'I-2001');
    await addInstallment(user, 'I-2002');
    await user.type(amountInput('I-2001'), '4000');
    await user.type(amountInput('I-2002'), '6000');

    expect(screen.getByTestId('split-allocated').textContent).toBe('¥10,000.00');
    expect(screen.getByTestId('split-unallocated').textContent).toBe('¥0.00');
    const submit = screen.getByTestId('split-submit');
    expect(submit).toBeEnabled();

    await user.click(submit);
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    expect(spy.mock.calls[0][0]).toEqual({
      allocations: [
        { installment_id: 'I-2001', amount_fen: 400000 },
        { installment_id: 'I-2002', amount_fen: 600000 },
      ],
      unallocatedFen: 0,
    });
  });

  it('删除一行后已分配与未分配余额立即重算', async () => {
    const user = userEvent.setup();
    mount();
    await addInstallment(user, 'I-2001');
    await addInstallment(user, 'I-2002');
    await user.type(amountInput('I-2001'), '4000');
    await user.type(amountInput('I-2002'), '6000');
    expect(screen.getByTestId('split-allocated').textContent).toBe('¥10,000.00');

    const row = screen.getByTestId('split-row-I-2001');
    await user.click(within(row).getByText('删除').closest('button') as HTMLElement);

    expect(screen.queryByTestId('split-row-I-2001')).toBeNull();
    expect(screen.getByTestId('split-allocated').textContent).toBe('¥6,000.00');
    expect(screen.getByTestId('split-unallocated').textContent).toBe('¥4,000.00');
    expect(screen.getByTestId('split-submit')).toBeEnabled();
  });

  it('同一帧连点两次提交只触发一次保存回调', async () => {
    const user = userEvent.setup();
    let release: () => void = () => {};
    const { spy } = mount(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    await addInstallment(user, 'I-2001');
    await user.type(amountInput('I-2001'), '4000');
    const submit = screen.getByTestId('split-submit');
    fireEvent.click(submit);
    fireEvent.click(submit);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(submit).toBeDisabled();
    release();
    await waitFor(() => expect(submit).toBeEnabled());
  });

  it('非财务会话下搜索被 mock 服务端 403 拒绝，不出现加入/提交可用按钮', async () => {
    signIn('sales');
    mount();

    expect(await screen.findByText('分期搜索失败，请重试。')).toBeInTheDocument();
    expect(screen.queryByTestId('add-I-2001')).toBeNull();
    expect(screen.getByTestId('split-submit')).toBeDisabled();
  });
});
