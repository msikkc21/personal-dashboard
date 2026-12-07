import { RefreshCw, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAction, useResource } from '../lib/live.js';
import Panel from './Panel.jsx';

const MOODS = ['', 'Energi tinggi', 'Energi sedang', 'Capek', 'Susah fokus'];

export default function AiPanel() {
  const { data, reload } = useResource('/ai/latest', 'ai:updated');
  const { busy, error, run } = useAction();
  const [mood, setMood] = useState('');
  const ask = (forceRefresh) =>
    run(async () => {
      await api('/ai/recommend', { method: 'POST', body: { mood: mood || null, forceRefresh } });
      await reload();
    });

  return (
    <Panel title="Saran aktivitas AI" error={error}>
      <div className="flex flex-wrap gap-2">
        <select className="input w-full" aria-label="Energi atau mood" value={mood} onChange={(e) => setMood(e.target.value)}>
          {MOODS.map((m) => (
            <option key={m} value={m}>{m || 'Mood: tidak diisi'}</option>
          ))}
        </select>
        <button className="btn btn-primary flex-1" disabled={busy} onClick={() => ask(false)}>
          <Sparkles size={16} aria-hidden /> {busy ? 'Memproses…' : 'Minta saran'}
        </button>
        <button className="btn flex-1" disabled={busy} onClick={() => ask(true)}>
          <RefreshCw size={16} aria-hidden /> Paksa baru
        </button>
      </div>
      <ol className="space-y-2 text-sm">
        {data?.recommendations.map((r, i) => (
          <li key={i}>
            <b>{i + 1}. {r.title}</b>
            {r.durationMin && <span className="text-amber-300"> · {r.durationMin} mnt</span>}
            <p className="text-neutral-400">{r.reason}</p>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
