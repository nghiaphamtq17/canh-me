import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/bootstrap.dart';
import '../../../app/adaptive_layout.dart';
import '../../../app/theme.dart';
import '../../../core/utils/validators.dart';
import '../../account/application/account_controller.dart';
import '../../zalo_bridge/application/zalo_action_log_controller.dart';
import '../../zalo_bridge/models/zalo_action_log.dart';
import '../application/app_settings_controller.dart';
import '../models/app_settings.dart';
import 'keyword_templates_page.dart';

class SettingsPage extends ConsumerStatefulWidget {
  const SettingsPage({super.key});

  @override
  ConsumerState<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends ConsumerState<SettingsPage> {
  late final TextEditingController _urlController;
  late final TextEditingController _tuKhoaBaoGomController;
  late final TextEditingController _tuKhoaLoaiTruController;

  @override
  void initState() {
    super.initState();
    final settings = ref.read(appSettingsControllerProvider);
    _urlController = TextEditingController(text: settings.workspaceUrl);
    _tuKhoaBaoGomController = TextEditingController(
      text: settings.includeKeywords.join(', '),
    );
    _tuKhoaLoaiTruController = TextEditingController(
      text: settings.excludeKeywords.join(', '),
    );
  }

  @override
  void dispose() {
    _urlController.dispose();
    _tuKhoaBaoGomController.dispose();
    _tuKhoaLoaiTruController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final settings = ref.watch(appSettingsControllerProvider);
    final isWide = AppAdaptiveLayout.isWide(context);
    final leftColumn = [
      const _AndroidThongBaoCard(),
      _CauNoiZaloCard(
        urlController: _urlController,
        onSave: () async {
          final messenger = ScaffoldMessenger.of(context);
          final nextUrl = _urlController.text.trim();
          if (!isValidWorkspaceUrl(nextUrl)) {
            messenger.showSnackBar(
              const SnackBar(content: Text('Địa chỉ không hợp lệ')),
            );
            return;
          }

          await ref
              .read(appSettingsControllerProvider.notifier)
              .saveWorkspaceUrl(nextUrl);
          if (!mounted) return;
          messenger.showSnackBar(
            const SnackBar(content: Text('Đã lưu cấu hình')),
          );
        },
      ),
      _CongTacCard(settings: settings, ref: ref),
      _TuKhoaCard(
        tuKhoaBaoGomController: _tuKhoaBaoGomController,
        tuKhoaLoaiTruController: _tuKhoaLoaiTruController,
        onBaoGomChanged: (value) {
          ref
              .read(appSettingsControllerProvider.notifier)
              .capNhatTuKhoaBaoGom(_tachTuKhoa(value));
        },
        onLoaiTruChanged: (value) {
          ref
              .read(appSettingsControllerProvider.notifier)
              .capNhatTuKhoaLoaiTru(_tachTuKhoa(value));
        },
      ),
      const _KeywordTemplatesCard(),
    ];
    final rightColumn = [
      _ThanhTruotCard(settings: settings, ref: ref),
      const _ZaloActionLogCard(),
      _XemTruocCard(
        fontSize: settings.notificationFontSize,
        onClearSession: () async {
          final messenger = ScaffoldMessenger.of(context);
          await ref
              .read(accountControllerProvider.notifier)
              .updateZaloConnection(connected: false);
          if (!mounted) return;
          messenger.showSnackBar(
            const SnackBar(content: Text('Đã xóa phiên cục bộ')),
          );
        },
      ),
    ];

    return Scaffold(
      appBar: AppBar(title: const Text('Cài đặt')),
      body: AppScrollableContent(
        child: isWide
            ? Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: _SettingsColumn(children: leftColumn)),
                  const SizedBox(width: 20),
                  Expanded(child: _SettingsColumn(children: rightColumn)),
                ],
              )
            : _SettingsColumn(
                children: [
                  ...leftColumn,
                  ...rightColumn,
                ],
              ),
      ),
    );
  }

  List<String> _tachTuKhoa(String raw) {
    return raw
        .split(',')
        .map((item) => item.trim())
        .where((item) => item.isNotEmpty)
        .toList();
  }
}

