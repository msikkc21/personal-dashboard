const express = require('express');
const v = require('../lib/validate');
const { asyncHandler } = require('../lib/http');
const { broadcast } = require('../lib/sse');
const ai = require('../services/ai');
const { serialize } = require('../services/finance');
const schedule = require('../services/schedule');

module.exports = function aiRoutes(ask) {
  const router = express.Router();

  router.get('/latest', asyncHandler(async (req, res) => {
    res.json(await ai.latest());
  }));

  router.post('/recommend', asyncHandler(async (req, res) => {
    const { mood, forceRefresh } = req.body;
    const result = await ai.recommend(
      { mood: mood ? v.text(mood, 'mood', 100) : null, forceRefresh: forceRefresh === true },
      ask,
    );
    if (!result.cached) broadcast('ai:updated');
    res.json(result);
  }));

  router.post('/suggest-habits', asyncHandler(async (req, res) => {
    const { request } = req.body;
    res.json(await ai.suggestHabits(request ? v.text(request, 'request', 300) : null, ask));
  }));

  router.post('/suggest-schedule', asyncHandler(async (req, res) => {
    const { request, date, events, current } = req.body;
    const list = (value, field, max) => {
      if (value == null) return [];
      if (!Array.isArray(value) || value.length > max) v.fail(`${field} harus berupa daftar maksimal ${max} item`);
      return value.map((item) => (typeof item === 'object' && item ? item : v.fail(`${field} tidak valid`)));
    };
    res.json(await ai.suggestSchedule({
      request: request ? v.text(request, 'request', 500) : null,
      date: date ? schedule.day(date) : null,
      events: list(events, 'events', 10),
      current: current == null ? null : list(current, 'current', schedule.MAX_BLOCKS).map((b) => ({ ...schedule.block(b), fixed: b.fixed === true })),
    }, ask));
  }));

  router.post('/parse-expense', asyncHandler(async (req, res) => {
    const preview = req.body.preview === true;
    const rows = await ai.parseExpense(v.text(req.body.text, 'text', 500), ask, { preview });
    if (preview) return res.json(rows);
    broadcast('finance:updated');
    res.status(201).json(rows.map(serialize));
  }));

  return router;
};
