import { useState } from 'react';
import { api } from '../lib/api.js';
import { ACCOUNT_KINDS, rupiah } from '../lib/format.js';
import { useAction, useResource } from '../lib/live.js';
import DeleteButton from './DeleteButton.jsx';
import GoalBar from './GoalBar.jsx';
import Panel from './Panel.jsx';

function OpeningForm({ account, send, busy }) {
  const [value, setValue] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    if (await send(`/accounts/${account.id}`, 'PATCH', { openingBalance: Number(value) })) setValue('');
  };
  return (
    <form onSubmit={submit} className="flex gap-2">
      <input className="input flex-1" type="number" min="0" step="any" required aria-label={`Saldo awal ${account.name}`} placeholder={`Saldo awal: ${rupiah(account.openingBalance)}`} value={value} onChange={(e) => setValue(e.target.value)} />
      <button className="btn" disabled={busy}>Simpan</button>
    </form>
  );
}

export default function AccountsPanel() {
  const { data, error: loadError, reload } = useResource('/finance/summary', 'finance:updated');
  const { busy, error, run } = useAction();
  const [account, setAccount] = useState({ name: '', kind: 'SPENDING' });
  const [goal, setGoal] = useState({ name: '', targetAmount: '', accountId: '' });
  const send = (path, method, body) =>
    run(async () => {
      await api(path, { method, body });
      await reload();
    });

  const addAccount = async (event) => {
    event.preventDefault();
    if (await send('/accounts', 'POST', account)) setAccount({ ...account, name: '' });
  };
  const addGoal = async (event) => {
    event.preventDefault();
    const body = { name: goal.name, targetAmount: Number(goal.targetAmount), accountId: Number(goal.accountId) };
    if (await send('/goals', 'POST', body)) setGoal({ name: '', targetAmount: '', accountId: '' });
  };

  return (
    <Panel title="Sumber dana & target" error={error || loadError}>
      <ul className="space-y-3">
        {data?.accounts.map((a) => (
          <li key={a.id} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span>{a.name} <span className="text-xs text-neutral-500">{ACCOUNT_KINDS[a.kind]}</span></span>
              <span className="flex items-center gap-2 font-semibold tabular-nums">
                {rupiah(a.balance)}
                <DeleteButton label={a.name} onConfirm={() => send(`/accounts/${a.id}`, 'DELETE')} />
              </span>
            </div>
            <OpeningForm account={a} send={send} busy={busy} />
          </li>
        ))}
      </ul>
      <form onSubmit={addAccount} className="flex flex-wrap gap-2">
        <input className="input flex-1" required maxLength={50} placeholder="Akun baru…" aria-label="Nama akun" value={account.name} onChange={(e) => setAccount({ ...account, name: e.target.value })} />
        <select className="input" aria-label="Jenis akun" value={account.kind} onChange={(e) => setAccount({ ...account, kind: e.target.value })}>
          {Object.entries(ACCOUNT_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn" disabled={busy}>Tambah</button>
      </form>

      <h3 className="label">Target</h3>
      {data?.goals.map((g) => (
        <div key={g.id} className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><GoalBar {...g} /></div>
          <DeleteButton label={`target ${g.name}`} onConfirm={() => send(`/goals/${g.id}`, 'DELETE')} />
        </div>
      ))}
      <form onSubmit={addGoal} className="grid grid-cols-2 gap-2">
        <input className="input col-span-2" required maxLength={50} placeholder="Nama target, mis. Sepeda" aria-label="Nama target" value={goal.name} onChange={(e) => setGoal({ ...goal, name: e.target.value })} />
        <input className="input" type="number" min="1" required placeholder="Nominal" aria-label="Nominal target" value={goal.targetAmount} onChange={(e) => setGoal({ ...goal, targetAmount: e.target.value })} />
        <select className="input" required aria-label="Dikumpulkan di" value={goal.accountId} onChange={(e) => setGoal({ ...goal, accountId: e.target.value })}>
          <option value="">Dikumpulkan di…</option>
          {data?.accounts.filter((a) => a.kind === 'SPENDING').map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <button className="btn col-span-2" disabled={busy}>Tambah target</button>
      </form>
    </Panel>
  );
}
