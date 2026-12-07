import { formatYuan, parseYuanInput } from './money';

export interface AllocationDraft {
  key: string;
  installmentId: string;
  enterprise: string;
  contractNo: string;
  seq: number;
  dueFen: number;
  receivedFen: number;
  amountText: string;
}

export interface AllocationRowCheck {
  key: string;
  amountFen: number | null;
  error: string | null;
}

export interface AllocationCheck {
  ok: boolean;
  rows: AllocationRowCheck[];
  allocatedFen: number;
  unallocatedFen: number;
  overflowFen: number;
  errors: string[];
}

export function remainingFen(draft: AllocationDraft): number {
  return Math.max(0, draft.dueFen - draft.receivedFen);
}

/**
 * 拆分核销金额校验（纯函数，页面与测试共用）：
 * 1. 每行金额必须大于 0，且不超过该分期剩余应收；
 * 2. 同一分期只能出现一次；
 * 3. 所有行合计不得超过流水金额；超出部分单独给出 overflowFen；
 * 4. 合计小于流水金额时，差额作为未分配余额允许提交。
 */
export function validateAllocations(rows: AllocationDraft[], flowAmountFen: number): AllocationCheck {
  const rowChecks: AllocationRowCheck[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  let allocatedFen = 0;

  for (const row of rows) {
    const text = row.amountText.trim();
    const fractionDigits = /\.(\d+)$/.exec(text)?.[1]?.length ?? 0;
    let error: string | null = null;
    let amountFen: number | null = null;

    if (fractionDigits > 2) {
      // 以「分」为最小单位：三位小数无法落库，直接拒绝而不是四舍五入。
      error = '金额最多两位小数（精确到分）';
    } else {
      const parsed = parseYuanInput(text);
      error = parsed.error;
      amountFen = parsed.ok ? parsed.fen : null;
    }

    if (!error && amountFen !== null) {
      if (amountFen <= 0) {
        error = '分配金额需大于 0';
        amountFen = null;
      } else if (amountFen > remainingFen(row)) {
        error = '超出该期剩余应收 ' + formatYuan(remainingFen(row));
        amountFen = null;
      } else if (seen.has(row.installmentId)) {
        error = '同一分期只能分配一次';
        amountFen = null;
      }
    }

    if (error) {
      errors.push(row.enterprise + '：' + error);
    } else if (amountFen !== null) {
      allocatedFen += amountFen;
    }
    seen.add(row.installmentId);
    rowChecks.push({ key: row.key, amountFen, error });
  }

  if (rows.length === 0) {
    errors.push('请至少选择一个分期');
  }

  const overflowFen = Math.max(0, allocatedFen - flowAmountFen);
  const unallocatedFen = Math.max(0, flowAmountFen - allocatedFen);
  if (overflowFen > 0) {
    errors.push('已分配 ' + formatYuan(allocatedFen) + '，超出流水 ' + formatYuan(overflowFen));
  }

  const ok = rows.length > 0 && errors.length === 0 && allocatedFen > 0 && overflowFen === 0;
  return { ok, rows: rowChecks, allocatedFen, unallocatedFen, overflowFen, errors };
}
