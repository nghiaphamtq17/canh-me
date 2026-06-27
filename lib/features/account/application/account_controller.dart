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

  bool _hasUsableZaloCredentials(Map<String, dynamic> session) {
    final credentials = session['credentials'];
    if (credentials is! Map) return false;
    final imei = credentials['imei']?.toString() ?? '';
    final secretKey = credentials['secretKey']?.toString() ?? '';
    final zpwSek =
        (credentials['zpwSek'] ?? credentials['zpw_sek'] ?? '').toString();
    final cookies =
        (credentials['cookies'] ?? credentials['cookie'] ?? '').toString();
    return (zpwSek.isNotEmpty && cookies.isNotEmpty && imei.isNotEmpty) ||
        (imei.isNotEmpty && secretKey.isNotEmpty);
  }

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
      zaloChatUid: zalo['chatUid']?.toString(),
      zaloCredentialsReady: _hasUsableZaloCredentials(zalo),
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
      zaloChatUid: state.zaloChatUid,
      zaloCredentialsReady: state.zaloCredentialsReady,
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
    String? chatUid,
    bool credentialsReady = false,
    Map<String, dynamic>? credentialPayload,
  }) async {
    final previous = _storage.getZaloSession();
    final nextDisplayName =
        displayName ?? previous['displayName']?.toString() ?? '';
    final nextAvatarUrl = avatarUrl ?? previous['avatarUrl']?.toString() ?? '';
    final nextChatUid = chatUid ?? previous['chatUid']?.toString() ?? '';
    final nextCredentialPayload =
        credentialsReady ? credentialPayload ?? previous['credentials'] : null;
    final nextCredentialsReady = nextCredentialPayload is Map &&
        _hasUsableZaloCredentials({
          'credentials': nextCredentialPayload,
        });
    await _storage.setZaloSession(
      connected
          ? {
              'connected': true,
              'displayName': nextDisplayName,
              'avatarUrl': nextAvatarUrl,
              'chatUid': nextChatUid,
              'credentialsReady': nextCredentialsReady,
              if (nextCredentialPayload is Map)
                'credentials': Map<String, dynamic>.from(nextCredentialPayload),
              'connectedAt': DateTime.now().toIso8601String(),
            }
          : null,
    );
    state = state.copyWith(
      zaloConnected: connected,
      zaloDisplayName: nextDisplayName,
      zaloAvatarUrl: nextAvatarUrl,
      zaloChatUid: nextChatUid,
      zaloCredentialsReady: connected && nextCredentialsReady,
    );
  }

  Future<void> switchLocalUser(String userKey) async {
    await _storage.setActiveUserKey(userKey);
    state = AppSession(
      accessToken: _storage.getAccessToken(),
      refreshToken: _storage.getRefreshToken(),
      zaloConnected: _storage.getZaloSession()['connected'] == true,
      zaloCredentialsReady:
          _hasUsableZaloCredentials(_storage.getZaloSession()),
      localUserKey: _storage.activeUserKey,
    );
    ref.invalidate(appSettingsControllerProvider);
    ref.invalidate(conversationsControllerProvider);
    ref.invalidate(conversationMessagesControllerProvider);
    ref.invalidate(notificationsControllerProvider);
  }
}
