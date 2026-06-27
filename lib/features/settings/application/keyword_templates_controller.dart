import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/bootstrap.dart';
import '../../../core/services/local_storage_service.dart';
import '../models/keyword_template.dart';
import 'app_settings_controller.dart';

final keywordTemplatesControllerProvider =
    NotifierProvider<KeywordTemplatesController, List<KeywordTemplate>>(
  KeywordTemplatesController.new,
);

class KeywordTemplatesController extends Notifier<List<KeywordTemplate>> {
  late final LocalStorageService _storage;

  @override
  List<KeywordTemplate> build() {
    _storage = ref.read(localStorageServiceProvider);
    return _storage.getKeywordTemplates().map(KeywordTemplate.fromMap).toList();
  }

  Future<void> saveCurrent(String name) async {
    final settings = ref.read(appSettingsControllerProvider);
    final item = KeywordTemplate(
      id: DateTime.now().microsecondsSinceEpoch.toString(),
      name: name.trim().isEmpty ? 'Mẫu ${state.length + 1}' : name.trim(),
      includeKeywords: settings.includeKeywords,
      excludeKeywords: settings.excludeKeywords,
      createdAt: DateTime.now(),
    );
    state = [item, ...state];
    await _persist();
  }

  Future<void> apply(KeywordTemplate template) =>
      ref.read(appSettingsControllerProvider.notifier).applyKeywords(
            include: template.includeKeywords,
            exclude: template.excludeKeywords,
          );

  Future<void> delete(String id) async {
    state = state.where((item) => item.id != id).toList();
    await _persist();
  }

  Future<void> _persist() =>
      _storage.setKeywordTemplates(state.map((item) => item.toMap()).toList());
}
