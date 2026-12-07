const router = require('express').Router();
const prisma = require('../lib/prisma');
const v = require('../lib/validate');
const { asyncHandler, HttpError } = require('../lib/http');
const { broadcast } = require('../lib/sse');
const { toggle, rolloverAll } = require('../services/habits');

router.get('/', asyncHandler(async (req, res) => {
  await rolloverAll();
  res.json(await prisma.habit.findMany({ orderBy: { id: 'asc' } }));
}));

router.post('/', asyncHandler(async (req, res) => {
  const habit = await prisma.habit.create({ data: { title: v.text(req.body.title, 'title') } });
  broadcast('habits:updated');
  res.status(201).json(habit);
}));

router.patch('/:id/toggle', asyncHandler(async (req, res) => {
  const where = { id: v.id(req.params.id) };
  const habit = await prisma.habit.findUnique({ where });
  if (!habit) throw new HttpError(404, 'Data tidak ditemukan');
  const updated = await prisma.habit.update({ where, data: toggle(habit) });
  broadcast('habits:updated');
  res.json(updated);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  await prisma.habit.delete({ where: { id: v.id(req.params.id) } });
  broadcast('habits:updated');
  res.status(204).end();
}));

module.exports = router;
