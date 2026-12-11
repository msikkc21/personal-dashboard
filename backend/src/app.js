const fs = require('fs');
const path = require('path');
const cors = require('cors');
const express = require('express');
const { requireToken } = require('./lib/auth');
const { asyncHandler, errorHandler } = require('./lib/http');
const { sseHandler } = require('./lib/sse');
const { getSnapshot } = require('./services/system');

function createApp({ token, ask, webDist = path.join(__dirname, '../../web/dist') }) {
  const app = express();
  app.disable('x-powered-by');

  const api = express.Router();
  api.use(requireToken(token));
  api.use(express.json({ limit: '20kb' }));
  api.use((req, res, next) => {
    req.body ||= {};
    next();
  });
  api.get('/auth/check', (req, res) => res.json({ ok: true }));
  api.get('/events', sseHandler);
  api.get('/system/health', asyncHandler(async (req, res) => res.json(await getSnapshot())));
  api.use('/todos', require('./routes/todos'));
  api.use('/habits', require('./routes/habits'));
  api.use('/pomodoro', require('./routes/pomodoro'));
  api.use('/ai', require('./routes/ai')(ask));
  api.use(require('./routes/finance'));
  api.use(require('./routes/schedule'));
  api.use((req, res) => res.status(404).json({ error: 'Endpoint tidak ada' }));

  app.use('/api', cors(), api);

  if (fs.existsSync(webDist)) {
    app.use(express.static(webDist));
    app.get('*', (req, res) => res.sendFile(path.join(webDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
