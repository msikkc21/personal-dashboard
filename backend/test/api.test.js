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
  for (const model of ['todo', 'habit', 'transaction', 'goal', 'budget', 'aiInsight', 'pomodoroSession']) {
    await prisma[model].deleteMany();
  }
  await prisma.account.deleteMany({ where: { name: { notIn: ['BRI', 'BCA Syariah', 'DANA'] } } });
  await prisma.account.updateMany({ data: { openingBalance: 0, minimumBalance: 0 } });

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

  await t.test('finance: sumber dana, pindah dana, target, budget', async () => {
    const summary = async () => (await call('GET', '/finance/summary')).body;
    const [bri, bca, dana] = (await summary()).accounts;
    assert.deepEqual([bri.name, bca.name, dana.name], ['BRI', 'BCA Syariah', 'DANA']);
    await call('PATCH', `/accounts/${bri.id}`, { openingBalance: 500000 });
    await call('PATCH', `/accounts/${bca.id}`, { openingBalance: 2000000 });
    await call('POST', '/goals', { name: 'Sepeda', targetAmount: 900000, accountId: dana.id });
    const goal = (await summary()).goals[0];

    await call('POST', '/transactions', { type: 'INCOME', amount: 100000, category: 'Gaji' }); // default BRI
    await call('POST', '/transactions', { type: 'EXPENSE', amount: 25000.5, category: 'Makan', accountId: bri.id });
    await call('POST', '/transactions', { type: 'TRANSFER', amount: 150000, accountId: bri.id, toAccountId: dana.id, goalId: goal.id });
    await call('PUT', '/budgets', { period: 'WEEKLY', limitAmount: 50000 });

    let s = await summary();
    assert.deepEqual(s.accounts.map((a) => a.balance), [424999.5, 2000000, 150000]);
    assert.deepEqual([s.spendable, s.savings, s.reserved, s.goals[0].saved], [424999.5, 2000000, 150000, 150000]);
    assert.deepEqual(s.budgets.WEEKLY, { limit: 50000, spent: 25000.5 }); // pindah dana tidak dihitung

    await call('POST', '/transactions', { type: 'TRANSFER', amount: 150000, accountId: dana.id, toAccountId: bca.id });
    s = await summary();
    assert.deepEqual([s.spendable, s.savings, s.reserved, s.goals[0].saved], [424999.5, 2150000, 0, 150000]);

    // Target boleh dikumpulkan langsung di akun tabungan.
    const pocket = (await call('POST', '/accounts', { name: 'DANA Goals', kind: 'SAVINGS' })).body;
    const direct = (await call('POST', '/goals', { name: 'Laptop', targetAmount: 500000, accountId: pocket.id })).body;
    await call('POST', '/transactions', { type: 'TRANSFER', amount: 50000, accountId: bri.id, toAccountId: pocket.id, goalId: direct.id });
    s = await summary();
    assert.deepEqual([s.spendable, s.savings, s.reserved, s.goals[1].saved], [374999.5, 2200000, 0, 50000]);

    // Saldo mengendap mengurangi yang bisa dipakai, bukan saldo akunnya.
    await call('PATCH', `/accounts/${bri.id}`, { minimumBalance: 25000 });
    s = await summary();
    assert.deepEqual([s.spendable, s.held, s.accounts[0].balance], [349999.5, 25000, 374999.5]);

    // Biaya admin: pengeluaran dari akun asal, masuk budget, ikut terhapus.
    const moved = (await call('POST', '/transactions', { type: 'TRANSFER', amount: 100000, fee: 2500, accountId: bca.id, toAccountId: dana.id })).body;
    const after = await summary();
    assert.equal(after.accounts[1].balance, s.accounts[1].balance - 102500);
    assert.equal(after.accounts[2].balance, s.accounts[2].balance + 100000);
    assert.equal(after.budgets.WEEKLY.spent, s.budgets.WEEKLY.spent + 2500);
    await call('DELETE', `/transactions/${moved.id}`);
    assert.deepEqual(await summary(), s);

    const bad = { type: 'TRANSFER', amount: 1, accountId: bri.id };
    assert.equal((await call('POST', '/transactions', { ...bad, toAccountId: bri.id })).status, 400);
    assert.equal((await call('POST', '/transactions', { ...bad, toAccountId: bca.id, goalId: goal.id })).status, 400);
    assert.equal((await call('DELETE', `/accounts/${dana.id}`)).status, 409);
    assert.equal((await call('POST', '/accounts', { name: 'BRI' })).status, 409);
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

  await t.test('ai: pindah dana dengan biaya admin dan setoran target', async () => {
    const before = await prisma.transaction.count();
    const parse = async (row) => {
      const app = createApp({ token: 'token-untuk-test-123', ask: async () => ({ transactions: [row] }), webDist: '/tidak-ada' }).listen(0);
      const res = await fetch(`http://127.0.0.1:${app.address().port}/api/ai/parse-expense`, {
        method: 'POST',
        headers: { Authorization: 'Bearer token-untuk-test-123', 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'x' }),
      });
      app.close();
      return { status: res.status, body: await res.json() };
    };
    const base = { type: 'TRANSFER', amount: 50000, account: 'bri', toAccount: 'DANA Goals', fee: 1000, goal: 'laptop' };
    assert.equal((await parse({ ...base, toAccount: 'SeaBank' })).status, 400);
    assert.equal(await prisma.transaction.count(), before);
    assert.equal((await parse({ ...base, account: 'bca', goal: null })).body[0].accountName, 'BCA Syariah');
    // parse() mengirim teks "x", jadi tanpa field goal tidak boleh ditandai.
    assert.equal((await parse({ ...base, goal: null, fee: 0 })).body[0].goalId, null);
    const { body } = await parse(base);
    assert.deepEqual(body.map((r) => [r.type, r.amount, r.accountName, r.toAccountName]), [
      ['TRANSFER', 50000, 'BRI', 'DANA Goals'],
      ['EXPENSE', 1000, 'BRI', null],
    ]);
    assert.ok(body[0].goalId);
  });

  await t.test('ai: preview mengembalikan draf tanpa menyimpan', async () => {
    const before = await prisma.transaction.count();
    const { status, body } = await call('POST', '/ai/parse-expense', { text: 'es kopi 18rb', preview: true });
    assert.equal(status, 200);
    assert.equal(body[0].amount, 18000);
    assert.ok(body[0].accountId);
    assert.equal(await prisma.transaction.count(), before);
  });

  await t.test('ai: saran habit tidak disimpan dan tidak mengulang', async () => {
    const before = await prisma.habit.count();
    const app = createApp({
      token: 'token-untuk-test-123',
      ask: async () => ({ habits: [{ title: 'BACA', reason: 'sudah ada' }, { title: 'Jalan 10 menit', reason: 'ringan' }] }),
      webDist: '/tidak-ada',
    }).listen(0);
    const res = await fetch(`http://127.0.0.1:${app.address().port}/api/ai/suggest-habits`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-untuk-test-123', 'Content-Type': 'application/json' },
      body: '{}',
    });
    app.close();
    assert.deepEqual((await res.json()).map((h) => h.title), ['Jalan 10 menit']);
    assert.equal(await prisma.habit.count(), before);
  });

  await t.test('kiriman HP: tidak dobel dan memakai waktu asli', async () => {
    const body = { type: 'TRANSFER', amount: 10000, fee: 500, accountId: undefined, clientId: 'hp-1', occurredAt: '2026-12-01T03:00:00.000Z' };
    const [, bca] = (await call('GET', '/finance/summary')).body.accounts;
    body.toAccountId = bca.id;
    const before = await prisma.transaction.count();
    const [a, b] = await Promise.all([call('POST', '/transactions', body), call('POST', '/transactions', body)]);
    const again = await call('POST', '/transactions', body);
    assert.deepEqual([a.body.id, b.body.id], [again.body.id, again.body.id]);
    assert.equal(again.status, 200);
    assert.equal(await prisma.transaction.count(), before + 2);
    const rows = await prisma.transaction.findMany({ orderBy: { id: 'desc' }, take: 2 });
    assert.deepEqual(rows.map((r) => r.createdAt.toISOString()), [body.occurredAt, body.occurredAt]);
    const future = { ...body, clientId: 'hp-2', occurredAt: '2099-01-01T00:00:00.000Z' };
    assert.equal((await call('POST', '/transactions', future)).status, 400);
  });

  await t.test('system health', async () => {
    const { body } = await call('GET', '/system/health');
    assert.equal(body.database, 'up');
  });
});
