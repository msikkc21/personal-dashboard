require('./lib/env');
const cron = require('node-cron');
const { createApp } = require('./app');
const { broadcast } = require('./lib/sse');
const { rolloverAll } = require('./services/habits');
const pomodoro = require('./services/pomodoro');
const { startMonitor } = require('./services/system');

const token = process.env.APP_TOKEN || '';
if (token.length < 16) {
  console.error('APP_TOKEN di backend/.env wajib diisi, minimal 16 karakter.');
  process.exit(1);
}

const host = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT) || 4000;

const dailyRollover = () =>
  rolloverAll()
    .then((count) => count && broadcast('habits:updated'))
    .catch((err) => console.error('Rollover habit gagal:', err.message));

cron.schedule('0 0 * * *', dailyRollover, { timezone: 'Asia/Jakarta' });
dailyRollover();
pomodoro.resume().catch((err) => console.error('Pomodoro gagal dimuat:', err.message));
startMonitor();

createApp({ token }).listen(port, host, () => console.log(`API di http://${host}:${port}`));
