require('../src/lib/env');
const prisma = require('../src/lib/prisma');

const daysFromNow = (n, hour = 12) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(hour, 0, 0, 0);
  return d;
};

async function main() {
  const force = process.argv.includes('--force');
  const existing = (await prisma.todo.count()) + (await prisma.habit.count()) + (await prisma.transaction.count());
  if (existing && !force) {
    console.log('Database sudah berisi data, seed dilewati. Pakai `npm run db:seed -- --force` untuk menimpa.');
    return;
  }
  // Akun bawaan dibuat oleh migrasi; contoh transaksi memakai akun operasional pertama.
  const { id: accountId } = await prisma.account.findFirstOrThrow({ where: { kind: 'SPENDING' }, orderBy: { id: 'asc' } });
  await prisma.$transaction([
    prisma.todo.deleteMany(),
    prisma.habit.deleteMany(),
    prisma.transaction.deleteMany(),
    prisma.budget.deleteMany(),
    prisma.aiInsight.deleteMany(),
    prisma.pomodoroSession.deleteMany(),
    prisma.todo.createMany({
      data: [
        { title: 'Revisi Bab 3 metodologi skripsi', category: 'THESIS', priority: 'HIGH', dueDate: daysFromNow(2) },
        { title: 'Kirim draft ke dosen pembimbing', category: 'THESIS', priority: 'HIGH', dueDate: daysFromNow(5) },
        { title: 'Perbaiki bug sinkronisasi dashboard', category: 'DEV', priority: 'MEDIUM', dueDate: daysFromNow(1) },
        { title: 'Baca 2 jurnal referensi', category: 'THESIS', priority: 'MEDIUM' },
        { title: 'Cuci baju', category: 'PERSONAL', priority: 'LOW' },
        { title: 'Bayar iuran kos', category: 'PERSONAL', priority: 'HIGH', dueDate: daysFromNow(3) },
        { title: 'Backup laptop', category: 'OTHER', priority: 'LOW', isCompleted: true },
      ],
    }),
    prisma.habit.createMany({
      data: [
        { title: 'Olahraga 20 menit', streakCount: 4, lastCompletedDate: daysFromNow(-1, 7) },
        { title: 'Baca buku 10 halaman', streakCount: 12, lastCompletedDate: daysFromNow(-1, 21) },
        { title: 'Minum air 2 liter', streakCount: 0 },
        { title: 'Nulis skripsi 300 kata', streakCount: 2, lastCompletedDate: daysFromNow(-1, 15) },
      ],
    }),
    prisma.budget.createMany({
      data: [
        { period: 'WEEKLY', limitAmount: 350000 },
        { period: 'MONTHLY', limitAmount: 1500000 },
      ],
    }),
    prisma.transaction.createMany({
      data: [
        { type: 'INCOME', amount: 2500000, category: 'Kiriman', note: 'Uang bulanan', createdAt: daysFromNow(-7, 9) },
        { type: 'INCOME', amount: 750000, category: 'Freelance', note: 'Landing page UMKM', createdAt: daysFromNow(-3, 16) },
        { type: 'EXPENSE', amount: 650000, category: 'Kos', note: 'Sewa kamar', createdAt: daysFromNow(-6, 10) },
        { type: 'EXPENSE', amount: 18000, category: 'Minuman', note: 'Es kopi gula aren', createdAt: daysFromNow(-1, 14) },
        { type: 'EXPENSE', amount: 25000, category: 'Transportasi', note: 'Bensin', createdAt: daysFromNow(-1, 8) },
        { type: 'EXPENSE', amount: 22000, category: 'Makan', note: 'Nasi padang', createdAt: daysFromNow(0, 7) },
        { type: 'EXPENSE', amount: 50000, category: 'Internet', note: 'Paket data', createdAt: daysFromNow(-2, 19) },
      ].map((t) => ({ ...t, accountId })),
    }),
  ]);
  console.log('Seed selesai.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
