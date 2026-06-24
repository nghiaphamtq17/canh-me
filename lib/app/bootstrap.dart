import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/database/app_database.dart';
import '../core/services/android_notification_listener_service.dart';
import '../core/services/local_storage_service.dart';

final localStorageServiceProvider = Provider<LocalStorageService>(
  (ref) => throw UnimplementedError(
      'LocalStorageService must be initialized in bootstrap'),
);

final androidNotificationListenerServiceProvider =
    Provider<AndroidNotificationListenerService>(
  (ref) => throw UnimplementedError(
    'AndroidNotificationListenerService must be initialized in bootstrap',
  ),
);

Future<ProviderContainer> bootstrap() async {
  final database = AppDatabase();
  await database.init();
  final storage = LocalStorageService(database);
  final androidNotificationListenerService =
      AndroidNotificationListenerService();

  return ProviderContainer(
    overrides: [
      appDatabaseProvider.overrideWithValue(database),
      localStorageServiceProvider.overrideWithValue(storage),
      androidNotificationListenerServiceProvider.overrideWithValue(
        androidNotificationListenerService,
      ),
    ],
  );
}
