String rupiah(num value) {
  final digits = value.abs().round().toString();
  final grouped = digits.replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+$)'), (m) => '${m[1]}.');
  return '${value < 0 ? '-' : ''}Rp $grouped';
}

String two(int n) => n.toString().padLeft(2, '0');

String date(DateTime t) => '${two(t.day)}/${two(t.month)}/${t.year}';

String dateTime(DateTime t) => '${date(t)} ${two(t.hour)}.${two(t.minute)}';

const typeLabels = {'EXPENSE': 'Keluar', 'INCOME': 'Masuk', 'TRANSFER': 'Pindah'};
