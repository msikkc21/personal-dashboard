import 'package:command_center/app_state.dart';
import 'package:command_center/data/queue.dart';
import 'package:command_center/screens/history.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

class FakeStore implements QueueStore {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  testWidgets('riwayat: tanda nominal, pindah dana, dikelompokkan per tanggal', (tester) async {
    Map<String, dynamic> row(String type, String at, {String? to}) => {
      'type': type,
      'amount': 18000,
      'category': 'Minuman',
      'note': null,
      'accountName': 'BRI',
      'toAccountName': to,
      'createdAt': at,
    };
    final state = AppState(FakeStore())
      ..history = [
        row('EXPENSE', '2026-12-11T05:00:00.000Z'),
        row('TRANSFER', '2026-12-11T04:00:00.000Z', to: 'Seabank'),
        row('INCOME', '2026-12-09T05:00:00.000Z'),
      ];
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(body: HistoryScreen(state: state)),
      ),
    );

    expect(find.text('-Rp 18.000'), findsOneWidget);
    expect(find.text('+Rp 18.000'), findsOneWidget);
    expect(find.textContaining('BRI → Seabank'), findsOneWidget);
    expect(find.text('11/12/2026'), findsOneWidget);
    expect(find.text('09/12/2026'), findsOneWidget);
  });
}
