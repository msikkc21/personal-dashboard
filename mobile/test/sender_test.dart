import 'dart:convert';
import 'dart:io';
import 'dart:ui' show Rect;

import 'package:command_center/data/api.dart';
import 'package:command_center/data/queue.dart';
import 'package:command_center/format.dart';
import 'package:command_center/receipt.dart';
import 'package:command_center/sync/sender.dart';
import 'package:command_center/sync/translate.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

void main() {
  sqfliteFfiInit();
  late QueueStore store;
  final received = <Map<String, dynamic>>[];

  Api server(http.Response Function(Map<String, dynamic> body) reply) => Api(
    'http://v110',
    't',
    client: MockClient((request) async {
      if (request.url.path.endsWith('/auth/check')) return http.Response('{"ok":true}', 200);
      final body = jsonDecode(request.body) as Map<String, dynamic>;
      received.add(body);
      return reply(body);
    }),
  );
  final offline = Api('http://v110', 't', client: MockClient((_) async => throw http.ClientException('offline')));
  final ok = http.Response('{}', 201);

  QueueItem item(String id, int hour, [int amount = 1000]) =>
      QueueItem(id: id, occurredAt: DateTime(2026, 12, 9, hour), payload: {'type': 'EXPENSE', 'amount': amount});

  setUp(() async {
    received.clear();
    store = await QueueStore.open(inMemoryDatabasePath, factory: databaseFactoryFfiNoIsolate);
    for (final row in await store.all()) {
      await store.remove(row.id);
    }
  });

  test('offline: tetap antre dan masih bisa diedit', () async {
    await store.add(item('a', 8));
    expect(await flush(store, offline), SendResult.unreachable);
    expect((await store.all()).single.editable, isTrue);
  });

  test('terkirim urut waktu transaksi, dengan clientId dan occurredAt', () async {
    await store.add(item('siang', 12));
    await store.add(item('pagi', 7));
    expect(await flush(store, server((_) => ok)), SendResult.done);
    expect(received.map((b) => b['clientId']), ['pagi', 'siang']);
    expect(received.first['occurredAt'], DateTime(2026, 12, 9, 7).toUtc().toIso8601String());
    expect(await store.all(), isEmpty);
  });

  test('ditolak: ditandai gagal, yang lain tetap terkirim, tidak diulang', () async {
    await store.add(item('rusak', 7, 1));
    await store.add(item('baik', 8));
    final api = server((b) => b['clientId'] == 'rusak' ? http.Response('{"error":"Akun hilang"}', 409) : ok);
    expect(await flush(store, api), SendResult.done);
    expect((await store.all()).single.error, 'Akun hilang');
    await flush(store, api);
    expect(received.length, 2);
  });

  test('server error setelah terhubung: antre, tidak boleh diedit, dikirim ulang dengan id sama', () async {
    await store.add(item('a', 7));
    expect(await flush(store, server((_) => http.Response('{}', 500))), SendResult.unreachable);
    expect((await store.all()).single.editable, isFalse);
    expect(await store.replace('a', item('b', 7)), isFalse);
    await flush(store, server((_) => ok));
    expect(received.map((b) => b['clientId']), ['a', 'a']);
  });

  test('token salah menghentikan pengiriman', () async {
    await store.add(item('a', 7));
    final api = Api('http://v110', 'x', client: MockClient((_) async => http.Response('{"error":"x"}', 401)));
    expect(await flush(store, api), SendResult.unauthorized);
    expect(await store.all(), hasLength(1));
  });

  test('kalimat: menunggu saat offline, jadi draf, tersimpan sekali', () async {
    for (final s in await store.sentences()) {
      await store.removeSentence(s.id);
    }
    await store.addSentence('kopi 18rb', DateTime(2026, 12, 9, 7));
    await expectLater(translate(store, offline), throwsA(isA<Unreachable>()));
    expect((await store.sentences()).single.drafts, isNull);

    final reply = jsonEncode([
      {'type': 'EXPENSE', 'amount': 18000, 'accountId': 1, 'category': 'Minuman', 'note': null, 'fee': 0},
    ]);
    await translate(store, server((_) => http.Response(reply, 200)));
    expect(await store.all(), isEmpty); // belum disetujui, belum antre

    final sentence = (await store.sentences()).single;
    final draft = sentence.drafts!.single;
    expect(draft.payload, {'type': 'EXPENSE', 'amount': 18000, 'accountId': 1, 'category': 'Minuman'});
    await store.takeDraft(sentence.id, draft.id, keep: draft);
    await store.takeDraft(sentence.id, draft.id, keep: draft); // ketukan dobel
    expect((await store.all()).single.occurredAt, DateTime(2026, 12, 9, 7));
    expect(await store.sentences(), isEmpty);
  });

  test('kalimat ditolak AI: pesannya disimpan, tidak diulang', () async {
    await store.addSentence('halo', DateTime(2026, 12, 9, 7));
    final api = server((_) => http.Response('{"error":"Tidak ada transaksi"}', 400));
    await translate(store, api);
    await translate(store, api);
    expect((await store.sentences()).single.error, 'Tidak ada transaksi');
    expect(received.length, 1);
  });

  test('database versi 2 di HP mendapat kolom struk', () async {
    final path = '${Directory.systemTemp.createTempSync().path}/v2.db';
    final old = await databaseFactoryFfiNoIsolate.openDatabase(
      path,
      options: OpenDatabaseOptions(
        version: 2,
        onCreate: (db, _) => db.execute(
          'CREATE TABLE sentences (id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, text TEXT NOT NULL, drafts TEXT, error TEXT)',
        ),
      ),
    );
    await old.insert('sentences', {'id': 'a', 'created_at': 0, 'text': 'kopi'});
    await old.close();
    final upgraded = await QueueStore.open(path, factory: databaseFactoryFfiNoIsolate);
    expect((await upgraded.sentences()).single.receipt, isFalse);
  });

  test('database versi 1 di HP ditingkatkan tanpa kehilangan antrean', () async {
    final path = '${Directory.systemTemp.createTempSync().path}/lama.db';
    final old = await databaseFactoryFfiNoIsolate.openDatabase(
      path,
      options: OpenDatabaseOptions(
        version: 1,
        onCreate: (db, _) => db.execute(
          'CREATE TABLE queue (id TEXT PRIMARY KEY, occurred_at INTEGER NOT NULL, payload TEXT NOT NULL, attempted INTEGER NOT NULL DEFAULT 0, error TEXT)',
        ),
      ),
    );
    await old.insert('queue', {'id': 'a', 'occurred_at': 0, 'payload': '{}'});
    await old.close();
    final upgraded = await QueueStore.open(path, factory: databaseFactoryFfiNoIsolate);
    expect(await upgraded.all(), hasLength(1));
    expect(await upgraded.sentences(), isEmpty);
  });

  test('struk: dikirim sebagai struk dan memakai waktu cetaknya', () async {
    for (final s in await store.sentences()) {
      await store.removeSentence(s.id);
    }
    await store.addSentence('INDOMARET', DateTime(2026, 12, 9, 20), receipt: true);
    final reply = jsonEncode([
      {'type': 'EXPENSE', 'amount': 45500, 'accountId': 1, 'category': 'Belanja', 'occurredAt': '2026-12-08T14:20'},
    ]);
    await translate(store, server((_) => http.Response(reply, 200)));
    expect(received.single['receipt'], isTrue);
    expect((await store.sentences()).single.drafts!.single.occurredAt, DateTime(2026, 12, 8, 14, 20));
  });

  test('baris struk disatukan kiri ke kanan, teks panjang menyisakan awal dan akhir', () {
    Rect box(double x, double y) => Rect.fromLTWH(x, y, 40, 10);
    expect(
      joinRows([(text: '45.500', box: box(200, 31)), (text: 'TOKO', box: box(0, 0)), (text: 'TOTAL', box: box(0, 30))]),
      'TOKO\nTOTAL  45.500',
    );
    final long = fitReceipt('A${'x' * 5000}Z', 100);
    expect([long.length <= 100, long.startsWith('A'), long.endsWith('Z')], everyElement(isTrue));
  });

  test('format', () {
    expect(rupiah(2540976), 'Rp 2.540.976');
    expect(rupiah(-500), '-Rp 500');
    expect(normalizeUrl(' 100.1.2.3:4000/ '), 'http://100.1.2.3:4000');
  });
}
