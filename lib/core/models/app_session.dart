class AppSession {
  const AppSession({
    this.accessToken,
    this.refreshToken,
    this.userId,
    this.displayName,
    this.phone,
    this.planName,
    this.expiredAt,
    this.zaloConnected = false,
    this.zaloDisplayName,
    this.zaloAvatarUrl,
    this.zaloChatUid,
    this.zaloCredentialsReady = false,
    this.localUserKey = 'local-device',
  });

  final String? accessToken;
  final String? refreshToken;
  final String? userId;
  final String? displayName;
  final String? phone;
  final String? planName;
  final DateTime? expiredAt;
  final bool zaloConnected;
  final String? zaloDisplayName;
  final String? zaloAvatarUrl;
  final String? zaloChatUid;
  final bool zaloCredentialsReady;
  final String localUserKey;

  bool get isAuthenticated => accessToken != null && accessToken!.isNotEmpty;
  bool get isZaloConnected => zaloConnected;
  bool get hasZaloCredentials => zaloCredentialsReady;

  AppSession copyWith({
    String? accessToken,
    String? refreshToken,
    String? userId,
    String? displayName,
    String? phone,
    String? planName,
    DateTime? expiredAt,
    bool? zaloConnected,
    String? zaloDisplayName,
    String? zaloAvatarUrl,
    String? zaloChatUid,
    bool? zaloCredentialsReady,
    String? localUserKey,
    bool clearBackend = false,
  }) {
    return AppSession(
      accessToken: clearBackend ? null : accessToken ?? this.accessToken,
      refreshToken: clearBackend ? null : refreshToken ?? this.refreshToken,
      userId: clearBackend ? null : userId ?? this.userId,
      displayName: clearBackend ? null : displayName ?? this.displayName,
      phone: clearBackend ? null : phone ?? this.phone,
      planName: clearBackend ? null : planName ?? this.planName,
      expiredAt: clearBackend ? null : expiredAt ?? this.expiredAt,
      zaloConnected: zaloConnected ?? this.zaloConnected,
      zaloDisplayName: zaloDisplayName ?? this.zaloDisplayName,
      zaloAvatarUrl: zaloAvatarUrl ?? this.zaloAvatarUrl,
      zaloChatUid: zaloChatUid ?? this.zaloChatUid,
      zaloCredentialsReady: zaloCredentialsReady ?? this.zaloCredentialsReady,
      localUserKey: localUserKey ?? this.localUserKey,
    );
  }
}
