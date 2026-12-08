# Command Center (Android)

Catat transaksi dari HP, juga saat tanpa koneksi. Spec: [../docs/SPEC-mobile.md](../docs/SPEC-mobile.md).

```
flutter test
flutter analyze
flutter build apk --release   # build/app/outputs/flutter-apk/app-release.apk
flutter install               # HP tercolok USB, USB debugging aktif
```

Alamat server dan token diisi di tab Pengaturan, tidak disimpan di kode.

APK release ditandatangani dengan kunci debug laptop ini. Update harus dibangun di laptop yang sama,
kalau tidak app harus dihapus dulu (antrean yang belum terkirim ikut hilang).
