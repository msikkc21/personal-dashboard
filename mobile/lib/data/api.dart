import 'dart:convert';

import 'package:http/http.dart' as http;

/// Server tidak terjangkau atau sedang bermasalah: coba lagi nanti.
class Unreachable implements Exception {}

/// Token salah.
class Unauthorized implements Exception {}

/// Server menolak datanya: mengulang tidak akan membantu.
class Rejected implements Exception {
  Rejected(this.message);
  final String message;
}

String normalizeUrl(String input) {
  var url = input.trim().replaceAll(RegExp(r'/+$'), '');
  if (url.isNotEmpty && !url.contains('://')) url = 'http://$url';
  return url;
}

class Api {
  Api(this.baseUrl, this.token, {http.Client? client}) : _client = client ?? http.Client();

  final String baseUrl;
  final String token;
  final http.Client _client;

  Future<void> check() => _send('GET', '/auth/check');

  Future<Map<String, dynamic>> summary() async => await _send('GET', '/finance/summary') as Map<String, dynamic>;

  Future<void> postTransaction(Map<String, dynamic> body) => _send('POST', '/transactions', body);

  Future<Object?> _send(String method, String path, [Map<String, dynamic>? body]) async {
    final http.Response response;
    try {
      final request = http.Request(method, Uri.parse('$baseUrl/api$path'))
        ..headers['Authorization'] = 'Bearer $token'
        ..headers['Content-Type'] = 'application/json';
      if (body != null) request.body = jsonEncode(body);
      response = await http.Response.fromStream(await _client.send(request).timeout(const Duration(seconds: 10)))
          .timeout(const Duration(seconds: 10));
    } catch (_) {
      throw Unreachable();
    }

    final status = response.statusCode;
    if (status == 401) throw Unauthorized();
    Object? data;
    try {
      data = response.body.isEmpty ? null : jsonDecode(utf8.decode(response.bodyBytes));
    } catch (_) {
      throw Unreachable(); // bukan server kita (mis. halaman login Wi-Fi)
    }
    if (status >= 200 && status < 300) return data;
    if (const {400, 404, 409, 413}.contains(status) && data is Map && data['error'] is String) {
      throw Rejected(data['error'] as String);
    }
    throw Unreachable();
  }
}
