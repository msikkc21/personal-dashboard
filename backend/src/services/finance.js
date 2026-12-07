const prisma = require('../lib/prisma');
const { startOfDay } = require('./habits');

function periodStart(period, now = new Date()) {
  const today = startOfDay(now);
  if (period === 'MONTHLY') return new Date(today.getFullYear(), today.getMonth(), 1);
  return startOfDay(today, -((today.getDay() + 6) % 7)); // Senin
}

const serialize = (t) => ({ ...t, amount: Number(t.amount) });

async function summary(now = new Date()) {
  const totals = await prisma.transaction.groupBy({ by: ['type'], _sum: { amount: true } });
  const total = (type) => Number(totals.find((t) => t.type === type)?._sum.amount || 0);
  const limits = await prisma.budget.findMany();

  const budgets = {};
  for (const period of ['WEEKLY', 'MONTHLY']) {
    const spent = await prisma.transaction.aggregate({
      where: { type: 'EXPENSE', createdAt: { gte: periodStart(period, now) } },
      _sum: { amount: true },
    });
    const budget = limits.find((b) => b.period === period);
    budgets[period] = { limit: budget ? Number(budget.limitAmount) : null, spent: Number(spent._sum.amount || 0) };
  }

  const totalIncome = total('INCOME');
  const totalExpense = total('EXPENSE');
  return { totalIncome, totalExpense, balance: Math.round((totalIncome - totalExpense) * 100) / 100, budgets };
}

module.exports = { periodStart, serialize, summary };
