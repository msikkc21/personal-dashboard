import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useAction, useResource } from '../lib/live.js';
import Panel from './Panel.jsx';

// Teks bebas tentang pengguna, jadi konteks AI saat menyusun jadwal.
export default function AboutPanel() {
  const { data, error: loadError, reload } = useResource('/settings/about', null, 600000);
  const { busy, error, run } = useAction();
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (data) setText(data.value);
  }, [data]);

  const submit = (event) => {
    event.preventDefault();
    run(async () => {
      await api('/settings/about', { method: 'PUT', body: { value: text } });
      await reload();
      setSaved(true);
    });
  };

  return (
    <Panel title="Tentang aku (untuk AI)" error={error || loadError}>
      <form onSubmit={submit} className="space-y-2">
        <textarea
          className="input min-h-24 w-full"
          maxLength={2000}
          aria-label="Tentang aku"
          placeholder="Mis. Lagi mengerjakan skripsi, revisi bab 3. Paling fokus pagi. Bangun 06.00, tidur 23.00. Suka santai sore."
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setSaved(false);
          }}
        />
        <div className="flex items-center gap-3">
          <button className="btn" disabled={busy}>Simpan</button>
          {saved && <span className="text-sm text-emerald-400">Tersimpan</span>}
        </div>
      </form>
    </Panel>
  );
}
