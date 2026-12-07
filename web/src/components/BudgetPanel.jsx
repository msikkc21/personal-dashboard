import { useState } from 'react';
import { api } from '../lib/api.js';
import { PERIODS, rupiah } from '../lib/format.js';
import { useAction, useResource } from '../lib/live.js';
import BudgetBar from './BudgetBar.jsx';
import Panel from './Panel.jsx';

function BudgetForm({ period, current, save, busy }) {
  const [value, setValue] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    if (await save('/budgets', 'PUT', { period, limitAmount: Number(value) })) setValue('');
  };
  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        className="input flex-1"
        type="number"
        min="1"
        required
        aria-label={`Limit ${PERIODS[period]}`}
        placeholder={`${PERIODS[period]}: ${current ? rupiah(current) : 'belum diatur'}`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button className="btn" disabled={busy}>Simpan limit</button>
    </form>
  );
}

export default function BudgetPanel() {
  const { data, error: loadError, reload } = useResource('/finance/summary', 'finance:updated');
  const { busy, error, run } = useAction();
  const send = (path, method, body) =>
    run(async () => {
      await api(path, { method, body });
      await reload();
    });

  return (
    <Panel title="Budget" error={error || loadError}>
      {data &&
        Object.entries(data.budgets).map(([period, b]) => (
          <div key={period} className="space-y-2">
            <BudgetBar period={period} {...b} />
            <BudgetForm period={period} current={b.limit} save={send} busy={busy} />
          </div>
        ))}
    </Panel>
  );
}
