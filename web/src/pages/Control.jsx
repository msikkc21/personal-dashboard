import { Link } from 'react-router-dom';
import AccountsPanel from '../components/AccountsPanel.jsx';
import AiPanel from '../components/AiPanel.jsx';
import FinancePanel from '../components/FinancePanel.jsx';
import HabitPanel from '../components/HabitPanel.jsx';
import PomodoroPanel from '../components/PomodoroPanel.jsx';
import TodoPanel from '../components/TodoPanel.jsx';
import { useConnected } from '../lib/live.js';

export default function Control() {
  const connected = useConnected();
  return (
    <main className="mx-auto max-w-7xl p-3 sm:p-4">
      <header className="mb-3 flex items-center justify-between">
        <h1 className="text-xl font-bold">Control Deck</h1>
        <div className="flex items-center gap-4 text-sm">
          <span className={connected ? 'text-emerald-400' : 'text-amber-400'}>{connected ? '● Live' : '● Terputus'}</span>
          <Link to="/display" className="text-cyan-300 underline">Buka display</Link>
        </div>
      </header>
      <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
        <div className="min-w-0 space-y-3">
          <PomodoroPanel />
          <AiPanel />
        </div>
        <div className="min-w-0 space-y-3">
          <TodoPanel />
          <HabitPanel />
        </div>
        <div className="min-w-0 space-y-3">
          <FinancePanel />
          <AccountsPanel />
        </div>
      </div>
    </main>
  );
}
