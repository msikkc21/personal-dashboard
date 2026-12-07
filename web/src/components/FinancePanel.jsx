import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.js';
import { PERIODS, rupiah, shortDate } from '../lib/format.js';
import { useAction, useResource } from '../lib/live.js';
import BudgetBar from './BudgetBar.jsx';
import DeleteButton from './DeleteButton.jsx';
import Panel from './Panel.jsx';

const BLANK = { type: 'EXPENSE', amount: '', category: '', note: '' };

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

  const submit = async (event) => {
    event.preventDefault();
    if (await send('/transactions', 'POST', { ...form, amount: Number(form.amount) })) {
      setForm({ ...BLANK, type: form.type });
    }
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
    <Panel title={`Keuangan${summary ? ` · saldo ${rupiah(summary.balance)}` : ''}`} error={error || loadError}>
      <form onSubmit={parse} className="flex gap-2">
        <input className="input flex-1" aria-label="Catat dengan kalimat" maxLength={500} required placeholder="Es kopi gula aren 18rb dan bensin 25rb" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary" disabled={busy}><Sparkles size={16} aria-hidden /> Catat AI</button>
      </form>
      {parsed && (
        <p role="status" className="text-sm text-emerald-300">
          Tercatat: {parsed.map((t) => `${t.note || t.category} ${rupiah(t.amount)}`).join(', ')}
        </p>
      )}

      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <select className="input" aria-label="Jenis" {...field('type')}>
          <option value="EXPENSE">Keluar</option>
          <option value="INCOME">Masuk</option>
        </select>
        <input className="input flex-1" type="number" min="1" step="any" required placeholder="Nominal" aria-label="Nominal" {...field('amount')} />
        <input className="input flex-1" required maxLength={50} placeholder="Kategori" aria-label="Kategori" {...field('category')} />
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
              <p className="text-xs text-neutral-500">{t.category} · {shortDate(t.createdAt)}</p>
            </div>
            <span className={`text-sm tabular-nums ${t.type === 'INCOME' ? 'text-emerald-300' : 'text-amber-300'}`}>
              {t.type === 'INCOME' ? '+' : '−'}{rupiah(t.amount)}
            </span>
            <DeleteButton label={t.note || t.category} onConfirm={() => send(`/transactions/${t.id}`, 'DELETE')} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
