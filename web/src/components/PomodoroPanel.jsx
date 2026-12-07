import { Pause, Play, RotateCcw } from 'lucide-react';
import { api } from '../lib/api.js';
import { MODES, STATUSES, clock } from '../lib/format.js';
import { useAction, usePomodoro, useResource } from '../lib/live.js';
import Panel from './Panel.jsx';

export default function PomodoroPanel() {
  const { session, remaining, error: loadError } = usePomodoro();
  const { data: todos } = useResource('/todos', 'todos:updated');
  const { busy, error, run } = useAction();
  const act = (action, extra) => run(() => api('/pomodoro/action', { method: 'POST', body: { action, ...extra } }));
  const running = session?.status === 'RUNNING';

  return (
    <Panel title={`Pomodoro${session ? ` · ${STATUSES[session.status]}` : ''}`} error={error || loadError}>
      <p role="timer" className="text-center text-6xl font-bold text-cyan-300 tabular-nums">
        {session ? clock(remaining) : '--:--'}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {Object.entries(MODES).map(([mode, label]) => (
          <button
            key={mode}
            className={`btn ${session?.mode === mode ? 'border-cyan-400 text-cyan-300' : ''}`}
            aria-pressed={session?.mode === mode}
            disabled={busy}
            onClick={() => act('SET_MODE', { mode })}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn btn-primary" disabled={busy || !session} onClick={() => act(running ? 'PAUSE' : 'START')}>
          {running ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
          {running ? 'Jeda' : 'Mulai'}
        </button>
        <button className="btn" disabled={busy || !session} onClick={() => act('RESET')}>
          <RotateCcw size={16} aria-hidden /> Reset
        </button>
      </div>
      <select
        className="input"
        aria-label="Tugas aktif"
        value={session?.activeTodo?.id || ''}
        onChange={(e) => act('SET_TODO', { activeTodoId: e.target.value ? Number(e.target.value) : null })}
      >
        <option value="">Tanpa tugas</option>
        {todos
          ?.filter((t) => !t.isCompleted || t.id === session?.activeTodo?.id)
          .map((t) => (
            <option key={t.id} value={t.id}>{t.title}</option>
          ))}
      </select>
    </Panel>
  );
}
