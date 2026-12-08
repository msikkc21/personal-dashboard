import '../data/api.dart';
import '../data/queue.dart';

enum SendResult { done, unreachable, unauthorized }

Future<SendResult>? _running;

/// Kirim antrean satu per satu, urut waktu transaksi.
Future<SendResult> flush(QueueStore store, Api api) =>
    _running ??= _flush(store, api).whenComplete(() => _running = null);

Future<SendResult> _flush(QueueStore store, Api api) async {
  // Item yang ditambahkan selagi mengirim diambil di putaran berikutnya.
  while (true) {
    final pending = (await store.all()).where((i) => i.error == null).toList();
    if (pending.isEmpty) return SendResult.done;
    try {
      await api.check(); // jangan tandai "sudah dicoba" kalau server memang tidak ada
      for (final item in pending) {
        if (!await store.markAttempted(item.id)) continue;
        try {
          await api.postTransaction(item.body);
          await store.remove(item.id);
        } on Rejected catch (e) {
          await store.fail(item.id, e.message);
        }
      }
    } on Unauthorized {
      return SendResult.unauthorized;
    } on Unreachable {
      return SendResult.unreachable;
    }
  }
}
