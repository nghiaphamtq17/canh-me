import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:crypto/crypto.dart' as crypto;
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pointycastle/block/aes.dart';
import 'package:pointycastle/block/modes/cbc.dart';
import 'package:pointycastle/api.dart';
import 'package:pointycastle/padded_block_cipher/padded_block_cipher_impl.dart';
import 'package:pointycastle/paddings/pkcs7.dart';

import '../../../app/bootstrap.dart';
import '../../../core/services/local_storage_service.dart';
import '../../messages/models/conversation.dart';

final zcaNativeGroupServiceProvider = Provider<ZcaNativeGroupService>(
  (ref) => ZcaNativeGroupService(ref.read(localStorageServiceProvider)),
);

class ZcaNativeGroupService {
  ZcaNativeGroupService(this._storage);

  static const int _apiType = 30;
  static const List<int> _apiVersions = [671, 665];
  static const String _desktopUserAgent =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) '
      'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
  static const String _loginInfoUrl =
      'https://wpa.chat.zalo.me/api/login/getLoginInfo';
  static const String _zeroIvHex = '00000000000000000000000000000000';
  static const String _zcidAesKey = '3FC4F0D2AB50057BCE0D90D9187A22B1';

  final LocalStorageService _storage;

  Future<List<Conversation>> fetchAllGroupConversations() async {
    final session = _storage.getZaloSession();
    final credentials = _credentialsFromSession(session);
    final loginContext = await _ensureLoginContext(session, credentials);
    final groupIds = await _fetchAllGroupIds(loginContext);
    debugPrint('ZCA group ids: ${groupIds.length}');
    if (groupIds.isEmpty) return const [];

    final groups = <_ZcaGroupInfo>[];
    for (var start = 0; start < groupIds.length; start += 50) {
      final end = min(start + 50, groupIds.length);
      final chunk = groupIds.sublist(start, end);
      final chunkGroups = await _fetchGroupInfo(loginContext, chunk);
      debugPrint('ZCA group info chunk $start-$end: ${chunkGroups.length}');
      groups.addAll(chunkGroups);
    }

    final now = DateTime.now();
    return groups
        .where((item) => item.id.isNotEmpty && item.name.isNotEmpty)
        .map(
          (item) => Conversation(
            id: item.id,
            title: item.name,
            avatarUrl: item.avatarUrl,
            lastMessage: item.memberCount > 0
                ? '${item.memberCount} thành viên'
                : 'Nhóm Zalo',
            lastMessageAt: now,
            unreadCount: 0,
            isNotifying: false,
          ),
        )
        .toList()
      ..sort((a, b) => a.title.toLowerCase().compareTo(b.title.toLowerCase()));
  }

  _ZcaCredentials _credentialsFromSession(Map<String, dynamic> session) {
    final raw = session['credentials'];
    final credentials = raw is Map ? Map<String, dynamic>.from(raw) : session;
    final cookie = _pickString(credentials, ['cookies', 'cookie']);
    if (cookie.isEmpty) {
      throw const ZcaNativeGroupException(
        'Chưa có cookie Zalo sau khi quét QR.',
      );
    }
    final userAgent = _pickString(credentials, ['userAgent', 'user_agent']);
    final resolvedUserAgent =
        userAgent.isNotEmpty ? userAgent : _desktopUserAgent;
    final storedImei = _pickString(credentials, ['imei', 'deviceId']);
    final imei = storedImei.isNotEmpty
        ? storedImei
        : _generateZaloUuid(resolvedUserAgent);
    return _ZcaCredentials(
      cookie: cookie,
      imei: imei,
      userAgent: resolvedUserAgent,
      language: _pickString(credentials, ['language']).isNotEmpty
          ? _pickString(credentials, ['language'])
          : 'vi',
      zpwEnk: _pickString(credentials, ['zpwEnk', 'zpw_enk', 'secretKey']),
      serviceMap:
          _pickMap(credentials, ['zpwServiceMap', 'zpw_service_map_v3']),
    );
  }

  Future<_ZcaLoginContext> _ensureLoginContext(
    Map<String, dynamic> session,
    _ZcaCredentials credentials,
  ) async {
    if (credentials.zpwEnk.isNotEmpty &&
        credentials.serviceMap.containsKey('group') &&
        credentials.serviceMap.containsKey('group_poll')) {
      return _ZcaLoginContext(credentials, credentials.zpwEnk,
          Map<String, dynamic>.from(credentials.serviceMap));
    }

    Map<String, dynamic>? loginInfo;
    Object? lastError;
    for (final apiVersion in _apiVersions) {
      try {
        final encrypted = _buildEncryptedLoginParams(
          credentials,
          apiVersion: apiVersion,
        );
        final query = <String, String>{
          ...encrypted.params
              .map((key, value) => MapEntry(key, value.toString())),
          'nretry': '0',
        };
        final uri = _makeUrl(
          _loginInfoUrl,
          apiVersion: apiVersion,
          params: query,
        );
        final response = await _requestJson(credentials, uri, method: 'GET');
        final encryptedData = response['data']?.toString() ?? '';
        debugPrint(
          'ZCA getLoginInfo v$apiVersion: code=${response['error_code']}, '
          'dataPrefix=${encryptedData.takePrefix(24)}, '
          'enkLen=${encrypted.enk.length}',
        );
        if (encryptedData.isEmpty) {
          throw ZcaNativeGroupException(
            'getLoginInfo không trả data: ${jsonEncode(response)}',
          );
        }

        final loginData = _jsonMap(
          _decodeAesBase64(encrypted.enk, encryptedData),
        );
        loginInfo = _pickNestedMap(loginData, ['data']);
        final zpwEnk = _pickString(loginInfo, ['zpw_enk']);
        final serviceMap = _pickMap(loginInfo, ['zpw_service_map_v3']);
        if (zpwEnk.isEmpty || serviceMap.isEmpty) {
          throw const ZcaNativeGroupException(
            'Không lấy được zpw_enk/service_map từ getLoginInfo.',
          );
        }
        break;
      } catch (error) {
        lastError = error;
        debugPrint(
          'ZCA getLoginInfo failed with api version $apiVersion: $error',
        );
      }
    }
    if (loginInfo == null) {
      throw ZcaNativeGroupException(
        'Không giải mã được getLoginInfo: $lastError',
      );
    }
    final zpwEnk = _pickString(loginInfo, ['zpw_enk']);
    final serviceMap = _pickMap(loginInfo, ['zpw_service_map_v3']);

    debugPrint(
      'ZCA loginInfo ok: uid=${loginInfo['uid'] ?? ''}, '
      'group=${_serviceBase(serviceMap, 'group')}, '
      'group_poll=${_serviceBase(serviceMap, 'group_poll')}',
    );
    await _mergeCredentials(session, credentials, loginInfo);
    return _ZcaLoginContext(credentials, zpwEnk, serviceMap);
  }

  Future<List<String>> _fetchAllGroupIds(_ZcaLoginContext context) async {
    final base = _serviceBase(context.serviceMap, 'group_poll');
    if (base.isEmpty) {
      throw const ZcaNativeGroupException('Thiếu group_poll service URL.');
    }
    final uri = _makeUrl('$base/api/group/getlg/v4');
    final raw = await _requestJson(context.credentials, uri, method: 'GET');
    final data = _resolveZaloData(context.secretKey, raw);
    final gridVerMap = _pickMap(data, ['gridVerMap']);
    return gridVerMap.keys.map((key) => key.toString()).toList()..sort();
  }

  Future<List<_ZcaGroupInfo>> _fetchGroupInfo(
    _ZcaLoginContext context,
    List<String> groupIds,
  ) async {
    final base = _serviceBase(context.serviceMap, 'group');
    if (base.isEmpty) {
      throw const ZcaNativeGroupException('Thiếu group service URL.');
    }
    final gridVerMap = <String, int>{
      for (final id in groupIds) id: 0,
    };
    final params = {
      'gridVerMap': jsonEncode(gridVerMap),
    };
    final encryptedParams = _encodeAesBase64(
      context.secretKey,
      jsonEncode(params),
    );
    final uri = _makeUrl('$base/api/group/getmg-v2');
    final raw = await _requestJson(
      context.credentials,
      uri,
      method: 'POST',
      body: {'params': encryptedParams},
    );
    final data = _resolveZaloData(context.secretKey, raw);
    final groupMap = _pickMap(data, ['gridInfoMap']);
    return groupMap.entries
        .map((entry) {
          final value = entry.value;
          if (value is! Map) return null;
          final map = Map<String, dynamic>.from(value);
          return _ZcaGroupInfo(
            id: _pickString(map, ['groupId']).isNotEmpty
                ? _pickString(map, ['groupId'])
                : entry.key.toString(),
            name: _pickString(map, ['name', 'groupName']),
            avatarUrl: _pickString(map, ['fullAvt', 'avt', 'avatar']),
            memberCount: int.tryParse(
                  _pickString(map, ['totalMember', 'memberCount']),
                ) ??
                0,
          );
        })
        .whereType<_ZcaGroupInfo>()
        .toList();
  }

  Map<String, dynamic> _resolveZaloData(
    String secretKey,
    Map<String, dynamic> raw,
  ) {
    final errorCode = raw['error_code'];
    if (errorCode != null && errorCode.toString() != '0') {
      throw ZcaNativeGroupException(
        '${raw['error_message'] ?? 'Zalo API lỗi'} ($errorCode)',
      );
    }
    final encryptedData = raw['data'];
    if (encryptedData is String) {
      final decoded = _jsonMap(_decodeAesBase64(secretKey, encryptedData));
      final decodedError = decoded['error_code'];
      if (decodedError != null && decodedError.toString() != '0') {
        throw ZcaNativeGroupException(
          '${decoded['error_message'] ?? 'Zalo API lỗi'} ($decodedError)',
        );
      }
      return _pickNestedMap(decoded, ['data']);
    }
    return raw;
  }

  Future<Map<String, dynamic>> _requestJson(
    _ZcaCredentials credentials,
    Uri uri, {
    required String method,
    Map<String, String>? body,
  }) async {
    final client = HttpClient();
    client.connectionTimeout = const Duration(seconds: 20);
    try {
      final request = await client.openUrl(method, uri);
      request.followRedirects = true;
      request.headers
        ..set(HttpHeaders.acceptHeader, 'application/json, text/plain, */*')
        ..set(HttpHeaders.acceptLanguageHeader, 'vi,en-US;q=0.9,en;q=0.8')
        ..set(HttpHeaders.cookieHeader, credentials.cookie)
        ..set('Origin', 'https://chat.zalo.me')
        ..set(HttpHeaders.refererHeader, 'https://chat.zalo.me/')
        ..set(HttpHeaders.userAgentHeader, credentials.userAgent);
      if (body != null) {
        final form = body.entries
            .map((entry) =>
                '${Uri.encodeQueryComponent(entry.key)}=${Uri.encodeQueryComponent(entry.value)}')
            .join('&');
        final bytes = utf8.encode(form);
        request.headers
          ..set(HttpHeaders.contentTypeHeader,
              'application/x-www-form-urlencoded')
          ..set(HttpHeaders.contentLengthHeader, bytes.length);
        request.add(bytes);
      }
      final response = await request.close();
      final text = await utf8.decoder.bind(response).join();
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw ZcaNativeGroupException(
          '${uri.path} HTTP ${response.statusCode}: $text',
        );
      }
      final decoded = jsonDecode(text);
      if (decoded is Map) return Map<String, dynamic>.from(decoded);
      throw ZcaNativeGroupException('${uri.path} trả dữ liệu không hợp lệ.');
    } finally {
      client.close(force: true);
    }
  }

  _EncryptedLoginParams _buildEncryptedLoginParams(
    _ZcaCredentials credentials, {
    required int apiVersion,
  }) {
    final params = <String, dynamic>{};
    final data = {
      'computer_name': 'Web',
      'imei': credentials.imei,
      'language': credentials.language,
      'ts': DateTime.now().millisecondsSinceEpoch,
    };
    final encryptor = _ParamsEncryptor(
      type: _apiType,
      imei: credentials.imei,
      firstLaunchTime: DateTime.now().millisecondsSinceEpoch,
    );
    final encryptedData = _encodeAesWithUtf8Key(
      encryptor.encryptKey,
      jsonEncode(data),
      outputBase64: true,
      uppercase: false,
    );
    params.addAll(encryptor.params);
    params['params'] = encryptedData;
    params['type'] = _apiType;
    params['client_version'] = apiVersion;
    params['signkey'] = _getSignKey('getlogininfo', params);
    return _EncryptedLoginParams(params, encryptor.encryptKey);
  }

  Uri _makeUrl(
    String baseUrl, {
    int apiVersion = 671,
    Map<String, String> params = const {},
  }) {
    final uri = Uri.parse(baseUrl);
    final query = <String, String>{
      ...uri.queryParameters,
      ...params,
      if (!uri.queryParameters.containsKey('zpw_ver')) 'zpw_ver': '$apiVersion',
      if (!uri.queryParameters.containsKey('zpw_type')) 'zpw_type': '$_apiType',
    };
    return uri.replace(queryParameters: query);
  }

  Future<void> _mergeCredentials(
    Map<String, dynamic> session,
    _ZcaCredentials credentials,
    Map<String, dynamic> loginInfo,
  ) async {
    final raw = session['credentials'];
    final nextCredentials =
        raw is Map ? Map<String, dynamic>.from(raw) : <String, dynamic>{};
    nextCredentials
      ..['imei'] = credentials.imei
      ..['userAgent'] = credentials.userAgent
      ..['language'] = credentials.language
      ..['zpwEnk'] = loginInfo['zpw_enk']?.toString() ?? ''
      ..['secretKey'] = loginInfo['zpw_enk']?.toString() ?? ''
      ..['zpwServiceMap'] = loginInfo['zpw_service_map_v3']
      ..['zpw_service_map_v3'] = loginInfo['zpw_service_map_v3']
      ..['uid'] = loginInfo['uid']?.toString() ?? '';

    final nextSession = Map<String, dynamic>.from(session)
      ..['credentialsReady'] = true
      ..['credentials'] = nextCredentials
      ..['chatUid'] = loginInfo['uid']?.toString() ?? session['chatUid'] ?? '';
    await _storage.setZaloSession(nextSession);
  }
}

