import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/adaptive_layout.dart';
import '../../../app/theme.dart';
import '../application/conversation_messages_controller.dart';
import '../application/conversations_controller.dart';
import '../application/message_conversations_provider.dart';
import '../models/conversation.dart';
import '../models/conversation_message.dart';
import '../../zalo_bridge/zalo_web_command_bus.dart';

class MessagesPage extends ConsumerStatefulWidget {
  const MessagesPage({super.key});

  @override
  ConsumerState<MessagesPage> createState() => _MessagesPageState();
}

class _MessagesPageState extends ConsumerState<MessagesPage> {
  final TextEditingController _searchController = TextEditingController();
  bool _chiHienChuaDoc = false;
  Conversation? _hoiThoaiDangChon;

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final conversations = ref.watch(conversationsProvider);
    final isWide = AppAdaptiveLayout.isWide(context);

    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Tin nhắn'),
          bottom: const TabBar(
            isScrollable: true,
            indicatorColor: AppTheme.primary,
            labelColor: AppTheme.textPrimary,
            unselectedLabelColor: AppTheme.textSecondary,
            tabs: [
              Tab(text: 'Tất cả'),
              Tab(text: 'Đang thông báo'),
              Tab(text: 'Lịch sử nhận'),
            ],
          ),
        ),
        body: Padding(
          padding: AppAdaptiveLayout.pagePadding(context),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 1280),
              child: Column(
                children: [
                  _SearchToolbar(
                    controller: _searchController,
                    dangBat: _chiHienChuaDoc,
                    onSearchChanged: (_) => setState(() {}),
                    onFilterPressed: () {
                      setState(() {
                        _chiHienChuaDoc = !_chiHienChuaDoc;
                      });
                    },
                  ),
                  const SizedBox(height: 16),
                  Expanded(
                    child: TabBarView(
                      children: [
                        _buildPane(
                          context,
                          _TabTinNhan.tatCa,
                          isWide,
                          conversations,
                        ),
                        _buildPane(
                          context,
                          _TabTinNhan.dangThongBao,
                          isWide,
                          conversations,
                        ),
                        _buildPane(
                          context,
                          _TabTinNhan.lichSuNhan,
                          isWide,
                          conversations,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildPane(
    BuildContext context,
    _TabTinNhan tab,
    bool isWide,
    List<Conversation> sourceConversations,
  ) {
    final conversations = _layDanhSach(tab, sourceConversations);
    final selectedConversation = _chonHoiThoai(conversations);

    if (conversations.isEmpty) {
      return _EmptyConversationState(
        tab: tab,
      );
    }

    if (!isWide) {
      return _ConversationList(
        conversations: conversations,
        selectedConversationId: _hoiThoaiDangChon?.id,
        onTap: (conversation) {
          setState(() {
            _hoiThoaiDangChon = conversation;
          });
          Navigator.of(context).push(
            MaterialPageRoute(
              builder: (_) =>
                  _ConversationDetailPage(conversation: conversation),
            ),
          );
        },
        onToggleNotifying: _setNotifying,
      );
    }

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          flex: 5,
          child: _ConversationList(
            conversations: conversations,
            selectedConversationId: selectedConversation?.id,
            onTap: (conversation) {
              setState(() {
                _hoiThoaiDangChon = conversation;
              });
            },
            onToggleNotifying: _setNotifying,
          ),
        ),
        const SizedBox(width: 20),
        Expanded(
          flex: 4,
          child: _ConversationPreviewPane(conversation: selectedConversation),
        ),
      ],
    );
  }

  Conversation? _chonHoiThoai(List<Conversation> conversations) {
    if (conversations.isEmpty) {
      return null;
    }
    final selectedId = _hoiThoaiDangChon?.id;
    if (selectedId == null) {
      return conversations.first;
    }
    for (final item in conversations) {
      if (item.id == selectedId) {
        return item;
      }
    }
    return conversations.first;
  }

  List<Conversation> _layDanhSach(
    _TabTinNhan tab,
    List<Conversation> sourceConversations,
  ) {
    final tuKhoa = _searchController.text.trim().toLowerCase();

    return sourceConversations.where((conversation) {
      final khopTab = switch (tab) {
        _TabTinNhan.tatCa => true,
        _TabTinNhan.dangThongBao => conversation.isNotifying,
        _TabTinNhan.lichSuNhan => !conversation.isNotifying,
      };

      final khopTuKhoa = tuKhoa.isEmpty ||
          conversation.title.toLowerCase().contains(tuKhoa) ||
          conversation.lastMessage.toLowerCase().contains(tuKhoa);

      final khopBoLoc = !_chiHienChuaDoc || conversation.unreadCount > 0;

      return khopTab && khopTuKhoa && khopBoLoc;
    }).toList()
      ..sort((a, b) => b.lastMessageAt.compareTo(a.lastMessageAt));
  }

  void _setNotifying(Conversation conversation, bool value) {
    ref
        .read(conversationsControllerProvider.notifier)
        .setNotifying(conversation.id, value);
  }
}

enum _TabTinNhan {
  tatCa,
  dangThongBao,
  lichSuNhan,
}

class _SearchToolbar extends StatelessWidget {
  const _SearchToolbar({
    required this.controller,
    required this.dangBat,
    required this.onSearchChanged,
    required this.onFilterPressed,
  });

  final TextEditingController controller;
  final bool dangBat;
  final ValueChanged<String> onSearchChanged;
  final VoidCallback onFilterPressed;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: TextField(
            controller: controller,
            onChanged: onSearchChanged,
            onTapOutside: (_) => FocusManager.instance.primaryFocus?.unfocus(),
            decoration: const InputDecoration(
              hintText: 'Tìm hội thoại hoặc nội dung tin nhắn',
              prefixIcon: Icon(Icons.search),
            ),
          ),
        ),
        const SizedBox(width: 12),
        _FilterButton(
          dangBat: dangBat,
          onPressed: onFilterPressed,
        ),
      ],
    );
  }
}

