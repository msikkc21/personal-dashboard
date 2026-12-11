# Spec: Jadwal harian (blok waktu)

## Tujuan
Satu jadwal rutin harian berisi blok waktu (jam mulai sampai selesai), mis. "09.00–11.00 revisi skripsi", "15.00–16.00 santai". Sekitar 70% isinya disusun AI sesuai kondisi pengguna; sisanya blok yang ditulis sendiri.

## Keputusan
- **Rutin** sama setiap hari. Tidak ada pengaturan per hari-dalam-minggu.
- **Penyesuaian per tanggal:** kalau pada hari tertentu ada acara, pengguna memberi tahu AI (jam dan acaranya), AI menyusun ulang jadwal hari itu saja. Rutin tidak berubah.
- Terpisah dari Habit. Habit tetap daftar centang.
- Blok tidak bisa dicentang. Jadwal hanya menunjukkan sekarang sedang apa dan berikutnya apa.
- Satu pengguna, satu jadwal.

## Fitur
1. **Halaman `/control/jadwal`:** daftar blok urut jam; tambah, ubah, hapus. Tiap blok: judul, jam mulai, jam selesai, jenis (Kerja / Santai / Lainnya, hanya untuk warna).
2. **Tentang aku:** kolom teks bebas yang disimpan (mis. "lagi skripsi, revisi bab 3, paling fokus pagi, tidur jam 23.00"). Dipakai AI sebagai konteks.
3. **Saran AI:** tombol "Susun jadwal" (boleh dengan permintaan, mis. "lebih banyak waktu santai"). AI membaca: tentang aku, todo yang belum selesai (judul, kategori, prioritas, tenggat), dan blok yang sudah ada. Hasilnya **draf**, belum disimpan; pengguna memilih blok mana yang ditambahkan.
4. **Atur hari ini (atau tanggal lain):** kotak "ada apa hari ini?", mis. "jam 14.00 sidang proposal sampai 16.00, jam 19.00 makan malam keluarga". AI memakai acara itu sebagai blok **tetap**, lalu menggeser, memendekkan, atau membuang blok rutin yang bentrok dan menjaga sisanya masuk akal. Hasilnya draf jadwal lengkap untuk tanggal itu, dengan keterangan apa yang berubah. Setelah disetujui, jadwal tanggal itu menggantikan rutin. Percakapan bisa diulang ("geser sidangnya jam 15.00", "tambah olahraga sore") sampai pas.
5. **Display:** panel "Jadwal": blok yang sedang berjalan (dengan sisa waktu) dan beberapa blok berikutnya. Memakai jadwal khusus hari ini kalau ada, kalau tidak, rutin. Berubah sendiri tanpa refresh.

## Aturan
- Blok boleh lewat tengah malam (mis. tidur 23.00–04.00): jam selesai lebih kecil dari jam mulai berarti keesokan harinya, paling panjang 14 jam.
- Blok tidak boleh bertumpuk: ditolak 409 saat disimpan.
- Blok dari AI yang bertumpuk dengan blok yang sudah ada atau dengan sesama draf dibuang, dengan keterangan.
- Penyusunan rutin: blok rutin yang sudah ada tidak diubah atau dihapus oleh AI. Penyusunan per tanggal: AI boleh menggeser blok rutin, tapi acara yang disebut pengguna tidak boleh bergeser dari jam yang diminta.
- Jadwal tanggal lampau tidak disimpan; tanggal yang sudah lewat dibersihkan otomatis.
- AI tidak boleh mengarang acara yang tidak disebut pengguna.
- Output AI dicek bentuknya sebelum ditampilkan, seperti saran habit.
- Waktu "sekarang" mengikuti jam browser di V110 (Asia/Jakarta).

## Server
Model `ScheduleBlock {id, title, startMin, endMin, kind, date?}`; `date` kosong berarti rutin, terisi berarti jadwal khusus tanggal itu. Jadwal khusus selalu satu set utuh per tanggal (menggantikan rutin, bukan ditambahkan) dan `Setting {key, value}` (untuk teks "tentang aku"), satu migrasi.
```
GET /api/schedule?date=      jadwal berlaku untuk tanggal itu (khusus kalau ada, kalau tidak rutin)
GET/POST /api/schedule (rutin)  PATCH/DELETE /api/schedule/:id
PUT/DELETE /api/schedule/day/:date   simpan / hapus jadwal khusus tanggal (DELETE = kembali ke rutin)
GET/PUT  /api/settings/about
POST     /api/ai/suggest-schedule   { request?, date?, events? } -> { blocks:[{title,startMin,endMin,kind,reason}], changes:[string], dropped:[...] }
         Tanpa date: menyusun rutin. Dengan date: menyusun jadwal tanggal itu; acara dalam teks permintaan jadi blok tetap.
```
Perubahan disiarkan lewat SSE `schedule:updated`.

## Disiapkan untuk Google Calendar (nanti)
Acara masuk ke AI sebagai daftar `events: [{title, startMin, endMin}]`, baik dari ketikan pengguna maupun, nanti, dari kalender. Jadi menyambung kalender kelak cukup mengisi daftar itu; penyusunan jadwalnya tidak berubah. Ide kalendernya sendiri ada di [ideas/google-calendar.md](ideas/google-calendar.md).

## Di luar tahap ini
Alarm atau notifikasi di HP, pola mingguan (Senin–Minggu berbeda), centang selesai, tampil di app Android, sinkron kalender.

## Pengujian
- Backend: jadwal khusus menggantikan rutin dan kembali ke rutin setelah dihapus; acara dari pengguna tetap di jamnya; validasi jam, tumpang tindih, CRUD, draf AI tidak tersimpan, blok bertumpuk dibuang, output AI rusak ditolak.
- Tampilan: panel display di 1366x768 dengan judul panjang, sorotan blok sekarang, tidak ada blok.

## Selesai kalau
1. Jadwal bisa ditulis dan diubah di `/control/jadwal`.
2. "Susun jadwal" menghasilkan draf yang masuk akal untuk pengguna dan bisa dipilih sebagian.
3. Menyebut acara hari ini ke AI menghasilkan jadwal hari itu yang menyesuaikan, tanpa mengubah rutin.
4. `/display` menunjukkan blok sekarang dan berikutnya, berganti sendiri tiap pergantian jam.
5. Test backend dan build web bersih.
