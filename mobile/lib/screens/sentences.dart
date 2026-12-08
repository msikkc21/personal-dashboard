import 'package:material_ui/material_ui.dart';

import '../app_state.dart';
import '../data/queue.dart';
import '../format.dart';
import 'queue.dart';
import 'record.dart';

/// Kotak "catat pakai kalimat" beserta draf yang menunggu dicek.
class SentencesPanel extends StatefulWidget {
  const SentencesPanel({super.key, required this.state});

  final AppState state;

  @override
  State<SentencesPanel> createState() => _SentencesPanelState();
}

class _SentencesPanelState extends State<SentencesPanel> {
  final _text = TextEditingController();

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final text = _text.text.trim();
    if (text.isEmpty) return;
    _text.clear();
    FocusScope.of(context).unfocus();
    await widget.state.addSentence(text);
  }

  Widget _draft(Sentence sentence, QueueItem draft) {
    final state = widget.state;
    final p = draft.payload;
    final extra = [
      if (p['note'] != null) p['note'] as String,
      if (p['fee'] != null) 'admin ${rupiah(p['fee'] as num)}',
      for (final g in state.goals)
        if (g['id'] == p['goalId']) 'setoran ${g['name']}',
    ].join(' · ');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(describe(state, draft)),
        if (extra.isNotEmpty) Text(extra, style: Theme.of(context).textTheme.bodySmall),
        Row(
          mainAxisAlignment: MainAxisAlignment.end,
          children: [
            TextButton(onPressed: () => state.takeDraft(sentence.id, draft.id), child: const Text('Buang')),
            TextButton(
              onPressed: () => Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => RecordScreen(state: state, editing: draft, sentenceId: sentence.id),
                ),
              ),
              child: const Text('Ubah'),
            ),
            FilledButton(
              onPressed: () => state.takeDraft(sentence.id, draft.id, keep: draft),
              child: const Text('Simpan'),
            ),
          ],
        ),
      ],
    );
  }

  Widget _sentence(Sentence s) => Card(
    child: Padding(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('"${s.text}" · ${dateTime(s.createdAt)}', style: Theme.of(context).textTheme.bodySmall),
          const SizedBox(height: 8),
          if (s.drafts != null)
            for (final d in s.drafts!) _draft(s, d)
          else ...[
            Text(s.error ?? 'Menunggu diterjemahkan', style: const TextStyle(color: Colors.amber)),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                TextButton(onPressed: () => widget.state.removeSentence(s.id), child: const Text('Buang')),
                TextButton(
                  onPressed: () {
                    _text.text = s.text;
                    widget.state.removeSentence(s.id);
                  },
                  child: const Text('Ubah kalimat'),
                ),
              ],
            ),
          ],
        ],
      ),
    ),
  );

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      TextField(
        controller: _text,
        maxLength: 500,
        minLines: 1,
        maxLines: 3,
        textInputAction: TextInputAction.send,
        onSubmitted: (_) => _submit(),
        decoration: InputDecoration(
          labelText: 'Catat pakai kalimat',
          hintText: 'kopi 18rb pake bri',
          counterText: '',
          border: const OutlineInputBorder(),
          suffixIcon: IconButton(tooltip: 'Kirim', icon: const Icon(Icons.send), onPressed: _submit),
        ),
      ),
      for (final s in widget.state.sentences) _sentence(s),
      const SizedBox(height: 12),
    ],
  );
}
