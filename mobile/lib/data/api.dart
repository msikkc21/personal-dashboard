import 'dart:convert';

import 'package:http/http.dart' as http;

/// Server tidak terjangkau atau sedang bermasalah: coba lagi nanti.
class Unreachable implements Exception {
  Unreachable([this.message]);

  /// Pesan dari server, kalau servernya sempat menjawab.
  final String? message;
}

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

  Future<List<Map<String, dynamic>>> history() async {
    final data = await _send('GET', '/transactions?limit=100');
    if (data is! List) throw Unreachable();
    return data.cast<Map<String, dynamic>>();
  }

  /// Tanpa [date]: jadwal rutin.
  Future<Map<String, dynamic>> schedule([String? date]) async {
    final data = await _send('GET', date == null ? '/schedule' : '/schedule?date=$date');
    if (data is! Map<String, dynamic>) throw Unreachable();
    return data;
  }

  Future<void> postTransaction(Map<String, dynamic> body) => _send('POST', '/transactions', body);

  /// Terjemahkan kalimat menjadi draf transaksi. Server tidak menyimpan apa pun.
  Future<List<Map<String, dynamic>>> parse(String text, {bool receipt = false}) async {
    final data = await _send('POST', '/ai/parse-expense', {
      'text': text,
      'preview': true,
      if (receipt) 'receipt': true,
    }, const Duration(seconds: 45));
    if (data is! List) throw Unreachable();
    return data.cast<Map<String, dynamic>>();
  }

  Future<Object?> _send(
    String method,
    String path, [
    Map<String, dynamic>? body,
    Duration limit = const Duration(seconds: 10),
  ]) async {
    final http.Response response;
    try {
      final request = http.Request(method, Uri.parse('$baseUrl/api$path'))
        ..headers['Authorization'] = 'Bearer $token'
        ..headers['Content-Type'] = 'application/json';
      if (body != null) request.body = jsonEncode(body);
      response = await http.Response.fromStream(await _client.send(request).timeout(limit)).timeout(limit);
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
    throw Unreachable(data is Map && data['error'] is String ? data['error'] as String : null);
  }
}
