import 'dart:convert';

import 'package:flutter/widgets.dart';
import 'package:path/path.dart';
import 'package:sqflite/sqflite.dart';
import 'package:workmanager/workmanager.dart';

import '../data/api.dart';
import '../data/queue.dart';
import '../data/settings.dart';
import 'sender.dart';
import '../widget_sync.dart';

Future<QueueStore> openStore() async => QueueStore.open(join(await getDatabasesPath(), 'command_center.db'));

@pragma('vm:entry-point')
void callbackDispatcher() {
  Workmanager().executeTask((task, input) async {
    WidgetsFlutterBinding.ensureInitialized();
    final settings = await Settings.load();
    if (settings.url.isEmpty) return true;
    final store = await openStore();
    final api = Api(settings.url, settings.token);
    if (await flush(store, api) != SendResult.done) return true;
    try {
      await store.write('summary', jsonEncode(await api.summary()));
      await store.write('fetchedAt', DateTime.now().toIso8601String());
      await syncWidget(store, api); // widget tetap segar walau app tidak dibuka
    } on Exception catch (error) {
      debugPrint('sinkron background gagal: $error');
    }
    return true; // yang belum terkirim dicoba lagi di jadwal berikutnya
  });
}

Future<void> scheduleBackgroundSend() async {
  await Workmanager().initialize(callbackDispatcher);
  await Workmanager().registerPeriodicTask(
    'kirim-antrean',
    'kirim-antrean',
    frequency: const Duration(minutes: 15),
    constraints: Constraints(networkType: NetworkType.connected),
    existingWorkPolicy: ExistingPeriodicWorkPolicy.keep,
  );
}
