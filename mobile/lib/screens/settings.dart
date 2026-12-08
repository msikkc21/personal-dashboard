import 'package:material_ui/material_ui.dart';

import '../app_state.dart';
import '../data/api.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, required this.state});

  final AppState state;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  late final _url = TextEditingController(text: widget.state.url);
  late final _token = TextEditingController(text: widget.state.token);
  String? _result;

  @override
  void dispose() {
    _url.dispose();
    _token.dispose();
    super.dispose();
  }

  Future<void> _test() async {
    setState(() => _result = 'Mencoba…');
    String result;
    try {
      await Api(normalizeUrl(_url.text), _token.text.trim()).check();
      result = 'Tersambung.';
    } on Unauthorized {
      result = 'Server ada, tapi token salah.';
    } catch (_) {
      result = 'Tidak terjangkau. Cek alamat dan Tailscale.';
    }
    if (mounted) setState(() => _result = result);
  }

  Future<void> _save() async {
    await widget.state.saveSettings(_url.text, _token.text);
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Pengaturan disimpan')));
  }

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.all(16),
    children: [
      TextField(
        controller: _url,
        keyboardType: TextInputType.url,
        autocorrect: false,
        decoration: const InputDecoration(labelText: 'Alamat server', hintText: 'http://100.x.y.z:4000'),
      ),
      TextField(
        controller: _token,
        obscureText: true,
        autocorrect: false,
        enableSuggestions: false,
        decoration: const InputDecoration(labelText: 'Token (APP_TOKEN)'),
      ),
      const SizedBox(height: 16),
      OutlinedButton(onPressed: _test, child: const Text('Tes koneksi')),
      FilledButton(onPressed: _save, child: const Text('Simpan')),
      if (_result != null)
        Padding(
          padding: const EdgeInsets.only(top: 12),
          child: Text(_result!, textAlign: TextAlign.center),
        ),
    ],
  );
}
