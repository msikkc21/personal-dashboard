import { Plus } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.js';
import { CATEGORIES, PRIORITIES, PRIORITY_COLOR, shortDate } from '../lib/format.js';
import { useAction, useResource } from '../lib/live.js';
import DeleteButton from './DeleteButton.jsx';
import Panel from './Panel.jsx';

const BLANK = { title: '', category: 'THESIS', priority: 'MEDIUM', dueDate: '' };

export default function TodoPanel() {
  const { data, error: loadError, reload } = useResource('/todos', 'todos:updated');
  const { busy, error, run } = useAction();
  const [form, setForm] = useState(BLANK);
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const send = (path, method, body) =>
    run(async () => {
      await api(path, { method, body });
      await reload();
    });

  const submit = async (event) => {
    event.preventDefault();
    const ok = await send('/todos', 'POST', { ...form, dueDate: form.dueDate || null });
    if (ok) setForm({ ...form, title: '', dueDate: '' });
  };

  return (
    <Panel title="Tugas" error={error || loadError}>
      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <input className="input w-full" placeholder="Tugas baru…" aria-label="Judul tugas" maxLength={191} required {...field('title')} />
        <select className="input flex-1" aria-label="Kategori" {...field('category')}>
          {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="input flex-1" aria-label="Prioritas" {...field('priority')}>
          {Object.entries(PRIORITIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input className="input flex-1" type="date" aria-label="Tenggat" {...field('dueDate')} />
        <button className="btn btn-primary" disabled={busy}><Plus size={16} aria-hidden /> Tambah</button>
      </form>
      <ul className="max-h-96 overflow-y-auto">
        {data?.map((todo) => (
          <li key={todo.id} className="flex items-center gap-3 border-b border-[#222] py-2 last:border-0">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-emerald-400"
              aria-label={`Selesaikan ${todo.title}`}
              checked={todo.isCompleted}
              onChange={() => send(`/todos/${todo.id}`, 'PATCH', { isCompleted: !todo.isCompleted })}
            />
            <span className={`size-2 shrink-0 rounded-full ${PRIORITY_COLOR[todo.priority]}`} />
            <div className="min-w-0 flex-1">
              <p className={`text-sm break-words ${todo.isCompleted ? 'text-neutral-500 line-through' : ''}`}>{todo.title}</p>
              <p className="text-xs text-neutral-500">
                {PRIORITIES[todo.priority]} · {CATEGORIES[todo.category]}
                {todo.dueDate && ` · ${shortDate(todo.dueDate)}`}
              </p>
            </div>
            <DeleteButton label={todo.title} onConfirm={() => send(`/todos/${todo.id}`, 'DELETE')} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
