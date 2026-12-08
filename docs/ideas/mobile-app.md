# Konsep: Aplikasi Android Command Center

Status: konsep, belum dispec dan belum dibangun.

## Tujuan
Mencatat transaksi BRI, BCA Syariah, DANA, dan lainnya tanpa repot, walau sedang di luar rumah.

## Keputusan
- Versi 1 fokus keuangan. Tugas, habit, dan pomodoro tetap lewat web.
- Flutter, Android saja, dipasang sendiri (sideload).
- Terhubung ke V110 lewat Tailscale, dengan token yang sama seperti web.
- **Simpan di HP dulu, baru kirim.** Terkirim begitu V110 terjangkau.

## Alur
```
Notifikasi bank ─┐
Ketik kalimat ───┼─> Antrean di HP ─> Cek (jam 21.00) ─> Kirim ke V110 ─> /display
Foto struk ──────┘     (draf)          kamu setujui        (begitu terjangkau)
```

## Layar
```
 Beranda                  Cek transaksi              Catat cepat
┌──────────────────┐     ┌──────────────────┐      ┌──────────────────┐
│ Bisa dipakai     │     │ Hari ini (3)     │      │ [ kopi 18rb... ] │
│ Rp 207.290       │     │ ☑ -18rb  BRI     │      │                  │
│ diambil 14.20    │     │   Minuman        │      │ [Foto struk]     │
│                  │     │ ☑ 400rb BCA→Sea  │      │                  │
│ Sepeda ▓▓░░ 12%  │     │   Setoran Sepeda │      │ atau manual:     │
│                  │     │ ☐ -2.5rb admin   │      │ Keluar/Masuk/    │
│ 3 perlu dicek  > │     │                  │      │ Pindah           │
│ 1 menunggu kirim │     │ [Simpan 2]       │      │ [Simpan]         │
└──────────────────┘     └──────────────────┘      └──────────────────┘
```
Pengaturan: alamat V110, token, jam pengingat, app mana yang dibaca notifikasinya.

## Status satu transaksi
`draf` (belum dicek) → `siap kirim` → `terkirim`. Yang gagal tetap `siap kirim` dan dicoba lagi. Yang dibuang tidak pernah dikirim.

Selama belum terkirim, saldo di app adalah saldo terakhir dari server, diberi jam pengambilan dan jumlah yang masih antre.

## Saat tidak terhubung
| Cara catat | Tanpa koneksi |
|---|---|
| Notifikasi bank | Jalan penuh (dibaca di HP) |
| Manual | Jalan penuh |
| Kalimat / foto struk | Teks disimpan; diterjemahkan AI setelah terhubung, lalu dicek |

Foto struk dibaca di HP (OCR); yang dikirim hanya teksnya.

## Aturan keamanan
- Hanya notifikasi dari app yang dipilih (BRI, BCA Syariah, DANA, SeaBank) yang diproses.
- Pesan berisi OTP atau kode verifikasi dibuang.
- Teks notifikasi mentah tidak dikirim ke server atau Groq.
- Token disimpan di penyimpanan aman Android.
- Tidak ada yang masuk saldo tanpa persetujuanmu.
- App tidak login ke bank dan tidak bisa menggerakkan uang.

## Perubahan di server
- Kirim banyak transaksi sekaligus.
- Waktu transaksi asli (sekarang selalu waktu simpan).
- ID unik dari HP, supaya kirim ulang tidak dobel.
- Mode "terjemahkan saja" untuk Catat AI (sekarang langsung menyimpan).
- Tailscale dipasang di V110.

## Urutan pengerjaan
0. **Buktikan notifikasinya ada.** Nyalakan notifikasi di tiap app, kumpulkan contoh.
1. App dasar: sambung ke V110, saldo, catat manual, antrean offline.
2. Catat kalimat dan foto struk.
3. Baca notifikasi dan pengingat jam 21.00.

Langkah 1 dan 2 berguna walau notifikasi bank ternyata tidak bisa diandalkan.

## Risiko yang belum terjawab
- [ ] Apakah tiap bank mengirim notifikasi, termasuk uang masuk dan biaya admin?
- [ ] Apakah formatnya cukup tetap untuk dibaca dengan aturan?
- [ ] Apakah Android di HP mematikan app di background?
- [ ] Apakah akses notifikasi bisa diizinkan untuk app sideload di HP itu?
- [ ] Pindah dana memunculkan dua notifikasi: apakah bisa dipasangkan dengan andal?

## Tidak dikerjakan di versi 1
iPhone, Play Store, tugas/habit/pomodoro, baca Gmail, widget.
