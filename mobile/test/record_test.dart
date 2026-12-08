import 'package:command_center/app_state.dart';
import 'package:command_center/data/queue.dart';
import 'package:command_center/screens/record.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

class FakeStore implements QueueStore {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class FakeState extends AppState {
  FakeState() : super(FakeStore()) {
    summary = {
      'accounts': [
        {'id': 1, 'name': 'BRI', 'kind': 'SPENDING', 'balance': 0},
        {'id': 2, 'name': 'Seabank', 'kind': 'SAVINGS', 'balance': 0},
      ],
      'goals': [
        {'id': 7, 'name': 'Sepeda', 'accountId': 2, 'targetAmount': 100, 'saved': 0},
      ],
    };
  }

  QueueItem? saved;

  @override
  Future<bool> save(QueueItem item, {String? replacing}) async {
    saved = item;
    return true;
  }
}

void main() {
  testWidgets('pindah dana dengan biaya admin dan setoran target', (tester) async {
    final state = FakeState();
    await tester.pumpWidget(MaterialApp(home: RecordScreen(state: state)));

    await tester.tap(find.text('Pindah'));
    await tester.pumpAndSettle();
    await tester.enterText(find.widgetWithText(TextFormField, 'Nominal'), '400000');
    await tester.enterText(find.widgetWithText(TextFormField, 'Biaya admin (opsional)'), '2500');
    await tester.tap(find.text('Ke'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Seabank').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Bukan setoran'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sepeda').last);
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Simpan'));
    await tester.tap(find.text('Simpan'));
    await tester.pumpAndSettle();

    expect(state.saved!.payload, {
      'type': 'TRANSFER',
      'amount': 400000,
      'accountId': 1,
      'toAccountId': 2,
      'fee': 2500,
      'goalId': 7,
    });
  });
}
