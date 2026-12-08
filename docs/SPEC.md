# Spec: Personal Command Center

## Objective
Satu layar kiosk di Lenovo V110 (1366x768) yang menampilkan hari ini (fokus, tugas, habit, uang, kesehatan mesin), dikontrol dari laptop utama. Satu user.

Di luar scope: mobile, multi-user, HTTPS, akses internet publik, grafik/laporan, integrasi selain Groq, todo berulang, endpoint daily recap (enum-nya tetap ada di skema).

## Tech Stack
- `backend/`: Node 20, Express (CommonJS), Prisma 6 + MySQL 8.4, node-cron, systeminformation, openai SDK ke Groq, PM2
- `web/`: React, Vite, Tailwind, lucide-react, React Router
- Model AI: `openai/gpt-oss-120b` (env `GROQ_MODEL`); model di permintaan awal sudah dimatikan Groq
- Monorepo tanpa tooling: tiap folder punya `package.json` sendiri

## Commands
```
backend:  npm run dev | npm start | npm test | npm run db:deploy | npm run db:seed
web:      npm run dev | npm run build
produksi: (web) npm run build && (backend) pm2 start ecosystem.config.js
```

## Structure
```
backend/prisma/        schema, migrations, seed
backend/src/routes/    satu file per resource
backend/src/services/  logika (habits, pomodoro, finance, ai, system)
backend/src/lib/       prisma, auth, sse, validasi, waktu
backend/test/          node:test
web/src/pages/         Display, Control
web/src/components/    panel
web/src/lib/           api, live sync, format
```

## Aturan Perilaku

**Auth.** Satu `APP_TOKEN` di `backend/.env` (wajib, server menolak start tanpanya). Semua `/api/*` butuh `Authorization: Bearer <token>`. `/api/events` memakai `?token=` karena EventSource tidak bisa kirim header. Web menyimpan token di localStorage; 401 memunculkan lagi form token.

**Waktu.** Zona `Asia/Jakarta`. Minggu mulai Senin; bulan kalender.

**Habit.** Centang: streak +1. Batal centang di hari yang sama: streak -1. Terlewat satu hari penuh: streak 0. Rollover jalan lewat cron `0 0 * * *`, saat start, dan saat habit dibaca (mesin bisa sleep).

**Finance.** Tiap transaksi punya sumber dana (akun). Akun berjenis `SPENDING` atau `SAVINGS`, dengan saldo awal. Bawaan: BRI (operasional, default), BCA Syariah (tabungan), DANA. Jenis transaksi: INCOME, EXPENSE, TRANSFER (tidak masuk budget). Biaya admin pindah dana disimpan sebagai EXPENSE terpisah dari akun asal (masuk budget), dan ikut terhapus bersama pindahannya. Progress budget = EXPENSE periode berjalan / limit.

**Catat AI.** Mengenali pemasukan, pengeluaran, dan pindah dana (beserta biaya admin dan setoran target). Akun yang tidak dikenal ditolak, tidak ditebak.

**Saran habit.** `POST /api/ai/suggest-habits` memberi 3-6 saran sesuai permintaan (atau dari todo); tidak disimpan sampai user menambahkannya.

**Target.** Contoh "Sepeda" (mengganti tabungan yang terpakai): punya nominal dan akun pengumpul (akun apa saja, mis. DANA atau DANA Goals berjenis `SAVINGS`). Progres = jumlah TRANSFER yang ditandai target itu. "Uang disisihkan" = progres dikurangi pindahan dari akun pengumpul ke akun tabungan (dibatasi 0..saldo akun). "Bisa dipakai" = saldo semua akun SPENDING dikurangi saldo mengendap dan uang disisihkan. Saldo mengendap diatur per akun (BRI: Rp25.000).

**Pomodoro.** Satu baris state. Preset 25/5/15 menit. Saat RUNNING, sisa = `remainingSec - (now - startedAt)`. Habis: status IDLE, sisa 0, tidak auto-lanjut. START saat sisa 0 mengulang penuh.

**AI.** Cache dipakai kalau `contextHash` (todo pending + mood) sama dan umur < 3 jam, kecuali `forceRefresh`. Output model divalidasi sebelum disimpan; parse-expense menyimpan semua baris dalam satu transaksi DB atau tidak sama sekali. Tanpa `GROQ_API_KEY`, endpoint AI balas 503 dan sisanya tetap jalan.

**Tugas di display.** Semua tugas aktif, filter per kategori yang diingat per perangkat; hanya daftarnya yang bisa di-scroll.

**Habit di display.** Bisa dicentang langsung dari `/display`; semua habit tampil, daftarnya bisa di-scroll.

**Kutipan harian.** Satu kutipan tokoh per hari di bagian paling bawah display, dari daftar tetap bersumber di `web/src/lib/quotes.js` (bukan AI, supaya tidak ada atribusi karangan).

## API
Endpoint sesuai permintaan awal, ditambah `GET /api/ai/latest` (rekomendasi terakhir untuk display) dan `GET /api/auth/check`.
Error: `{ "error": "pesan" }` dengan 400/401/404/502/503. Nominal dikirim sebagai number.
SSE: `todos:updated`, `habits:updated`, `finance:updated`, `pomodoro:updated`, `ai:updated`; client mengambil ulang resource terkait, dan mengambil ulang semuanya saat reconnect.

## Deploy
Express menyajikan `web/dist` di port 4000 (`HOST=0.0.0.0`). Saat dev, Vite di `0.0.0.0:5173`.
Base URL web: dev `http://<hostname>:4000`, produksi origin yang sama; `VITE_API_URL` dipakai kalau hostname tidak tersedia.

## Code Style
```js
router.patch('/:id', asyncHandler(async (req, res) => {
  const todo = await prisma.todo.update({ where: { id: parseId(req.params.id) }, data: todoPatch(req.body) });
  broadcast('todos:updated');
  res.json(todo);
}));
```
Route tipis, logika di service, tanpa abstraksi yang belum dipakai dua kali.

## Testing
`node:test`: unit untuk streak, pomodoro, periode budget, validasi output AI; integrasi API terhadap database `command_center_test` dengan Groq di-stub. Web diverifikasi lewat build dan pengecekan di browser pada 1366x768.

## Boundaries
- Selalu: validasi input, jalankan test sebelum bilang selesai.
- Tanya dulu: menyentuh database selain `command_center*`, mengubah container Docker, install global.
- Jangan: commit `.env`, menaruh secret di kode web.

## Success Criteria
1. `db:deploy` + `db:seed` berhasil di MySQL Docker; `npm test` hijau; `web` build sukses.
2. Request tanpa token ditolak 401.
3. Aksi di `/control` muncul di `/display` dalam < 2 detik tanpa reload.
4. `/display` di 1366x768 tidak punya scroll halaman.
5. Pomodoro akurat setelah reload dan restart backend.
6. `/control` bisa dibuka dari device lain via IP LAN.
