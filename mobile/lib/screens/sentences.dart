import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';

import '../app_state.dart';
import '../data/queue.dart';
import '../format.dart';
import '../receipt.dart';
import 'queue.dart';
import 'record.dart';

/// Pilih sumber foto struk, baca teksnya, dan masukkan ke antrean terjemahan.
Future<void> captureReceipt(BuildContext context, AppState state) async {
  if (state.reading) return;
  final source = await showModalBottomSheet<ImageSource>(
    context: context,
    builder: (context) => SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          ListTile(
            leading: const Icon(Icons.photo_camera),
            title: const Text('Foto struk'),
            onTap: () => Navigator.pop(context, ImageSource.camera),
          ),
          ListTile(
            leading: const Icon(Icons.photo_library),
            title: const Text('Pilih dari galeri'),
            onTap: () => Navigator.pop(context, ImageSource.gallery),
          ),
        ],
      ),
    ),
  );
  if (source == null || !context.mounted) return;
  final messenger = ScaffoldMessenger.of(context);
  state.setReading(true);
  try {
    final text = await readReceipt(source);
    if (text == null) return;
    if (text.isEmpty) {
      messenger.showSnackBar(const SnackBar(content: Text('Tidak ada teks terbaca. Coba foto lebih terang.')));
    } else {
      await state.addSentence(text, receipt: true);
    }
  } catch (error) {
    debugPrint('struk gagal dibaca: $error');
    messenger.showSnackBar(const SnackBar(content: Text('Struk gagal dibaca.')));
  } finally {
    state.setReading(false);
  }
}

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
      if (draft.occurredAt != sentence.createdAt) dateTime(draft.occurredAt),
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
          Text(
            '${s.receipt ? 'Foto struk' : '"${s.text}"'} · ${dateTime(s.createdAt)}',
            style: Theme.of(context).textTheme.bodySmall,
          ),
          const SizedBox(height: 8),
          if (s.drafts != null)
            for (final d in s.drafts!) _draft(s, d)
          else ...[
            Text(s.error ?? 'Menunggu diterjemahkan', style: const TextStyle(color: Colors.amber)),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                TextButton(onPressed: () => widget.state.removeSentence(s.id), child: const Text('Buang')),
                if (!s.receipt)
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
      if (widget.state.reading) const LinearProgressIndicator(),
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
          suffixIcon: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              IconButton(
                tooltip: 'Foto struk',
                icon: const Icon(Icons.photo_camera_outlined),
                onPressed: widget.state.reading ? null : () => captureReceipt(context, widget.state),
              ),
              IconButton(tooltip: 'Kirim', icon: const Icon(Icons.send), onPressed: _submit),
            ],
          ),
        ),
      ),
      for (final s in widget.state.sentences) _sentence(s),
      const SizedBox(height: 12),
    ],
  );
}
