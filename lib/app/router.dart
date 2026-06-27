import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'adaptive_layout.dart';
import 'apk_assets.dart';
import 'apk_svg_icon.dart';
import '../features/account/application/account_controller.dart';
import '../features/account/presentation/account_page.dart';
import '../features/dashboard/presentation/dashboard_page.dart';
import '../features/messages/application/conversations_controller.dart';
import '../features/messages/presentation/messages_page.dart';
import '../features/notifications/presentation/notifications_page.dart';
import '../features/settings/presentation/settings_page.dart';
import '../features/zalo_bridge/zalo_background_bridge.dart';
import '../features/zalo_bridge/zalo_webview_page.dart';
import '../features/zalo_bridge/zca/zca_native_group_service.dart';

class AppRouter extends ConsumerStatefulWidget {
  const AppRouter({super.key});

  @override
  ConsumerState<AppRouter> createState() => _AppRouterState();
}

class _AppRouterState extends ConsumerState<AppRouter> {
  int _currentIndex = 0;
  bool _showZaloWeb = const bool.fromEnvironment('AUTO_OPEN_ZALO_QR');
  bool _autoGroupSyncRequested = false;

  static const _destinations = <_ApkDestination>[
    _ApkDestination('Canh me', ApkAssets.iconHome),
    _ApkDestination('Tin nhắn', ApkAssets.iconMessages),
    _ApkDestination('Cài đặt', ApkAssets.iconSettings),
    _ApkDestination('Thông báo', ApkAssets.iconNotifications),
    _ApkDestination('Tài khoản', ApkAssets.iconAccount),
  ];

  @override
  Widget build(BuildContext context) {
    final isTablet = AppAdaptiveLayout.isTablet(context);
    final isWide = AppAdaptiveLayout.isWide(context);

    return SafeArea(
      bottom: false,
      child: isTablet ? _buildTabletShell(isWide) : _buildMobileShell(),
    );
  }

  Widget _buildMobileShell() {
    final pages = _buildPages();

    return _buildZaloOverlayStack(
      Scaffold(
        body: IndexedStack(
          index: _currentIndex,
          children: pages,
        ),
        bottomNavigationBar: NavigationBar(
          height: 74,
          selectedIndex: _currentIndex,
          destinations: [
            for (final item in _destinations)
              NavigationDestination(
                icon: ApkSvgIcon(item.icon, color: const Color(0xFF565D6D)),
                selectedIcon:
                    ApkSvgIcon(item.icon, color: const Color(0xFF1973CE)),
                label: item.label,
              ),
          ],
          onDestinationSelected: _onDestinationSelected,
        ),
      ),
    );
  }

  Widget _buildTabletShell(bool isWide) {
    final pages = _buildPages();

    return _buildZaloOverlayStack(
      Scaffold(
        body: Row(
          children: [
            Container(
              width: isWide ? 236 : 92,
              color: Colors.transparent,
              padding: const EdgeInsets.symmetric(vertical: 12),
              child: NavigationRail(
                selectedIndex: _currentIndex,
                extended: isWide,
                minExtendedWidth: 220,
                groupAlignment: -0.85,
                useIndicator: true,
                labelType: isWide ? null : NavigationRailLabelType.all,
                destinations: [
                  for (final item in _destinations)
                    NavigationRailDestination(
                      icon: ApkSvgIcon(
                        item.icon,
                        color: const Color(0xFF565D6D),
                      ),
                      selectedIcon: ApkSvgIcon(
                        item.icon,
                        color: const Color(0xFF1973CE),
                      ),
                      label: Text(item.label),
                    ),
                ],
                onDestinationSelected: _onDestinationSelected,
              ),
            ),
            VerticalDivider(
              width: 1,
              thickness: 1,
              color: Colors.white.withValues(alpha: 0.06),
            ),
            Expanded(
              child: IndexedStack(
                index: _currentIndex,
                children: pages,
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _onDestinationSelected(int index) {
    setState(() {
      _currentIndex = index;
    });
  }

  List<Widget> _buildPages() {
    return [
      DashboardPage(
        onLinkZalo: _openZaloWeb,
        onRefreshGroups: _requestZaloGroupsRefresh,
      ),
      const MessagesPage(),
      const SettingsPage(),
      const NotificationsPage(),
      const AccountPage(),
    ];
  }

  void _openZaloWeb() {
    setState(() {
      _showZaloWeb = true;
    });
  }

  void _closeZaloWeb() {
    setState(() {
      _showZaloWeb = false;
      _currentIndex = 0;
    });
  }

  Future<void> _refreshZaloGroups({bool showSnack = true}) async {
    final session = ref.read(accountControllerProvider);
    if (!session.hasZaloCredentials) {
      if (showSnack && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Đã liên kết QR. Cần dựng ZCA credentials như APK trước khi tải nhóm.',
            ),
          ),
        );
      }
      return;
    }
    try {
      final groups = await ref
          .read(zcaNativeGroupServiceProvider)
          .fetchAllGroupConversations();
      await ref
          .read(conversationsControllerProvider.notifier)
          .replaceZaloGroups(groups);
      if (showSnack) {
        ref.read(zaloBackgroundRefreshTickProvider.notifier).state++;
      }
      if (!mounted || !showSnack) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Đã lấy ${groups.length} nhóm Zalo.')),
      );
    } catch (error) {
      debugPrint('ZCA refresh groups failed: $error');
      if (!mounted || !showSnack) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Không lấy được danh sách nhóm: $error')),
      );
    }
  }

  void _requestZaloGroupsRefresh() {
    unawaited(_refreshZaloGroups());
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Đang làm mới danh sách nhóm Zalo...')),
    );
  }

  Widget _buildZaloOverlayStack(Widget content) {
    final hasZaloCredentials = ref.watch(
      accountControllerProvider.select((session) => session.hasZaloCredentials),
    );
    if (hasZaloCredentials && !_autoGroupSyncRequested) {
      _autoGroupSyncRequested = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        unawaited(_refreshZaloGroups(showSnack: false));
      });
    } else if (!hasZaloCredentials) {
      _autoGroupSyncRequested = false;
    }
    if (_showZaloWeb && hasZaloCredentials) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted || !_showZaloWeb) return;
        _closeZaloWeb();
      });
    }

    return Stack(
      children: [
        Positioned.fill(child: content),
        if (hasZaloCredentials)
          const Positioned(
            left: 0,
            top: 0,
            width: 1,
            height: 1,
            child: IgnorePointer(
              child: Opacity(
                opacity: 0,
                child: ZaloBackgroundBridge(),
              ),
            ),
          ),
        if (_showZaloWeb && !hasZaloCredentials)
          Positioned.fill(
            child: AnimatedOpacity(
              opacity: 1,
              duration: const Duration(milliseconds: 160),
              child: TickerMode(
                enabled: true,
                child: ZaloWebViewPage(onClose: _closeZaloWeb),
              ),
            ),
          ),
      ],
    );
  }
}

class _ApkDestination {
  const _ApkDestination(this.label, this.icon);

  final String label;
  final String icon;
}
