const express = require('express');
const v = require('../lib/validate');
const { asyncHandler } = require('../lib/http');
const { broadcast } = require('../lib/sse');
const ai = require('../services/ai');
const { serialize } = require('../services/finance');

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

  router.post('/parse-expense', asyncHandler(async (req, res) => {
    const preview = req.body.preview === true;
    const rows = await ai.parseExpense(v.text(req.body.text, 'text', 500), ask, { preview });
    if (preview) return res.json(rows);
    broadcast('finance:updated');
    res.status(201).json(rows.map(serialize));
  }));

  return router;
};
