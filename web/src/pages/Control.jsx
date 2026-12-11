import { CalendarClock, ListTodo, Monitor, PiggyBank, ReceiptText, Timer } from 'lucide-react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AboutPanel from '../components/AboutPanel.jsx';
import AccountsPanel from '../components/AccountsPanel.jsx';
import AiPanel from '../components/AiPanel.jsx';
import BudgetPanel from '../components/BudgetPanel.jsx';
import GoalPanel from '../components/GoalPanel.jsx';
import HabitPanel from '../components/HabitPanel.jsx';
import HistoryPanel from '../components/HistoryPanel.jsx';
import MoneyStats from '../components/MoneyStats.jsx';
import PomodoroPanel from '../components/PomodoroPanel.jsx';
import ScheduleAi from '../components/ScheduleAi.jsx';
import SchedulePanel from '../components/SchedulePanel.jsx';
import RecordPanel from '../components/RecordPanel.jsx';
import TodoPanel from '../components/TodoPanel.jsx';
import { useConnected } from '../lib/live.js';

const TWO_COLUMNS = 'grid grid-cols-1 items-start gap-4 lg:grid-cols-2';

const PAGES = [
  {
    path: 'fokus',
    label: 'Fokus',
    Icon: Timer,
    content: (
      <div className={TWO_COLUMNS}>
        <PomodoroPanel />
        <AiPanel />
      </div>
    ),
  },
  {
    path: 'tugas',
    label: 'Tugas',
    Icon: ListTodo,
    content: (
      <div className={TWO_COLUMNS}>
        <TodoPanel />
        <HabitPanel />
      </div>
    ),
  },
  {
    path: 'jadwal',
    label: 'Jadwal',
    Icon: CalendarClock,
    content: (
      <div className={TWO_COLUMNS}>
        <div className="min-w-0 space-y-4">
          <SchedulePanel />
          <AboutPanel />
        </div>
        <ScheduleAi />
      </div>
    ),
  },
  {
    path: 'transaksi',
    label: 'Transaksi',
    Icon: ReceiptText,
    content: (
      <div className="space-y-4">
        <MoneyStats />
        <div className={TWO_COLUMNS}>
          <RecordPanel />
          <HistoryPanel />
        </div>
      </div>
    ),
  },
  {
    path: 'dana',
    label: 'Dana',
    Icon: PiggyBank,
    content: (
      <div className="space-y-4">
        <MoneyStats />
        <div className={TWO_COLUMNS}>
          <AccountsPanel />
          <div className="min-w-0 space-y-4">
            <GoalPanel />
            <BudgetPanel />
          </div>
        </div>
      </div>
    ),
  },
];

const linkClass = ({ isActive }) =>
  `flex flex-1 flex-col items-center gap-1 rounded-lg px-3 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-cyan-400 md:flex-none md:flex-row md:gap-3 md:text-sm ${
    isActive ? 'bg-cyan-400/10 text-cyan-300' : 'text-neutral-400 hover:bg-[#1a1a1a] hover:text-neutral-100'
  }`;

function Status() {
  const connected = useConnected();
  return <span className={`text-sm ${connected ? 'text-emerald-400' : 'text-amber-400'}`}>● {connected ? 'Live' : 'Terputus'}</span>;
}

export default function Control() {
  const { pathname } = useLocation();
  const title = PAGES.find((p) => pathname.startsWith(`/control/${p.path}`))?.label;

  return (
    <div className="min-h-screen md:pl-56">
      <aside className="fixed inset-x-0 bottom-0 z-10 border-t border-[#262626] bg-[#0a0a0a] md:inset-y-0 md:right-auto md:flex md:w-56 md:flex-col md:border-t-0 md:border-r md:p-3">
        <p className="hidden px-3 py-2 text-base font-bold md:block">Control Deck</p>
        <nav aria-label="Menu" className="flex gap-1 p-1 md:mt-2 md:flex-col md:p-0">
          {PAGES.map(({ path, label, Icon }) => (
            <NavLink key={path} to={`/control/${path}`} className={linkClass}>
              <Icon size={18} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto hidden space-y-2 px-3 py-2 md:block">
          <Link to="/display" className="flex items-center gap-3 text-sm text-neutral-400 hover:text-neutral-100">
            <Monitor size={18} aria-hidden /> Buka display
          </Link>
          <Status />
        </div>
      </aside>

      <main className="mx-auto max-w-6xl p-3 pb-24 sm:p-5 md:pb-5">
        <header className="mb-4 flex items-center justify-between">
          <h1 className="text-xl font-bold">{title}</h1>
          <div className="flex items-center gap-3 md:hidden">
            <Status />
            <Link to="/display" aria-label="Buka display" className="text-neutral-400">
              <Monitor size={20} aria-hidden />
            </Link>
          </div>
        </header>
        <Routes>
          {PAGES.map((page) => <Route key={page.path} path={page.path} element={page.content} />)}
          <Route path="*" element={<Navigate to="/control/fokus" replace />} />
        </Routes>
      </main>
    </div>
  );
}