class ZcaNativeGroupException implements Exception {
  const ZcaNativeGroupException(this.message);

  final String message;

  @override
  String toString() => message;
}

class _ZcaCredentials {
  const _ZcaCredentials({
    required this.cookie,
    required this.imei,
    required this.userAgent,
    required this.language,
    required this.zpwEnk,
    required this.serviceMap,
  });

  final String cookie;
  final String imei;
  final String userAgent;
  final String language;
  final String zpwEnk;
  final Map<String, dynamic> serviceMap;
}

class _ZcaLoginContext {
  const _ZcaLoginContext(this.credentials, this.secretKey, this.serviceMap);

  final _ZcaCredentials credentials;
  final String secretKey;
  final Map<String, dynamic> serviceMap;
}

class _ZcaGroupInfo {
  const _ZcaGroupInfo({
    required this.id,
    required this.name,
    required this.avatarUrl,
    required this.memberCount,
  });

  final String id;
  final String name;
  final String avatarUrl;
  final int memberCount;
}

class _EncryptedLoginParams {
  const _EncryptedLoginParams(this.params, this.enk);

  final Map<String, dynamic> params;
  final String enk;
}

class _ParamsEncryptor {
  _ParamsEncryptor({
    required int type,
    required String imei,
    required int firstLaunchTime,
  }) {
    zcid = _encodeAesWithUtf8Key(
      ZcaNativeGroupService._zcidAesKey,
      '$type,$imei,$firstLaunchTime',
      outputBase64: false,
      uppercase: true,
    );
    zcidExt = _randomHexString();
    encryptKey = _createEncryptKey(zcid, zcidExt);
  }