class _KeywordTemplatesCard extends StatelessWidget {
  const _KeywordTemplatesCard();

  @override
  Widget build(BuildContext context) => Card(
        child: ListTile(
          contentPadding: const EdgeInsets.all(18),
          leading: const Icon(Icons.bookmarks_outlined),
          title: const Text('Mẫu từ khóa'),
          subtitle: const Text('Lưu, chọn và áp dụng nhanh bộ lọc'),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const KeywordTemplatesPage()),
          ),
        ),
      );
}

class _AndroidThongBaoCard extends ConsumerStatefulWidget {
  const _AndroidThongBaoCard();

  @override
  ConsumerState<_AndroidThongBaoCard> createState() =>
      _AndroidThongBaoCardState();
}

class _AndroidThongBaoCardState extends ConsumerState<_AndroidThongBaoCard> {
  bool? _granted;

  @override
  void initState() {
    super.initState();
    _refreshPermission();
  }

  @override
  Widget build(BuildContext context) {
    final granted = _granted ?? false;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Đọc thông báo Android',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 8),
            Text(
              granted
                  ? 'Đã cấp quyền đọc thông báo. App có thể bắt tin nhắn Zalo mới trên Android.'
                  : 'Chưa cấp quyền đọc thông báo. Cần bật để bắt tin nhắn Zalo mới trên Android.',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: FilledButton(
                    onPressed: () async {
                      await ref
                          .read(androidNotificationListenerServiceProvider)
                          .openSettings();
                      await Future<void>.delayed(
                          const Duration(milliseconds: 600));
                      if (!mounted) return;
                      await _refreshPermission();
                    },
                    child: const Text('Mở cấp quyền'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: OutlinedButton(
                    onPressed: _refreshPermission,
                    child: const Text('Kiểm tra lại'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _refreshPermission() async {
    final granted = await ref
        .read(androidNotificationListenerServiceProvider)
        .isPermissionGranted();
    if (!mounted) return;
    setState(() {
      _granted = granted;
    });
  }
}

class _SettingsColumn extends StatelessWidget {
  const _SettingsColumn({
    required this.children,
  });

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (var index = 0; index < children.length; index++) ...[
          children[index],
          if (index != children.length - 1) const SizedBox(height: 16),
        ],
      ],
    );
  }
}

class _CauNoiZaloCard extends StatelessWidget {
  const _CauNoiZaloCard({
    required this.urlController,
    required this.onSave,
  });

  final TextEditingController urlController;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Cầu nối Zalo', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 12),
            TextField(
              controller: urlController,
              onTapOutside: (_) =>
                  FocusManager.instance.primaryFocus?.unfocus(),
              decoration: const InputDecoration(
                labelText: 'Địa chỉ workspace',
              ),
            ),
            const SizedBox(height: 12),
            FilledButton(
              onPressed: onSave,
              child: const Text('Lưu workspace'),
            ),
          ],
        ),
      ),
    );
  }
}

class _CongTacCard extends StatelessWidget {
  const _CongTacCard({
    required this.settings,
    required this.ref,
  });

