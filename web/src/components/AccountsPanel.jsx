import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.js';
import { ACCOUNT_KINDS, rupiah } from '../lib/format.js';
import { useAction, useResource } from '../lib/live.js';
import DeleteButton from './DeleteButton.jsx';
import Panel from './Panel.jsx';

function AmountForm({ account, field, label, send, busy }) {
  const [value, setValue] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    if (await send(`/accounts/${account.id}`, 'PATCH', { [field]: Number(value) })) setValue('');
  };
  return (
    <form onSubmit={submit} className="flex gap-2">
      <input className="input flex-1" type="number" min="0" step="any" required aria-label={`${label} ${account.name}`} placeholder={`${label}: ${rupiah(account[field])}`} value={value} onChange={(e) => setValue(e.target.value)} />
      <button className="btn" disabled={busy}>Simpan</button>
    </form>
  );
}

// Form pengaturan baru muncul saat diminta, supaya daftar tetap ringkas.
function AccountRow({ account, send, busy }) {
  const [editing, setEditing] = useState(false);

  return (
    <li className="space-y-2 border-b border-[#222] py-3 last:border-0">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{account.name}</p>
          <p className="text-xs text-neutral-500">
            {ACCOUNT_KINDS[account.kind]}
            {account.minimumBalance > 0 && ` · mengendap ${rupiah(account.minimumBalance)}`}
          </p>
        </div>
        <span className="font-semibold tabular-nums">{rupiah(account.balance)}</span>
        <button type="button" className="btn px-2 py-1 text-neutral-400" aria-label={`Atur ${account.name}`} aria-expanded={editing} onClick={() => setEditing(!editing)}>
          <Pencil size={14} aria-hidden />
        </button>
        <DeleteButton label={account.name} onConfirm={() => send(`/accounts/${account.id}`, 'DELETE')} />
      </div>
      {editing && (
        <>
          <AmountForm account={account} field="openingBalance" label="Saldo awal" send={send} busy={busy} />
          <AmountForm account={account} field="minimumBalance" label="Saldo mengendap" send={send} busy={busy} />
        </>
      )}
    </li>
  );
}

export default function AccountsPanel() {
  const { data, error: loadError, reload } = useResource('/finance/summary', 'finance:updated');
  const { busy, error, run } = useAction();
  const [account, setAccount] = useState({ name: '', kind: 'SPENDING' });
  const send = (path, method, body) =>
    run(async () => {
      await api(path, { method, body });
      await reload();
    });

  const addAccount = async (event) => {
    event.preventDefault();
    if (await send('/accounts', 'POST', account)) setAccount({ ...account, name: '' });
  };

  return (
    <Panel title="Sumber dana" error={error || loadError}>
      <ul>{data?.accounts.map((a) => <AccountRow key={a.id} account={a} send={send} busy={busy} />)}</ul>
      <form onSubmit={addAccount} className="flex flex-wrap gap-2">
        <input className="input w-full sm:w-auto sm:flex-1" required maxLength={50} placeholder="Akun baru…" aria-label="Nama akun" value={account.name} onChange={(e) => setAccount({ ...account, name: e.target.value })} />
        <select className="input" aria-label="Jenis akun" value={account.kind} onChange={(e) => setAccount({ ...account, kind: e.target.value })}>
          {Object.entries(ACCOUNT_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn" disabled={busy}><Plus size={16} aria-hidden /> Tambah</button>
      </form>
    </Panel>
  );
}
