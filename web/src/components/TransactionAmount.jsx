import { rupiah } from '../lib/format.js';

const STYLE = { INCOME: ['text-emerald-300', '+'], EXPENSE: ['text-amber-300', '−'], TRANSFER: ['text-cyan-300', ''] };

export default function TransactionAmount({ type, amount }) {
  const [color, sign] = STYLE[type];
  return <span className={`shrink-0 text-sm font-semibold tabular-nums ${color}`}>{sign}{rupiah(amount)}</span>;
}
