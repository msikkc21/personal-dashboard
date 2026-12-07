import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.js';
import { rupiah } from '../lib/format.js';
import { useAction, useResource } from '../lib/live.js';
import Panel from './Panel.jsx';

const BLANK = { type: 'EXPENSE', amount: '', category: '', note: '', accountId: '', toAccountId: '', forGoal: '' };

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
    const { forGoal, toAccountId, category, ...rest } = form;
    const body = {
      ...rest,
      amount: Number(form.amount),
      accountId: from,
      ...(transfer
        ? { toAccountId: Number(toAccountId), goalId: goals.some((g) => g.id === Number(forGoal)) ? Number(forGoal) : null }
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
        <input className="input flex-1" aria-label="Catat dengan kalimat" maxLength={500} required placeholder="Es kopi gula aren 18rb dan bensin 25rb" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary" disabled={busy}><Sparkles size={16} aria-hidden /> Catat AI</button>
      </form>
      {parsed && (
        <p role="status" className="text-sm text-emerald-300">
          Tercatat: {parsed.map((t) => `${t.note || t.category} ${rupiah(t.amount)} (${t.accountName})`).join(', ')}
        </p>
      )}

      <div className="flex items-center gap-3 text-xs text-neutral-500">
        <span className="h-px flex-1 bg-[#262626]" /> atau isi manual <span className="h-px flex-1 bg-[#262626]" />
      </div>

      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <select className="input" aria-label="Jenis" {...field('type')}>
          <option value="EXPENSE">Keluar</option>
          <option value="INCOME">Masuk</option>
          <option value="TRANSFER">Pindah dana</option>
        </select>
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
