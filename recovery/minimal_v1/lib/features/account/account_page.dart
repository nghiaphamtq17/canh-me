import 'package:flutter/material.dart';

import '../../core/app_controller.dart';
import '../zalo/zalo_connect_page.dart';

class AccountPage extends StatelessWidget {
  const AccountPage({super.key, required this.controller});

  final AppController controller;

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: controller,
      builder: (context, _) => Scaffold(
        appBar: AppBar(
          title: const Text(
            'Tài khoản',
            style: TextStyle(fontWeight: FontWeight.w700),
          ),
        ),
        body: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(18),
                child: Row(
                  children: [
                    const CircleAvatar(
                      radius: 30,
                      child: Icon(Icons.person, size: 32),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            controller.currentUser.name,
                            style: const TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 17,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            controller.currentUser.phone,
                            style: const TextStyle(color: Colors.black54),
                          ),
                          if (controller.demoMode)
                            const Text(
                              'Chế độ dùng thử',
                              style: TextStyle(
                                color: Colors.orange,
                                fontSize: 12,
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 10),
            _SettingsTile(
              icon: Icons.link,
              title: 'Kết nối Zalo',
              subtitle: controller.zaloConnected
                  ? 'Đã kết nối'
                  : 'Chưa kết nối',
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => ZaloConnectPage(controller: controller),
                ),
              ),
            ),
            _SettingsTile(
              icon: Icons.tune,
              title: 'Bộ lọc từ khóa',
              subtitle:
                  '${controller.receiveKeywords.length} nhận · ${controller.rejectKeywords.length} loại',
              onTap: () => _showKeywords(context),
            ),
            SwitchListTile(
              secondary: const Icon(Icons.touch_app_outlined),
              title: const Text('Tự động nhận'),
              subtitle: const Text('Nhận khi thông báo khớp bộ lọc'),
              value: controller.autoAccept,
              onChanged: controller.setAutoAccept,
            ),
            const _SettingsTile(
              icon: Icons.notifications_outlined,
              title: 'Cài đặt thông báo',
              subtitle: 'Âm thanh và nhóm theo dõi',
            ),
            const _SettingsTile(
              icon: Icons.article_outlined,
              title: 'Mẫu từ khóa',
              subtitle: 'Lưu và áp dụng mẫu',
            ),
            const _SettingsTile(
              icon: Icons.info_outline,
              title: 'Về ứng dụng',
              subtitle: 'iOS rebuild · phiên bản 0.1.0',
            ),
            const SizedBox(height: 16),
            OutlinedButton.icon(
              onPressed: controller.logout,
              icon: const Icon(Icons.logout),
              label: const Text('Đăng xuất'),
              style: OutlinedButton.styleFrom(
                minimumSize: const Size.fromHeight(50),
                foregroundColor: Colors.red,
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showKeywords(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (_) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Từ khóa nhận',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: controller.receiveKeywords
                  .map((e) => Chip(label: Text(e)))
                  .toList(),
            ),
            const SizedBox(height: 16),
            const Text(
              'Từ khóa loại',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: controller.rejectKeywords
                  .map((e) => Chip(label: Text(e)))
                  .toList(),
            ),
          ],
        ),
      ),
    );
  }
}

class _SettingsTile extends StatelessWidget {
  const _SettingsTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    this.onTap,
  });
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => ListTile(
    leading: Icon(icon),
    title: Text(title),
    subtitle: Text(subtitle),
    trailing: const Icon(Icons.chevron_right),
    onTap: onTap,
  );
}
