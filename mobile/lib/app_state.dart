import 'dart:convert';

import 'package:flutter/foundation.dart';

import 'data/api.dart';
import 'data/queue.dart';
import 'data/settings.dart';
import 'sync/sender.dart';
import 'sync/translate.dart';
import 'widget_sync.dart';

class AppState extends ChangeNotifier {
  AppState(this.store);

  final QueueStore store;

  String url = '';
  String token = '';
  Map<String, dynamic>? summary;
  DateTime? fetchedAt;
  List<Map<String, dynamic>> history = [];
  List<QueueItem> queue = [];
  List<Sentence> sentences = [];
  String? message;
  bool busy = false;

  /// Sedang membaca foto struk.
  bool reading = false;

  void setReading(bool value) {
    reading = value;
    notifyListeners();
  }

  bool _again = false;

  bool get configured => url.isNotEmpty && token.isNotEmpty;
  List<Map<String, dynamic>> get accounts => _list('accounts');
  List<Map<String, dynamic>> get goals => _list('goals');
  List<Map<String, dynamic>> _list(String key) => ((summary?[key] ?? []) as List).cast<Map<String, dynamic>>();

  Future<void> load() async {
    final settings = await Settings.load();
    url = settings.url;
    token = settings.token;
    final cached = await store.read('summary');
    if (cached != null) summary = jsonDecode(cached) as Map<String, dynamic>;
    fetchedAt = DateTime.tryParse(await store.read('fetchedAt') ?? '');
    final rows = await store.read('history');
    if (rows != null) history = (jsonDecode(rows) as List).cast<Map<String, dynamic>>();
    await reloadQueue();
  }

  Future<void> reloadQueue() async {
    queue = await store.all();
    sentences = await store.sentences();
    notifyListeners();
  }

  /// Kirim antrean lalu ambil saldo terbaru. Aman dipanggil kapan saja.
  Future<void> refresh() async {
    if (!configured) return;
    if (busy) {
      _again = true; // ulangi setelah yang sedang jalan selesai
      return;
    }
    busy = true;
    notifyListeners();
    try {
      final api = Api(url, token);
      final result = await flush(store, api);
      if (result == SendResult.unauthorized) throw Unauthorized();
      final fresh = await api.summary();
      summary = fresh;
      fetchedAt = DateTime.now();
      await store.write('summary', jsonEncode(fresh));
      await store.write('fetchedAt', fetchedAt!.toIso8601String());
      message = null;
      history = await api.history();
      await store.write('history', jsonEncode(history));
      notifyListeners(); // saldo tampil dulu, AI bisa agak lama
      await syncWidget(store, api);
      await translate(store, api);
    } on Unauthorized {
      message = 'Token salah. Periksa di Pengaturan.';
    } on Unreachable catch (e) {
      message = e.message ?? 'Server tidak terjangkau. Catatan tetap tersimpan di HP.';
    } on Rejected catch (e) {
      message = e.message;
    } finally {
      busy = false;
      await reloadQueue();
    }
    if (_again) {
      _again = false;
      await refresh();
    }
  }

  /// Simpan di HP dulu, kirim menyusul. False kalau item yang diedit sudah terkirim.
  Future<bool> save(QueueItem item, {String? replacing}) async {
    if (replacing == null) {
      await store.add(item);
    } else if (!await store.replace(replacing, item)) {
      await reloadQueue();
      return false;
    }
    await reloadQueue();
    refresh(); // sengaja tidak ditunggu
    return true;
  }

  Future<void> addSentence(String text, {bool receipt = false}) async {
    await store.addSentence(text, DateTime.now(), receipt: receipt);
    await reloadQueue();
    refresh(); // sengaja tidak ditunggu
  }

  Future<void> removeSentence(String id) async {
    await store.removeSentence(id);
    await reloadQueue();
  }

  /// Draf disetujui ([keep]) atau dibuang (null).
  Future<void> takeDraft(String sentenceId, String draftId, {QueueItem? keep}) async {
    await store.takeDraft(sentenceId, draftId, keep: keep);
    await reloadQueue();
    if (keep != null) refresh();
  }

  Future<void> delete(String id) async {
    await store.remove(id);
    await reloadQueue();
  }

  Future<void> saveSettings(String newUrl, String newToken) async {
    await Settings.save(newUrl, newToken);
    final settings = await Settings.load();
    url = settings.url;
    token = settings.token;
    message = null;
    notifyListeners();
    await refresh();
  }
}
