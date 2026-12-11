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
  for (const model of ['todo', 'habit', 'transaction', 'goal', 'budget', 'pomodoroSession', 'scheduleBlock', 'setting']) {
    await prisma[model].deleteMany();
  }
  await prisma.account.deleteMany({ where: { name: { notIn: ['BRI', 'BCA Syariah', 'DANA'] } } });
  await prisma.account.updateMany({ data: { openingBalance: 0, minimumBalance: 0 } });

  const ask = async () => ({ transactions: [{ type: 'EXPENSE', amount: 18000, category: 'Minuman', note: 'Es kopi' }] });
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

  await t.test('ai: catat dari kalimat', async () => {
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

  await t.test('jadwal: rutin, tumpang tindih, jadwal khusus menggantikan lalu kembali', async () => {
    const min = (h) => h * 60;
    const skripsi = (await call('POST', '/schedule', { title: 'Revisi skripsi', startMin: min(9), endMin: min(11) })).body;
    assert.equal((await call('POST', '/schedule', { title: 'Bentrok', startMin: min(10), endMin: min(12) })).status, 409);
    assert.equal((await call('POST', '/schedule', { title: 'Terbalik', startMin: min(12), endMin: min(11) })).status, 400);
    assert.equal((await call('POST', '/schedule', { title: 'Santai', startMin: min(15), endMin: min(16), kind: 'REST' })).status, 201);
    assert.equal((await call('PATCH', `/schedule/${skripsi.id}`, { endMin: min(12) })).body.endMin, min(12));
    assert.equal((await call('PATCH', `/schedule/${skripsi.id}`, { endMin: min(16) })).status, 409);

    // Tidur lewat tengah malam: satu blok, dan tetap dihitung bertumpuk di dini hari.
    const tidur = await call('POST', '/schedule', { title: 'Tidur', startMin: min(23), endMin: min(4), kind: 'REST' });
    assert.equal(tidur.status, 201);
    assert.equal((await call('POST', '/schedule', { title: 'Dini hari', startMin: min(3), endMin: min(5) })).status, 409);
    assert.equal((await call('POST', '/schedule', { title: 'Larut', startMin: min(22), endMin: min(23.5) })).status, 409);
    await call('DELETE', `/schedule/${tidur.body.id}`);

    const day = require('../src/services/schedule').localDay(new Date(Date.now() + 2 * 24 * 3600 * 1000));
    assert.equal((await call('GET', `/schedule?date=${day}`)).body.source, 'ROUTINE');
    const saved = await call('PUT', `/schedule/day/${day}`, { blocks: [{ title: 'Sidang', startMin: min(14), endMin: min(16) }] });
    assert.equal(saved.body.source, 'DAY');
    assert.deepEqual((await call('GET', `/schedule?date=${day}`)).body.blocks.map((b) => b.title), ['Sidang']);
    assert.deepEqual((await call('GET', '/schedule')).body.blocks.map((b) => b.title), ['Revisi skripsi', 'Santai']);
    assert.equal((await call('PATCH', `/schedule/${saved.body.blocks[0].id}`, { title: 'x' })).status, 404);
    assert.equal((await call('PUT', '/schedule/day/2020-01-01', { blocks: [{ title: 'Lama', startMin: 0, endMin: 60 }] })).status, 400);
    assert.equal((await call('GET', '/schedule?date=2026-02-31')).status, 400);
    await call('DELETE', `/schedule/day/${day}`);
    assert.equal((await call('GET', `/schedule?date=${day}`)).body.source, 'ROUTINE');
    assert.equal((await call('PUT', '/settings/about', { value: '  lagi skripsi  ' })).body.value, 'lagi skripsi');
    assert.equal((await call('GET', '/settings/about')).body.value, 'lagi skripsi');
  });

  await t.test('ai: susun jadwal hanya draf, acara tetap di jamnya, blok bertumpuk dibuang', async () => {
    const before = await prisma.scheduleBlock.count();
    let prompt;
    const app = createApp({
      token: 'token-untuk-test-123',
      ask: async (system, user) => {
        prompt = user;
        return {
          blocks: [
            { title: 'Revisi bab 3', start: '08:00', end: '11:00', kind: 'WORK', reason: 'pagi fokus', fixed: false },
            { title: 'Sidang proposal', start: '14:00', end: '16:00', kind: 'OTHER', reason: 'acara', fixed: true },
            { title: 'Santai', start: '15:00', end: '16:30', kind: 'bukan-jenis', reason: 'rehat', fixed: false },
            { title: 'Makan', start: '12:00', end: '13:00', kind: 'REST', reason: 'makan', fixed: false },
          ],
          changes: ['Revisi dipindah ke pagi'],
        };
      },
      webDist: '/tidak-ada',
    }).listen(0);
    const post = async (body) => {
      const res = await fetch(`http://127.0.0.1:${app.address().port}/api/ai/suggest-schedule`, {
        method: 'POST',
        headers: { Authorization: 'Bearer token-untuk-test-123', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return { status: res.status, body: await res.json() };
    };
    t.after(() => app.close());
    const day = require('../src/services/schedule').localDay();
    const { status, body } = await post({ date: day, request: 'jam 14.00 sidang proposal sampai 16.00', events: [{ title: 'Sidang proposal', startMin: 840, endMin: 960 }] });
    assert.equal(status, 200);
    assert.deepEqual(body.blocks.map((b) => [b.title, b.startMin]), [['Revisi bab 3', 480], ['Makan', 720], ['Sidang proposal', 840]]);
    assert.deepEqual(body.dropped.map((d) => d.title), ['Santai']);
    assert.ok(prompt.includes('lagi skripsi'));
    assert.equal(await prisma.scheduleBlock.count(), before);
    // Rutin: blok yang sudah ada (09.00-12.00 dan 15.00-16.00) tidak boleh ditimpa.
    const routine = await post({});
    assert.deepEqual(routine.body.blocks.map((b) => b.title), ['Makan']);
    assert.equal(routine.body.dropped.length, 3);
    assert.equal((await post({ date: '2026-13-01' })).status, 400);
    assert.equal((await post({ current: [{ title: 'rusak', startMin: 100, endMin: 50 }] })).status, 400);
  });

  await t.test('ai: struk jadi satu draf pengeluaran, tidak disimpan', async (t) => {
    const before = await prisma.transaction.count();
    let reply = [{ type: 'EXPENSE', amount: 45500, category: 'Belanja', note: 'Indomaret', account: 'GoPay', datetime: '2026-01-05T14:20' }];
    const app = createApp({ token: 'token-untuk-test-123', ask: async () => ({ transactions: reply }), webDist: '/tidak-ada' }).listen(0);
    t.after(() => app.close());
    const post = async (body) => {
      const res = await fetch(`http://127.0.0.1:${app.address().port}/api/ai/parse-expense`, {
        method: 'POST',
        headers: { Authorization: 'Bearer token-untuk-test-123', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return { status: res.status, body: await res.json() };
    };
    const text = 'INDOMARET '.repeat(100);
    const { status, body } = await post({ text, preview: true, receipt: true });
    assert.equal(status, 200);
    assert.equal(body[0].amount, 45500);
    assert.ok(body[0].accountId, 'akun tidak dikenal diganti akun bawaan');
    // Tanggal di luar setahun terakhir diabaikan.
    const age = Date.now() - new Date('2026-01-05T14:20');
    assert.equal(body[0].occurredAt, age >= 0 && age < 366 * 86400000 ? '2026-01-05T14:20' : undefined);
    assert.equal((await post({ text, preview: true })).status, 400); // tanpa receipt, batas 500
    reply = [reply[0], reply[0]];
    assert.equal((await post({ text, preview: true, receipt: true })).status, 400);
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
