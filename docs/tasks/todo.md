# Tasks

Urutan: boilerplate, lalu API, lalu UI. Uji Groq asli menunggu GROQ_API_KEY.

## Boilerplate
- [x] 1. Backend: Express, env, auth, SSE, Prisma schema + migrasi + seed
- [x] 2. Web: Vite, Tailwind, router, form token, api client, live sync

## API
- [x] 3. Todos
- [x] 4. Habits + rollover streak
- [x] 5. Finance + budget
- [x] 6. Pomodoro
- [x] 7. AI recommend + parse-expense (baru diuji dengan stub)
- [x] 8. System health

## UI
- [x] 9. /control
- [x] 10. /display (1366x768)

## Selesai
- [x] 11. PM2, serve web/dist, .env.example, README
- [x] 12. Test integrasi, verifikasi di browser, review kualitas + keamanan

## Sumber dana
- [x] 13. Skema Account + Goal + TRANSFER, migrasi, API, test
- [x] 14. UI /control dan /display, AI mengenali sumber dana

## Jadwal harian
Spec: `docs/SPEC-schedule.md`.
- [x] J1. Server: ScheduleBlock + Setting, rutin, jadwal khusus tanggal, migrasi, test
- [x] J2. AI: susun rutin dan atur tanggal (acara tetap, blok lain menyesuaikan), diuji dengan Groq asli
- [x] J3. /control/jadwal dan panel di /display (dicek di 1366x768)
- [x] J4. Pasang di V110
