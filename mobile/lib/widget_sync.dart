import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:home_widget/home_widget.dart';

import 'data/api.dart';
import 'data/queue.dart';
import 'format.dart';

const _widgets = ['DashboardWidget', 'DashboardWidgetSmall'];

String _day(DateTime t) => '${t.year}-${two(t.month)}-${two(t.day)}';

/// Waktu widget perlu digambar ulang: tiap pergantian blok sampai besok, dan tengah malam.
List<DateTime> boundaries(List<dynamic> blocks, DateTime now) {
  final times = <DateTime>{};
  for (var offset = 0; offset < 2; offset++) {
    final minutes = [
      0,
      for (final b in blocks) ...[b['startMin'] as int, b['endMin'] as int],
    ];
    times.addAll(minutes.map((m) => DateTime(now.year, now.month, now.day + offset, 0, m)));
  }
  return times.where((t) => t.isAfter(now)).toList()..sort();
}

/// Ambil jadwal, simpan, lalu gambar ulang widget. Saldo dibaca dari salinan di HP.
/// Melempar [Unreachable] atau [Unauthorized]; kegagalan widget sendiri hanya dicatat.
Future<void> syncWidget(QueueStore store, Api api) async {
  final today = _day(DateTime.now());
  final routine = (await api.schedule())['blocks'] as List;
  final day = await api.schedule(today);
  final special = day['source'] == 'DAY' ? day['blocks'] as List : null;

  try {
    final summary = await store.read('summary');
    if (summary != null) {
      await HomeWidget.saveWidgetData<String>('money', rupiah(jsonDecode(summary)['spendable'] as num));
    }
    await HomeWidget.saveWidgetData<String>('routine_blocks', jsonEncode(routine));
    await HomeWidget.saveWidgetData<String>('day_date', special == null ? null : today);
    await HomeWidget.saveWidgetData<String>('day_blocks', special == null ? null : jsonEncode(special));
    final times = boundaries([...routine, ...?special], DateTime.now());
    for (final widget in _widgets) {
      await HomeWidget.updateWidget(androidName: widget);
      await HomeWidget.scheduleWidgetUpdates(times, androidName: widget);
    }
  } catch (error) {
    debugPrint('widget gagal diperbarui: $error');
  }
}
