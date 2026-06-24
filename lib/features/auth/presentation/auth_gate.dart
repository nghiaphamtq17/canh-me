import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../account/application/account_controller.dart';
import '../../../app/router.dart';
import 'login_page.dart';

class AuthGate extends ConsumerWidget {
  const AuthGate({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(accountControllerProvider);
    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 250),
      child: session.isAuthenticated
          ? const AppRouter(key: ValueKey('app'))
          : const LoginPage(key: ValueKey('login')),
    );
  }
}
