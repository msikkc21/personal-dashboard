import { CalendarCheck, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.js';
import { KIND_COLOR, hhmm, localDay } from '../lib/format.js';
import { useAction, useResource } from '../lib/live.js';
import Panel from './Panel.jsx';

const strip = ({ title, startMin, endMin, kind }) => ({ title, startMin, endMin, kind });
// Untuk perbaikan: AI perlu tahu blok mana yang acara.
const withFixed = (b) => ({ ...strip(b), fixed: b.fixed === true });

function Draft({ draft, picked, onToggle }) {
  return (
    <div className="space-y-2">
      {draft.changes.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-neutral-300">
          {draft.changes.map((c, i) => <li key={i}>{c}</li>)}
        </ul>
      )}
      {draft.blocks.length === 0 && <p className="text-sm text-neutral-500">Tidak ada blok baru.</p>}
      <ul>
        {draft.blocks.map((b, i) => (
          <li key={i} className="flex items-start gap-3 border-b border-[#222] py-2 last:border-0">
            <input type="checkbox" className="mt-1 size-5 shrink-0 accent-cyan-400" aria-label={`Pakai ${b.title}`} checked={picked.has(i)} onChange={() => onToggle(i)} />
            <span className={`mt-0.5 h-8 w-1.5 shrink-0 rounded-full ${KIND_COLOR[b.kind]}`} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm break-words">
                <span className="tabular-nums text-neutral-300">{hhmm(b.startMin)}–{hhmm(b.endMin)}</span> {b.title}
                {b.fixed && <span className="text-xs text-amber-300"> · acara</span>}
              </p>
              {b.reason && <p className="text-xs text-neutral-500">{b.reason}</p>}
            </div>
          </li>
        ))}
      </ul>
      {draft.dropped.length > 0 && (
        <p className="text-xs text-neutral-500">
          Dibuang: {draft.dropped.map((d) => `${d.title} (${d.reason})`).join('; ')}
        </p>
      )}
    </div>
  );
}

export default function ScheduleAi() {
  const { busy, error, run } = useAction();
  const [date, setDate] = useState(localDay());
  const [request, setRequest] = useState('');
  const [draft, setDraft] = useState(null);
  const [picked, setPicked] = useState(new Set());
  const [applied, setApplied] = useState(null);
  const { data: day, reload } = useResource(`/schedule?date=${date}`, 'schedule:updated');

  const ask = (mode) => (event) => {
    event.preventDefault();
    run(async () => {
      const body = { request: request || null };
      if (mode === 'day') body.date = date;
      // Perbaikan: AI melanjutkan dari draf yang sedang dilihat.
      if (draft?.mode === mode && mode === 'day' && draft.date === date) {
        body.current = draft.blocks.filter((_, i) => picked.has(i)).map(withFixed);
      }
      const result = await api('/ai/suggest-schedule', { method: 'POST', body });
      setDraft({ ...result, mode, date });
      setPicked(new Set(result.blocks.map((_, i) => i)));
      setApplied(null);
      setRequest('');
    });
  };

  const toggle = (i) =>
    setPicked((set) => {
      const next = new Set(set);
      if (!next.delete(i)) next.add(i);
      return next;
    });

  const apply = () =>
    run(async () => {
      const chosen = draft.blocks.filter((_, i) => picked.has(i)).map(strip);
      if (draft.mode === 'day') {
        await api(`/schedule/day/${draft.date}`, { method: 'PUT', body: { blocks: chosen } });
      } else {
        for (const block of chosen) await api('/schedule', { method: 'POST', body: block });
      }
      setApplied(draft.mode === 'day' ? `Jadwal ${draft.date} tersimpan.` : `${chosen.length} blok masuk ke rutin.`);
      setDraft(null);
      await reload();
    });

  const backToRoutine = () =>
    run(async () => {
      await api(`/schedule/day/${date}`, { method: 'DELETE' });
      await reload();
    });

  return (
    <Panel title="Susun dengan AI" error={error}>
      <form onSubmit={ask('day')} className="space-y-2">
        <textarea
          className="input min-h-20 w-full"
          maxLength={500}
          aria-label="Permintaan jadwal"
          placeholder={draft ? 'Perbaiki: mis. geser sidangnya jam 15.00' : 'Mis. jam 14.00 sidang proposal sampai 16.00, malam makan keluarga jam 19.00'}
          value={request}
          onChange={(e) => setRequest(e.target.value)}
        />
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" className="input w-44" aria-label="Tanggal" min={localDay()} required value={date} onChange={(e) => setDate(e.target.value)} />
          <button className="btn btn-primary" disabled={busy}>
            <Sparkles size={16} aria-hidden /> {busy ? 'Memikirkan…' : draft?.mode === 'day' && draft.date === date ? 'Perbaiki' : 'Atur tanggal ini'}
          </button>
          <button type="button" className="btn" disabled={busy} onClick={ask('routine')}>Susun rutin</button>
        </div>
      </form>

      {draft && (
        <div className="space-y-3 border-t border-[#262626] pt-3">
          <h3 className="label">{draft.mode === 'day' ? `Draf jadwal ${draft.date}` : 'Draf blok rutin baru'}</h3>
          <Draft draft={draft} picked={picked} onToggle={toggle} />
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary" disabled={busy || picked.size === 0} onClick={apply}>
              <CalendarCheck size={16} aria-hidden /> {draft.mode === 'day' ? 'Pakai jadwal ini' : 'Tambahkan ke rutin'}
            </button>
            <button type="button" className="btn" onClick={() => setDraft(null)}>Buang</button>
          </div>
        </div>
      )}
      {applied && <p role="status" className="text-sm text-emerald-400">{applied}</p>}

      {day?.source === 'DAY' && (
        <div className="space-y-2 border-t border-[#262626] pt-3">
          <h3 className="label">Jadwal khusus {date}</h3>
          <ul className="text-sm">
            {day.blocks.map((b) => (
              <li key={b.id} className="flex gap-3 py-0.5">
                <span className="w-28 shrink-0 tabular-nums text-neutral-300">{hhmm(b.startMin)}–{hhmm(b.endMin)}</span>
                <span className="min-w-0 break-words">{b.title}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="btn" disabled={busy} onClick={backToRoutine}>Kembali ke rutin</button>
        </div>
      )}
    </Panel>
  );
}
