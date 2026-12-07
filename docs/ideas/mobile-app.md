# Ide: Mobile App (fase berikutnya)

Status: catatan ide, belum dispec dan belum dibangun.

## Masalah
Bagaimana mencatat transaksi dari BRI, BCA Syariah, dan DANA tanpa mengetik, tanpa menyerahkan data bank ke pihak lain?

## Arah
App Android yang membaca notifikasi bank, mengumpulkannya di HP, lalu minta konfirmasi tiap malam.

1. Siang: tangkap notifikasi, ambil nominal/jenis/akun/waktu di HP, simpan lokal.
2. Jam 21.00 (bisa diatur): pengingat "N transaksi menunggu dicek".
3. Cek daftar: ubah kategori/akun, tandai setoran target, hapus yang salah.
4. "Simpan": kirim ke backend. Kalau V110 tidak terjangkau, antre di HP.

Daftar bisa dibuka kapan saja; yang terlewat menumpuk ke hari berikutnya.

Fitur lain yang diinginkan: catat lewat teks (endpoint `POST /api/ai/parse-expense` sudah ada) dan foto struk (usul awal: OCR di HP, lalu teksnya dikirim ke endpoint yang sama).

## Aturan keamanan
- Hanya notifikasi dari app BRI, BCA Syariah, dan DANA yang diproses.
- Pesan berisi OTP/kode verifikasi dibuang.
- Teks notifikasi mentah tidak dikirim ke backend atau Groq.
- Groq hanya cadangan untuk format yang tidak dikenali, atas tombol yang ditekan user.
- Tidak ada yang masuk saldo tanpa konfirmasi.
- Di luar rumah, hubungi backend lewat Tailscale.

## Asumsi yang harus divalidasi
- [ ] BRI, BCA Syariah, dan DANA mengirim notifikasi untuk transaksi yang dibutuhkan, termasuk uang masuk. Cara cek: nyalakan notifikasi, kumpulkan screenshot (tutupi nama, rekening, saldo).
- [ ] Format notifikasi cukup tetap untuk diparse dengan aturan.
- [ ] Android di HP tidak mematikan app di background.
- [ ] Akses notifikasi bisa diizinkan untuk app yang di-sideload.

## Perlu di backend nanti
- Kirim banyak transaksi sekaligus, dengan waktu transaksi asli (sekarang `createdAt` selalu waktu simpan).
- Kunci unik per transaksi supaya kiriman ulang tidak dobel.
- Pasangkan dua notifikasi (mis. BRI keluar + DANA masuk) menjadi satu pindah dana.

## Tidak dikerjakan
- Baca Gmail: Gmail yang menerima email BRI adalah Gmail pribadi, dan BCA Syariah tidak kirim email.
- iPhone: tidak mengizinkan membaca notifikasi app lain.
- Menggerakkan uang atau login ke bank.

## Belum diputuskan
- Framework (Flutter sudah terpasang di laptop).
- Imbal hasil DANA Goals Booster: dicatat manual sebagai pemasukan.
