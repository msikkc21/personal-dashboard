import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAction, useResource } from '../lib/live.js';
import DeleteButton from './DeleteButton.jsx';
import GoalBar from './GoalBar.jsx';
import Panel from './Panel.jsx';

const BLANK = { name: '', targetAmount: '', accountId: '' };

export default function GoalPanel() {
  const { data, error: loadError, reload } = useResource('/finance/summary', 'finance:updated');
  const { busy, error, run } = useAction();
  const [goal, setGoal] = useState(BLANK);
  const field = (name) => ({ value: goal[name], onChange: (e) => setGoal({ ...goal, [name]: e.target.value }) });
  const send = (path, method, body) =>
    run(async () => {
      await api(path, { method, body });
      await reload();
    });

  const addGoal = async (event) => {
    event.preventDefault();
    const body = { name: goal.name, targetAmount: Number(goal.targetAmount), accountId: Number(goal.accountId) };
    if (await send('/goals', 'POST', body)) setGoal(BLANK);
  };

  return (
    <Panel title="Target" error={error || loadError}>
      {data?.goals.map((g) => (
        <div key={g.id} className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><GoalBar {...g} /></div>
          <DeleteButton label={`target ${g.name}`} onConfirm={() => send(`/goals/${g.id}`, 'DELETE')} />
        </div>
      ))}
      <form onSubmit={addGoal} className="grid grid-cols-2 gap-2">
        <input className="input col-span-2" required maxLength={50} placeholder="Nama target, mis. Sepeda" aria-label="Nama target" {...field('name')} />
        <input className="input" type="number" min="1" required placeholder="Nominal" aria-label="Nominal target" {...field('targetAmount')} />
        <select className="input" required aria-label="Dikumpulkan di" {...field('accountId')}>
          <option value="">Dikumpulkan di…</option>
          {data?.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <button className="btn col-span-2" disabled={busy}>Tambah target</button>
      </form>
    </Panel>
  );
}
