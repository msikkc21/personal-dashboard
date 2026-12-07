# Personal Command Center

- `backend/` — Express + Prisma + MySQL, SSE, Groq
- `web/` — React + Vite + Tailwind: `/display` (kiosk 1366x768) dan `/control`
- `bin/` — perintah `pcc`
- `docs/` — [spec](docs/SPEC.md), [rencana](docs/tasks/plan.md), [daftar tugas](docs/tasks/todo.md); dokumen development baru ditaruh di sini

Butuh Node 20.19+ dan MySQL 8.

## Setup

1. Buat database dan user (sekali saja), sebagai root MySQL:
   ```sql
   CREATE DATABASE command_center;
   CREATE DATABASE command_center_test;
   CREATE USER 'cc'@'%' IDENTIFIED BY 'ganti-password';
   GRANT ALL ON command_center.* TO 'cc'@'%';
   GRANT ALL ON command_center_test.* TO 'cc'@'%';
   ```
   Untuk MySQL di Docker: `docker exec -it mysql mysql -u root -p`
2. Isi env:
   ```bash
   cd backend
   cp -n .env.example .env
   # isi DATABASE_URL, TEST_DATABASE_URL, APP_TOKEN, GROQ_API_KEY
   ```
3. Pasang dan siapkan:
   ```bash
   npm install && npm run db:deploy && npm run db:seed && npm test
   cd ../web && npm install
   ```

## Satu perintah

Daftarkan sekali dari folder repo: `npm link`. Setelah itu dari folder mana pun:

| Perintah | Fungsi |
|---|---|
| `pcc dev` | backend :4000 + web :5173, Ctrl+C mematikan keduanya |
| `pcc start` | build web lalu produksi di :4000 |
| `pcc setup` | install, migrasi, build |
| `pcc build` / `pcc seed` / `pcc test` | sesuai namanya |

MySQL tidak ikut dinyalakan. Tanpa `npm link`, dari folder repo bisa `npm run dev`.
Kalau pakai nvm, `pcc` terpasang per versi Node.

## Env (`backend/.env`)

| Nama | Fungsi |
|---|---|
| `DATABASE_URL` | Koneksi MySQL |
| `TEST_DATABASE_URL` | Opsional, untuk `npm test`. Nama berakhiran `_test`; **isinya dihapus** |
| `APP_TOKEN` | Wajib, min. 16 karakter (`openssl rand -hex 24`). Diisi sekali di tiap perangkat |
| `GROQ_API_KEY` | Kosong = fitur AI mati |
| `GROQ_MODEL` | Default `openai/gpt-oss-120b` |
| `HOST`, `PORT` | Default `0.0.0.0:4000` |

Web: `web/.env.example` (opsional).

## Development

```bash
cd backend && npm run dev   # :4000
cd web && npm run dev       # :5173, bisa dibuka dari perangkat lain
```

## Produksi di V110 (PM2)

```bash
cd web && npm install && npm run build
cd ../backend && npm install && npm run db:deploy
npm install -g pm2
pm2 start ecosystem.config.js
pm2 save && pm2 startup     # jalankan perintah yang dicetak
```

Express menyajikan `web/dist`, jadi cukup satu port:

- V110: `http://localhost:4000/display`
- Perangkat lain: `http://<IP-LAN-atau-Tailscale>:4000/control`

Kiosk: `chromium --kiosk http://localhost:4000/display` (atau `chromium-browser`).

Setelah `web` di-build ulang pertama kali, restart backend: `pm2 restart command-center`.

Di Fedora, buka port kalau perangkat lain tidak bisa mengakses: `sudo firewall-cmd --add-port=4000/tcp --permanent && sudo firewall-cmd --reload`.

## Keamanan

Lalu lintas LAN memakai HTTP tanpa enkripsi, jadi token bisa disadap di Wi-Fi publik. Di jaringan seperti itu pakai alamat Tailscale. Jangan expose port ini ke internet.
