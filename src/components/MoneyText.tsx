import { formatFlowAmount } from '../lib/money';
import type { FlowDirection } from '../services/types';

export function MoneyText({
  fen,
  direction = 'in',
  className = '',
}: {
  fen: number;
  direction?: FlowDirection;
  className?: string;
}) {
  return (
    <span className={direction === 'out' ? 'money money--out ' + className : 'money money--in ' + className}>
      {formatFlowAmount(fen, direction)}
    </span>
  );
}
