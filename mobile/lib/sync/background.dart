import 'package:flutter/widgets.dart';
import 'package:path/path.dart';
import 'package:sqflite/sqflite.dart';
import 'package:workmanager/workmanager.dart';

import '../data/api.dart';
import '../data/queue.dart';
import '../data/settings.dart';
import 'sender.dart';

Future<QueueStore> openStore() async => QueueStore.open(join(await getDatabasesPath(), 'command_center.db'));

@pragma('vm:entry-point')
void callbackDispatcher() {
  Workmanager().executeTask((task, input) async {
    WidgetsFlutterBinding.ensureInitialized();
    final settings = await Settings.load();
    if (settings.url.isEmpty) return true;
    await flush(await openStore(), Api(settings.url, settings.token));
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
