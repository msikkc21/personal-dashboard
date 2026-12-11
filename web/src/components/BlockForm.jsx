import { useState } from 'react';
import { KINDS, hhmm, toMin } from '../lib/format.js';

// Form satu blok waktu, dipakai untuk menambah dan mengubah.
export default function BlockForm({ initial, submitLabel, busy, onSubmit, onCancel }) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [start, setStart] = useState(initial ? hhmm(initial.startMin) : '');
  const [end, setEnd] = useState(initial ? hhmm(initial.endMin) : '');
  const [kind, setKind] = useState(initial?.kind ?? 'WORK');

  const submit = async (event) => {
    event.preventDefault();
    const ok = await onSubmit({ title, startMin: toMin(start), endMin: toMin(end), kind });
    if (ok && !initial) {
      setTitle('');
      setStart('');
      setEnd('');
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
      <input className="input min-w-0 flex-[2_1_10rem]" aria-label="Judul blok" placeholder="Mis. Revisi skripsi" maxLength={100} required value={title} onChange={(e) => setTitle(e.target.value)} />
      <input type="time" className="input w-28" aria-label="Jam mulai" required value={start} onChange={(e) => setStart(e.target.value)} />
      <input type="time" className="input w-28" aria-label="Jam selesai" required value={end} onChange={(e) => setEnd(e.target.value)} />
      <select className="input w-28" aria-label="Jenis" value={kind} onChange={(e) => setKind(e.target.value)}>
        {Object.entries(KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <button className="btn btn-primary" disabled={busy}>{submitLabel}</button>
      {onCancel && <button type="button" className="btn" onClick={onCancel}>Batal</button>}
    </form>
  );
}
