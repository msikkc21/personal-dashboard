const router = require('express').Router();
const prisma = require('../lib/prisma');
const v = require('../lib/validate');
const { asyncHandler } = require('../lib/http');
const { broadcast } = require('../lib/sse');
const { serialize, summary } = require('../services/finance');

router.get('/transactions', asyncHandler(async (req, res) => {
  const take = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 200);
  const rows = await prisma.transaction.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take });
  res.json(rows.map(serialize));
}));

router.post('/transactions', asyncHandler(async (req, res) => {
  const { type, amount, category, note } = req.body;
  const row = await prisma.transaction.create({
    data: {
      type: v.oneOf(type, 'type', ['INCOME', 'EXPENSE']),
      amount: v.amount(amount),
      category: v.text(category, 'category', 50),
      note: note ? v.text(note, 'note') : null,
    },
  });
  broadcast('finance:updated');
  res.status(201).json(serialize(row));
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

module.exports = router;
