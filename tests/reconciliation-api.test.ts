import { beforeEach, describe, expect, it } from 'vitest';
import type { FlowQuery } from '../src/services/types';
import {
  ApiError,
  fetchFlows,
  matchFlow,
  revokeFlow,
  searchInstallments,
  splitFlow,
} from '../src/services/reconciliation';
import { signIn } from './utils';

function receivedMap(items: { id: string; received_fen: number }[]): Record<string, number> {
  return Object.fromEntries(items.map((item) => [item.id, item.received_fen]));
}

const QUERY: FlowQuery = {
  statuses: [],
  dateFrom: null,
  dateTo: null,
  amountMinFen: null,
  amountMaxFen: null,
  counterparty: '',
  page: 1,
  pageSize: 20,
};

describe('核销接口联调（fetch + MSW 拦截，无浏览器）', () => {
  beforeEach(() => {
    signIn('finance');
  });
  it('AC3：撤销核销后分期 received_cents 回滚到核销前的值', async () => {
    const before = receivedMap(await searchInstallments('HT-2026-0142'));
    expect(before['I-2001']).toBe(400000);
    expect(before['I-2002']).toBe(400000);

    const result = await revokeFlow('FL-2026-0002', '误核销到相邻期次，重新分配');

    expect(result.flow.status).toBe('suggested');
    expect(result.flow.allocations).toHaveLength(0);
    expect(result.flow.unallocated_fen).toBe(0);
    const returned = receivedMap(result.installments);
    expect(returned['I-2001']).toBe(100000);
    expect(returned['I-2002']).toBe(0);

    const after = receivedMap(await searchInstallments('HT-2026-0142'));
    expect(after['I-2001']).toBe(100000);
    expect(after['I-2002']).toBe(0);
  });

  it('AC3 反例：已开票分期所在流水撤销被 409 拒绝，且金额不动', async () => {
    await expect(revokeFlow('FL-2026-0003', '尝试撤销已开票流水')).rejects.toMatchObject({
      status: 409,
      message: '分期已开票，不可撤销',
    });
    // I-2003 应收 450000 已全额收讫；若撤销真的回滚了金额，这里会变成可核销。
    await expect(matchFlow('FL-2026-0001', 'I-2003')).rejects.toMatchObject({
      status: 409,
      message: '该分期已无剩余应收',
    });
  });

  it('撤销后流水重新回到有建议列表，可再次拆分核销', async () => {
    await revokeFlow('FL-2026-0002', '重新核对分配金额');
    const page = await fetchFlows({ ...QUERY, statuses: ['suggested'] }, '');
    expect(page.items.map((item) => item.id)).toContain('FL-2026-0002');

    const result = await splitFlow(
      'FL-2026-0002',
      [
        { installment_id: 'I-2001', amount_fen: 200000 },
        { installment_id: 'I-2002', amount_fen: 500000 },
      ],
      300000,
    );
    expect(result.flow.status).toBe('matched');
    expect(result.flow.unallocated_fen).toBe(300000);
    expect(receivedMap(result.installments)['I-2002']).toBe(500000);
  });

  it('拆分接口拒绝超过分期应收、未分配余额不一致与重复分期', async () => {
    await expect(
      splitFlow('FL-2026-0008', [{ installment_id: 'I-2004', amount_fen: 900000 }], 0),
    ).rejects.toMatchObject({ status: 400, message: '分配金额超过分期剩余应收' });

    await expect(
      splitFlow('FL-2026-0012', [{ installment_id: 'I-2005', amount_fen: 100000 }], 0),
    ).rejects.toMatchObject({ status: 400, message: '未分配余额与分配合计不一致' });

    await expect(
      splitFlow(
        'FL-2026-0012',
        [
          { installment_id: 'I-2005', amount_fen: 100000 },
          { installment_id: 'I-2005', amount_fen: 100000 },
        ],
        460000,
      ),
    ).rejects.toMatchObject({ status: 400, message: '同一分期只能分配一次' });
  });

  it('重复确认建议返回 409 并带处理人，页面据此重拉', async () => {
    const first = await matchFlow('FL-2026-0001', 'I-2001');
    expect(first.flow.status).toBe('matched');
    expect(first.flow.unallocated_fen).toBe(400000);

    await expect(matchFlow('FL-2026-0001', 'I-2001')).rejects.toBeInstanceOf(ApiError);
    await expect(matchFlow('FL-2026-0001', 'I-2001')).rejects.toMatchObject({
      status: 409,
      message: '该流水已被 林珊 处理',
    });
  });
  it('非财务会话直接调用财务接口返回 403，不泄露流水数据', async () => {
    signIn('sales');
    await expect(fetchFlows(QUERY, '')).rejects.toMatchObject({
      status: 403,
      code: 'forbidden',
      message: '需要财务权限',
    });
  });
});
