import 'dart:convert';
import 'dart:math';

import 'package:sqflite/sqflite.dart';

String newClientId() {
  final random = Random.secure();
  return List.generate(16, (_) => random.nextInt(256).toRadixString(16).padLeft(2, '0')).join();
}

class QueueItem {
  QueueItem({required this.id, required this.occurredAt, required this.payload, this.attempted = false, this.error});

  final String id;
  final DateTime occurredAt;
  final Map<String, dynamic> payload;

  /// Pernah dikirim ke server yang terjangkau, jadi mungkin sudah tersimpan di sana.
  final bool attempted;

  /// Pesan penolakan server; null berarti masih menunggu.
  final String? error;

  bool get editable => !attempted || error != null;

  Map<String, dynamic> get body => {...payload, 'clientId': id, 'occurredAt': occurredAt.toUtc().toIso8601String()};
}

/// Antrean transaksi dan cache kecil, disimpan di HP.
class QueueStore {
  QueueStore(this._db);

  final Database _db;

  static Future<QueueStore> open(String path, {DatabaseFactory? factory}) async {
    final db = await (factory ?? databaseFactory).openDatabase(
      path,
      options: OpenDatabaseOptions(
        version: 1,
        onCreate: (db, _) async {
          await db.execute(
            'CREATE TABLE queue (id TEXT PRIMARY KEY, occurred_at INTEGER NOT NULL, payload TEXT NOT NULL, attempted INTEGER NOT NULL DEFAULT 0, error TEXT)',
          );
          await db.execute('CREATE TABLE cache (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
        },
      ),
    );
    return QueueStore(db);
  }

  Future<List<QueueItem>> all() async {
    final rows = await _db.query('queue', orderBy: 'occurred_at, rowid');
    return rows
        .map(
          (r) => QueueItem(
            id: r['id'] as String,
            occurredAt: DateTime.fromMillisecondsSinceEpoch(r['occurred_at'] as int),
            payload: jsonDecode(r['payload'] as String) as Map<String, dynamic>,
            attempted: r['attempted'] == 1,
            error: r['error'] as String?,
          ),
        )
        .toList();
  }

  Future<void> add(QueueItem item) => _db.insert('queue', {
    'id': item.id,
    'occurred_at': item.occurredAt.millisecondsSinceEpoch,
    'payload': jsonEncode(item.payload),
  });

  /// Ganti item yang diedit. False kalau sudah terkirim atau sedang dikirim.
  Future<bool> replace(String oldId, QueueItem item) => _db.transaction((txn) async {
    final removed = await txn.delete(
      'queue',
      where: 'id = ? AND (attempted = 0 OR error IS NOT NULL)',
      whereArgs: [oldId],
    );
    if (removed == 0) return false;
    await txn.insert('queue', {
      'id': item.id,
      'occurred_at': item.occurredAt.millisecondsSinceEpoch,
      'payload': jsonEncode(item.payload),
    });
    return true;
  });

  /// False kalau itemnya sudah tidak ada.
  Future<bool> markAttempted(String id) async =>
      await _db.update('queue', {'attempted': 1}, where: 'id = ?', whereArgs: [id]) > 0;

  Future<void> fail(String id, String message) =>
      _db.update('queue', {'error': message}, where: 'id = ?', whereArgs: [id]);

  Future<void> remove(String id) => _db.delete('queue', where: 'id = ?', whereArgs: [id]);

  Future<String?> read(String key) async {
    final rows = await _db.query('cache', where: 'key = ?', whereArgs: [key]);
    return rows.isEmpty ? null : rows.first['value'] as String;
  }

  Future<void> write(String key, String value) =>
      _db.insert('cache', {'key': key, 'value': value}, conflictAlgorithm: ConflictAlgorithm.replace);
}
