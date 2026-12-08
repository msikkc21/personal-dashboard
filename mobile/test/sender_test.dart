import 'dart:convert';

import 'package:command_center/data/api.dart';
import 'package:command_center/data/queue.dart';
import 'package:command_center/format.dart';
import 'package:command_center/sync/sender.dart';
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

  test('format', () {
    expect(rupiah(2540976), 'Rp 2.540.976');
    expect(rupiah(-500), '-Rp 500');
    expect(normalizeUrl(' 100.1.2.3:4000/ '), 'http://100.1.2.3:4000');
  });
}
