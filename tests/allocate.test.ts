import { describe, expect, it } from 'vitest';
import { validateAllocations, type AllocationDraft } from '../src/lib/allocate';

function draft(installmentId: string, amountText: string, dueFen: number, receivedFen: number): AllocationDraft {
  return {
    key: installmentId,
    installmentId,
    enterprise: installmentId === 'I-2001' ? '星桥智造有限公司' : '星桥智造有限公司',
    contractNo: 'HT-2026-0142',
    seq: installmentId === 'I-2001' ? 1 : 2,
    dueFen,
    receivedFen,
    amountText,
  };
}

const FLOW_FEN = 1000000; // 流水 10,000.00 元

describe('validateAllocations：AC2 的金额合计规则', () => {
  it('两条 6,000 元合计超出 10,000 元流水时判定不可提交', () => {
    const check = validateAllocations(
      [draft('I-2001', '6000', 700000, 100000), draft('I-2002', '6000', 600000, 0)],
      FLOW_FEN,
    );
    expect(check.ok).toBe(false);
    expect(check.allocatedFen).toBe(1200000);
    expect(check.overflowFen).toBe(200000);
    expect(check.errors).toContain('已分配 ¥12,000.00，超出流水 ¥2,000.00');
  });

  it('改成 4,000 + 6,000 恰好等于流水金额时可提交', () => {
    const check = validateAllocations(
      [draft('I-2001', '4000', 700000, 100000), draft('I-2002', '6000', 600000, 0)],
      FLOW_FEN,
    );
    expect(check.ok).toBe(true);
    expect(check.overflowFen).toBe(0);
    expect(check.unallocatedFen).toBe(0);
  });

  it('合计小于流水金额时保留未分配余额，不自动摊平', () => {
    const check = validateAllocations([draft('I-2001', '3000', 700000, 100000)], FLOW_FEN);
    expect(check.ok).toBe(true);
    expect(check.allocatedFen).toBe(300000);
    expect(check.unallocatedFen).toBe(700000);
  });

  it('单行超过该期剩余应收时整行报错且不计入合计', () => {
    const check = validateAllocations([draft('I-2001', '7000', 700000, 100000)], FLOW_FEN);
    expect(check.ok).toBe(false);
    expect(check.allocatedFen).toBe(0);
    expect(check.rows[0].error).toBe('超出该期剩余应收 ¥6,000.00');
  });

  it('金额为 0、同分期重复、空分配都不能提交', () => {
    expect(validateAllocations([draft('I-2001', '0', 700000, 100000)], FLOW_FEN).rows[0].error).toBe(
      '分配金额需大于 0',
    );
    const dup = validateAllocations(
      [draft('I-2001', '1000', 700000, 100000), draft('I-2001', '1000', 700000, 100000)],
      FLOW_FEN,
    );
    expect(dup.ok).toBe(false);
    expect(dup.errors.some((item) => item.includes('同一分期只能分配一次'))).toBe(true);
    const empty = validateAllocations([], FLOW_FEN);
    expect(empty.ok).toBe(false);
    expect(empty.errors).toContain('请至少选择一个分期');
  });
});

describe('validateAllocations：最小货币单位（分）与边界', () => {
  it('三位小数 6000.123 被拒绝，不四舍五入成 6000.12', () => {
    const check = validateAllocations([draft('I-2001', '6000.123', 700000, 100000)], FLOW_FEN);
    expect(check.ok).toBe(false);
    expect(check.rows[0].error).toBe('金额最多两位小数（精确到分）');
    expect(check.allocatedFen).toBe(0);
  });

  it('负数 -1 与 0 都按「需大于 0」拒绝', () => {
    expect(validateAllocations([draft('I-2001', '-1', 700000, 100000)], FLOW_FEN).rows[0].error).toBe('金额需大于 0');
    expect(validateAllocations([draft('I-2001', '0', 700000, 100000)], FLOW_FEN).rows[0].error).toBe('分配金额需大于 0');
  });

  it('合计多 1 分时按溢出 0.01 元拒绝提交', () => {
    const check = validateAllocations(
      [draft('I-2001', '6000', 700000, 100000), draft('I-2002', '4000.01', 600000, 0)],
      FLOW_FEN,
    );
    expect(check.ok).toBe(false);
    expect(check.overflowFen).toBe(1);
    expect(check.errors).toContain('已分配 ¥10,000.01，超出流水 ¥0.01');
  });

  it('合计少 1 分时允许提交，未分配余额精确到 0.01 元', () => {
    const check = validateAllocations(
      [draft('I-2001', '6000', 700000, 100000), draft('I-2002', '3999.99', 600000, 0)],
      FLOW_FEN,
    );
    expect(check.ok).toBe(true);
    expect(check.allocatedFen).toBe(999999);
    expect(check.unallocatedFen).toBe(1);
  });
});
