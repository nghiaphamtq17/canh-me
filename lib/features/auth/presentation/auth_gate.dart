import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../account/application/account_controller.dart';
import '../../../app/router.dart';
import '../application/auth_controller.dart';
import 'login_page.dart';

class AuthGate extends ConsumerStatefulWidget {
  const AuthGate({super.key});

  @override
  ConsumerState<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends ConsumerState<AuthGate> {
  static const bool _autoLocalMode = bool.fromEnvironment('AUTO_LOCAL_MODE');

  bool _didAutoEnterLocalMode = false;

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(accountControllerProvider);
    if (_autoLocalMode && !session.isAuthenticated && !_didAutoEnterLocalMode) {
      _didAutoEnterLocalMode = true;
      Future.microtask(
        () => ref.read(authControllerProvider).enterLocalMode(),
      );
    }

    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 250),
      child: session.isAuthenticated
          ? const AppRouter(key: ValueKey('app'))
          : const LoginPage(key: ValueKey('login')),
    );
  }
}
