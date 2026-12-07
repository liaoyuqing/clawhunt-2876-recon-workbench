export type FlowStatus = 'unmatched' | 'suggested' | 'matched' | 'ignored';
export type FlowDirection = 'in' | 'out';

export interface Installment {
  id: string;
  enterprise: string;
  contract_no: string;
  seq: number;
  due_fen: number;
  received_fen: number;
  due_date: string;
  invoiced: boolean;
}

export interface FlowAllocation {
  installment_id: string;
  amount_fen: number;
  received_before_fen: number;
}

export interface BankFlow {
  id: string;
  txn_at: string;
  amount_fen: number;
  direction: FlowDirection;
  counterparty: string;
  summary: string;
  status: FlowStatus;
  can_revoke: boolean;
  revoke_block_reason: string | null;
  matched_at: string | null;
  unallocated_fen: number;
  allocations: FlowAllocation[];
  ignore_reason_code: string | null;
  ignore_reason_text: string | null;
}

export interface Suggestion {
  rule_name: string;
  score: number;
  installment: Installment;
}

export interface FlowQuery {
  statuses: FlowStatus[];
  dateFrom: string | null;
  dateTo: string | null;
  amountMinFen: number | null;
  amountMaxFen: number | null;
  counterparty: string;
  page: number;
  pageSize: number;
}

export interface FlowPage {
  items: BankFlow[];
  total: number;
  page: number;
  page_size: number;
}

export interface Me {
  user_id: string;
  name: string;
  roles: string[];
}

export interface MutationResult {
  flow: BankFlow;
  installments: Installment[];
}

export interface AllocationPayload {
  installment_id: string;
  amount_fen: number;
}
