import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.js';
import { rupiah, source } from '../lib/format.js';
import { useAction, useResource } from '../lib/live.js';
import Panel from './Panel.jsx';

const BLANK = { type: 'EXPENSE', amount: '', category: '', note: '', accountId: '', toAccountId: '', forGoal: '', fee: '' };
const TYPES = { EXPENSE: 'Keluar', INCOME: 'Masuk', TRANSFER: 'Pindah dana' };

export default function RecordPanel() {
  const { data: summary, error: loadError } = useResource('/finance/summary', 'finance:updated');
  const { busy, error, run } = useAction();
  const [form, setForm] = useState(BLANK);
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState(null);
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const send = (path, method, body) => run(() => api(path, { method, body }));

  const accounts = summary?.accounts || [];
  const transfer = form.type === 'TRANSFER';
  const from = Number(form.accountId) || (accounts.find((a) => a.kind === 'SPENDING') || accounts[0])?.id;
  const goals = summary?.goals.filter((g) => g.accountId === Number(form.toAccountId)) || [];

  const submit = async (event) => {
    event.preventDefault();
    const { forGoal, toAccountId, category, fee, ...rest } = form;
    const body = {
      ...rest,
      amount: Number(form.amount),
      accountId: from,
      ...(transfer
        ? { toAccountId: Number(toAccountId), fee: Number(fee) || 0, goalId: goals.some((g) => g.id === Number(forGoal)) ? Number(forGoal) : null }
        : { category }),
    };
    if (await send('/transactions', 'POST', body)) setForm({ ...BLANK, type: form.type });
  };

  const parse = (event) => {
    event.preventDefault();
    setParsed(null);
    run(async () => {
      const added = await api('/ai/parse-expense', { method: 'POST', body: { text } });
      setParsed(added);
      setText('');
    });
  };

  return (
    <Panel title="Catat transaksi" error={error || loadError}>
      <form onSubmit={parse} className="flex gap-2">
        <input className="input flex-1" aria-label="Catat dengan kalimat" maxLength={500} required placeholder="Kopi 18rb, pindah 100rb dari BCA ke DANA admin 2500" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary" disabled={busy}><Sparkles size={16} aria-hidden /> Catat AI</button>
      </form>
      {parsed && (
        <p role="status" className="text-sm text-emerald-300">
          Tercatat: {parsed.map((t) => `${t.note || t.category} ${rupiah(t.amount)} (${source(t)})`).join(', ')}
        </p>
      )}

      <div className="flex items-center gap-3 text-xs text-neutral-500">
        <span className="h-px flex-1 bg-[#262626]" /> atau isi manual <span className="h-px flex-1 bg-[#262626]" />
      </div>

      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <div role="group" aria-label="Jenis" className="grid w-full grid-cols-3 gap-2">
          {Object.entries(TYPES).map(([type, label]) => (
            <button
              key={type}
              type="button"
              aria-pressed={form.type === type}
              className={`btn ${form.type === type ? 'border-cyan-400 text-cyan-300' : 'text-neutral-400'}`}
              onClick={() => setForm({ ...form, type })}
            >
              {label}
            </button>
          ))}
        </div>
        <input className="input flex-1" type="number" min="1" step="any" required placeholder="Nominal" aria-label="Nominal" {...field('amount')} />
        {!transfer && <input className="input flex-1" required maxLength={50} placeholder="Kategori" aria-label="Kategori" {...field('category')} />}
        <div className="flex w-full gap-2">
          <select className="input flex-1" aria-label={transfer ? 'Dari akun' : 'Sumber dana'} value={from || ''} onChange={field('accountId').onChange}>
            {accounts.map((a) => <option key={a.id} value={a.id}>{transfer ? 'Dari ' : ''}{a.name}</option>)}
          </select>
          {transfer && (
            <select className="input flex-1" aria-label="Ke akun" required {...field('toAccountId')}>
              <option value="">Ke akun…</option>
              {accounts.filter((a) => a.id !== from).map((a) => <option key={a.id} value={a.id}>Ke {a.name}</option>)}
            </select>
          )}
        </div>
        {transfer && (
          <input className="input w-full" type="number" min="0" step="any" placeholder="Biaya admin (opsional)" aria-label="Biaya admin" {...field('fee')} />
        )}
        {transfer && goals.length > 0 && (
          <select className="input w-full" aria-label="Setoran target" {...field('forGoal')}>
            <option value="">Bukan setoran target</option>
            {goals.map((g) => <option key={g.id} value={g.id}>Setoran untuk {g.name}</option>)}
          </select>
        )}
        <input className="input w-full" maxLength={191} placeholder="Catatan (opsional)" aria-label="Catatan" {...field('note')} />
        <button className="btn w-full" disabled={busy}>Simpan transaksi</button>
      </form>
    </Panel>
  );
}
