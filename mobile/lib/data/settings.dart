import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'api.dart';

/// Alamat server dan token, disimpan terenkripsi.
class Settings {
  static const _storage = FlutterSecureStorage();

  static Future<({String url, String token})> load() async =>
      (url: await _storage.read(key: 'url') ?? '', token: await _storage.read(key: 'token') ?? '');

  static Future<void> save(String url, String token) async {
    await _storage.write(key: 'url', value: normalizeUrl(url));
    await _storage.write(key: 'token', value: token.trim());
  }
}
