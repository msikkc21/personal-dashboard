import 'package:material_ui/material_ui.dart';

import '../app_state.dart';
import '../data/queue.dart';
import '../format.dart';
import 'record.dart';

String describe(AppState state, QueueItem item) {
  final p = item.payload;
  String name(Object? id) =>
      state.accounts.where((a) => a['id'] == id).map((a) => a['name'] as String).firstOrNull ?? 'akun terhapus';
  final where = p['type'] == 'TRANSFER'
      ? '${name(p['accountId'])} → ${name(p['toAccountId'])}'
      : '${p['category']} · ${name(p['accountId'])}';
  return '${typeLabels[p['type']]} ${rupiah(p['amount'] as num)} · $where';
}

class QueueScreen extends StatelessWidget {
  const QueueScreen({super.key, required this.state});

  final AppState state;

  Future<void> _confirmDelete(BuildContext context, QueueItem item) async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Hapus catatan ini?'),
        content: Text(
          item.attempted && item.error == null
              ? 'Catatan ini mungkin sudah sampai di server. Cek riwayat di web.'
              : 'Catatan ini belum ada di server dan akan hilang.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Batal')),
          TextButton(onPressed: () => Navigator.pop(context, true), child: const Text('Hapus')),
        ],
      ),
    );
    if (yes == true) await state.delete(item.id);
  }

  @override
  Widget build(BuildContext context) {
    if (state.queue.isEmpty) return const Center(child: Text('Semua sudah terkirim.'));
    return ListView(
      padding: const EdgeInsets.fromLTRB(8, 8, 8, 96),
      children: [
        FilledButton.tonalIcon(
          onPressed: state.busy ? null : state.refresh,
          icon: const Icon(Icons.send),
          label: Text(state.busy ? 'Mengirim…' : 'Kirim sekarang'),
        ),
        for (final item in state.queue)
          Card(
            child: ListTile(
              title: Text(describe(state, item)),
              subtitle: Text(
                item.error == null
                    ? '${dateTime(item.occurredAt)} · menunggu'
                    : '${dateTime(item.occurredAt)} · gagal: ${item.error}',
                style: item.error == null ? null : const TextStyle(color: Colors.amber),
              ),
              onTap: item.editable
                  ? () => Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => RecordScreen(state: state, editing: item),
                      ),
                    )
                  : null,
              trailing: IconButton(
                tooltip: 'Hapus',
                icon: const Icon(Icons.delete_outline),
                onPressed: () => _confirmDelete(context, item),
              ),
            ),
          ),
      ],
    );
  }
}
