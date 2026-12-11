import 'dart:io';
import 'dart:ui' show Rect;

import 'package:google_mlkit_text_recognition/google_mlkit_text_recognition.dart';
import 'package:image_picker/image_picker.dart';

/// Struk mencetak nama barang di kiri dan harga di kanan, yang oleh OCR dibaca terpisah.
/// Satukan lagi potongan yang tingginya sejajar menjadi satu baris, kiri ke kanan.
String joinRows(List<({String text, Rect box})> pieces) {
  final sorted = [...pieces]..sort((a, b) => a.box.center.dy.compareTo(b.box.center.dy));
  final rows = <List<({String text, Rect box})>>[];
  for (final p in sorted) {
    final previous = rows.isEmpty ? null : rows.last.last.box;
    if (previous != null && (p.box.center.dy - previous.center.dy).abs() < previous.height / 2) {
      rows.last.add(p);
    } else {
      rows.add([p]);
    }
  }
  return rows
      .map((row) => (row..sort((a, b) => a.box.left.compareTo(b.box.left))).map((p) => p.text).join('  '))
      .join('\n');
}

/// Total ada di bawah, nama toko di atas: yang dibuang bagian tengah.
String fitReceipt(String text, [int max = 4000]) =>
    text.length <= max ? text : '${text.substring(0, max ~/ 4)}\n${text.substring(text.length - (max - max ~/ 4 - 1))}';

/// Ambil foto lalu baca teksnya di HP. Null kalau batal, kosong kalau tidak ada teks.
Future<String?> readReceipt(ImageSource source) async {
  final photo = await ImagePicker().pickImage(source: source, maxWidth: 2000, maxHeight: 3000, imageQuality: 90);
  if (photo == null) return null;
  final recognizer = TextRecognizer();
  try {
    final result = await recognizer.processImage(InputImage.fromFilePath(photo.path));
    return fitReceipt(
      joinRows([
        for (final block in result.blocks)
          for (final line in block.lines) (text: line.text, box: line.boundingBox),
      ]).trim(),
    );
  } finally {
    await recognizer.close();
    // Hanya salinan sementara di cache app; foto asli di galeri tidak disentuh.
    if (photo.path.contains('/cache/')) await File(photo.path).delete().catchError((_) => File(photo.path));
  }
}