  final AppSettings settings;
  final WidgetRef ref;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            _SwitchDong(
              tieuDe: 'Phát âm báo cuốc mới',
              giaTri: settings.playSound,
              onChanged: (value) {
                ref.read(appSettingsControllerProvider.notifier).capNhatCongTac(
                      playSound: value,
                    );
              },
            ),
            const SizedBox(height: 8),
            _SwitchDong(
              tieuDe: 'Lọc trùng thông báo',
              giaTri: settings.filterDuplicate,
              onChanged: (value) {
                ref.read(appSettingsControllerProvider.notifier).capNhatCongTac(
                      filterDuplicate: value,
                    );
              },
            ),
            const SizedBox(height: 8),
            _SwitchDong(
              tieuDe: 'Hiển thị ảnh',
              giaTri: settings.showImage,
              onChanged: (value) {
                ref.read(appSettingsControllerProvider.notifier).capNhatCongTac(
                      showImage: value,
                    );
              },
            ),
            const SizedBox(height: 8),
            _SwitchDong(
              tieuDe: 'Hiển thị tin nhắn thoại',
              giaTri: settings.showPhoneMessage,
              onChanged: (value) {
                ref.read(appSettingsControllerProvider.notifier).capNhatCongTac(
                      showPhoneMessage: value,
                    );
              },
            ),
            const SizedBox(height: 8),
            _SwitchDong(
              tieuDe: 'Lọc thông báo',
              giaTri: settings.enableNotificationFilter,
              onChanged: (value) {
                ref.read(appSettingsControllerProvider.notifier).capNhatCongTac(
                      enableNotificationFilter: value,
                    );
              },
            ),
            const SizedBox(height: 8),
            _SwitchDong(
              tieuDe: 'Đọc thông báo cuốc',
              giaTri: settings.readTripNotification,
              onChanged: (value) {
                ref.read(appSettingsControllerProvider.notifier).capNhatCongTac(
                      readTripNotification: value,
                    );
              },
            ),
            const SizedBox(height: 8),
            _SwitchDong(
              tieuDe: 'Tự nhận tin khớp bộ lọc',
              giaTri: settings.autoAcceptMatchedTrip,
              onChanged: (value) {
                ref.read(appSettingsControllerProvider.notifier).capNhatCongTac(
                      autoAcceptMatchedTrip: value,
                    );
              },
            ),
            const SizedBox(height: 8),
            _SwitchDong(
              tieuDe: 'Chế độ tối',
              giaTri: settings.darkMode,
              onChanged: (value) {
                ref
                    .read(appSettingsControllerProvider.notifier)
                    .toggleDarkMode(value);
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _TuKhoaCard extends StatelessWidget {
  const _TuKhoaCard({
    required this.tuKhoaBaoGomController,
    required this.tuKhoaLoaiTruController,
    required this.onBaoGomChanged,
    required this.onLoaiTruChanged,
  });

  final TextEditingController tuKhoaBaoGomController;
  final TextEditingController tuKhoaLoaiTruController;
  final ValueChanged<String> onBaoGomChanged;
  final ValueChanged<String> onLoaiTruChanged;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Hiện thông báo với các từ khoá',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 12),
            TextField(
              controller: tuKhoaBaoGomController,
              maxLines: 2,
              onTapOutside: (_) =>
                  FocusManager.instance.primaryFocus?.unfocus(),
              decoration: const InputDecoration(
                hintText: 'Ví dụ: sân bay, đi ngay, quận 1',
              ),
              onChanged: onBaoGomChanged,
            ),
            const SizedBox(height: 16),
            Text(
              'Ẩn thông báo với các từ khoá',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 12),
            TextField(
              controller: tuKhoaLoaiTruController,
              maxLines: 2,
              onTapOutside: (_) =>
                  FocusManager.instance.primaryFocus?.unfocus(),
              decoration: const InputDecoration(
                hintText: 'Ví dụ: spam, test, nội bộ',
              ),
              onChanged: onLoaiTruChanged,
            ),
          ],
        ),
      ),
    );
  }
}

class _ThanhTruotCard extends StatelessWidget {
  const _ThanhTruotCard({
    required this.settings,
    required this.ref,
  });

