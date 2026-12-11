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

/// Kalimat yang diketik. [drafts] null berarti belum diterjemahkan.
class Sentence {
  Sentence({
    required this.id,
    required this.createdAt,
    required this.text,
    this.receipt = false,
    this.drafts,
    this.error,
  });

  final String id;
  final DateTime createdAt;
  final String text;

  /// [text] adalah hasil baca foto struk.
  final bool receipt;
  final List<QueueItem>? drafts;
  final String? error;
}

const _sentences =
    'CREATE TABLE sentences (id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, text TEXT NOT NULL, drafts TEXT, error TEXT, receipt INTEGER NOT NULL DEFAULT 0)';

/// Antrean transaksi dan cache kecil, disimpan di HP.
class QueueStore {
  QueueStore(this._db);

  final Database _db;

  static Future<QueueStore> open(String path, {DatabaseFactory? factory}) async {
    final db = await (factory ?? databaseFactory).openDatabase(
      path,
      options: OpenDatabaseOptions(
        version: 3,
        onUpgrade: (db, from, _) =>
            db.execute(from < 2 ? _sentences : 'ALTER TABLE sentences ADD COLUMN receipt INTEGER NOT NULL DEFAULT 0'),
        onCreate: (db, _) async {
          await db.execute(
            'CREATE TABLE queue (id TEXT PRIMARY KEY, occurred_at INTEGER NOT NULL, payload TEXT NOT NULL, attempted INTEGER NOT NULL DEFAULT 0, error TEXT)',
          );
          await db.execute('CREATE TABLE cache (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
          await db.execute(_sentences);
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

  Future<List<Sentence>> sentences() async {
    final rows = await _db.query('sentences', orderBy: 'created_at, rowid');
    return rows.map((r) {
      final at = DateTime.fromMillisecondsSinceEpoch(r['created_at'] as int);
      final drafts = r['drafts'] as String?;
      return Sentence(
        id: r['id'] as String,
        createdAt: at,
        text: r['text'] as String,
        error: r['error'] as String?,
        receipt: r['receipt'] == 1,
        drafts: drafts == null
            ? null
            : [
                for (final d in jsonDecode(drafts) as List)
                  QueueItem(
                    id: d['id'] as String,
                    // Struk bisa membawa waktunya sendiri.
                    occurredAt: d['at'] == null ? at : DateTime.fromMillisecondsSinceEpoch(d['at'] as int),
                    payload: d['payload'] as Map<String, dynamic>,
                  ),
              ],
      );
    }).toList();
  }

  Future<void> addSentence(String text, DateTime at, {bool receipt = false}) => _db.insert('sentences', {
    'id': newClientId(),
    'created_at': at.millisecondsSinceEpoch,
    'text': text,
    'receipt': receipt ? 1 : 0,
  });

  /// Id draf dibuat di sini dan dipakai sebagai clientId, jadi satu draf hanya bisa tersimpan sekali.
  Future<void> setDrafts(String id, List<Map<String, dynamic>> payloads, {DateTime? at}) => _db.update(
    'sentences',
    {
      'drafts': jsonEncode([
        for (final p in payloads) {'id': newClientId(), 'payload': p, if (at != null) 'at': at.millisecondsSinceEpoch},
      ]),
    },
    where: 'id = ?',
    whereArgs: [id],
  );

  Future<void> failSentence(String id, String message) =>
      _db.update('sentences', {'error': message}, where: 'id = ?', whereArgs: [id]);

  Future<void> removeSentence(String id) => _db.delete('sentences', where: 'id = ?', whereArgs: [id]);

  /// Keluarkan satu draf; kalau [keep] diisi, masukkan ke antrean sekaligus.
  Future<void> takeDraft(String sentenceId, String draftId, {QueueItem? keep}) => _db.transaction((txn) async {
    final rows = await txn.query('sentences', where: 'id = ?', whereArgs: [sentenceId]);
    if (rows.isEmpty || rows.first['drafts'] == null) return;
    final drafts = jsonDecode(rows.first['drafts'] as String) as List;
    final rest = drafts.where((d) => d['id'] != draftId).toList();
    if (rest.length == drafts.length) return;
    if (keep != null) {
      await txn.insert('queue', {
        'id': keep.id,
        'occurred_at': keep.occurredAt.millisecondsSinceEpoch,
        'payload': jsonEncode(keep.payload),
      });
    }
    if (rest.isEmpty) {
      await txn.delete('sentences', where: 'id = ?', whereArgs: [sentenceId]);
    } else {
      await txn.update('sentences', {'drafts': jsonEncode(rest)}, where: 'id = ?', whereArgs: [sentenceId]);
    }
  });

  Future<String?> read(String key) async {
    final rows = await _db.query('cache', where: 'key = ?', whereArgs: [key]);
    return rows.isEmpty ? null : rows.first['value'] as String;
  }

  Future<void> write(String key, String value) =>
      _db.insert('cache', {'key': key, 'value': value}, conflictAlgorithm: ConflictAlgorithm.replace);
}
