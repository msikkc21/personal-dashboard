import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

import '../app_state.dart';
import '../data/queue.dart';
import '../format.dart';

class RecordScreen extends StatefulWidget {
  const RecordScreen({super.key, required this.state, this.editing, this.sentenceId});

  final AppState state;
  final QueueItem? editing;

  /// Diisi kalau [editing] adalah draf dari kalimat.
  final String? sentenceId;

  @override
  State<RecordScreen> createState() => _RecordScreenState();
}

class _RecordScreenState extends State<RecordScreen> {
  final _form = GlobalKey<FormState>();
  late final Map<String, dynamic> _old = widget.editing?.payload ?? {};
  late String _type = _old['type'] as String? ?? 'EXPENSE';
  late final _amount = TextEditingController(text: _number(_old['amount']));
  late final _fee = TextEditingController(text: _number(_old['fee']));
  late final _category = TextEditingController(text: _type == 'TRANSFER' ? '' : _old['category'] as String? ?? '');
  late final _note = TextEditingController(text: _old['note'] as String? ?? '');
  late int? _from = _known(_old['accountId']) ?? _defaultAccount();
  late int? _to = _known(_old['toAccountId']);
  late int? _goal = _old['goalId'] as int?;
  late DateTime _at = widget.editing?.occurredAt ?? DateTime.now();

  static String _number(Object? value) => value is num && value > 0 ? value.round().toString() : '';

  int? _known(Object? id) => widget.state.accounts.any((a) => a['id'] == id) ? id as int : null;

  int? _defaultAccount() {
    final accounts = widget.state.accounts;
    if (accounts.isEmpty) return null;
    return accounts.firstWhere((a) => a['kind'] == 'SPENDING', orElse: () => accounts.first)['id'] as int;
  }

  @override
  void dispose() {
    for (final c in [_amount, _fee, _category, _note]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _pickTime() async {
    final date = await showDatePicker(
      context: context,
      initialDate: _at,
      firstDate: DateTime(2020),
      lastDate: DateTime.now(),
    );
    if (date == null || !mounted) return;
    final time = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(_at));
    if (time == null) return;
    setState(() => _at = DateTime(date.year, date.month, date.day, time.hour, time.minute));
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    final transfer = _type == 'TRANSFER';
    final goals = widget.state.goals.where((g) => g['accountId'] == _to);
    final item = QueueItem(
      id: widget.sentenceId != null ? widget.editing!.id : newClientId(),
      occurredAt: _at,
      payload: {
        'type': _type,
        'amount': int.parse(_amount.text),
        'accountId': _from,
        if (_note.text.trim().isNotEmpty) 'note': _note.text.trim(),
        if (!transfer) 'category': _category.text.trim(),
        if (transfer) 'toAccountId': _to,
        if (transfer && _fee.text.isNotEmpty) 'fee': int.parse(_fee.text),
        if (transfer && goals.any((g) => g['id'] == _goal)) 'goalId': _goal,
      },
    );
    var saved = true;
    if (widget.sentenceId != null) {
      await widget.state.takeDraft(widget.sentenceId!, item.id, keep: item);
    } else {
      saved = await widget.state.save(item, replacing: widget.editing?.id);
    }
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(saved ? 'Tersimpan di HP' : 'Catatan itu sudah terkirim, tidak bisa diubah')),
    );
    Navigator.pop(context);
  }

  Widget _money(TextEditingController controller, String label, {bool required = true}) => TextFormField(
    controller: controller,
    keyboardType: TextInputType.number,
    inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(10)],
    decoration: InputDecoration(labelText: label, prefixText: 'Rp '),
    validator: (v) => required && (int.tryParse(v ?? '') ?? 0) <= 0 ? 'Isi nominalnya' : null,
  );

  Widget _account(String label, int? value, void Function(int?) onChanged, {int? exclude}) =>
      DropdownButtonFormField<int>(
        key: ValueKey('$label-$exclude'),
        initialValue: value == exclude ? null : value,
        decoration: InputDecoration(labelText: label),
        items: [
          for (final a in widget.state.accounts)
            if (a['id'] != exclude) DropdownMenuItem(value: a['id'] as int, child: Text(a['name'] as String)),
        ],
        onChanged: (v) => setState(() => onChanged(v)),
        validator: (v) => v == null ? 'Pilih akun' : null,
      );

  @override
  Widget build(BuildContext context) {
    final transfer = _type == 'TRANSFER';
    final goals = widget.state.goals.where((g) => g['accountId'] == _to).toList();
    return Scaffold(
      appBar: AppBar(title: Text(widget.editing == null ? 'Catat' : 'Ubah catatan')),
      body: widget.state.accounts.isEmpty
          ? const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Text(
                  'Hubungkan ke server sekali dulu supaya daftar akun tersimpan di HP.',
                  textAlign: TextAlign.center,
                ),
              ),
            )
          : Form(
              key: _form,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  SegmentedButton<String>(
                    segments: [for (final t in typeLabels.entries) ButtonSegment(value: t.key, label: Text(t.value))],
                    selected: {_type},
                    onSelectionChanged: (v) => setState(() => _type = v.first),
                  ),
                  const SizedBox(height: 12),
                  _money(_amount, 'Nominal'),
                  _account(transfer ? 'Dari' : 'Sumber dana', _from, (v) => _from = v),
                  if (transfer) ...[
                    _account('Ke', _to, (v) => _to = v, exclude: _from),
                    _money(_fee, 'Biaya admin (opsional)', required: false),
                    if (goals.isNotEmpty)
                      DropdownButtonFormField<int?>(
                        key: ValueKey('goal-$_to'),
                        initialValue: goals.any((g) => g['id'] == _goal) ? _goal : null,
                        decoration: const InputDecoration(labelText: 'Setoran target'),
                        items: [
                          const DropdownMenuItem(value: null, child: Text('Bukan setoran')),
                          for (final g in goals)
                            DropdownMenuItem(value: g['id'] as int, child: Text(g['name'] as String)),
                        ],
                        onChanged: (v) => _goal = v,
                      ),
                  ] else
                    TextFormField(
                      controller: _category,
                      maxLength: 50,
                      textCapitalization: TextCapitalization.sentences,
                      decoration: const InputDecoration(labelText: 'Kategori', counterText: ''),
                      validator: (v) => (v ?? '').trim().isEmpty ? 'Isi kategorinya' : null,
                    ),
                  TextFormField(
                    controller: _note,
                    maxLength: 191,
                    decoration: const InputDecoration(labelText: 'Catatan (opsional)', counterText: ''),
                  ),
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: const Icon(Icons.schedule),
                    title: Text(dateTime(_at)),
                    trailing: const Text('Ubah'),
                    onTap: _pickTime,
                  ),
                  const SizedBox(height: 12),
                  FilledButton(onPressed: _save, child: const Text('Simpan')),
                ],
              ),
            ),
    );
  }
}
