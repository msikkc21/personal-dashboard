import { Check, Circle, Flame, Sparkles } from 'lucide-react';
import BudgetBar from '../components/BudgetBar.jsx';
import CategoryFilter, { useCategoryFilter } from '../components/CategoryFilter.jsx';
import GoalBar from '../components/GoalBar.jsx';
import TransactionAmount from '../components/TransactionAmount.jsx';
import { CATEGORIES, KIND_COLOR, MODES, PRIORITIES, PRIORITY_COLOR, STATUSES, blockElapsed, blockLength, clock, hhmm, minutesUntil, localDay, rupiah, shortDate, source } from '../lib/format.js';
import { api } from '../lib/api.js';
import { useAction, useConnected, useNow, usePomodoro, useResource } from '../lib/live.js';
import { quoteOfDay } from '../lib/quotes.js';

const MAX_TRANSACTIONS = 5;
const MAX_GOALS = 2;

const Empty = ({ data, children }) => <p className="py-2 text-sm text-neutral-500">{data ? children : 'Memuat…'}</p>;

function TopBar() {
  const now = useNow();
  const connected = useConnected();
  const { data: health, error } = useResource('/system/health', null, 4000);
  const dbUp = !error && health?.database === 'up';
  const value = (v, unit) => (v === null || v === undefined ? '—' : `${v}${unit}`);

  return (
    <header className="card flex items-center justify-between gap-4 px-4 py-2">
      <div className="flex items-baseline gap-3">
        <span className="text-4xl font-bold tabular-nums">
          {now.toLocaleTimeString('en-GB')}
        </span>
        <span className="text-base text-neutral-300">
          {now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </span>
      </div>
      <div className="flex items-center gap-3 text-sm tabular-nums">
        <span className={`flex items-center gap-1.5 ${connected ? 'text-emerald-400' : 'text-amber-400'}`}>
          <Circle size={10} fill="currentColor" aria-hidden />
          {connected ? 'Live' : 'Terputus'}
        </span>
        <span className="flex gap-3 rounded-full border border-[#262626] px-4 py-1.5">
          <span>CPU <b>{value(health?.cpuLoad, '%')}</b></span>
          <span>Suhu <b className={health?.cpuTemp >= 80 ? 'text-amber-400' : ''}>{value(health?.cpuTemp, '°C')}</b></span>
          <span>RAM <b>{health ? `${value(health.ramUsedGb, '')}/${value(health.ramTotalGb, ' GB')}` : '—'}</b></span>
          <span>Disk <b>{value(health?.diskPercent, '%')}</b></span>
          <span>Aktif <b>{health ? `${Math.floor(health.uptimeSec / 3600)} j` : '—'}</b></span>
          <span className={dbUp ? 'text-emerald-400' : 'text-red-400'}>MySQL {dbUp ? 'OK' : 'mati'}</span>
        </span>
      </div>
    </header>
  );
}

function DailyQuote() {
  const now = useNow(60000);
  const [text, author, work] = quoteOfDay(now);
  return (
    <figure className="card flex items-baseline justify-center gap-3 px-4 py-2 text-center">
      <blockquote className="text-base text-neutral-100 italic">“{text}”</blockquote>
      <figcaption className="shrink-0 text-sm text-amber-300">— {author}<span className="text-neutral-400">, {work}</span></figcaption>
    </figure>
  );
}

function Timer() {
  const { session, remaining } = usePomodoro();
  const focus = !session || session.mode === 'FOCUS';
  const progress = session ? 1 - remaining / session.durationSec : 0;
  return (
    <section className="card flex flex-col items-center p-4">
      <h2 className="label">{session ? `${MODES[session.mode]} · ${STATUSES[session.status]}` : 'Pomodoro'}</h2>
      <p role="timer" className={`text-[6.5rem] leading-tight font-bold tabular-nums ${focus ? 'text-cyan-300' : 'text-emerald-300'}`}>
        {session ? clock(remaining) : '--:--'}
      </p>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#262626]">
        <div className={`h-full ${focus ? 'bg-cyan-400' : 'bg-emerald-400'}`} style={{ width: `${progress * 100}%` }} />
      </div>
      <p className="mt-2 w-full truncate text-center text-base text-neutral-200">
        {session?.activeTodo?.title || 'Belum ada tugas dipilih'}
      </p>
    </section>
  );
}

function Schedule() {
  const now = useNow(15000);
  const { data } = useResource(`/schedule?date=${localDay(now)}`, 'schedule:updated');
  const minute = now.getHours() * 60 + now.getMinutes();
  const blocks = data?.blocks || [];
  const current = blocks.find((b) => blockElapsed(b, minute) < blockLength(b));
  // Lewat tengah malam, "berikutnya" berlanjut ke blok pagi.
  const upcoming = blocks
    .filter((b) => b !== current)
    .sort((a, b) => minutesUntil(a, minute) - minutesUntil(b, minute))
    .slice(0, 3);

  return (
    <section className="card shrink-0 p-4">
      <h2 className="label">
        Jadwal{data?.source === 'DAY' && <span className="ml-2 font-normal tracking-normal text-amber-300 normal-case">khusus hari ini</span>}
      </h2>
      {!blocks.length && <Empty data={data}>Belum ada jadwal. Atur di /control/jadwal.</Empty>}
      {blocks.length > 0 && (
        <div className="mt-1 space-y-2">
          {current ? (
            <div>
              <p className="flex items-center gap-2 text-lg font-semibold">
                <span className={`h-5 w-1.5 shrink-0 rounded-full ${KIND_COLOR[current.kind]}`} aria-hidden />
                <span className="truncate">{current.title}</span>
              </p>
              <p className="text-xs text-neutral-400 tabular-nums">
                {hhmm(current.startMin)}–{hhmm(current.endMin)} · sisa {blockLength(current) - blockElapsed(current, minute)} mnt
              </p>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#262626]">
                <div className={`h-full ${KIND_COLOR[current.kind]}`} style={{ width: `${(blockElapsed(current, minute) / blockLength(current)) * 100}%` }} />
              </div>
            </div>
          ) : (
            <p className="text-sm text-neutral-400">Sedang kosong{upcoming[0] && `, berikutnya ${hhmm(upcoming[0].startMin)}`}.</p>
          )}
          <ul>
            {upcoming.map((b) => (
              <li key={b.id} className="flex items-center gap-2 text-sm">
                <span className={`size-2 shrink-0 rounded-full ${KIND_COLOR[b.kind]}`} aria-hidden />
                <span className="w-12 shrink-0 text-neutral-400 tabular-nums">{hhmm(b.startMin)}</span>
                <span className="truncate">{b.title}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Recommendations() {
  const { data } = useResource('/ai/latest', 'ai:updated');
  return (
    <section className="card min-h-0 flex-1 overflow-hidden p-4">
      <h2 className="label flex items-center gap-2">
        <Sparkles size={14} className="text-amber-400" aria-hidden /> Saran AI
        {data && (
          <span className="ml-auto font-normal tracking-normal normal-case">
            {new Date(data.generatedAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </h2>
      {!data && <p className="mt-3 text-sm text-neutral-500">Minta saran dari halaman /control.</p>}
      <ol className="mt-2 space-y-2">
        {data?.recommendations.map((r, i) => (
          <li key={i}>
            <p className="line-clamp-2 text-sm font-semibold">
              {i + 1}. {r.title}
              {r.durationMin && <span className="font-normal text-amber-300"> · {r.durationMin} mnt</span>}
            </p>
            <p className="line-clamp-2 text-xs text-neutral-400">{r.reason}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Todos() {
  const { data } = useResource('/todos', 'todos:updated');
  const { category, select, filter } = useCategoryFilter();
  const pending = data?.filter((t) => !t.isCompleted) || [];
  const shown = filter(pending);
  return (
    <section className="card flex min-h-0 flex-1 flex-col gap-2 p-4">
      <h2 className="label">Tugas prioritas ({pending.length})</h2>
      <CategoryFilter todos={pending} category={category} onSelect={select} />
      {shown.length === 0 && (
        <Empty data={data}>{pending.length ? 'Tidak ada tugas di kategori ini.' : 'Semua tugas beres.'}</Empty>
      )}
      <ul className="min-h-0 flex-1 overflow-y-auto [scrollbar-color:#404040_transparent] [scrollbar-width:thin]">
        {shown.map((todo) => (
          <li key={todo.id} className="flex items-center gap-3 border-b border-[#222] py-1.5 last:border-0">
            <span className={`h-8 w-1.5 shrink-0 rounded-full ${PRIORITY_COLOR[todo.priority]}`} />
            <div className="min-w-0">
              <p className="truncate text-base">{todo.title}</p>
              <p className="text-xs text-neutral-400">
                {PRIORITIES[todo.priority]} · {CATEGORIES[todo.category]}
                {todo.dueDate && ` · tenggat ${shortDate(todo.dueDate)}`}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Habits() {
  const { data, reload } = useResource('/habits', 'habits:updated');
  const { busy, error, run } = useAction();
  const toggle = (id) =>
    run(async () => {
      await api(`/habits/${id}/toggle`, { method: 'PATCH' });
      await reload();
    });

  return (
    <section className="card shrink-0 p-4">
      <h2 className="label">
        Habit harian {data && `(${data.filter((h) => h.isCompletedToday).length}/${data.length})`}
      </h2>
      {error && <p role="alert" className="text-xs text-amber-400">{error}</p>}
      {!data?.length && <Empty data={data}>Belum ada habit.</Empty>}
      <ul className="mt-1 max-h-44 overflow-y-auto [scrollbar-color:#404040_transparent] [scrollbar-width:thin]">
        {data?.map((habit) => (
          <li key={habit.id}>
            <button
              type="button"
              role="checkbox"
              aria-checked={habit.isCompletedToday}
              disabled={busy}
              onClick={() => toggle(habit.id)}
              className="flex w-full cursor-pointer items-center gap-3 rounded-md px-1 py-1.5 text-left hover:bg-[#1c1c1c] focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <span
                aria-hidden
                className={`flex size-5 shrink-0 items-center justify-center rounded border ${habit.isCompletedToday ? 'border-emerald-400 bg-emerald-400 text-black' : 'border-neutral-500'}`}
              >
                {habit.isCompletedToday && <Check size={14} strokeWidth={3} />}
              </span>
              <span className={`min-w-0 flex-1 truncate text-sm ${habit.isCompletedToday ? 'text-neutral-400 line-through' : ''}`}>
                {habit.title}
              </span>
              <span className="flex items-center gap-1 rounded-full border border-amber-400/40 px-2 text-xs text-amber-300 tabular-nums">
                <Flame size={12} aria-hidden /> {habit.streakCount}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Finance() {
  const { data: summary } = useResource('/finance/summary', 'finance:updated');
  const { data: rows } = useResource(`/transactions?limit=${MAX_TRANSACTIONS}`, 'finance:updated');
  return (
    <>
      <section className="card shrink-0 space-y-3 p-4">
        <div>
          <h2 className="label">Bisa dipakai</h2>
          <p className={`text-4xl font-bold tabular-nums ${summary?.spendable < 0 ? 'text-red-400' : 'text-emerald-300'}`}>
            {summary ? rupiah(summary.spendable) : '—'}
          </p>
          <dl className="mt-1 grid grid-cols-2 gap-x-4 text-xs tabular-nums">
            {summary?.accounts.map((a) => (
              <div key={a.id} className="flex justify-between gap-2">
                <dt className="truncate text-neutral-400">{a.name}</dt>
                <dd className={a.kind === 'SAVINGS' ? 'text-cyan-300' : ''}>{rupiah(a.balance)}</dd>
              </div>
            ))}
            {summary?.held > 0 && (
              <div className="flex justify-between gap-2">
                <dt className="text-neutral-400">Mengendap</dt>
                <dd className="text-neutral-400">{rupiah(summary.held)}</dd>
              </div>
            )}
            {summary?.reserved > 0 && (
              <div className="flex justify-between gap-2">
                <dt className="text-neutral-400">Disisihkan</dt>
                <dd className="text-cyan-300">{rupiah(summary.reserved)}</dd>
              </div>
            )}
          </dl>
        </div>
        {summary?.goals.slice(0, MAX_GOALS).map((g) => <GoalBar key={g.id} {...g} />)}
        {summary && Object.entries(summary.budgets).map(([period, b]) => <BudgetBar key={period} period={period} {...b} />)}
      </section>
      <section className="card min-h-0 flex-1 overflow-hidden p-4">
        <h2 className="label">Transaksi terakhir</h2>
        {!rows?.length && <Empty data={rows}>Belum ada transaksi.</Empty>}
        <ul className="mt-1">
          {rows?.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 border-b border-[#222] py-1.5 last:border-0">
              <div className="min-w-0">
                <p className="truncate text-sm">{t.note || t.category}</p>
                <p className="truncate text-xs text-neutral-400">{source(t)} · {t.category} · {shortDate(t.createdAt)}</p>
              </div>
              <TransactionAmount type={t.type} amount={t.amount} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export default function Display() {
  return (
    <main className="flex h-screen flex-col gap-3 overflow-hidden p-3">
      <TopBar />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)] gap-3">
        <div className="flex min-h-0 flex-col gap-3">
          <Timer />
          <Schedule />
          <Recommendations />
        </div>
        <div className="flex min-h-0 flex-col gap-3">
          <Todos />
          <Habits />
        </div>
        <div className="flex min-h-0 flex-col gap-3">
          <Finance />
        </div>
      </div>
      <DailyQuote />
    </main>
  );
}
