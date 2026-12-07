const prisma = require('../lib/prisma');

function startOfDay(date, offsetDays = 0) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return d;
}

// Status habit yang benar pada waktu `now`.
function rollover(habit, now = new Date()) {
  const last = habit.lastCompletedDate;
  const isCompletedToday = !!last && last >= startOfDay(now);
  const streakAlive = !!last && last >= startOfDay(now, -1);
  return { isCompletedToday, streakCount: streakAlive ? habit.streakCount : 0 };
}

function toggle(habit, now = new Date()) {
  const current = { ...habit, ...rollover(habit, now) };
  if (!current.isCompletedToday) {
    return { isCompletedToday: true, streakCount: current.streakCount + 1, lastCompletedDate: now };
  }
  const streakCount = Math.max(current.streakCount - 1, 0);
  return { isCompletedToday: false, streakCount, lastCompletedDate: streakCount ? startOfDay(now, -1) : null };
}

async function rolloverAll(now = new Date()) {
  const habits = await prisma.habit.findMany();
  const stale = habits.flatMap((habit) => {
    const next = rollover(habit, now);
    const same = next.isCompletedToday === habit.isCompletedToday && next.streakCount === habit.streakCount;
    return same ? [] : [prisma.habit.update({ where: { id: habit.id }, data: next })];
  });
  await Promise.all(stale);
  return stale.length;
}

module.exports = { startOfDay, rollover, toggle, rolloverAll };
