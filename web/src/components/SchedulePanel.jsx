import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.js';
import { KINDS, KIND_COLOR, hhmm } from '../lib/format.js';
import { useAction, useResource } from '../lib/live.js';
import BlockForm from './BlockForm.jsx';
import DeleteButton from './DeleteButton.jsx';
import Panel from './Panel.jsx';

// Jadwal rutin: sama setiap hari.
export default function SchedulePanel() {
  const { data, error: loadError, reload } = useResource('/schedule', 'schedule:updated');
  const { busy, error, run } = useAction();
  const [editing, setEditing] = useState(null);

  const send = (path, method, body) =>
    run(async () => {
      await api(path, { method, body });
      await reload();
    });

  return (
    <Panel title="Jadwal rutin harian" error={error || loadError}>
      <BlockForm submitLabel="Tambah" busy={busy} onSubmit={(block) => send('/schedule', 'POST', block)} />
      {data?.blocks.length === 0 && <p className="text-sm text-neutral-500">Belum ada blok. Tambah sendiri atau minta AI menyusunnya.</p>}
      <ul>
        {data?.blocks.map((b) => (
          <li key={b.id} className="border-b border-[#222] py-2 last:border-0">
            {editing === b.id ? (
              <BlockForm
                initial={b}
                submitLabel="Simpan"
                busy={busy}
                onCancel={() => setEditing(null)}
                onSubmit={async (block) => {
                  const ok = await send(`/schedule/${b.id}`, 'PATCH', block);
                  if (ok) setEditing(null);
                  return ok;
                }}
              />
            ) : (
              <div className="flex items-center gap-3">
                <span className={`h-8 w-1.5 shrink-0 rounded-full ${KIND_COLOR[b.kind]}`} aria-hidden />
                <span className="w-28 shrink-0 text-sm tabular-nums text-neutral-300">{hhmm(b.startMin)}–{hhmm(b.endMin)}</span>
                <span className="min-w-0 flex-1 text-sm break-words">{b.title}<span className="text-xs text-neutral-500"> · {KINDS[b.kind]}</span></span>
                <button type="button" className="btn px-2 py-1" aria-label={`Ubah ${b.title}`} onClick={() => setEditing(b.id)}>
                  <Pencil size={14} aria-hidden />
                </button>
                <DeleteButton label={b.title} onConfirm={() => send(`/schedule/${b.id}`, 'DELETE')} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
