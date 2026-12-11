import 'dart:async';

import 'package:home_widget/home_widget.dart';
import 'package:material_ui/material_ui.dart';

import 'app_state.dart';
import 'screens/history.dart';
import 'screens/home.dart';
import 'screens/queue.dart';
import 'screens/record.dart';
import 'screens/sentences.dart';
import 'screens/settings.dart';
import 'sync/background.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final state = AppState(await openStore());
  await state.load();
  await scheduleBackgroundSend();
  runApp(CommandCenterApp(state: state));
}

class CommandCenterApp extends StatelessWidget {
  const CommandCenterApp({super.key, required this.state});

  final AppState state;

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Command Center',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(seedColor: Colors.cyan, brightness: Brightness.dark),
      scaffoldBackgroundColor: Colors.black,
      cardTheme: const CardThemeData(color: Color(0xFF111111)),
    ),
    home: Shell(state: state),
  );
}

class Shell extends StatefulWidget {
  const Shell({super.key, required this.state});

  final AppState state;

  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> with WidgetsBindingObserver {
  late int _tab = widget.state.configured ? 0 : 3;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.state.refresh();
    // Tombol di widget: baik app baru dibuka maupun sudah berjalan.
    HomeWidget.initiallyLaunchedFromHomeWidget().then(_fromWidget);
    _widgetClicks = HomeWidget.widgetClicked.listen(_fromWidget);
  }

  StreamSubscription<Uri?>? _widgetClicks;

  void _fromWidget(Uri? uri) {
    if (uri == null || !mounted || !widget.state.configured) return;
    Navigator.of(context).popUntil((route) => route.isFirst);
    setState(() => _tab = 0);
    if (uri.host == 'record') {
      Navigator.push(context, MaterialPageRoute(builder: (_) => RecordScreen(state: widget.state)));
    } else if (uri.host == 'receipt') {
      captureReceipt(context, widget.state);
    }
  }

  @override
  void dispose() {
    _widgetClicks?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState lifecycle) {
    // Background mungkin sudah mengirim sebagian: baca ulang antrean dulu.
    if (lifecycle == AppLifecycleState.resumed) widget.state.reloadQueue().then((_) => widget.state.refresh());
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.state,
    builder: (context, _) {
      final state = widget.state;
      return Scaffold(
        appBar: AppBar(
          title: Text(const ['Command Center', 'Riwayat', 'Antrean', 'Pengaturan'][_tab]),
          bottom: state.busy
              ? const PreferredSize(preferredSize: Size.fromHeight(2), child: LinearProgressIndicator(minHeight: 2))
              : null,
        ),
        body: SafeArea(
          child: [
            HomeScreen(state: state),
            HistoryScreen(state: state),
            QueueScreen(state: state),
            SettingsScreen(state: state),
          ][_tab],
        ),
        floatingActionButton: _tab == 3
            ? null
            : FloatingActionButton.extended(
                onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => RecordScreen(state: state))),
                icon: const Icon(Icons.add),
                label: const Text('Catat'),
              ),
        bottomNavigationBar: NavigationBar(
          selectedIndex: _tab,
          onDestinationSelected: (i) => setState(() => _tab = i),
          destinations: [
            const NavigationDestination(icon: Icon(Icons.home_outlined), label: 'Beranda'),
            const NavigationDestination(icon: Icon(Icons.receipt_long_outlined), label: 'Riwayat'),
            NavigationDestination(
              icon: Badge(
                isLabelVisible: state.queue.isNotEmpty,
                label: Text('${state.queue.length}'),
                child: const Icon(Icons.outbox_outlined),
              ),
              label: 'Antrean',
            ),
            const NavigationDestination(icon: Icon(Icons.settings_outlined), label: 'Pengaturan'),
          ],
        ),
      );
    },
  );
}
