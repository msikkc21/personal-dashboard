import 'package:material_ui/material_ui.dart';

import '../app_state.dart';
import '../format.dart';
import 'sentences.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key, required this.state});

  final AppState state;

  @override
  Widget build(BuildContext context) {
    final summary = state.summary;
    final theme = Theme.of(context).textTheme;
    final waiting = state.queue.length;
    return RefreshIndicator(
      onRefresh: state.refresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
        children: [
          if (state.message != null)
            Card(
              child: ListTile(
                leading: const Icon(Icons.cloud_off, color: Colors.amber),
                title: Text(state.message!),
              ),
            ),
          if (state.configured) SentencesPanel(state: state),
          if (summary == null)
            Padding(
              padding: const EdgeInsets.all(24),
              child: Text(
                state.configured
                    ? 'Belum ada data. Tarik ke bawah untuk mengambil.'
                    : 'Isi alamat dan token di tab Pengaturan.',
                textAlign: TextAlign.center,
              ),
            )
          else ...[
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Bisa dipakai', style: theme.labelLarge),
                    Text(
                      rupiah(summary['spendable'] as num),
                      style: theme.displaySmall?.copyWith(color: Colors.greenAccent, fontWeight: FontWeight.bold),
                    ),
                    if (state.fetchedAt != null) Text('Data ${dateTime(state.fetchedAt!)}', style: theme.bodySmall),
                    if (waiting > 0)
                      Text(
                        '$waiting catatan belum terkirim, belum dihitung',
                        style: theme.bodySmall?.copyWith(color: Colors.amber),
                      ),
                  ],
                ),
              ),
            ),
            Card(
              child: Column(
                children: [
                  for (final a in state.accounts)
                    ListTile(
                      dense: true,
                      title: Text(a['name'] as String),
                      subtitle: a['kind'] == 'SAVINGS' ? const Text('Tabungan') : null,
                      trailing: Text(rupiah(a['balance'] as num), style: theme.titleMedium),
                    ),
                ],
              ),
            ),
            for (final g in state.goals)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${g['name']} · ${(((g['saved'] as num) / (g['targetAmount'] as num)) * 100).round()}% terbayar',
                      ),
                      const SizedBox(height: 8),
                      LinearProgressIndicator(
                        value: ((g['saved'] as num) / (g['targetAmount'] as num)).clamp(0, 1).toDouble(),
                        minHeight: 8,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        '${rupiah(g['saved'] as num)} dari ${rupiah(g['targetAmount'] as num)}',
                        style: theme.bodySmall,
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }
}
