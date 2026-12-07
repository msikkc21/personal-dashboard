import { PERIODS, rupiah } from '../lib/format.js';

export default function BudgetBar({ period, limit, spent }) {
  const percent = limit ? Math.round((spent / limit) * 100) : 0;
  const color = percent >= 100 ? 'bg-red-500' : percent >= 80 ? 'bg-amber-400' : 'bg-emerald-400';
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="font-medium">{PERIODS[period]}</span>
        <span className="text-neutral-300 tabular-nums">{limit ? `${percent}%` : 'belum diatur'}</span>
      </div>
      <div
        role="progressbar"
        aria-label={`Budget ${PERIODS[period]}`}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="my-1 h-2.5 overflow-hidden rounded-full bg-[#262626]"
      >
        <div className={`h-full ${color}`} style={{ width: `${Math.min(percent, 100)}%` }} />
      </div>
      <div className="text-xs text-neutral-400 tabular-nums">
        {rupiah(spent)}{limit ? ` dari ${rupiah(limit)}` : ''}
      </div>
    </div>
  );
}
