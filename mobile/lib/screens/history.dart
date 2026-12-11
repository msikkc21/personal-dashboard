import 'package:material_ui/material_ui.dart';

import '../app_state.dart';
import '../format.dart';

/// 100 transaksi terakhir dari server, salinannya disimpan di HP.
class HistoryScreen extends StatelessWidget {
  const HistoryScreen({super.key, required this.state});

  final AppState state;

  Widget _row(BuildContext context, Map<String, dynamic> t) {
    final type = t['type'];
    final at = DateTime.parse(t['createdAt'] as String).toLocal();
    final account = t['toAccountName'] == null ? t['accountName'] : '${t['accountName']} → ${t['toAccountName']}';
    final sign = switch (type) {
      'INCOME' => '+',
      'EXPENSE' => '-',
      _ => '',
    };
    final color = switch (type) {
      'INCOME' => Colors.greenAccent,
      'EXPENSE' => Colors.redAccent,
      _ => Colors.cyanAccent,
    };
    return ListTile(
      dense: true,
      title: Text((t['note'] ?? t['category']) as String),
      subtitle: Text('$account · ${t['category']} · ${two(at.hour)}.${two(at.minute)}'),
      trailing: Text(
        '$sign${rupiah(t['amount'] as num)}',
        style: Theme.of(context).textTheme.titleSmall?.copyWith(color: color),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final rows = state.history;
    String day(Map<String, dynamic> t) => date(DateTime.parse(t['createdAt'] as String).toLocal());
    return RefreshIndicator(
      onRefresh: state.refresh,
      child: ListView.builder(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.only(bottom: 96),
        itemCount: rows.isEmpty ? 1 : rows.length,
        itemBuilder: (context, i) {
          if (rows.isEmpty) {
            return const Padding(
              padding: EdgeInsets.all(24),
              child: Text('Belum ada riwayat.', textAlign: TextAlign.center),
            );
          }
          final header = i == 0 || day(rows[i]) != day(rows[i - 1]);
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (header)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
                  child: Text(day(rows[i]), style: Theme.of(context).textTheme.labelLarge),
                ),
              _row(context, rows[i]),
            ],
          );
        },
      ),
    );
  }
}
