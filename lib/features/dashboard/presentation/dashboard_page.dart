import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/apk_assets.dart';
import '../../../app/apk_svg_icon.dart';
import '../../../app/theme.dart';
import '../../account/application/account_controller.dart';
import '../../messages/application/conversations_controller.dart';
import '../../messages/application/message_conversations_provider.dart';
import '../../messages/models/conversation.dart';
import '../../notifications/application/notifications_controller.dart';

class DashboardPage extends ConsumerWidget {
  const DashboardPage({
    super.key,
    required this.onLinkZalo,
    required this.onRefreshGroups,
  });

  final VoidCallback onLinkZalo;
  final VoidCallback onRefreshGroups;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(accountControllerProvider);
    final notifications = ref.watch(notificationsControllerProvider);
    final watchedConversations = ref
        .watch(conversationsProvider)
        .where((item) => item.isNotifying)
        .toList();
    final unreadCount = notifications.where((item) => !item.isRead).length;
    final receivedCount = notifications.where((item) => item.isRead).length;

    return Scaffold(
      backgroundColor: AppTheme.background,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(28, 22, 28, 18),
              child: Row(
                children: [
                  _HomeCounter(
                    icon: ApkAssets.iconTap,
                    text: '$receivedCount/0',
                    color: const Color(0xFF1D4ED8),
                  ),
                  const SizedBox(width: 28),
                  _HomeCounter(
                    icon: ApkAssets.iconMessages,
                    text: '$unreadCount/0',
                    color: const Color(0xFFC43B2F),
                  ),
                  const Spacer(),
                  TextButton(
                    onPressed: () {},
                    style: TextButton.styleFrom(
                      padding: EdgeInsets.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                    child: const Text(
                      'Nâng cấp',
                      style: TextStyle(
                        color: Color(0xFFE0A12B),
                        fontSize: 17,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Divider(
              height: 1,
              thickness: 1,
              color: Colors.white.withValues(alpha: 0.10),
            ),
            const SizedBox(height: 8),
            const Text(
              '*Hãy luôn mở ứng dụng để không bỏ lỡ tin nhắn',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: Color(0xFFE0A12B),
                fontSize: 15,
                fontWeight: FontWeight.w500,
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: session.isZaloConnected
                    ? _GroupSelectionPanel(
                        conversations: watchedConversations,
                        displayName:
                            session.zaloDisplayName ?? session.displayName,
                        onRefresh: onRefreshGroups,
                        onChanged: (conversation, value) {
                          ref
                              .read(conversationsControllerProvider.notifier)
                              .setNotifying(conversation.id, value);
                        },
                      )
                    : Center(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          child: _ConnectAccountCard(onOpen: onLinkZalo),
                        ),
                      ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _HomeCounter extends StatelessWidget {
  const _HomeCounter({
    required this.icon,
    required this.text,
    required this.color,
  });

  final String icon;
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        ApkSvgIcon(icon, color: color, size: 29),
        const SizedBox(width: 11),
        Text(
          text,
          style: TextStyle(
            color: color,
            fontSize: 18,
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    );
  }
}

class _GroupSelectionPanel extends StatelessWidget {
  const _GroupSelectionPanel({
    required this.conversations,
    required this.displayName,
    required this.onRefresh,
    required this.onChanged,
  });

  final List<Conversation> conversations;
  final String? displayName;
  final VoidCallback onRefresh;
  final void Function(Conversation conversation, bool value) onChanged;

  @override
  Widget build(BuildContext context) {
    final selectedCount =
        conversations.where((item) => item.isNotifying).length;

    return Column(
      children: [
        const SizedBox(height: 18),
        Row(
          children: [
            Expanded(
              child: Text(
                displayName?.isNotEmpty == true
                    ? 'Nhóm cần canh của ${displayName!}'
                    : 'Chọn nhóm cần canh',
                style: const TextStyle(
                  color: AppTheme.textPrimary,
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
            TextButton.icon(
              onPressed: onRefresh,
              icon: const Icon(Icons.refresh_rounded, size: 20),
              label: const Text('Làm mới'),
              style: TextButton.styleFrom(
                foregroundColor: const Color(0xFF4397DF),
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Align(
          alignment: Alignment.centerLeft,
          child: Text(
            conversations.isEmpty
                ? 'Đang chờ Zalo đồng bộ danh sách nhóm từ phiên đã liên kết.'
                : 'Đang lắng nghe $selectedCount nhóm đã chọn để thông báo và trả lời nhanh.',
            style: const TextStyle(
              color: AppTheme.textSecondary,
              fontSize: 14,
              height: 1.35,
            ),
          ),
        ),
        const SizedBox(height: 16),
        Expanded(
          child: conversations.isEmpty
              ? _EmptyGroupSyncCard(onRefresh: onRefresh)
              : ListView.separated(
                  itemCount: conversations.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, index) {
                    final conversation = conversations[index];
                    return _GroupSelectionTile(
                      conversation: conversation,
                      onChanged: (value) => onChanged(conversation, value),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

class _EmptyGroupSyncCard extends StatelessWidget {
  const _EmptyGroupSyncCard({required this.onRefresh});

  final VoidCallback onRefresh;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        width: double.infinity,
        constraints: const BoxConstraints(maxWidth: 430),
        padding: const EdgeInsets.fromLTRB(26, 30, 26, 28),
        decoration: BoxDecoration(
          color: const Color(0xFF17181D),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: Colors.white.withValues(alpha: 0.08)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.groups_2_rounded,
              color: Color(0xFF4397DF),
              size: 54,
            ),
            const SizedBox(height: 18),
            const Text(
              'Chưa chọn nhóm nào',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: AppTheme.textPrimary,
                fontSize: 20,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 12),
            const Text(
              'Vào tab Tin nhắn để xem toàn bộ nhóm Zalo và bật nhóm cần canh. '
              'Nút làm mới chỉ đồng bộ nền, không mở lại màn liên kết.',
              textAlign: TextAlign.center,
              style: TextStyle(
                color: AppTheme.textSecondary,
                fontSize: 15,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 22),
            FilledButton.icon(
              onPressed: onRefresh,
              icon: const Icon(Icons.refresh_rounded),
              label: const Text('Làm mới danh sách nhóm'),
              style: FilledButton.styleFrom(
                backgroundColor: const Color(0xFF4397DF),
                foregroundColor: Colors.white,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _GroupSelectionTile extends StatelessWidget {
  const _GroupSelectionTile({
    required this.conversation,
    required this.onChanged,
  });

  final Conversation conversation;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    final subtitle = conversation.lastMessage.trim().isEmpty
        ? 'Nhóm Zalo đã đồng bộ'
        : conversation.lastMessage;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: const Color(0xFF17181D),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: conversation.isNotifying
              ? const Color(0xFF4397DF)
              : Colors.white.withValues(alpha: 0.07),
        ),
      ),
      child: Row(
        children: [
          CircleAvatar(
            radius: 24,
            backgroundColor: const Color(0xFF242832),
            backgroundImage: conversation.avatarUrl.isNotEmpty
                ? NetworkImage(conversation.avatarUrl)
                : null,
            child: conversation.avatarUrl.isEmpty
                ? Text(
                    conversation.title.characters.take(1).toString(),
                    style: const TextStyle(
                      color: AppTheme.textPrimary,
                      fontWeight: FontWeight.w800,
                    ),
                  )
                : null,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  conversation.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AppTheme.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  subtitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AppTheme.textSecondary,
                    fontSize: 13,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Switch.adaptive(
            value: conversation.isNotifying,
            activeThumbColor: const Color(0xFF4397DF),
            activeTrackColor: const Color(0xFF4397DF).withValues(alpha: 0.35),
            onChanged: onChanged,
          ),
        ],
      ),
    );
  }
}

class _ConnectAccountCard extends StatelessWidget {
  const _ConnectAccountCard({required this.onOpen});

  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      constraints: const BoxConstraints(maxWidth: 410),
      padding: const EdgeInsets.fromLTRB(30, 34, 30, 32),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFD4D4D8), width: 1.4),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.18),
            blurRadius: 14,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Text(
            'Liên kết tài khoản để tiếp tục',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: Color(0xFF1F1F23),
              fontSize: 21,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 26),
          const Text(
            'Kết nối tài khoản để có thể nhận\n'
            'cuốc một cách nhanh và hiệu quả\n'
            'nhất.',
            textAlign: TextAlign.center,
            style: TextStyle(
              color: Color(0xFFA1A1AA),
              fontSize: 18,
              fontWeight: FontWeight.w400,
              height: 1.45,
            ),
          ),
          const SizedBox(height: 42),
          SizedBox(
            width: 246,
            height: 56,
            child: FilledButton(
              onPressed: onOpen,
              style: FilledButton.styleFrom(
                backgroundColor: const Color(0xFF4397DF),
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
              child: const Text(
                'Liên kết ngay',
                style: TextStyle(
                  fontSize: 19,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
