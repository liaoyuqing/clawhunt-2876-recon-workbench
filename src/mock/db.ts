import type {
  BankFlow,
  FlowQuery,
  FlowStatus,
  Installment,
  Me,
  MutationResult,
  Suggestion,
} from '../services/types';

import { ROLE_STORAGE_KEY } from './role';

export { ROLE_STORAGE_KEY };
export const MOCK_ACTOR = '林珊';

export class MockError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'MockError';
    this.status = status;
    this.code = code;
  }
}

function isoAt(daysAgo: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

const INSTALLMENTS: Installment[] = [
  {
    id: 'I-2001',
    enterprise: '星桥智造有限公司',
    contract_no: 'HT-2026-0142',
    seq: 1,
    due_fen: 1000000,
    received_fen: 100000,
    due_date: '2026-11-30',
    invoiced: false,
  },
  {
    id: 'I-2002',
    enterprise: '星桥智造有限公司',
    contract_no: 'HT-2026-0142',
    seq: 2,
    due_fen: 1000000,
    received_fen: 0,
    due_date: '2026-12-31',
    invoiced: false,
  },
  {
    id: 'I-2003',
    enterprise: '云杉数据服务有限公司',
    contract_no: 'HT-2026-0207',
    seq: 1,
    due_fen: 450000,
    received_fen: 50000,
    due_date: '2026-12-15',
    invoiced: true,
  },
  {
    id: 'I-2004',
    enterprise: '青禾文旅发展有限公司',
    contract_no: 'HT-2026-0311',
    seq: 1,
    due_fen: 800000,
    received_fen: 200000,
    due_date: '2026-12-20',
    invoiced: false,
  },
  {
    id: 'I-2005',
    enterprise: '青禾文旅发展有限公司',
    contract_no: 'HT-2026-0311',
    seq: 2,
    due_fen: 900000,
    received_fen: 0,
    due_date: '2027-01-20',
    invoiced: false,
  },
  {
    id: 'I-2006',
    enterprise: '沐阳医疗科技有限公司',
    contract_no: 'HT-2026-0455',
    seq: 1,
    due_fen: 500000,
    received_fen: 0,
    due_date: '2026-12-28',
    invoiced: false,
  },
  {
    id: 'I-2007',
    enterprise: '沐阳医疗科技有限公司',
    contract_no: 'HT-2026-0455',
    seq: 2,
    due_fen: 700000,
    received_fen: 400000,
    due_date: '2027-02-15',
    invoiced: false,
  },
  {
    id: 'I-2008',
    enterprise: '云杉数据服务有限公司',
    contract_no: 'HT-2026-0207',
    seq: 2,
    due_fen: 1200000,
    received_fen: 0,
    due_date: '2027-01-10',
    invoiced: false,
  },
];

export interface MockDb {
  flows: BankFlow[];
  installments: Installment[];
  suggestions: Record<string, Array<Omit<Suggestion, 'installment'> & { installment_id: string }>>;
}

function emptyDb(): MockDb {
  return { flows: [], installments: [], suggestions: {} };
}

export const db: MockDb = emptyDb();

function buildFlows(): BankFlow[] {
  return [
    {
      id: 'FL-2026-0001',
      txn_at: isoAt(0, 9, 12),
      amount_fen: 1000000,
      direction: 'in',
      counterparty: '星桥智造有限公司',
      summary: '货款 · 电子汇入',
      status: 'suggested',
      can_revoke: false,
      revoke_block_reason: null,
      matched_at: null,
      unallocated_fen: 0,
      allocations: [],
      ignore_reason_code: null,
      ignore_reason_text: null,
    },
    {
      id: 'FL-2026-0002',
      txn_at: isoAt(0, 10, 5),
      amount_fen: 1000000,
      direction: 'in',
      counterparty: '星桥智造有限公司',
      summary: '货款 · 电子汇入',
      status: 'matched',
      can_revoke: true,
      revoke_block_reason: null,
      matched_at: isoAt(0, 10, 30),
      unallocated_fen: 300000,
      allocations: [
        { installment_id: 'I-2001', amount_fen: 300000, received_before_fen: 100000 },
        { installment_id: 'I-2002', amount_fen: 400000, received_before_fen: 0 },
      ],
      ignore_reason_code: null,
      ignore_reason_text: null,
    },
    {
      id: 'FL-2026-0003',
      txn_at: isoAt(0, 11, 40),
      amount_fen: 450000,
      direction: 'in',
      counterparty: '云杉数据服务有限公司',
      summary: '服务费 · 网银转入',
      status: 'matched',
      can_revoke: false,
      revoke_block_reason: '分期已开票，不可撤销',
      matched_at: isoAt(0, 11, 50),
      unallocated_fen: 0,
      allocations: [
        { installment_id: 'I-2003', amount_fen: 400000, received_before_fen: 50000 },
      ],
      ignore_reason_code: null,
      ignore_reason_text: null,
    },
    {
      id: 'FL-2026-0004',
      txn_at: isoAt(6, 15, 20),
      amount_fen: 800000,
      direction: 'in',
      counterparty: '青禾文旅发展有限公司',
      summary: '合同款 · 跨行汇入',
      status: 'matched',
      can_revoke: false,
      revoke_block_reason: '仅限当日撤销',
      matched_at: isoAt(5, 9, 15),
      unallocated_fen: 0,
      allocations: [
        { installment_id: 'I-2004', amount_fen: 600000, received_before_fen: 200000 },
      ],
      ignore_reason_code: null,
      ignore_reason_text: null,
    },
    {
      id: 'FL-2026-0005',
      txn_at: isoAt(1, 14, 8),
      amount_fen: 880000,
      direction: 'in',
      counterparty: '沐阳医疗科技有限公司',
      summary: '往来款',
      status: 'unmatched',
      can_revoke: false,
      revoke_block_reason: null,
      matched_at: null,
      unallocated_fen: 0,
      allocations: [],
      ignore_reason_code: null,
      ignore_reason_text: null,
    },
    {
      id: 'FL-2026-0006',
      txn_at: isoAt(8, 16, 45),
      amount_fen: 120000,
      direction: 'in',
      counterparty: '青禾文旅发展有限公司',
      summary: '退款冲正',
      status: 'ignored',
      can_revoke: false,
      revoke_block_reason: null,
      matched_at: null,
      unallocated_fen: 0,
      allocations: [],
      ignore_reason_code: 'duplicate',
      ignore_reason_text: '与 12 月 3 日入账重复',
    },
    {
      id: 'FL-2026-0007',
      txn_at: isoAt(2, 10, 2),
      amount_fen: 2350000,
      direction: 'in',
      counterparty: '云杉数据服务有限公司',
      summary: '年度服务费 · 电子汇入',
      status: 'suggested',
      can_revoke: false,
      revoke_block_reason: null,
      matched_at: null,
      unallocated_fen: 0,
      allocations: [],
      ignore_reason_code: null,
      ignore_reason_text: null,
    },
    {
      id: 'FL-2026-0008',
      txn_at: isoAt(3, 9, 33),
      amount_fen: 1560000,
      direction: 'out',
      counterparty: '星桥智造有限公司',
      summary: '保证金退回',
      status: 'unmatched',
      can_revoke: false,
      revoke_block_reason: null,
      matched_at: null,
      unallocated_fen: 0,
      allocations: [],
      ignore_reason_code: null,
      ignore_reason_text: null,
    },
    {
      id: 'FL-2026-0009',
      txn_at: isoAt(9, 13, 10),
      amount_fen: 300000,
      direction: 'in',
      counterparty: '沐阳医疗科技有限公司',
      summary: '个人账户转入',
      status: 'ignored',
      can_revoke: false,
      revoke_block_reason: null,
      matched_at: null,
      unallocated_fen: 0,
      allocations: [],
      ignore_reason_code: 'non_customer_transfer',
      ignore_reason_text: '非客户收入的误转账，已通知对方走线下退回',
    },
    {
      id: 'FL-2026-0010',
      txn_at: isoAt(4, 11, 26),
      amount_fen: 900000,
      direction: 'in',
      counterparty: '青禾文旅发展有限公司',
      summary: '尾款 · 跨行汇入',
      status: 'suggested',
      can_revoke: false,
      revoke_block_reason: null,
      matched_at: null,
      unallocated_fen: 0,
      allocations: [],
      ignore_reason_code: null,
      ignore_reason_text: null,
    },
    {
      id: 'FL-2026-0011',
      txn_at: isoAt(7, 17, 3),
      amount_fen: 500000,
      direction: 'in',
      counterparty: '沐阳医疗科技有限公司',
      summary: '设备款',
      status: 'suggested',
      can_revoke: false,
      revoke_block_reason: null,
      matched_at: null,
      unallocated_fen: 0,
      allocations: [],
      ignore_reason_code: null,
      ignore_reason_text: null,
    },
    {
      id: 'FL-2026-0012',
      txn_at: isoAt(10, 8, 55),
      amount_fen: 660000,
      direction: 'in',
      counterparty: '青禾文旅发展有限公司',
      summary: '场地使用费',
      status: 'unmatched',
      can_revoke: false,
      revoke_block_reason: null,
      matched_at: null,
      unallocated_fen: 0,
      allocations: [],
      ignore_reason_code: null,
      ignore_reason_text: null,
    },
  ];
}

const SUGGESTION_SEED: Record<string, { installment_id: string; rule_name: string; score: number }[]> = {
  'FL-2026-0001': [
    { installment_id: 'I-2001', rule_name: '金额 + 到期日窗口', score: 0.92 },
    { installment_id: 'I-2002', rule_name: '户名完全匹配', score: 0.78 },
    { installment_id: 'I-2003', rule_name: '合同号摘要命中', score: 0.55 },
  ],
  'FL-2026-0007': [
    { installment_id: 'I-2008', rule_name: '金额 + 户名匹配', score: 0.86 },
    { installment_id: 'I-2005', rule_name: '户名相似度 0.91', score: 0.61 },
    { installment_id: 'I-2003', rule_name: '到期日集中度', score: 0.44 },
  ],
  'FL-2026-0010': [
    { installment_id: 'I-2005', rule_name: '合同号摘要命中', score: 0.74 },
  ],
  'FL-2026-0011': [
    { installment_id: 'I-2006', rule_name: '户名完全匹配', score: 0.88 },
    { installment_id: 'I-2007', rule_name: '历史回款节奏', score: 0.52 },
  ],
};

/** 重置为初始 fixture；测试每个用例前调用。 */
export function resetDb(): void {
  const flows = buildFlows();
  const installments = INSTALLMENTS.map((item) => ({ ...item }));
  const byId = new Map(installments.map((item) => [item.id, item]));

  // 把已核销流水的分配额记到分期上，保证 fixture 内部自洽。
  for (const flow of flows) {
    for (const alloc of flow.allocations) {
      const inst = byId.get(alloc.installment_id);
      if (inst) {
        inst.received_fen = alloc.received_before_fen + alloc.amount_fen;
      }
    }
  }

  const suggestions: MockDb['suggestions'] = {};
  for (const [flowId, rows] of Object.entries(SUGGESTION_SEED)) {
    suggestions[flowId] = rows;
  }

  db.flows = flows;
  db.installments = installments;
  db.suggestions = suggestions;
}

export function currentRole(): string {
  if (typeof localStorage !== 'undefined') {
    return localStorage.getItem(ROLE_STORAGE_KEY) || 'finance';
  }
  return 'finance';
}

export function getMe(): Me {
  const role = currentRole();
  return {
    user_id: 'U-9001',
    name: role === 'finance' ? '陈晓（财务）' : '周航（招商）',
    roles: role === 'finance' ? ['finance'] : ['sales'],
  };
}

function assertFinance(): void {
  if (!getMe().roles.includes('finance')) {
    throw new MockError(403, 'forbidden', '仅财务角色可操作回款对账');
  }
}

function findInstallment(id: string): Installment {
  const inst = db.installments.find((item) => item.id === id);
  if (!inst) {
    throw new MockError(404, 'installment_not_found', '分期不存在');
  }
  return inst;
}

function findFlow(id: string): BankFlow {
  const flow = db.flows.find((item) => item.id === id);
  if (!flow) {
    throw new MockError(404, 'flow_not_found', '流水不存在');
  }
  return flow;
}

function isSameLocalDay(iso: string | null, now: Date): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function decorate(flow: BankFlow): BankFlow {
  if (flow.status !== 'matched' || !flow.matched_at) {
    return { ...flow, can_revoke: false, revoke_block_reason: null };
  }
  const invoiced = flow.allocations.some((alloc) => {
    const inst = db.installments.find((item) => item.id === alloc.installment_id);
    return Boolean(inst?.invoiced);
  });
  const sameDay = isSameLocalDay(flow.matched_at, new Date());
  let reason: string | null = null;
  if (invoiced) reason = '分期已开票，不可撤销';
  else if (!sameDay) reason = '仅限当日撤销';
  return { ...flow, can_revoke: reason === null, revoke_block_reason: reason };
}

export function listFlows(query: FlowQuery): { items: BankFlow[]; total: number; page: number; page_size: number } {
  assertFinance();
  const counterparty = query.counterparty.trim().toLowerCase();
  const filtered = db.flows
    .filter((flow) => {
      if (query.statuses.length > 0 && !query.statuses.includes(flow.status)) return false;
      if (query.dateFrom) {
        const from = new Date(query.dateFrom + 'T00:00:00');
        if (new Date(flow.txn_at).getTime() < from.getTime()) return false;
      }
      if (query.dateTo) {
        const to = new Date(query.dateTo + 'T23:59:59');
        if (new Date(flow.txn_at).getTime() > to.getTime()) return false;
      }
      if (query.amountMinFen !== null && Math.abs(flow.amount_fen) < query.amountMinFen) return false;
      if (query.amountMaxFen !== null && Math.abs(flow.amount_fen) > query.amountMaxFen) return false;
      if (counterparty && !flow.counterparty.toLowerCase().includes(counterparty)) return false;
      return true;
    })
    .sort((a, b) => new Date(b.txn_at).getTime() - new Date(a.txn_at).getTime());

  const total = filtered.length;
  const size = Math.max(1, query.pageSize);
  const page = Math.max(1, query.page);
  const start = (page - 1) * size;
  return {
    items: filtered.slice(start, start + size).map(decorate),
    total,
    page,
    page_size: size,
  };
}

export function getSuggestions(flowId: string): Suggestion[] {
  assertFinance();
  const flow = findFlow(flowId);
  if (flow.status !== 'suggested' && flow.status !== 'unmatched') return [];
  const rows = db.suggestions[flowId] ?? [];
  return rows
    .map((row) => {
      const installment = db.installments.find((item) => item.id === row.installment_id);
      return installment
        ? { rule_name: row.rule_name, score: row.score, installment: { ...installment } }
        : null;
    })
    .filter((item): item is Suggestion => item !== null && item.installment.due_fen - item.installment.received_fen > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

export function searchInstallments(rawQuery: string): Installment[] {
  assertFinance();
  const q = rawQuery.trim().toLowerCase();
  return db.installments
    .filter((inst) => inst.due_fen - inst.received_fen > 0)
    .filter((inst) => {
      if (!q) return true;
      return (
        inst.enterprise.toLowerCase().includes(q) ||
        inst.contract_no.toLowerCase().includes(q) ||
        String(inst.seq) === q
      );
    })
    .slice(0, 10)
    .map((inst) => ({ ...inst }));
}

function applyAllocation(flow: BankFlow, inst: Installment, amountFen: number): void {
  flow.allocations.push({
    installment_id: inst.id,
    amount_fen: amountFen,
    received_before_fen: inst.received_fen,
  });
  inst.received_fen += amountFen;
}

function touchedInstallments(flow: BankFlow): Installment[] {
  return flow.allocations
    .map((alloc) => db.installments.find((item) => item.id === alloc.installment_id))
    .filter((item): item is Installment => Boolean(item))
    .map((item) => ({ ...item }));
}

export function matchFlow(flowId: string, installmentId: string): MutationResult {
  assertFinance();
  const flow = findFlow(flowId);
  if (flow.status === 'matched') {
    throw new MockError(409, 'already_matched', '该流水已被 ' + MOCK_ACTOR + ' 处理');
  }
  if (flow.status === 'ignored') {
    throw new MockError(409, 'flow_ignored', '该流水已标记忽略，不能核销');
  }
  const inst = findInstallment(installmentId);
  const remaining = inst.due_fen - inst.received_fen;
  if (remaining <= 0) {
    throw new MockError(409, 'installment_settled', '该分期已无剩余应收');
  }
  const amount = Math.min(remaining, flow.amount_fen);
  applyAllocation(flow, inst, amount);
  flow.status = 'matched';
  flow.matched_at = new Date().toISOString();
  flow.unallocated_fen = flow.amount_fen - amount;
  return { flow: decorate(flow), installments: touchedInstallments(flow) };
}

export function splitFlow(
  flowId: string,
  allocations: { installment_id: string; amount_fen: number }[],
  unallocatedFen: number,
): MutationResult {
  assertFinance();
  const flow = findFlow(flowId);
  if (flow.status === 'matched') {
    throw new MockError(409, 'already_matched', '该流水已被 ' + MOCK_ACTOR + ' 处理');
  }
  if (flow.status === 'ignored') {
    throw new MockError(409, 'flow_ignored', '该流水已标记忽略，不能核销');
  }
  if (allocations.length === 0) {
    throw new MockError(400, 'empty_allocations', '请至少选择一个分期');
  }
  const seen = new Set<string>();
  let sum = 0;
  for (const alloc of allocations) {
    if (seen.has(alloc.installment_id)) {
      throw new MockError(400, 'duplicate_installment', '同一分期只能分配一次');
    }
    seen.add(alloc.installment_id);
    const inst = findInstallment(alloc.installment_id);
    if (!Number.isInteger(alloc.amount_fen) || alloc.amount_fen <= 0) {
      throw new MockError(400, 'invalid_amount', '分配金额需为大于 0 的整数分');
    }
    if (alloc.amount_fen > inst.due_fen - inst.received_fen) {
      throw new MockError(400, 'over_installment_remaining', '分配金额超过分期剩余应收');
    }
    sum += alloc.amount_fen;
  }
  if (sum > flow.amount_fen) {
    throw new MockError(400, 'over_flow_amount', '分配合计超过流水金额');
  }
  if (unallocatedFen !== flow.amount_fen - sum) {
    throw new MockError(400, 'unallocated_mismatch', '未分配余额与分配合计不一致');
  }
  for (const alloc of allocations) {
    applyAllocation(flow, findInstallment(alloc.installment_id), alloc.amount_fen);
  }
  flow.status = 'matched';
  flow.matched_at = new Date().toISOString();
  flow.unallocated_fen = unallocatedFen;
  return { flow: decorate(flow), installments: touchedInstallments(flow) };
}

const IGNORE_CODES = new Set(['non_customer_transfer', 'duplicate', 'test_flow', 'other']);

export function ignoreFlow(flowId: string, reasonCode: string, reasonText: string): MutationResult {
  assertFinance();
  const flow = findFlow(flowId);
  if (flow.status === 'matched') {
    throw new MockError(409, 'already_matched', '已核销流水不能标记忽略');
  }
  if (flow.status === 'ignored') {
    throw new MockError(409, 'already_ignored', '该流水已标记忽略');
  }
  if (!IGNORE_CODES.has(reasonCode)) {
    throw new MockError(400, 'invalid_reason', '请选择忽略原因');
  }
  const text = reasonText.trim();
  if (reasonCode === 'other' && (text.length < 5 || text.length > 200)) {
    throw new MockError(400, 'invalid_reason_text', '选择其他时需填写 5 到 200 字说明');
  }
  flow.status = 'ignored';
  flow.ignore_reason_code = reasonCode;
  flow.ignore_reason_text = text || null;
  return { flow: decorate(flow), installments: [] };
}

export function revokeFlow(flowId: string, reason: string): MutationResult {
  assertFinance();
  const flow = findFlow(flowId);
  if (flow.status !== 'matched') {
    throw new MockError(409, 'not_matched', '仅已核销流水可撤销');
  }
  const text = reason.trim();
  if (text.length < 5 || text.length > 200) {
    throw new MockError(400, 'invalid_reason', '撤销原因需 5 到 200 字');
  }
  const decorated = decorate(flow);
  if (!decorated.can_revoke) {
    throw new MockError(409, 'revoke_forbidden', decorated.revoke_block_reason ?? '当前不可撤销');
  }
  const touchedIds = flow.allocations.map((alloc) => alloc.installment_id);
  for (const alloc of flow.allocations) {
    const inst = db.installments.find((item) => item.id === alloc.installment_id);
    if (inst) {
      inst.received_fen = alloc.received_before_fen;
    }
  }
  flow.status = 'suggested';
  flow.matched_at = null;
  flow.unallocated_fen = 0;
  flow.allocations = [];
  const touched = touchedIds
    .map((id) => db.installments.find((item) => item.id === id))
    .filter((item): item is Installment => Boolean(item))
    .map((item) => ({ ...item }));
  return { flow: decorate(flow), installments: touched };
}

export function statusLabel(status: FlowStatus): string {
  switch (status) {
    case 'unmatched':
      return '未匹配';
    case 'suggested':
      return '有建议';
    case 'matched':
      return '已核销';
    case 'ignored':
      return '已忽略';
    default:
      return status;
  }
}

resetDb();
