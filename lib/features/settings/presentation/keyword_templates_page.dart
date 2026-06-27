import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../application/keyword_templates_controller.dart';

class KeywordTemplatesPage extends ConsumerWidget {
  const KeywordTemplatesPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final templates = ref.watch(keywordTemplatesControllerProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Mẫu từ khóa')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _saveDialog(context, ref),
        icon: const Icon(Icons.add),
        label: const Text('Lưu mẫu hiện tại'),
      ),
      body: templates.isEmpty
          ? const Center(
              child: Padding(
                padding: EdgeInsets.all(32),
                child: Text(
                  'Chưa có mẫu. Cấu hình từ khóa rồi lưu thành mẫu để chuyển nhanh giữa các nhóm cuốc.',
                  textAlign: TextAlign.center,
                ),
              ),
            )
          : ListView.separated(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
              itemCount: templates.length,
              separatorBuilder: (_, __) => const SizedBox(height: 10),
              itemBuilder: (context, index) {
                final item = templates[index];
                return Card(
                  child: ListTile(
                    title: Text(item.name),
                    subtitle: Text(
                      'Nhận: ${item.includeKeywords.join(', ')}\nLoại: ${item.excludeKeywords.join(', ')}',
                    ),
                    isThreeLine: true,
                    onTap: () async {
                      await ref
                          .read(keywordTemplatesControllerProvider.notifier)
                          .apply(item);
                      if (!context.mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('Đã áp dụng ${item.name}')),
                      );
                    },
                    trailing: IconButton(
                      onPressed: () => ref
                          .read(keywordTemplatesControllerProvider.notifier)
                          .delete(item.id),
                      icon: const Icon(Icons.delete_outline),
                    ),
                  ),
                );
              },
            ),
    );
  }

  Future<void> _saveDialog(BuildContext context, WidgetRef ref) async {
    final controller = TextEditingController();
    final name = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Lưu mẫu từ khóa'),
        content: TextField(
          controller: controller,
          autofocus: true,
          decoration: const InputDecoration(labelText: 'Tên mẫu'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Hủy'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, controller.text),
            child: const Text('Lưu'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (name == null) return;
    await ref
        .read(keywordTemplatesControllerProvider.notifier)
        .saveCurrent(name);
  }
}