class _FilterButton extends StatelessWidget {
  const _FilterButton({
    required this.dangBat,
    required this.onPressed,
  });

  final bool dangBat;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: dangBat ? AppTheme.primary.withValues(alpha: 0.16) : AppTheme.card,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        onTap: onPressed,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          width: 54,
          height: 54,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: dangBat
                  ? AppTheme.primary
                  : Colors.white.withValues(alpha: 0.06),
            ),
          ),
          child: Icon(
            Icons.tune_rounded,
            color: dangBat ? AppTheme.primary : AppTheme.textSecondary,
          ),
        ),
      ),
    );
  }
}

class _EmptyConversationState extends StatelessWidget {
  const _EmptyConversationState({
    required this.tab,
  });

  final _TabTinNhan tab;

  @override
  Widget build(BuildContext context) {
    final message = switch (tab) {
      _TabTinNhan.tatCa =>
        'Chưa có hội thoại nào được ghi nhận từ tài khoản đã liên kết.',
      _TabTinNhan.dangThongBao =>
        'Chưa có hội thoại nào đang phát sinh thông báo từ dữ liệu thật.',
      _TabTinNhan.lichSuNhan =>
        'Chưa có lịch sử nhận nào từ các tin đã bắt được.',
    };

    return Center(
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 56,
                  height: 56,
                  decoration: BoxDecoration(
                    color: AppTheme.primary.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: const Icon(
                    Icons.chat_bubble_outline_rounded,
                    color: AppTheme.primary,
                  ),
                ),
                const SizedBox(height: 16),
                Text(
                  'Chưa có dữ liệu thật',
                  style: Theme.of(context).textTheme.titleMedium,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                Text(
                  message,
                  style: Theme.of(context).textTheme.bodyMedium,
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ConversationList extends StatelessWidget {
  const _ConversationList({
    required this.conversations,
    required this.selectedConversationId,
    required this.onTap,
    required this.onToggleNotifying,
  });

  final List<Conversation> conversations;
  final String? selectedConversationId;
  final ValueChanged<Conversation> onTap;
  final void Function(Conversation conversation, bool value) onToggleNotifying;

  @override
  Widget build(BuildContext context) {
    if (conversations.isEmpty) {
      return const Center(
        child: Text(
          'Chưa có hội thoại phù hợp',
          style: TextStyle(color: AppTheme.textSecondary),
        ),
      );
    }

    return ListView.separated(
      itemCount: conversations.length,
      separatorBuilder: (context, index) => const SizedBox(height: 12),
      itemBuilder: (context, index) {
        final conversation = conversations[index];
        return _ConversationTile(
          conversation: conversation,
          isSelected: conversation.id == selectedConversationId,
          onTap: () => onTap(conversation),
          onToggleNotifying: (value) => onToggleNotifying(conversation, value),
        );
      },
    );
  }
}

class _ConversationTile extends StatelessWidget {
  const _ConversationTile({
    required this.conversation,
    required this.isSelected,
    required this.onTap,
    required this.onToggleNotifying,
  });

  final Conversation conversation;
  final bool isSelected;
  final VoidCallback onTap;
  final ValueChanged<bool> onToggleNotifying;

  @override
  Widget build(BuildContext context) {
    final subtitle = conversation.lastMessage;
    final time = _formatTime(conversation.lastMessageAt);

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(24),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(24),
          border: Border.all(
            color: isSelected
                ? AppTheme.primary.withValues(alpha: 0.45)
                : Colors.white.withValues(alpha: 0.04),
          ),
        ),
        child: Card(
          color: isSelected
              ? AppTheme.primary.withValues(alpha: 0.08)
              : AppTheme.card,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _ConversationAvatar(title: conversation.title),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              conversation.title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: Theme.of(context).textTheme.titleMedium,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            time,
                            style: Theme.of(context).textTheme.bodyMedium,
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        subtitle,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          if (conversation.isNotifying)
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 6,
                              ),
                              decoration: BoxDecoration(
                                color: AppTheme.primary.withValues(alpha: 0.14),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: const Text(
                                'Đang thông báo',
                                style: TextStyle(
                                  color: AppTheme.textPrimary,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          const Spacer(),
                          Switch.adaptive(
                            value: conversation.isNotifying,
                            activeThumbColor: AppTheme.primary,
                            activeTrackColor:
                                AppTheme.primary.withValues(alpha: 0.35),
                            onChanged: onToggleNotifying,
                          ),
                          if (conversation.unreadCount > 0) ...[
                            const SizedBox(width: 8),
                            Container(
                              constraints: const BoxConstraints(minWidth: 24),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 5,
                              ),
                              decoration: BoxDecoration(
                                color: AppTheme.primary,
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                '${conversation.unreadCount}',
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  color: AppTheme.textPrimary,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  String _formatTime(DateTime value) {
    final hour = value.hour.toString().padLeft(2, '0');
    final minute = value.minute.toString().padLeft(2, '0');
    return '$hour:$minute';
  }
}

class _ConversationPreviewPane extends StatelessWidget {
  const _ConversationPreviewPane({
    required this.conversation,
  });

  final Conversation? conversation;

  @override
  Widget build(BuildContext context) {
    if (conversation == null) {
      return const Card(
        child: Center(
          child: Padding(
            padding: EdgeInsets.all(24),
            child: Text(
              'Chọn một hội thoại để xem nhanh nội dung, trạng thái và số tin chưa đọc.',
              textAlign: TextAlign.center,
              style: TextStyle(color: AppTheme.textSecondary),
            ),
          ),
        ),
      );
    }

    return _ConversationDetailCard(conversation: conversation!);
  }
}

class _ConversationDetailPage extends StatelessWidget {
  const _ConversationDetailPage({
    required this.conversation,
  });

  final Conversation conversation;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Chi tiết hội thoại')),
      body: AppScrollableContent(
        maxWidth: 760,
        child: _ConversationDetailCard(conversation: conversation),
      ),
    );
  }
}

class _ConversationDetailCard extends ConsumerWidget {
  const _ConversationDetailCard({
    required this.conversation,
  });

  final Conversation conversation;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final messages = ref.watch(conversationMessagesProvider(conversation.id));

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                _ConversationAvatar(title: conversation.title),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        conversation.title,
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Cập nhật lúc ${_formatDateTime(conversation.lastMessageAt)}',
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                _InfoChip(
                  label: conversation.isNotifying
                      ? 'Đang thông báo'
                      : 'Lưu vào lịch sử',
                ),
                _InfoChip(label: 'Chưa đọc: ${conversation.unreadCount}'),
              ],
            ),
            const SizedBox(height: 20),
            _ConversationActionPanel(conversation: conversation),
            const SizedBox(height: 20),
            Text(
              'Danh sách tin nhắn',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 12),
            if (messages.isEmpty)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.04),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  conversation.lastMessage,
                  style: Theme.of(context).textTheme.bodyLarge,
                ),
              )
            else
              Column(
                children: [
                  for (final item in messages) ...[
                    _MessageBubble(message: item),
                    const SizedBox(height: 10),
                  ],
                ],
              ),
          ],
        ),
      ),
    );
  }

  String _formatDateTime(DateTime value) {
    final day = value.day.toString().padLeft(2, '0');
    final month = value.month.toString().padLeft(2, '0');
    final year = value.year.toString();
    final hour = value.hour.toString().padLeft(2, '0');
    final minute = value.minute.toString().padLeft(2, '0');
    return '$hour:$minute - $day/$month/$year';
  }
}

