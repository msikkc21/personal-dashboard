const router = require('express').Router();
const v = require('../lib/validate');
const { asyncHandler } = require('../lib/http');
const pomodoro = require('../services/pomodoro');

router.get('/', asyncHandler(async (req, res) => {
  res.json(await pomodoro.view(await pomodoro.getSession()));
}));

router.post('/action', asyncHandler(async (req, res) => {
  const { action, mode, activeTodoId } = req.body;
  const todoId = activeTodoId === undefined || activeTodoId === null ? activeTodoId : v.id(activeTodoId);
  res.json(await pomodoro.act(action, { mode, activeTodoId: todoId }));
}));

module.exports = router;
