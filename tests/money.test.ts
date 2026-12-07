import { describe, expect, it } from 'vitest';
import { fenToInput, fenToYuanText, formatFlowAmount, formatYuan, parseYuanInput } from '../src/lib/money';

describe('money：元与分的边界', () => {
  it('把用户输入的元文本转换为整数分', () => {
    expect(parseYuanInput('6000')).toEqual({ ok: true, fen: 600000, error: null });
    expect(parseYuanInput('6000.5')).toEqual({ ok: true, fen: 600050, error: null });
    expect(parseYuanInput(' 0.01 ')).toEqual({ ok: true, fen: 1, error: null });
  });

  it('拒绝超过两位小数、负数与非数字文本', () => {
    expect(parseYuanInput('12.345').ok).toBe(false);
    expect(parseYuanInput('12.345').error).toBe('金额最多两位小数（精确到分）');
    expect(parseYuanInput('-5').error).toBe('金额需大于 0');
    expect(parseYuanInput('abc').ok).toBe(false);
    expect(parseYuanInput('').error).toBe('请输入金额');
  });

  it('展示时固定两位小数并带千分位', () => {
    expect(fenToYuanText(1234567)).toBe('12,345.67');
    expect(fenToYuanText(0)).toBe('0.00');
    expect(formatYuan(600000)).toBe('¥6,000.00');
    expect(fenToInput(600000)).toBe('6000.00');
    expect(formatFlowAmount(1560000, 'out')).toBe('(¥15,600.00)');
    expect(formatFlowAmount(1000000, 'in')).toBe('¥10,000.00');
  });
});
