# Spec: Aplikasi Android, Tahap 1 (app dasar)

Konsep keseluruhan: [ideas/mobile-app.md](ideas/mobile-app.md).

## Tujuan
Dari HP: lihat saldo dan catat transaksi kapan saja, termasuk tanpa koneksi. Satu user.

**Di luar tahap ini:** catat dengan kalimat, foto struk, baca notifikasi, pengingat jam 21.00, tugas/habit/pomodoro, kunci PIN di app (mengandalkan kunci HP).

## Fitur
1. **Pengaturan:** alamat V110 (mis. `http://100.x.y.z:4000`) dan token, dengan tombol "Tes koneksi".
2. **Beranda:** bisa dipakai, saldo tiap akun, progres target, kapan data diambil, jumlah yang antre.
3. **Catat:** Keluar / Masuk / Pindah dana (biaya admin, setoran target), tanggal dan jam bisa diubah.
4. **Antrean:** daftar yang belum terkirim dan yang gagal; bisa dihapus. Bisa diedit selama belum pernah dicoba kirim, atau kalau ditolak server (supaya tidak ada transaksi dobel).

## Perilaku
- Tiap catatan disimpan di HP dulu, baru dikirim. Tidak ada tombol yang menunggu jaringan.
- Kirim dicoba: setelah menyimpan, saat app dibuka, tombol "Kirim sekarang", dan di background kira-kira tiap 15 menit (batas Android, tidak dijamin tepat).
- Dikirim satu per satu, urut waktu transaksi.
- Server tidak terjangkau: tetap antre, dicoba lagi.
- Server menolak (400/409, mis. akun sudah dihapus): ditandai **gagal** dengan pesannya, tidak diulang otomatis, tidak menghambat yang lain.
- Token salah (401): pengiriman berhenti dan app meminta token.
- Kirim ulang tidak boleh membuat transaksi dobel.
- Saldo yang tampil adalah salinan terakhir dari server, tidak ditambah-kurangi sendiri oleh HP.
- Daftar akun dan target disimpan di HP supaya form jalan tanpa koneksi. Pemakaian pertama butuh koneksi sekali.

## Perubahan server
`POST /api/transactions` menerima dua field opsional:
- `clientId` (string unik dari HP). Kalau sudah ada, balas 200 dengan data lama, tanpa menyimpan lagi.
- `occurredAt` (ISO 8601). Jadi waktu transaksi; ditolak kalau lebih dari 1 hari di depan.

Perlu satu migrasi (kolom `clientId` unik). Web tidak berubah.

## Teknologi
Flutter 3.50 di `mobile/`; `http`, `sqflite` (antrean), `flutter_secure_storage` (token), `workmanager` (kirim di background). State pakai bawaan Flutter; widget Material dari paket `material_ui`. Tema gelap seperti web, bahasa Indonesia.

Lalu lintas HTTP biasa diizinkan di app; enkripsinya dari Tailscale. Pakai alamat Tailscale, juga saat di rumah.

## Struktur
```
mobile/lib/data/      api, antrean (sqflite), pengaturan
mobile/lib/sync/      pengirim antrean
mobile/lib/screens/   beranda, catat, antrean, pengaturan
mobile/test/
```

## Perintah
```
cd mobile && flutter run | flutter test | flutter analyze | flutter build apk --release
```

## Pengujian
- Backend: kirim ulang `clientId` tidak dobel; `occurredAt` dipakai dan divalidasi.
- Flutter: antrean dan pengirim dengan server tiruan (offline, ditolak, 401, kirim ulang), form pindah dana.
- Manual di HP asli: mode pesawat, catat, nyalakan lagi, cek muncul sekali di `/display`.

## Batasan
- Jangan menyimpan token atau alamat server di kode atau git.
- Tanya dulu sebelum memasang sesuatu di V110 atau HP.

## Selesai kalau
1. APK terpasang di HP dan tersambung ke V110 lewat Tailscale.
2. Catatan yang dibuat dalam mode pesawat muncul tepat sekali di `/display`, dengan waktu aslinya.
3. `flutter test`, `flutter analyze`, dan test backend bersih.

# Tahap 2: Catat pakai kalimat

## Alur
1. Ketik di Beranda, mis. "kopi 18rb pake bri" (boleh beberapa transaksi sekaligus).
2. Kalimat disimpan di HP, lalu diterjemahkan AI di server menjadi **draf**.
3. Draf ditampilkan untuk dicek: bisa disimpan, diubah di form, atau dibuang.
4. Yang disimpan masuk antrean seperti catatan manual.

## Perilaku
- Tidak ada draf yang terkirim tanpa disetujui.
- Tanpa koneksi: kalimatnya menunggu, diterjemahkan saat app dibuka dan server terjangkau.
- Waktu transaksi = waktu kalimat diketik (bisa diubah di form). Kata seperti "kemarin" belum diartikan.
- AI tidak bisa mengartikan (mis. akun tidak dikenal): pesannya tampil, kalimat bisa diubah atau dibuang.
- Manual tetap ada.

## Perubahan server
`POST /api/ai/parse-expense` menerima `preview: true`: balas draf tanpa menyimpan. Tanpa `preview`, perilaku web tetap.

## Di luar tahap ini
Foto struk, notifikasi bank, tombol rekam suara (bisa pakai mikrofon keyboard).

# Riwayat
Tab **Riwayat** menampilkan 100 transaksi terakhir dari server, dikelompokkan per tanggal. Hanya baca. Salinannya disimpan di HP supaya tetap terlihat saat offline; yang belum terkirim ada di tab Antrean.

# Foto struk

## Alur
1. Tombol kamera di kotak "Catat pakai kalimat": ambil foto atau pilih dari galeri.
2. Teks struk dibaca di HP (ML Kit). Foto tidak dikirim ke mana pun dan salinan sementaranya dihapus.
3. Teksnya masuk antrean terjemahan seperti kalimat; AI membuat **satu** draf pengeluaran sebesar total yang dibayar.
4. Draf dicek, lalu disimpan, diubah, atau dibuang.

## Perilaku
- Waktu transaksi memakai tanggal dan jam di struk kalau terbaca (tidak boleh di masa depan), kalau tidak, waktu foto diambil.
- Sumber dana mengikuti cara bayar di struk kalau cocok dengan akunmu, kalau tidak, akun operasional bawaan.
- Tanpa koneksi: teks menunggu, diterjemahkan setelah terhubung.
- Tidak ada teks terbaca: diberi tahu, tidak ada yang disimpan.

## Perubahan server
`POST /api/ai/parse-expense` dengan `preview: true` menerima `receipt: true`: teks sampai 4000 karakter, hasilnya satu pengeluaran, akun tidak dikenal diganti akun bawaan, dan `occurredAt` ikut dikirim kalau ada di struk.

## Di luar ini
Rincian per barang dan menyimpan foto struk.

# Widget layar utama

Dua pilihan ukuran awal, **3x2** dan **2x2**, bisa di-resize; ukuran huruf dan jumlah blok mengikuti besarnya:
- **Bisa dipakai**, tersembunyi sampai tombol mata diketuk (pilihan diingat).
- **Jadwal:** blok yang sedang berjalan dan sampai jam berapa, lalu blok berikutnya sebanyak yang muat.
- Tombol **Catat** dan **Struk** yang langsung membuka form atau kamera. Mengetuk bagian lain membuka app.

Data diambil saat app disinkronkan dan di background kira-kira tiap 15 menit; widget berganti blok sendiri di pergantian jam walau offline (alarm tidak presisi, bisa telat beberapa menit). Jadwal khusus hari itu dipakai kalau ada.
