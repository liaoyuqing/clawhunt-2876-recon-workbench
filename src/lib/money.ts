import type { FlowDirection } from '../services/types';

const yuanFormatter = new Intl.NumberFormat('zh-CN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 分转「千分位 + 两位小数」文本，不带货币符号。 */
export function fenToYuanText(fen: number): string {
  const sign = fen < 0 ? '-' : '';
  return sign + yuanFormatter.format(Math.abs(fen) / 100);
}

/** 分转展示金额，例如 ¥12,345.60。 */
export function formatYuan(fen: number): string {
  return '¥' + fenToYuanText(fen);
}

/** 输入框用：分转两位小数文本，不带千分位。 */
export function fenToInput(fen: number): string {
  return (fen / 100).toFixed(2);
}

export interface ParsedYuan {
  ok: boolean;
  fen: number;
  error: string | null;
}

/**
 * 元文本转分。只接受非负、最多两位小数的数字文本；
 * 用 Math.round 后再核对分值，杜绝 0.005 一类的浮点残留。
 */
export function parseYuanInput(raw: string): ParsedYuan {
  const text = raw.trim();
  if (!text) {
    return { ok: false, fen: 0, error: '请输入金额' };
  }
  if (text.startsWith('-')) {
    return { ok: false, fen: 0, error: '金额需大于 0' };
  }
  // 先按字符串位数拒绝三位及以上小数，避免 6000.123 被 Math.round 悄悄改成 6000.12。
  if (/\.\d{3,}$/.test(text)) {
    return { ok: false, fen: 0, error: '金额最多两位小数（精确到分）' };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    return { ok: false, fen: 0, error: '金额需为数字，最多两位小数' };
  }
  const fen = Math.round(Number(text) * 100);
  if (!Number.isSafeInteger(fen)) {
    return { ok: false, fen: 0, error: '金额超出可处理范围' };
  }
  if (Math.abs(Number(text) * 100 - fen) > 1e-6) {
    return { ok: false, fen: 0, error: '金额精度超过分' };
  }
  return { ok: true, fen, error: null };
}

/** 列表金额展示：收入正数；支出按会计习惯加括号并用负向样式。 */
export function formatFlowAmount(fen: number, direction: FlowDirection): string {
  if (direction === 'out') {
    return '(' + formatYuan(Math.abs(fen)) + ')';
  }
  return formatYuan(fen);
}
/** 匹配度等 0 到 1 的比例，固定两位小数展示。 */
const ratioFormatter = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatRatio(value: number): string {
  return ratioFormatter.format(value);
}
