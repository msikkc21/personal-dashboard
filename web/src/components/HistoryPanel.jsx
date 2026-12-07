import { api } from '../lib/api.js';
import { shortDate, source } from '../lib/format.js';
import { useAction, useResource } from '../lib/live.js';
import DeleteButton from './DeleteButton.jsx';
import Panel from './Panel.jsx';
import TransactionAmount from './TransactionAmount.jsx';

export default function HistoryPanel() {
  const { data: rows, error: loadError, reload } = useResource('/transactions?limit=30', 'finance:updated');
  const { error, run } = useAction();
  const send = (path, method) =>
    run(async () => {
      await api(path, { method });
      await reload();
    });

  return (
    <Panel title="Riwayat (30 terakhir)" error={error || loadError}>
      {rows?.length === 0 && <p className="text-sm text-neutral-500">Belum ada transaksi.</p>}
      <ul>
        {rows?.map((t) => (
          <li key={t.id} className="flex items-center gap-3 border-b border-[#222] py-2 last:border-0">
            <div className="min-w-0 flex-1">
              <p className="text-sm break-words">{t.note || t.category}</p>
              <p className="text-xs text-neutral-500">{source(t)} · {t.category} · {shortDate(t.createdAt)}</p>
            </div>
            <TransactionAmount type={t.type} amount={t.amount} />
            <DeleteButton label={t.note || t.category} onConfirm={() => send(`/transactions/${t.id}`, 'DELETE')} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
