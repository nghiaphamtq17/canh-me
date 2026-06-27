import '../database/app_database.dart';
import '../../features/settings/models/app_settings.dart';

class LocalStorageService {
  const LocalStorageService(this._database);

  final AppDatabase _database;

  String get activeUserKey => _database.activeUserKey;

  Future<void> setActiveUserKey(String value) async {
    await _database.setActiveUserKey(value);
  }

  bool getDarkMode() {
    return _database.settings
        .get(_database.userKey('darkMode'), defaultValue: true) as bool;
  }

  Future<void> setDarkMode(bool enabled) async {
    await _database.settings.put(_database.userKey('darkMode'), enabled);
  }

  String getWorkspaceUrl() {
    return _database.settings.get(
      _database.userKey('workspaceUrl'),
      defaultValue: 'https://chat.zalo.me',
    ) as String;
  }

  Future<void> setWorkspaceUrl(String url) async {
    await _database.settings.put(_database.userKey('workspaceUrl'), url);
  }

  AppSettings getAppSettings() {
    final raw = _database.settings.get(_database.userKey('appSettings'));
    if (raw is Map) {
      return AppSettings.fromMap(raw);
    }

    return AppSettings.macDinh().copyWith(
      darkMode: getDarkMode(),
      workspaceUrl: getWorkspaceUrl(),
    );
  }

  Future<void> setAppSettings(AppSettings settings) async {
    await _database.settings.put(
      _database.userKey('appSettings'),
      settings.toMap(),
    );
    await setDarkMode(settings.darkMode);
    await setWorkspaceUrl(settings.workspaceUrl);
  }

  String? getAccessToken() {
    return _database.session.get(_database.userKey('accessToken')) as String?;
  }

  Future<void> setAccessToken(String? token) async {
    if (token == null || token.isEmpty) {
      await _database.session.delete(_database.userKey('accessToken'));
      return;
    }

    await _database.session.put(_database.userKey('accessToken'), token);
  }

  String? getRefreshToken() =>
      _database.session.get(_database.userKey('refreshToken')) as String?;

  Future<void> setRefreshToken(String? token) async {
    final key = _database.userKey('refreshToken');
    if (token == null || token.isEmpty) {
      await _database.session.delete(key);
    } else {
      await _database.session.put(key, token);
    }
  }

  Map<String, dynamic> getBackendProfile() {
    final raw = _database.session.get(_database.userKey('backendProfile'));
    return raw is Map ? Map<String, dynamic>.from(raw) : <String, dynamic>{};
  }

  Future<void> setBackendProfile(Map<String, dynamic>? profile) async {
    final key = _database.userKey('backendProfile');
    if (profile == null) {
      await _database.session.delete(key);
    } else {
      await _database.session.put(key, profile);
    }
  }

  Map<String, dynamic> getZaloSession() {
    final raw = _database.session.get(_database.userKey('zaloSession'));
    return raw is Map ? Map<String, dynamic>.from(raw) : <String, dynamic>{};
  }

  Future<void> setZaloSession(Map<String, dynamic>? value) async {
    final key = _database.userKey('zaloSession');
    if (value == null) {
      await _database.session.delete(key);
    } else {
      await _database.session.put(key, value);
    }
  }

  List<Map<String, dynamic>> getKeywordTemplates() {
    final raw = _database.settings.get(_database.userKey('keywordTemplates'));
    if (raw is! List) return const [];
    return raw.whereType<Map>().map(Map<String, dynamic>.from).toList();
  }

  Future<void> setKeywordTemplates(List<Map<String, dynamic>> templates) =>
      _database.settings.put(
        _database.userKey('keywordTemplates'),
        templates,
      );

  List<Map<String, dynamic>> getZaloActionLogs() {
    final raw = _database.zaloActionLogs.get(
      _database.userKey('items'),
      defaultValue: <dynamic>[],
    );
    if (raw is! List) return const [];
    return raw.whereType<Map>().map(Map<String, dynamic>.from).toList();
  }

  Future<void> setZaloActionLogs(List<Map<String, dynamic>> logs) =>
      _database.zaloActionLogs.put(
        _database.userKey('items'),
        logs,
      );
}
