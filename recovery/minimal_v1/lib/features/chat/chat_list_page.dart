import 'package:flutter/material.dart';

import '../../core/app_controller.dart';
import '../../data/models.dart';
import '../zalo/zalo_connect_page.dart';

class ChatListPage extends StatelessWidget {
  const ChatListPage({super.key, required this.controller});

  final AppController controller;

  static const conversations = [
    Conversation(
      name: 'Hội xe ghép Hà Nội',
      preview: 'Anh em có ai nhận sân bay 18:30 không?',
      time: '17:42',
      unread: 3,
    ),
    Conversation(
      name: 'Xe tiện chuyến miền Bắc',
      preview: 'Hải Phòng về Hà Nội, 2 khách',
      time: '16:08',
      unread: 1,
    ),
    Conversation(
      name: 'Nguyễn Minh',
      preview: 'Cảm ơn bác tài nhé',
      time: 'Hôm qua',
    ),
    Conversation(
      name: 'Đội xe Nội Bài',
      preview: 'Đã nhận chuyến',
      time: 'Thứ 2',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: controller,
      builder: (context, _) => Scaffold(
        appBar: AppBar(
          title: const Text(
            'Tin nhắn',
            style: TextStyle(fontWeight: FontWeight.w700),
          ),
          actions: [
            IconButton(onPressed: () {}, icon: const Icon(Icons.search)),
          ],
        ),
        body: controller.zaloConnected
            ? ListView.separated(
                padding: const EdgeInsets.all(12),
                itemCount: conversations.length,
                separatorBuilder: (_, _) => const Divider(height: 1),
                itemBuilder: (context, index) {
                  final item = conversations[index];
                  return ListTile(
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 8,
                    ),
                    leading: CircleAvatar(
                      child: Text(item.name.characters.first),
                    ),
                    title: Text(
                      item.name,
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                    subtitle: Text(
                      item.preview,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    trailing: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          item.time,
                          style: const TextStyle(
                            fontSize: 11,
                            color: Colors.black45,
                          ),
                        ),
                        if (item.unread > 0) ...[
                          const SizedBox(height: 5),
                          Badge(label: Text('${item.unread}')),
                        ],
                      ],
                    ),
                  );
                },
              )
            : _ConnectEmptyState(controller: controller),
      ),
    );
  }
}

class _ConnectEmptyState extends StatelessWidget {
  const _ConnectEmptyState({required this.controller});
  final AppController controller;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.forum_outlined, size: 72, color: Colors.black26),
          const SizedBox(height: 16),
          const Text(
            'Chưa có dữ liệu hội thoại',
            style: TextStyle(fontWeight: FontWeight.w700, fontSize: 18),
          ),
          const SizedBox(height: 8),
          const Text(
            'Kết nối Zalo để đồng bộ danh sách chat.',
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 18),
          FilledButton(
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(
                builder: (_) => ZaloConnectPage(controller: controller),
              ),
            ),
            child: const Text('Kết nối Zalo'),
          ),
        ],
      ),
    ),
  );
}
