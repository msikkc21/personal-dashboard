const prisma = require('../lib/prisma');
const { broadcast } = require('../lib/sse');
const { fail } = require('../lib/validate');

const PRESETS = { FOCUS: 25 * 60, SHORT_BREAK: 5 * 60, LONG_BREAK: 15 * 60 };

function remaining(session, now = new Date()) {
  if (session.status !== 'RUNNING') return session.remainingSec;
  const elapsed = Math.floor((now - session.startedAt) / 1000);
  return Math.max(session.remainingSec - elapsed, 0);
}

// Sisa waktu presisi, supaya semua layar berganti angka di saat yang sama.
function remainingMs(session, now = new Date()) {
  if (session.status !== 'RUNNING') return session.remainingSec * 1000;
  return Math.max(session.remainingSec * 1000 - (now - session.startedAt), 0);
}

// Perubahan state untuk satu aksi; murni supaya mudah dites.
function transition(session, action, mode, now = new Date()) {
  const left = remaining(session, now);
  const full = session.durationSec;
  switch (action) {
    case 'START':
      if (session.status === 'RUNNING' && left > 0) return {};
      return { status: 'RUNNING', startedAt: now, remainingSec: left > 0 ? left : full };
    case 'PAUSE':
      if (session.status !== 'RUNNING') return {};
      return { status: left > 0 ? 'PAUSED' : 'IDLE', startedAt: null, remainingSec: left };
    case 'RESET':
      return { status: 'IDLE', startedAt: null, remainingSec: full };
    case 'SET_MODE':
      if (!PRESETS[mode]) fail('mode tidak valid');
      return { mode, status: 'IDLE', startedAt: null, durationSec: PRESETS[mode], remainingSec: PRESETS[mode] };
    case 'SET_TODO':
      return {};
    default:
      return fail('action harus START, PAUSE, RESET, SET_MODE, atau SET_TODO');
  }
}

let finishTimer;

function scheduleFinish(session) {
  clearTimeout(finishTimer);
  if (session.status !== 'RUNNING') return;
  finishTimer = setTimeout(() => getSession().catch(console.error), remaining(session) * 1000 + 200);
  finishTimer.unref();
}

// Baca state; sesi yang sudah habis ditutup di sini.
async function getSession() {
  const session = await prisma.pomodoroSession.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, durationSec: PRESETS.FOCUS, remainingSec: PRESETS.FOCUS },
  });
  if (session.status === 'RUNNING' && remaining(session) === 0) {
    const done = await prisma.pomodoroSession.update({
      where: { id: 1 },
      data: { status: 'IDLE', startedAt: null, remainingSec: 0 },
    });
    broadcast('pomodoro:updated');
    return done;
  }
  return session;
}

async function view(session) {
  const activeTodo = session.activeTodoId
    ? await prisma.todo.findUnique({ where: { id: session.activeTodoId }, select: { id: true, title: true } })
    : null;
  return { ...session, remainingSec: remaining(session), remainingMs: remainingMs(session), activeTodo };
}

async function act(action, { mode, activeTodoId }) {
  const session = await getSession();
  const data = transition(session, action, mode);
  if (activeTodoId !== undefined) data.activeTodoId = activeTodoId;
  const next = await prisma.pomodoroSession.update({ where: { id: 1 }, data });
  scheduleFinish(next);
  broadcast('pomodoro:updated');
  return view(next);
}

async function resume() {
  scheduleFinish(await getSession());
}

module.exports = { PRESETS, remaining, remainingMs, transition, getSession, view, act, resume };
