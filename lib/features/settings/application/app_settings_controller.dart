import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/bootstrap.dart';
import '../../../core/services/local_storage_service.dart';
import '../models/app_settings.dart';

final appSettingsControllerProvider =
    NotifierProvider<AppSettingsController, AppSettings>(
  AppSettingsController.new,
);

class AppSettingsController extends Notifier<AppSettings> {
  late final LocalStorageService _storage;

  @override
  AppSettings build() {
    _storage = ref.read(localStorageServiceProvider);
    return _storage.getAppSettings();
  }

  Future<void> toggleDarkMode(bool enabled) async {
    await _luu(state.copyWith(darkMode: enabled));
  }

  Future<void> saveWorkspaceUrl(String url) async {
    await _luu(state.copyWith(workspaceUrl: url));
  }

  Future<void> capNhatCongTac({
    bool? playSound,
    bool? filterDuplicate,
    bool? showImage,
    bool? showPhoneMessage,
    bool? enableNotificationFilter,
    bool? readTripNotification,
    bool? autoAcceptMatchedTrip,
  }) async {
    await _luu(
      state.copyWith(
        playSound: playSound,
        filterDuplicate: filterDuplicate,
        showImage: showImage,
        showPhoneMessage: showPhoneMessage,
        enableNotificationFilter: enableNotificationFilter,
        readTripNotification: readTripNotification,
        autoAcceptMatchedTrip: autoAcceptMatchedTrip,
      ),
    );
  }

  Future<void> capNhatTocDoDoc(double value) async {
    await _luu(state.copyWith(ttsSpeed: value));
  }

  Future<void> capNhatCoChuThongBao(double value) async {
    await _luu(state.copyWith(notificationFontSize: value));
  }

  Future<void> capNhatTuKhoaBaoGom(List<String> values) async {
    await _luu(state.copyWith(includeKeywords: values));
  }

  Future<void> capNhatTuKhoaLoaiTru(List<String> values) async {
    await _luu(state.copyWith(excludeKeywords: values));
  }

  Future<void> applyKeywords({
    required List<String> include,
    required List<String> exclude,
  }) async {
    await _luu(
      state.copyWith(
        includeKeywords: List<String>.from(include),
        excludeKeywords: List<String>.from(exclude),
      ),
    );
  }

  Future<void> _luu(AppSettings nextState) async {
    await _storage.setAppSettings(nextState);
    state = nextState;
  }
}
