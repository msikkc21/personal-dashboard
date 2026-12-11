import 'package:command_center/widget_sync.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('widget digambar ulang di tiap pergantian blok sampai besok', () {
    final times = boundaries([
      {'startMin': 23 * 60, 'endMin': 4 * 60},
      {'startMin': 13 * 60, 'endMin': 14 * 60 + 30},
    ], DateTime(2026, 12, 11, 14));
    expect(times.first, DateTime(2026, 12, 11, 14, 30));
    expect(times, containsAll([DateTime(2026, 12, 11, 23), DateTime(2026, 12, 12), DateTime(2026, 12, 12, 4)]));
    expect(times.last, DateTime(2026, 12, 12, 23));
  });
}
