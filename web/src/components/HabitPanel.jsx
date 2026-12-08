import { Flame, Plus } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAction, useResource } from '../lib/live.js';
import DeleteButton from './DeleteButton.jsx';
import HabitSuggest from './HabitSuggest.jsx';
import Panel from './Panel.jsx';

export default function HabitPanel() {
  const { data, error: loadError, reload } = useResource('/habits', 'habits:updated');
  const { busy, error, run } = useAction();
  const [title, setTitle] = useState('');
  const send = (path, method, body) =>
    run(async () => {
      await api(path, { method, body });
      await reload();
    });

  const submit = async (event) => {
    event.preventDefault();
    if (await send('/habits', 'POST', { title })) setTitle('');
  };

  return (
    <Panel title="Habit harian" error={error || loadError}>
      <form onSubmit={submit} className="flex gap-2">
        <input className="input flex-1" placeholder="Habit baru…" aria-label="Judul habit" maxLength={191} required value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className="btn btn-primary" disabled={busy}><Plus size={16} aria-hidden /> Tambah</button>
      </form>
      <ul>
        {data?.map((habit) => (
          <li key={habit.id} className="flex items-center gap-3 border-b border-[#222] py-2 last:border-0">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-emerald-400"
              aria-label={`Tandai ${habit.title}`}
              checked={habit.isCompletedToday}
              disabled={busy}
              onChange={() => send(`/habits/${habit.id}/toggle`, 'PATCH')}
            />
            <span className="min-w-0 flex-1 text-sm break-words">{habit.title}</span>
            <span className="flex items-center gap-1 text-xs text-amber-300"><Flame size={12} aria-hidden /> {habit.streakCount}</span>
            <DeleteButton label={habit.title} onConfirm={() => send(`/habits/${habit.id}`, 'DELETE')} />
          </li>
        ))}
      </ul>
      <HabitSuggest onAdd={(habitTitle) => send('/habits', 'POST', { title: habitTitle })} />
    </Panel>
  );
}
