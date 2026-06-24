import 'dart:convert';
import 'dart:io';

class ApiException implements Exception {
  const ApiException(this.message, {this.statusCode});
  final String message;
  final int? statusCode;

  @override
  String toString() => message;
}

class BackendSession {
  const BackendSession({
    required this.accessToken,
    this.refreshToken,
    required this.profile,
  });

  final String accessToken;
  final String? refreshToken;
  final Map<String, dynamic> profile;
}

class ApiClient {
  ApiClient({HttpClient? httpClient})
      : _httpClient = httpClient ?? HttpClient();

  static const baseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://api.zauto.click',
  );
  static const apiVersion = String.fromEnvironment(
    'API_VERSION',
    defaultValue: 'v2',
  );

  final HttpClient _httpClient;

  Future<BackendSession> login(String loginName, String password) async {
    final json = await _request(
      'POST',
      '/$apiVersion/login',
      body: {'login_name': loginName, 'password': password},
    );
    final data = _asMap(json['data'] ?? json);
    final accessToken =
        (data['access_token'] ?? data['accessToken'] ?? '').toString();
    if (accessToken.isEmpty) {
      throw const ApiException('Phản hồi đăng nhập không có access token.');
    }
    final profile = _normalizeProfile(_asMap(data['user'] ?? data['profile']));
    return BackendSession(
      accessToken: accessToken,
      refreshToken: (data['refresh_token'] ?? data['refreshToken'])?.toString(),
      profile: profile,
    );
  }

  Future<void> register(String phone, String password) async {
    await _request(
      'POST',
      '/$apiVersion/register',
      body: {
        'phone': phone,
        'login_name': phone,
        'password': password,
        'confirm_password': password,
      },
    );
  }

  Future<void> verifyOtp(String phone, String otp) async {
    await _request(
      'POST',
      '/$apiVersion/register/verify',
      body: {'phone': phone, 'otp': otp, 'code': otp},
    );
  }

  Future<Map<String, dynamic>> profile(String accessToken) async {
    final json = await _request(
      'GET',
      '/$apiVersion/auth/profile',
      accessToken: accessToken,
    );
    return _normalizeProfile(_asMap(json['data'] ?? json));
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
    String? accessToken,
  }) async {
    try {
      final request = await _httpClient
          .openUrl(method, Uri.parse('$baseUrl$path'))
          .timeout(const Duration(seconds: 30));
      request.headers.contentType = ContentType.json;
      request.headers.set(HttpHeaders.acceptHeader, 'application/json');
      request.headers.set('Device-ID', 'ios-flutter');
      if (accessToken != null) {
        request.headers
            .set(HttpHeaders.authorizationHeader, 'Bearer $accessToken');
      }
      if (body != null) request.write(jsonEncode(body));
      final response =
          await request.close().timeout(const Duration(seconds: 30));
      final raw = await response.transform(utf8.decoder).join();
      final dynamic decoded =
          raw.isEmpty ? <String, dynamic>{} : jsonDecode(raw);
      final json = _asMap(decoded);
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw ApiException(
          (json['message'] ?? json['error'] ?? 'Yêu cầu thất bại').toString(),
          statusCode: response.statusCode,
        );
      }
      return json;
    } on ApiException {
      rethrow;
    } on SocketException {
      throw const ApiException('Không thể kết nối máy chủ.');
    } on FormatException {
      throw const ApiException('Máy chủ trả về dữ liệu không hợp lệ.');
    }
  }

  static Map<String, dynamic> _asMap(dynamic value) {
    if (value is Map) return Map<String, dynamic>.from(value);
    return <String, dynamic>{};
  }

  static Map<String, dynamic> _normalizeProfile(Map<String, dynamic> raw) {
    final license = _asMap(raw['license']);
    return {
      'id': raw['id'] ?? raw['uid'] ?? raw['user_id'] ?? '',
      'name': raw['name'] ??
          raw['display_name'] ??
          raw['full_name'] ??
          'Người dùng',
      'phone': raw['phone'] ?? raw['phone_number'] ?? raw['login_name'] ?? '',
      'planName': raw['plan_name'] ?? license['name'] ?? 'Cơ bản',
      'expiredAt': raw['expired_at'] ?? license['expired_at'] ?? '',
    };
  }
}
