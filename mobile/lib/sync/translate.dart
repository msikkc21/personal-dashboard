import '../data/api.dart';
import '../data/queue.dart';

/// Bentuk payload sama dengan yang dibuat form manual.
Map<String, dynamic> draftPayload(Map<String, dynamic> d) {
  final transfer = d['type'] == 'TRANSFER';
  return {
    'type': d['type'],
    'amount': (d['amount'] as num).round(),
    'accountId': d['accountId'],
    if (d['note'] != null) 'note': d['note'],
    if (!transfer) 'category': d['category'],
    if (transfer) 'toAccountId': d['toAccountId'],
    if (transfer && (d['fee'] as num? ?? 0) > 0) 'fee': (d['fee'] as num).round(),
    if (transfer && d['goalId'] != null) 'goalId': d['goalId'],
  };
}

/// Terjemahkan kalimat yang masih menunggu. Melempar [Unreachable] atau [Unauthorized].
Future<void> translate(QueueStore store, Api api) async {
  for (final s in await store.sentences()) {
    if (s.drafts != null || s.error != null) continue;
    try {
      final drafts = await api.parse(s.text, receipt: s.receipt);
      // Waktu cetak struk tanpa zona, jadi dibaca sebagai waktu HP.
      final printed = drafts.isEmpty ? null : DateTime.tryParse(drafts.first['occurredAt'] as String? ?? '');
      await store.setDrafts(s.id, [for (final d in drafts) draftPayload(d)], at: printed);
    } on Rejected catch (e) {
      await store.failSentence(s.id, e.message);
    }
  }
}
