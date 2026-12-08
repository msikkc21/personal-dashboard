# Ide: Google Calendar di dashboard

Status: ditunda, belum dispec.

## Tujuan
Jadwal di Google Calendar ikut tampil di `/display`.

## Opsi
- **Baca saja via alamat iCal rahasia (usul):** URL disimpan di `backend/.env`, backend mengambilnya berkala. Tanpa OAuth. Jadwal baru bisa telat muncul.
- **Dua arah via Google Calendar API:** bisa menambah jadwal dari `/control`; butuh project Google Cloud dan OAuth.

## Catatan
- URL iCal rahasia setara password: jangan di-commit atau dikirim ke chat.
- Perlu dicek: akun yang dipakai menyediakan alamat rahasia itu (akun kampus/kantor bisa mematikannya).
- Perlu ditangani: jadwal berulang, zona waktu Asia/Jakarta, tempat di layar 1366x768.
