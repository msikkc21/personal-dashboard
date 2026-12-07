import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.js';
import { PERIODS, rupiah, shortDate, source } from '../lib/format.js';
import { useAction, useResource } from '../lib/live.js';
import BudgetBar from './BudgetBar.jsx';
import DeleteButton from './DeleteButton.jsx';
import Panel from './Panel.jsx';
import TransactionAmount from './TransactionAmount.jsx';

const BLANK = { type: 'EXPENSE', amount: '', category: '', note: '', accountId: '', toAccountId: '', forGoal: '' };

function BudgetForm({ period, current, save, busy }) {
  const [value, setValue] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    if (await save('/budgets', 'PUT', { period, limitAmount: Number(value) })) setValue('');
  };
  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        className="input flex-1"
        type="number"
        min="1"
        required
        aria-label={`Limit ${PERIODS[period]}`}
        placeholder={`${PERIODS[period]}: ${current ? rupiah(current) : 'belum diatur'}`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button className="btn" disabled={busy}>Simpan limit</button>
    </form>
  );
}

export default function FinancePanel() {
  const { data: summary, error: loadError, reload: reloadSummary } = useResource('/finance/summary', 'finance:updated');
  const { data: rows, reload: reloadRows } = useResource('/transactions?limit=30', 'finance:updated');
  const { busy, error, run } = useAction();
  const [form, setForm] = useState(BLANK);
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState(null);
  const field = (name) => ({ value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const send = (path, method, body) =>
    run(async () => {
      await api(path, { method, body });
      await Promise.all([reloadSummary(), reloadRows()]);
    });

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
      await Promise.all([reloadSummary(), reloadRows()]);
    });
  };

  return (
    <Panel title={`Keuangan${summary ? ` · bisa dipakai ${rupiah(summary.spendable)}` : ''}`} error={error || loadError}>
      <form onSubmit={parse} className="flex gap-2">
        <input className="input flex-1" aria-label="Catat dengan kalimat" maxLength={500} required placeholder="Es kopi gula aren 18rb dan bensin 25rb" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary" disabled={busy}><Sparkles size={16} aria-hidden /> Catat AI</button>
      </form>
      {parsed && (
        <p role="status" className="text-sm text-emerald-300">
          Tercatat: {parsed.map((t) => `${t.note || t.category} ${rupiah(t.amount)} (${t.accountName})`).join(', ')}
        </p>
      )}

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

      {summary && (
        <div className="space-y-3">
          {Object.entries(summary.budgets).map(([period, b]) => (
            <div key={period} className="space-y-2">
              <BudgetBar period={period} {...b} />
              <BudgetForm period={period} current={b.limit} save={send} busy={busy} />
            </div>
          ))}
        </div>
      )}

      <ul className="max-h-72 overflow-y-auto">
        {rows?.map((t) => (
          <li key={t.id} className="flex items-center gap-3 border-b border-[#222] py-2 last:border-0">
            <div className="min-w-0 flex-1">
              <p className="text-sm break-words">{t.note || t.category}</p>
              <p className="text-xs text-neutral-500">{source(t)} · {t.category} · {shortDate(t.createdAt)}</p>
            </div>
            <TransactionAmount type={t.type} amount={t.amount} />
            <DeleteButton label={t.note || t.category} onConfirm={() => send(`/transactions/${t.id}`, 'DELETE')} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