  late final String zcid;
  late final String zcidExt;
  late final String encryptKey;

  Map<String, String> get params => {
        'zcid': zcid,
        'zcid_ext': zcidExt,
        'enc_ver': 'v2',
      };

  static String _createEncryptKey(String zcid, String zcidExt) {
    final zcidExtMd5 =
        crypto.md5.convert(utf8.encode(zcidExt)).toString().toUpperCase();
    final zcidExtEven = _evenChars(zcidExtMd5);
    final zcidEven = _evenChars(zcid);
    final zcidOdd = _oddChars(zcid).reversed.toList();
    return [
      ...zcidExtEven.take(8),
      ...zcidEven.take(12),
      ...zcidOdd.take(12),
    ].join();
  }

  static List<String> _evenChars(String value) {
    final chars = value.split('');
    return [
      for (var i = 0; i < chars.length; i += 2) chars[i],
    ];
  }

  static List<String> _oddChars(String value) {
    final chars = value.split('');
    return [
      for (var i = 1; i < chars.length; i += 2) chars[i],
    ];
  }

  static String _randomHexString() {
    final random = Random.secure();
    final length = 6 + random.nextInt(7);
    return List.generate(length, (_) => random.nextInt(16).toRadixString(16))
        .join();
  }
}

String _getSignKey(String type, Map<String, dynamic> params) {
  final keys = params.keys.toList()..sort();
  final buffer = StringBuffer('zsecure$type');
  for (final key in keys) {
    buffer.write(params[key]);
  }
  return crypto.md5.convert(utf8.encode(buffer.toString())).toString();
}

