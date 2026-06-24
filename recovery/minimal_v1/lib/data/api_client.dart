import 'dart:convert';
import 'dart:io';

import 'models.dart';

class ApiException implements Exception {
  const ApiException(this.message, [this.statusCode]);

  final String message;
  final int? statusCode;

  @override
  String toString() => message;
}

class ApiClient {
  ApiClient({HttpClient? client}) : _client = client ?? HttpClient();

  static const baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://api.zauto.click/v2',
  );

  final HttpClient _client;

  Future<AuthSession> login(String phone, String password) async {
    final payload = await _request(
      'POST',
      '/login',
      body: {'login_name': phone, 'password': password},
    );
    final data = _map(payload['data'] ?? payload);
    final userJson = _map(data['user'] ?? data['profile'] ?? const {});
    final accessToken = '${data['access_token'] ?? data['accessToken'] ?? ''}';
    if (accessToken.isEmpty) {
      throw const ApiException('Máy chủ không trả về access token.');
    }
    return AuthSession(
      accessToken: accessToken,
      refreshToken: '${data['refresh_token'] ?? data['refreshToken'] ?? ''}',
      user: AppUser.fromJson(userJson),
    );
  }

  Future<void> register({
    required String phone,
    required String password,
  }) async {
    await _request(
      'POST',
      '/register',
      body: {
        'phone': phone,
        'password': password,
        'confirm_password': password,
      },
    );
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final uri = Uri.parse('$baseUrl$path');
    final request = await _client
        .openUrl(method, uri)
        .timeout(const Duration(seconds: 30));
    request.headers.contentType = ContentType.json;
    request.headers.set(HttpHeaders.acceptHeader, 'application/json');
    if (body != null) request.write(jsonEncode(body));
    final response = await request.close().timeout(const Duration(seconds: 30));
    final text = await response.transform(utf8.decoder).join();
    final dynamic decoded = text.isEmpty
        ? <String, dynamic>{}
        : jsonDecode(text);
    final result = _map(decoded);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        '${result['message'] ?? result['error'] ?? 'Yêu cầu thất bại'}',
        response.statusCode,
      );
    }
    return result;
  }

  static Map<String, dynamic> _map(dynamic value) =>
      value is Map<String, dynamic>
      ? value
      : Map<String, dynamic>.from(value as Map);
}
