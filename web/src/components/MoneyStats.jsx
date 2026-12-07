import { rupiah } from '../lib/format.js';
import { useResource } from '../lib/live.js';

export default function MoneyStats() {
  const { data } = useResource('/finance/summary', 'finance:updated');
  const stats = [
    ['Bisa dipakai', data?.spendable, 'text-emerald-300'],
    ['Tabungan', data?.savings, 'text-cyan-300'],
    ['Keluar bulan ini', data?.budgets.MONTHLY.spent, 'text-amber-300'],
  ];
  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {stats.map(([label, value, color]) => (
        <div key={label} className="card px-4 py-3">
          <dt className="label">{label}</dt>
          <dd className={`text-2xl font-bold tabular-nums ${color}`}>{value === undefined ? '—' : rupiah(value)}</dd>
        </div>
      ))}
    </dl>
  );
}
