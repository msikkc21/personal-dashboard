# Implementation Plan

Spec: `SPEC.md`. Daftar tugas: `tasks/todo.md`.

## Keputusan
- Root repo = folder ini (`PersonalDashboard/`), berisi `backend/`, `web/`, `README.md`.
- Prisma 6 (tetap CommonJS tanpa driver adapter).
- Migrasi dibuat dengan `prisma migrate diff` lalu `migrate deploy`, jadi user DB tidak butuh hak shadow database.
- Irisan vertikal: tiap fitur selesai dari API sampai `/control` dan `/display`.

## Risiko
| Risiko | Mitigasi |
|---|---|
| Output JSON model tidak sesuai | Validasi ketat, balas 502, tidak menyimpan setengah |
| A9-9420 lambat | Tanpa library animasi/chart; snapshot sistem tiap 4 detik di background |
| `systeminformation` suhu kosong di AMD | Tampilkan "—" |
| Tanpa `GROQ_API_KEY` saat build | Groq di-stub di test; uji nyata menunggu key dari user |
