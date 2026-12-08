const prisma = require('../lib/prisma');
const { HttpError } = require('../lib/http');
const { startOfDay } = require('./habits');

const ACCOUNT_NAMES = { account: { select: { name: true } }, toAccount: { select: { name: true } } };

function periodStart(period, now = new Date()) {
  const today = startOfDay(now);
  if (period === 'MONTHLY') return new Date(today.getFullYear(), today.getMonth(), 1);
  return startOfDay(today, -((today.getDay() + 6) % 7)); // Senin
}

const serialize = ({ account, toAccount, ...row }) => ({
  ...row,
  amount: Number(row.amount),
  accountName: account?.name,
  toAccountName: toAccount?.name || null,
});

// Simpan satu transaksi; biaya admin jadi pengeluaran dari akun asal dan ikut terhapus bersama pindahannya.
// Mengembalikan baris yang dibuat (pindahan, lalu biayanya kalau ada).
async function createWithFee(db, data, fee) {
  const rows = [await db.transaction.create({ data, include: ACCOUNT_NAMES })];
  if (fee) {
    rows.push(
      await db.transaction.create({
        data: { type: 'EXPENSE', amount: fee, category: 'Biaya admin', accountId: data.accountId, feeOfId: rows[0].id, createdAt: rows[0].createdAt },
        include: ACCOUNT_NAMES,
      }),
    );
  }
  return rows;
}

// Akun operasional pertama (BRI pada data bawaan).
function defaultAccount(accounts) {
  const account = accounts.find((a) => a.kind === 'SPENDING') || accounts[0];
  if (!account) throw new HttpError(400, 'Buat akun sumber dana dulu');
  return account;
}

const cents = (value) => Math.round(Number(value || 0) * 100);

// Hitungan dalam sen supaya tidak ada galat pecahan.
function balances(accounts, goals, transfers, flows, received, deposits) {
  const sum = (rows, match) => rows.filter(match).reduce((total, r) => total + cents(r._sum.amount), 0);

  const list = accounts.map((a) => ({
    id: a.id,
    name: a.name,
    kind: a.kind,
    openingBalance: Number(a.openingBalance),
    minimumBalance: Number(a.minimumBalance),
    balance:
      cents(a.openingBalance) +
      sum(flows, (f) => f.accountId === a.id && f.type === 'INCOME') -
      sum(flows, (f) => f.accountId === a.id && f.type !== 'INCOME') +
      sum(received, (r) => r.toAccountId === a.id),
  }));

  const goalList = goals.map((g) => ({
    id: g.id,
    name: g.name,
    accountId: g.accountId,
    targetAmount: Number(g.targetAmount),
    saved: sum(deposits, (d) => d.goalId === g.id),
  }));

  // Saldo mengendap tidak bisa dipakai (maksimal sebesar saldo yang ada).
  const heldOf = (a) => Math.max(Math.min(cents(a.minimumBalance), a.balance), 0);
  const held = list.filter((a) => a.kind === 'SPENDING').reduce((total, a) => total + heldOf(a), 0);

  // Uang target yang masih ada di akun pengumpul (belum dipindah ke tabungan).
  const savingsIds = new Set(list.filter((a) => a.kind === 'SAVINGS').map((a) => a.id));
  let reserved = 0;
  for (const account of list.filter((a) => a.kind === 'SPENDING')) {
    const own = goals.filter((g) => g.accountId === account.id);
    if (!own.length) continue;
    const since = Math.min(...own.map((g) => +g.createdAt));
    const saved = goalList.filter((g) => g.accountId === account.id).reduce((total, g) => total + g.saved, 0);
    const movedOut = transfers
      .filter((t) => t.accountId === account.id && savingsIds.has(t.toAccountId) && !t.goalId && +t.createdAt >= since)
      .reduce((total, t) => total + cents(t.amount), 0);
    reserved += Math.max(Math.min(saved - movedOut, account.balance - heldOf(account)), 0);
  }

  const total = (kind) => list.filter((a) => a.kind === kind).reduce((sumKind, a) => sumKind + a.balance, 0);
  return {
    spendable: (total('SPENDING') - held - reserved) / 100,
    held: held / 100,
    savings: total('SAVINGS') / 100,
    reserved: reserved / 100,
    accounts: list.map((a) => ({ ...a, balance: a.balance / 100 })),
    goals: goalList.map((g) => ({ ...g, saved: g.saved / 100 })),
  };
}

async function summary(now = new Date()) {
  const [accounts, goals, transfers, flows, received, deposits, limits] = await prisma.$transaction([
    prisma.account.findMany({ orderBy: { id: 'asc' } }),
    prisma.goal.findMany({ orderBy: { id: 'asc' } }),
    prisma.transaction.findMany({ where: { type: 'TRANSFER' } }),
    prisma.transaction.groupBy({ by: ['accountId', 'type'], _sum: { amount: true } }),
    prisma.transaction.groupBy({ by: ['toAccountId'], where: { type: 'TRANSFER' }, _sum: { amount: true } }),
    prisma.transaction.groupBy({ by: ['goalId'], where: { goalId: { not: null } }, _sum: { amount: true } }),
    prisma.budget.findMany(),
  ]);

  const budgets = {};
  for (const period of ['WEEKLY', 'MONTHLY']) {
    const spent = await prisma.transaction.aggregate({
      where: { type: 'EXPENSE', createdAt: { gte: periodStart(period, now) } },
      _sum: { amount: true },
    });
    const budget = limits.find((b) => b.period === period);
    budgets[period] = { limit: budget ? Number(budget.limitAmount) : null, spent: Number(spent._sum.amount || 0) };
  }

  return { ...balances(accounts, goals, transfers, flows, received, deposits), budgets };
}

module.exports = { createWithFee, ACCOUNT_NAMES, periodStart, serialize, defaultAccount, summary };
