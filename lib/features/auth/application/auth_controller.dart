import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../account/application/account_controller.dart';

final apiClientProvider = Provider<ApiClient>((ref) => ApiClient());
final authControllerProvider =
    Provider<AuthController>((ref) => AuthController(ref));

class AuthController {
  const AuthController(this.ref);
  final Ref ref;

  Future<void> login(String phone, String password) async {
    final result = await ref.read(apiClientProvider).login(phone, password);
    await ref.read(accountControllerProvider.notifier).updateBackendSession(
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
          profile: result.profile,
        );
  }

  Future<void> register(String phone, String password) =>
      ref.read(apiClientProvider).register(phone, password);

  Future<void> verifyOtp(String phone, String otp) =>
      ref.read(apiClientProvider).verifyOtp(phone, otp);

  Future<void> enterLocalMode() async {
    await ref.read(accountControllerProvider.notifier).updateBackendSession(
      accessToken: 'local-debug-session',
      profile: {
        'id': 'local',
        'name': 'Tài khoản cục bộ',
        'phone': '',
        'planName': 'Phục hồi APK',
        'expiredAt': '',
      },
    );
  }

  Future<void> logout() =>
      ref.read(accountControllerProvider.notifier).logoutBackend();
}
