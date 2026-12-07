require('../src/lib/env');
const test = require('node:test');
const assert = require('node:assert/strict');
const { execSync } = require('node:child_process');

const url = process.env.TEST_DATABASE_URL || '';
// Test menghapus isi tabel, jadi hanya mau jalan di database berakhiran _test.
const usable = /\/\w+_test(\?|$)/.test(url) && !url.includes('USER:PASSWORD');

test('API', { skip: usable ? false : 'TEST_DATABASE_URL belum diisi' }, async (t) => {
  process.env.DATABASE_URL = url;
  execSync('npx prisma migrate deploy', { stdio: 'ignore' });
  const prisma = require('../src/lib/prisma');
  const { createApp } = require('../src/app');
  for (const model of ['todo', 'habit', 'transaction', 'budget', 'aiInsight', 'pomodoroSession']) {
    await prisma[model].deleteMany();
  }

  let calls = 0;
  const ask = async (system) => {
    calls += 1;
    return system.includes('recommendations')
      ? { recommendations: [1, 2, 3].map((n) => ({ title: `Aksi ${n}`, reason: 'karena', durationMin: 25 })) }
      : { transactions: [{ type: 'EXPENSE', amount: 18000, category: 'Minuman', note: 'Es kopi' }] };
  };
  const server = createApp({ token: 'token-untuk-test-123', ask, webDist: '/tidak-ada' }).listen(0);
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (method, path, body, token = 'token-untuk-test-123') => {
    const res = await fetch(base + path, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  };
  t.after(async () => {
    server.close();
    await prisma.$disconnect();
  });

  await t.test('tanpa token ditolak', async () => {
    assert.equal((await call('GET', '/todos', undefined, 'salah')).status, 401);
  });

  await t.test('todos: CRUD, urutan prioritas, validasi', async () => {
    await call('POST', '/todos', { title: 'rendah', priority: 'LOW' });
    const high = (await call('POST', '/todos', { title: 'tinggi', priority: 'HIGH' })).body;
    assert.deepEqual((await call('GET', '/todos')).body.map((x) => x.title), ['tinggi', 'rendah']);
    assert.equal((await call('PATCH', `/todos/${high.id}`, { isCompleted: true })).body.isCompleted, true);
    assert.equal((await call('POST', '/todos', { title: '  ' })).status, 400);
    assert.equal((await call('DELETE', `/todos/${high.id}`)).status, 204);
    assert.equal((await call('DELETE', `/todos/${high.id}`)).status, 404);
  });

  await t.test('habits: toggle menaikkan streak', async () => {
    const habit = (await call('POST', '/habits', { title: 'baca' })).body;
    assert.equal((await call('PATCH', `/habits/${habit.id}/toggle`)).body.streakCount, 1);
    assert.equal((await call('GET', '/habits')).body[0].isCompletedToday, true);
  });

  await t.test('finance: saldo dan budget', async () => {
    await call('POST', '/transactions', { type: 'INCOME', amount: 100000, category: 'Gaji' });
    await call('POST', '/transactions', { type: 'EXPENSE', amount: 25000.5, category: 'Makan' });
    await call('PUT', '/budgets', { period: 'WEEKLY', limitAmount: 50000 });
    const { body } = await call('GET', '/finance/summary');
    assert.equal(body.balance, 74999.5);
    assert.deepEqual(body.budgets.WEEKLY, { limit: 50000, spent: 25000.5 });
  });

  await t.test('pomodoro: start dan pause', async () => {
    assert.equal((await call('POST', '/pomodoro/action', { action: 'START' })).body.status, 'RUNNING');
    assert.equal((await call('POST', '/pomodoro/action', { action: 'PAUSE' })).body.status, 'PAUSED');
  });

  await t.test('ai: cache dipakai kecuali forceRefresh', async () => {
    await call('POST', '/ai/recommend', {});
    assert.equal((await call('POST', '/ai/recommend', {})).body.cached, true);
    assert.equal(calls, 1);
    await call('POST', '/ai/recommend', { forceRefresh: true });
    assert.equal(calls, 2);
    assert.equal((await call('POST', '/ai/parse-expense', { text: 'es kopi 18rb' })).body[0].amount, 18000);
  });

  await t.test('system health', async () => {
    const { body } = await call('GET', '/system/health');
    assert.equal(body.database, 'up');
  });
});