class _ConversationActionPanel extends ConsumerStatefulWidget {
  const _ConversationActionPanel({
    required this.conversation,
  });

  final Conversation conversation;

  @override
  ConsumerState<_ConversationActionPanel> createState() =>
      _ConversationActionPanelState();
}

class _ConversationActionPanelState
    extends ConsumerState<_ConversationActionPanel> {
  final TextEditingController _replyController = TextEditingController();
  bool _isBusy = false;

  @override
  void dispose() {
    _replyController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bus = ref.watch(zaloWebCommandBusProvider);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.04),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: Colors.white.withValues(alpha: 0.06)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.bolt_rounded, color: AppTheme.primary),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Thao tác Zalo Web',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
              _BridgeStatusPill(isReady: bus.isReady),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            'Các nút này điều khiển WebView Zalo đang đăng nhập. Nếu chưa chạy, mở tab Zalo Web và quét QR trước.',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              OutlinedButton.icon(
                onPressed: _isBusy ? null : _openConversation,
                icon: const Icon(Icons.open_in_browser_rounded),
                label: const Text('Mở hội thoại'),
              ),
              OutlinedButton.icon(
                onPressed: _isBusy ? null : _acceptVisibleRequest,
                icon: const Icon(Icons.task_alt_rounded),
                label: const Text('Nhận/đồng ý'),
              ),
            ],
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _replyController,
            minLines: 1,
            maxLines: 4,
            enabled: !_isBusy,
            onTapOutside: (_) => FocusManager.instance.primaryFocus?.unfocus(),
            decoration: InputDecoration(
              hintText: 'Nhập tin phản hồi để gửi vào hội thoại đang mở',
              suffixIcon: IconButton(
                onPressed: _isBusy ? null : _sendReply,
                icon: _isBusy
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.send_rounded),
              ),
            ),
            onSubmitted: (_) => _sendReply(),
          ),
        ],
      ),
    );
  }

  Future<void> _openConversation() async {
    await _runCommand(
      () => ref
          .read(zaloWebCommandBusProvider)
          .openConversation(widget.conversation.title),
    );
  }

  Future<void> _acceptVisibleRequest() async {
    await _runCommand(
      () => ref
          .read(zaloWebCommandBusProvider)
          .acceptVisibleRequest(conversationTitle: widget.conversation.title),
    );
  }

  Future<void> _sendReply() async {
    final text = _replyController.text.trim();
    if (text.isEmpty) {
      _showSnack('Hãy nhập nội dung cần gửi.');
      return;
    }

    final result = await _runCommand(
      () => ref.read(zaloWebCommandBusProvider).sendText(
            conversationTitle: widget.conversation.title,
            text: text,
          ),
    );

    if (result?.success == true) {
      _replyController.clear();
    }
  }

  Future<ZaloWebCommandResult?> _runCommand(
    Future<ZaloWebCommandResult> Function() action,
  ) async {
    if (_isBusy) return null;
    setState(() => _isBusy = true);
    try {
      final result = await action();
      _showSnack(result.message, isError: !result.success);
      return result;
    } finally {
      if (mounted) {
        setState(() => _isBusy = false);
      }
    }
  }

  void _showSnack(String message, {bool isError = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: isError ? Colors.red.shade700 : null,
      ),
    );
  }
}

