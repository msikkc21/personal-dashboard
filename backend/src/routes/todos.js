const router = require('express').Router();
const prisma = require('../lib/prisma');
const v = require('../lib/validate');
const { asyncHandler } = require('../lib/http');
const { broadcast } = require('../lib/sse');

const CATEGORIES = ['THESIS', 'DEV', 'PERSONAL', 'OTHER'];
const PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'];

function todoData(body) {
  const data = {};
  if (body.title !== undefined) data.title = v.text(body.title, 'title');
  if (body.category !== undefined) data.category = v.oneOf(body.category, 'category', CATEGORIES);
  if (body.priority !== undefined) data.priority = v.oneOf(body.priority, 'priority', PRIORITIES);
  if (body.dueDate !== undefined) data.dueDate = v.date(body.dueDate, 'dueDate');
  if (body.isCompleted !== undefined) data.isCompleted = v.oneOf(body.isCompleted, 'isCompleted', [true, false]);
  return data;
}

const changed = () => {
  broadcast('todos:updated');
  broadcast('pomodoro:updated'); // judul tugas aktif ikut berubah
};

router.get('/', asyncHandler(async (req, res) => {
  // Enum MySQL diurutkan sesuai urutan deklarasi: HIGH dulu.
  res.json(await prisma.todo.findMany({
    orderBy: [{ isCompleted: 'asc' }, { priority: 'asc' }, { dueDate: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
  }));
}));

router.post('/', asyncHandler(async (req, res) => {
  const data = todoData(req.body);
  data.title ||= v.text(undefined, 'title');
  const todo = await prisma.todo.create({ data });
  changed();
  res.status(201).json(todo);
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const todo = await prisma.todo.update({ where: { id: v.id(req.params.id) }, data: todoData(req.body) });
  changed();
  res.json(todo);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  await prisma.todo.delete({ where: { id: v.id(req.params.id) } });
  changed();
  res.status(204).end();
}));

module.exports = router;
