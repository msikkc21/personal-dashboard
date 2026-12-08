require('../src/lib/env');
const test = require('node:test');
const assert = require('node:assert/strict');
const habits = require('../src/services/habits');
const { periodStart } = require('../src/services/finance');
const { remaining, remainingMs, transition } = require('../src/services/pomodoro');
const ai = require('../src/services/ai');

const now = new Date('2026-12-09T10:00:00+07:00'); // Rabu
const at = (iso) => new Date(`${iso}+07:00`);

test('streak bertahan kalau kemarin dikerjakan', () => {
  const next = habits.rollover({ streakCount: 3, lastCompletedDate: at('2026-12-08T23:59:00') }, now);
  assert.deepEqual(next, { isCompletedToday: false, streakCount: 3 });
});

test('streak jadi 0 kalau terlewat satu hari penuh', () => {
  const next = habits.rollover({ streakCount: 3, lastCompletedDate: at('2026-12-07T23:59:00') }, now);
  assert.equal(next.streakCount, 0);
});

test('centang lalu batal mengembalikan streak', () => {
  const habit = { streakCount: 3, lastCompletedDate: at('2026-12-08T08:00:00') };
  const done = habits.toggle(habit, now);
  assert.equal(done.streakCount, 4);
  const undone = habits.toggle(done, now);
  assert.equal(undone.streakCount, 3);
  assert.equal(habits.rollover(undone, now).streakCount, 3);
});

test('periode budget: minggu mulai Senin, bulan mulai tanggal 1', () => {
  assert.deepEqual(periodStart('WEEKLY', now), at('2026-12-07T00:00:00'));
  assert.deepEqual(periodStart('WEEKLY', at('2026-12-13T23:00:00')), at('2026-12-07T00:00:00'));
  assert.deepEqual(periodStart('MONTHLY', now), at('2026-12-01T00:00:00'));
});

test('pomodoro: sisa waktu dihitung dari startedAt', () => {
  const idle = { status: 'IDLE', durationSec: 1500, remainingSec: 1500 };
  const running = { ...idle, ...transition(idle, 'START', undefined, now) };
  assert.equal(remaining(running, new Date(+now + 90_000)), 1410);
  assert.equal(remainingMs(running, new Date(+now + 90_400)), 1_409_600);
  const paused = { ...running, ...transition(running, 'PAUSE', undefined, new Date(+now + 90_000)) };
  assert.equal(paused.status, 'PAUSED');
  assert.equal(remaining(paused, new Date(+now + 999_000)), 1410);
});

test('pomodoro: habis berhenti di 0, START mengulang penuh', () => {
  const done = { status: 'IDLE', durationSec: 300, remainingSec: 0 };
  assert.equal(transition(done, 'START', undefined, now).remainingSec, 300);
  assert.throws(() => transition(done, 'SET_MODE', 'NGACO', now), { status: 400 });
});

test('output AI yang salah bentuk ditolak', () => {
  assert.throws(() => ai.readRecommendations({ recommendations: [] }), { status: 502 });
  assert.throws(() => ai.readTransactions({ transactions: [{ type: 'EXPENSE', amount: -1, category: 'x' }] }), { status: 502 });
  assert.throws(() => ai.readTransactions({ transactions: [] }), { status: 400 });
});
