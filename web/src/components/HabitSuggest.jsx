import { Plus, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAction } from '../lib/live.js';

export default function HabitSuggest({ onAdd }) {
  const { busy, error, run } = useAction();
  const [request, setRequest] = useState('');
  const [ideas, setIdeas] = useState(null);

  const ask = (event) => {
    event.preventDefault();
    run(async () => setIdeas(await api('/ai/suggest-habits', { method: 'POST', body: { request: request || null } })));
  };
  const add = async (title) => {
    if (await onAdd(title)) setIdeas((list) => list.filter((h) => h.title !== title));
  };

  return (
    <div className="space-y-2 border-t border-[#262626] pt-3">
      <form onSubmit={ask} className="flex gap-2">
        <input className="input flex-1" maxLength={300} aria-label="Permintaan saran habit" placeholder="Mis. biar tidur lebih teratur (boleh kosong)" value={request} onChange={(e) => setRequest(e.target.value)} />
        <button className="btn" disabled={busy}>
          <Sparkles size={16} aria-hidden /> {busy ? 'Memikirkan…' : 'Saran AI'}
        </button>
      </form>
      {error && <p role="alert" className="text-sm text-amber-400">{error}</p>}
      {ideas?.length === 0 && <p className="text-sm text-neutral-500">Tidak ada saran baru.</p>}
      <ul className="space-y-2">
        {ideas?.map((h) => (
          <li key={h.title} className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm">{h.title}</p>
              <p className="text-xs text-neutral-500">{h.reason}</p>
            </div>
            <button type="button" className="btn shrink-0 px-2 py-1" aria-label={`Tambahkan ${h.title}`} onClick={() => add(h.title)}>
              <Plus size={14} aria-hidden /> Tambah
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