class _BridgeStatusPill extends StatelessWidget {
  const _BridgeStatusPill({
    required this.isReady,
  });

  final bool isReady;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: (isReady ? Colors.green : Colors.orange).withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        isReady ? 'WebView sẵn sàng' : 'Cần mở Zalo Web',
        style: TextStyle(
          color: isReady ? Colors.greenAccent : Colors.orangeAccent,
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

class _MessageBubble extends StatelessWidget {
  const _MessageBubble({
    required this.message,
  });

  final ConversationMessage message;

  @override
  Widget build(BuildContext context) {
    final alignment =
        message.isOutgoing ? CrossAxisAlignment.end : CrossAxisAlignment.start;
    final bubbleColor = message.isOutgoing
        ? AppTheme.primary.withValues(alpha: 0.22)
        : Colors.white.withValues(alpha: 0.05);

    return Column(
      crossAxisAlignment: alignment,
      children: [
        Container(
          constraints: const BoxConstraints(maxWidth: 560),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: bubbleColor,
            borderRadius: BorderRadius.circular(18),
          ),
          child: Column(
            crossAxisAlignment: alignment,
            children: [
              Text(
                message.text,
                style: Theme.of(context).textTheme.bodyLarge,
              ),
              const SizedBox(height: 8),
              Text(
                _formatMessageTime(message.createdAt),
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

  String _formatMessageTime(DateTime value) {
    final hour = value.hour.toString().padLeft(2, '0');
    final minute = value.minute.toString().padLeft(2, '0');
    return '$hour:$minute';
  }
}

class _InfoChip extends StatelessWidget {
  const _InfoChip({
    required this.label,
  });

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: AppTheme.primary.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: AppTheme.textPrimary,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

class _ConversationAvatar extends StatelessWidget {
  const _ConversationAvatar({
    required this.title,
  });

  final String title;

  @override
  Widget build(BuildContext context) {
    final kyTu = title.trim().isNotEmpty ? title.trim()[0].toUpperCase() : 'H';

    return Container(
      width: 52,
      height: 52,
      decoration: BoxDecoration(
        color: AppTheme.primary.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(18),
      ),
      alignment: Alignment.center,
      child: Text(
        kyTu,
        style: const TextStyle(
          color: AppTheme.primary,
          fontSize: 20,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}