String _encodeAesBase64(String secretKey, String message) {
  return _runAesCbcPkcs7(
    key: base64.decode(secretKey),
    input: Uint8List.fromList(utf8.encode(message)),
    encrypt: true,
  ).base64;
}

String _decodeAesBase64(String secretKey, String data) {
  final decodedData = Uri.decodeComponent(data);
  final output = _runAesCbcPkcs7(
    key: base64.decode(secretKey),
    input: base64.decode(decodedData),
    encrypt: false,
  );
  return utf8.decode(output);
}

String _encodeAesWithUtf8Key(
  String key,
  String message, {
  required bool outputBase64,
  required bool uppercase,
}) {
  final output = _runAesCbcPkcs7(
    key: Uint8List.fromList(utf8.encode(key)),
    input: Uint8List.fromList(utf8.encode(message)),
    encrypt: true,
  );
  final value = outputBase64 ? output.base64 : output.hex;
  return uppercase ? value.toUpperCase() : value;
}

Uint8List _runAesCbcPkcs7({
  required List<int> key,
  required List<int> input,
  required bool encrypt,
}) {
  final cipher = PaddedBlockCipherImpl(
    PKCS7Padding(),
    CBCBlockCipher(AESEngine()),
  );
  cipher.init(
    encrypt,
    PaddedBlockCipherParameters<ParametersWithIV<KeyParameter>, Null>(
      ParametersWithIV<KeyParameter>(
        KeyParameter(Uint8List.fromList(key)),
        Uint8List.fromList(_hexToBytes(ZcaNativeGroupService._zeroIvHex)),
      ),
      null,
    ),
  );
  return cipher.process(Uint8List.fromList(input));
}

