const router = require('express').Router();
const prisma = require('../lib/prisma');
const v = require('../lib/validate');
const { asyncHandler } = require('../lib/http');
const { broadcast } = require('../lib/sse');
const { ACCOUNT_NAMES, serialize, defaultAccount, summary, createWithFee } = require('../services/finance');

router.get('/transactions', asyncHandler(async (req, res) => {
  const take = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 200);
  const rows = await prisma.transaction.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take, include: ACCOUNT_NAMES });
  res.json(rows.map(serialize));
}));

async function transactionData({ type, amount, category, note, accountId, toAccountId, goalId }) {
  const data = {
    type: v.oneOf(type, 'type', ['INCOME', 'EXPENSE', 'TRANSFER']),
    amount: v.amount(amount),
    note: note ? v.text(note, 'note') : null,
    accountId: accountId ? v.id(accountId) : defaultAccount(await prisma.account.findMany({ orderBy: { id: 'asc' } })).id,
  };
  if (data.type !== 'TRANSFER') return { ...data, category: v.text(category, 'category', 50) };

  data.category = 'Pindah dana';
  data.toAccountId = v.id(toAccountId);
  if (data.toAccountId === data.accountId) v.fail('Akun asal dan tujuan harus berbeda');
  if (goalId) {
    const goal = await prisma.goal.findUnique({ where: { id: v.id(goalId) } });
    if (!goal || goal.accountId !== data.toAccountId) v.fail('Setoran target harus ke akun pengumpulnya');
    data.goalId = goal.id;
  }
  return data;
}

function occurredAt(value) {
  const at = v.date(value, 'occurredAt');
  if (at && at - Date.now() > 24 * 60 * 60 * 1000) v.fail('Waktu transaksi tidak boleh di masa depan');
  return at;
}

// Server hanya satu proses, jadi cukup antre per clientId di memori.
const inFlight = new Map();

function oneAtATime(key, task) {
  const next = (inFlight.get(key) || Promise.resolve()).catch(() => {}).then(task);
  inFlight.set(key, next);
  return next.finally(() => inFlight.get(key) === next && inFlight.delete(key));
}

// Kiriman ulang dari HP dengan clientId yang sama tidak disimpan dua kali.
async function save(body, clientId) {
  if (clientId) {
    const existing = await prisma.transaction.findUnique({ where: { clientId }, include: ACCOUNT_NAMES });
    if (existing) return { status: 200, row: existing };
  }
  const data = await transactionData(body);
  const fee = data.type === 'TRANSFER' && body.fee ? v.amount(body.fee, 'fee') : 0;
  if (clientId) data.clientId = clientId;
  if (body.occurredAt) data.createdAt = occurredAt(body.occurredAt);
  const [row] = await prisma.$transaction((db) => createWithFee(db, data, fee));
  broadcast('finance:updated');
  return { status: 201, row };
}

router.post('/transactions', asyncHandler(async (req, res) => {
  const clientId = req.body.clientId ? v.text(req.body.clientId, 'clientId', 64) : null;
  const run = () => save(req.body, clientId);
  const { status, row } = await (clientId ? oneAtATime(clientId, run) : run());
  res.status(status).json(serialize(row));
}));

router.delete('/transactions/:id', asyncHandler(async (req, res) => {
  await prisma.transaction.delete({ where: { id: v.id(req.params.id) } });
  broadcast('finance:updated');
  res.status(204).end();
}));

router.get('/finance/summary', asyncHandler(async (req, res) => {
  res.json(await summary());
}));

router.put('/budgets', asyncHandler(async (req, res) => {
  const period = v.oneOf(req.body.period, 'period', ['WEEKLY', 'MONTHLY']);
  const limitAmount = v.amount(req.body.limitAmount, 'limitAmount');
  const budget = await prisma.budget.upsert({
    where: { period },
    update: { limitAmount },
    create: { period, limitAmount },
  });
  broadcast('finance:updated');
  res.json({ ...budget, limitAmount: Number(budget.limitAmount) });
}));

function accountData(body) {
  const data = {};
  if (body.name !== undefined) data.name = v.text(body.name, 'name', 50);
  if (body.kind !== undefined) data.kind = v.oneOf(body.kind, 'kind', ['SPENDING', 'SAVINGS']);
  if (body.openingBalance !== undefined) data.openingBalance = v.balance(body.openingBalance, 'openingBalance');
  if (body.minimumBalance !== undefined) data.minimumBalance = v.balance(body.minimumBalance, 'minimumBalance');
  return data;
}

function goalData(body) {
  const data = {};
  if (body.name !== undefined) data.name = v.text(body.name, 'name', 50);
  if (body.targetAmount !== undefined) data.targetAmount = v.amount(body.targetAmount, 'targetAmount');
  if (body.accountId !== undefined) data.accountId = v.id(body.accountId);
  return data;
}

// Akun dan target punya bentuk CRUD yang sama; hasilnya dibaca lewat /finance/summary.
for (const [path, model, parse, required] of [
  ['/accounts', 'account', accountData, ['name']],
  ['/goals', 'goal', goalData, ['name', 'targetAmount', 'accountId']],
]) {
  const done = (res) => {
    broadcast('finance:updated');
    res.status(204).end();
  };
  router.post(path, asyncHandler(async (req, res) => {
    const missing = required.find((field) => req.body[field] === undefined);
    if (missing) v.fail(`${missing} wajib diisi`);
    const row = await prisma[model].create({ data: parse(req.body) });
    broadcast('finance:updated');
    res.status(201).json(row);
  }));
  router.patch(`${path}/:id`, asyncHandler(async (req, res) => {
    await prisma[model].update({ where: { id: v.id(req.params.id) }, data: parse(req.body) });
    done(res);
  }));
  router.delete(`${path}/:id`, asyncHandler(async (req, res) => {
    await prisma[model].delete({ where: { id: v.id(req.params.id) } });
    done(res);
  }));
}

module.exports = router;