  final AppSettings settings;
  final WidgetRef ref;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _TuyChinhThanhTruot(
              tieuDe: 'Tốc độ đọc',
              giaTri: settings.ttsSpeed,
              hienThi: settings.ttsSpeed.toStringAsFixed(1),
              min: 0.5,
              max: 2.0,
              onChanged: (value) {
                ref
                    .read(appSettingsControllerProvider.notifier)
                    .capNhatTocDoDoc(value);
              },
            ),
            const SizedBox(height: 20),
            _TuyChinhThanhTruot(
              tieuDe: 'Cỡ chữ thông báo',
              giaTri: settings.notificationFontSize,
              hienThi: settings.notificationFontSize.toStringAsFixed(0),
              min: 12,
              max: 24,
              onChanged: (value) {
                ref
                    .read(appSettingsControllerProvider.notifier)
                    .capNhatCoChuThongBao(value);
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _XemTruocCard extends StatelessWidget {
  const _XemTruocCard({
    required this.fontSize,
    required this.onClearSession,
  });

  final double fontSize;
  final VoidCallback onClearSession;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppTheme.primary.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Text(
                'Xem trước thông báo',
                style: TextStyle(
                  fontSize: fontSize,
                  color: AppTheme.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            const SizedBox(height: 12),
            OutlinedButton(
              onPressed: onClearSession,
              child: const Text('Xóa phiên'),
            ),
          ],
        ),
      ),
    );
  }
}

class _ZaloActionLogCard extends ConsumerWidget {
  const _ZaloActionLogCard();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final logs = ref.watch(zaloActionLogControllerProvider);
    final recentLogs = logs.take(6).toList();

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Lịch sử tự nhận',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                ),
                if (logs.isNotEmpty)
                  TextButton(
                    onPressed: () => ref
                        .read(zaloActionLogControllerProvider.notifier)
                        .clearAll(),
                    child: const Text('Xóa'),
                  ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              'Ghi lại mỗi lần app thử nhận/đồng ý qua Zalo Web.',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 14),
            if (recentLogs.isEmpty)
              const Text(
                'Chưa có thao tác nào.',
                style: TextStyle(color: AppTheme.textSecondary),
              )
            else
              Column(
                children: [
                  for (final item in recentLogs) ...[
                    _ZaloActionLogTile(item: item),
                    if (item != recentLogs.last) const Divider(height: 18),
                  ],
                ],
              ),
          ],
        ),
      ),
    );
  }
}

class _ZaloActionLogTile extends StatelessWidget {
  const _ZaloActionLogTile({
    required this.item,
  });

  final ZaloActionLog item;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(
          item.success ? Icons.check_circle_rounded : Icons.error_rounded,
          color: item.success ? Colors.greenAccent : Colors.orangeAccent,
          size: 20,
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                item.conversationTitle.isEmpty
                    ? item.action
                    : item.conversationTitle,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 3),
              Text(
                item.message,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(height: 3),
              Text(
                _formatDateTime(item.createdAt),
                style: const TextStyle(
                  color: AppTheme.textSecondary,
                  fontSize: 12,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  String _formatDateTime(DateTime value) {
    final day = value.day.toString().padLeft(2, '0');
    final month = value.month.toString().padLeft(2, '0');
    final hour = value.hour.toString().padLeft(2, '0');
    final minute = value.minute.toString().padLeft(2, '0');
    return '$hour:$minute $day/$month';
  }
}

class _SwitchDong extends StatelessWidget {
  const _SwitchDong({
    required this.tieuDe,
    required this.giaTri,
    required this.onChanged,
  });

  final String tieuDe;
  final bool giaTri;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return SwitchListTile(
      contentPadding: EdgeInsets.zero,
      title: Text(tieuDe),
      value: giaTri,
      onChanged: onChanged,
    );
  }
}

class _TuyChinhThanhTruot extends StatelessWidget {
  const _TuyChinhThanhTruot({
    required this.tieuDe,
    required this.giaTri,
    required this.hienThi,
    required this.min,
    required this.max,
    required this.onChanged,
  });

  final String tieuDe;
  final double giaTri;
  final String hienThi;
  final double min;
  final double max;
  final ValueChanged<double> onChanged;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                tieuDe,
                style: Theme.of(context).textTheme.titleMedium,
              ),
            ),
            Text(
              hienThi,
              style: Theme.of(context).textTheme.bodyMedium,
            ),
          ],
        ),
        Slider(
          value: giaTri,
          min: min,
          max: max,
          divisions: tieuDe == 'Tốc độ đọc' ? 15 : 12,
          onChanged: onChanged,
        ),
      ],
    );
  }
}
