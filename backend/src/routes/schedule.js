const router = require('express').Router();
const v = require('../lib/validate');
const { asyncHandler } = require('../lib/http');
const { broadcast } = require('../lib/sse');
const schedule = require('../services/schedule');

const changed = () => broadcast('schedule:updated');

router.get('/schedule', asyncHandler(async (req, res) => {
  await schedule.cleanup();
  res.json(await schedule.effective(req.query.date ? schedule.day(req.query.date) : null));
}));

router.post('/schedule', asyncHandler(async (req, res) => {
  const created = await schedule.addRoutine(req.body);
  changed();
  res.status(201).json(created);
}));

router.patch('/schedule/:id', asyncHandler(async (req, res) => {
  const updated = await schedule.updateRoutine(v.id(req.params.id), req.body);
  changed();
  res.json(updated);
}));

router.delete('/schedule/:id', asyncHandler(async (req, res) => {
  await schedule.removeRoutine(v.id(req.params.id));
  changed();
  res.status(204).end();
}));

router.put('/schedule/day/:date', asyncHandler(async (req, res) => {
  const saved = await schedule.saveDay(schedule.day(req.params.date), req.body.blocks);
  changed();
  res.json(saved);
}));

router.delete('/schedule/day/:date', asyncHandler(async (req, res) => {
  await schedule.removeDay(schedule.day(req.params.date));
  changed();
  res.status(204).end();
}));

router.get('/settings/about', asyncHandler(async (req, res) => res.json(await schedule.getAbout())));

router.put('/settings/about', asyncHandler(async (req, res) => res.json(await schedule.setAbout(req.body.value))));

module.exports = router;