extension _BytesEncoding on Uint8List {
  String get base64 => base64Encode(this);

  String get hex =>
      map((byte) => byte.toRadixString(16).padLeft(2, '0')).join();
}

extension _StringDebug on String {
  String takePrefix(int length) =>
      this.length <= length ? this : substring(0, length);
}

List<int> _hexToBytes(String hex) {
  final bytes = <int>[];
  for (var i = 0; i < hex.length; i += 2) {
    bytes.add(int.parse(hex.substring(i, i + 2), radix: 16));
  }
  return bytes;
}

Map<String, dynamic> _jsonMap(String text) {
  final decoded = jsonDecode(text);
  if (decoded is Map) return Map<String, dynamic>.from(decoded);
  throw const ZcaNativeGroupException('JSON Zalo không phải object.');
}

Map<String, dynamic> _pickNestedMap(
  Map<String, dynamic> source,
  List<String> keys,
) {
  for (final key in keys) {
    final value = source[key];
    if (value is Map) return Map<String, dynamic>.from(value);
  }
  return <String, dynamic>{};
}

Map<String, dynamic> _pickMap(
  Map<String, dynamic> source,
  List<String> keys,
) {
  return _pickNestedMap(source, keys);
}

String _pickString(Map<String, dynamic> source, List<String> keys) {
  for (final key in keys) {
    final value = source[key];
    if (value != null && value.toString().isNotEmpty) {
      return value.toString();
    }
  }
  return '';
}

String _serviceBase(Map<String, dynamic> serviceMap, String key) {
  final value = serviceMap[key];
  if (value is List && value.isNotEmpty) return value.first.toString();
  if (value is String) return value;
  return '';
}

String _generateZaloUuid(String userAgent) {
  final random = Random.secure();
  int next(int max) => random.nextInt(max);
  String hex(int value, int width) =>
      value.toRadixString(16).padLeft(width, '0');
  final uuid = [
    hex(next(0x100000000), 8),
    hex(next(0x10000), 4),
    hex(0x4000 | next(0x1000), 4),
    hex(0x8000 | next(0x4000), 4),
    '${hex(next(0x1000000), 6)}${hex(next(0x1000000), 6)}',
  ].join('-');
  final uaHash = crypto.md5.convert(utf8.encode(userAgent));
  return '$uuid-$uaHash';
}
