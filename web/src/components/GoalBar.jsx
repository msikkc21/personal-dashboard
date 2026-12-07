import { rupiah } from '../lib/format.js';

export default function GoalBar({ name, saved, targetAmount }) {
  const percent = Math.round((saved / targetAmount) * 100);
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="font-medium">{name}</span>
        <span className="text-neutral-300 tabular-nums">{percent}% terbayar</span>
      </div>
      <div role="progressbar" aria-label={`Target ${name}`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="my-1 h-2.5 overflow-hidden rounded-full bg-[#262626]">
        <div className="h-full bg-cyan-400" style={{ width: `${Math.min(percent, 100)}%` }} />
      </div>
      <div className="text-xs text-neutral-400 tabular-nums">
        {rupiah(saved)} dari {rupiah(targetAmount)}
        {saved < targetAmount ? ` · kurang ${rupiah(targetAmount - saved)}` : ' · lunas'}
      </div>
    </div>
  );
}
