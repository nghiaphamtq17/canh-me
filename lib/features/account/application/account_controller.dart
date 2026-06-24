import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/models/app_session.dart';
import '../../../core/services/local_storage_service.dart';
import '../../../app/bootstrap.dart';
import '../../messages/application/conversation_messages_controller.dart';
import '../../messages/application/conversations_controller.dart';
import '../../notifications/application/notifications_controller.dart';
import '../../settings/application/app_settings_controller.dart';

final accountControllerProvider =
    NotifierProvider<AccountController, AppSession>(AccountController.new);

class AccountController extends Notifier<AppSession> {
  late final LocalStorageService _storage;

  @override
  AppSession build() {
    _storage = ref.read(localStorageServiceProvider);
    final profile = _storage.getBackendProfile();
    final zalo = _storage.getZaloSession();
    return AppSession(
      accessToken: _storage.getAccessToken(),
      refreshToken: _storage.getRefreshToken(),
      userId: profile['id']?.toString(),
      displayName: profile['name']?.toString(),
      phone: profile['phone']?.toString(),
      planName: profile['planName']?.toString(),
      expiredAt: DateTime.tryParse(profile['expiredAt']?.toString() ?? ''),
      zaloConnected: zalo['connected'] == true,
      zaloDisplayName: zalo['displayName']?.toString(),
      zaloAvatarUrl: zalo['avatarUrl']?.toString(),
      localUserKey: _storage.activeUserKey,
    );
  }

  Future<void> updateAccessToken(String? token) async {
    await _storage.setAccessToken(token);
    state = AppSession(
      accessToken: token,
      refreshToken: state.refreshToken,
      userId: state.userId,
      displayName: state.displayName,
      phone: state.phone,
      planName: state.planName,
      expiredAt: state.expiredAt,
      zaloConnected: state.zaloConnected,
      zaloDisplayName: state.zaloDisplayName,
      zaloAvatarUrl: state.zaloAvatarUrl,
      localUserKey: _storage.activeUserKey,
    );
  }

  Future<void> updateBackendSession({
    required String accessToken,
    String? refreshToken,
    required Map<String, dynamic> profile,
  }) async {
    await _storage.setAccessToken(accessToken);
    await _storage.setRefreshToken(refreshToken);
    await _storage.setBackendProfile(profile);
    state = state.copyWith(
      accessToken: accessToken,
      refreshToken: refreshToken,
      userId: profile['id']?.toString(),
      displayName: profile['name']?.toString(),
      phone: profile['phone']?.toString(),
      planName: profile['planName']?.toString(),
      expiredAt: DateTime.tryParse(profile['expiredAt']?.toString() ?? ''),
    );
  }

  Future<void> logoutBackend() async {
    await _storage.setAccessToken(null);
    await _storage.setRefreshToken(null);
    await _storage.setBackendProfile(null);
    state = state.copyWith(clearBackend: true);
  }

  Future<void> updateZaloConnection({
    required bool connected,
    String? displayName,
    String? avatarUrl,
  }) async {
    await _storage.setZaloSession(
      connected
          ? {
              'connected': true,
              'displayName': displayName ?? '',
              'avatarUrl': avatarUrl ?? '',
              'connectedAt': DateTime.now().toIso8601String(),
            }
          : null,
    );
    state = state.copyWith(
      zaloConnected: connected,
      zaloDisplayName: displayName,
      zaloAvatarUrl: avatarUrl,
    );
  }

  Future<void> switchLocalUser(String userKey) async {
    await _storage.setActiveUserKey(userKey);
    state = AppSession(
      accessToken: _storage.getAccessToken(),
      refreshToken: _storage.getRefreshToken(),
      zaloConnected: _storage.getZaloSession()['connected'] == true,
      localUserKey: _storage.activeUserKey,
    );
    ref.invalidate(appSettingsControllerProvider);
    ref.invalidate(conversationsControllerProvider);
    ref.invalidate(conversationMessagesControllerProvider);
    ref.invalidate(notificationsControllerProvider);
  }
}
