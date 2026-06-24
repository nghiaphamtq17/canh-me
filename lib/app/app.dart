import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../features/notifications/application/android_notification_sync_scope.dart';
import '../features/settings/application/app_settings_controller.dart';
import '../features/auth/presentation/auth_gate.dart';
import 'theme.dart';

class ZAutoApp extends ConsumerWidget {
  const ZAutoApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(appSettingsControllerProvider);

    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'ZAuto Pro',
      themeMode: settings.darkMode ? ThemeMode.dark : ThemeMode.light,
      theme: AppTheme.light,
      darkTheme: AppTheme.dark,
      builder: (context, child) {
        return GestureDetector(
          behavior: HitTestBehavior.translucent,
          onTap: () {
            final currentFocus = FocusScope.of(context);
            if (!currentFocus.hasPrimaryFocus) {
              currentFocus.unfocus();
            }
          },
          child: child ?? const SizedBox.shrink(),
        );
      },
      home: const AndroidNotificationSyncScope(
        child: AuthGate(),
      ),
    );
  }
}
