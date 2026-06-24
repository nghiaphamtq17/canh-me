import 'package:flutter/material.dart';

import 'adaptive_layout.dart';
import '../features/account/presentation/account_page.dart';
import '../features/dashboard/presentation/dashboard_page.dart';
import '../features/messages/presentation/messages_page.dart';
import '../features/notifications/presentation/notifications_page.dart';
import '../features/settings/presentation/settings_page.dart';
import '../features/zalo_bridge/zalo_webview_page.dart';

class AppRouter extends StatefulWidget {
  const AppRouter({super.key});

  @override
  State<AppRouter> createState() => _AppRouterState();
}

class _AppRouterState extends State<AppRouter> {
  static const int _zaloWebIndex = 4;

  int _currentIndex = 0;

  static const _destinations = <NavigationDestination>[
    NavigationDestination(
      icon: Icon(Icons.radar_outlined),
      selectedIcon: Icon(Icons.radar),
      label: 'Canh me',
    ),
    NavigationDestination(
      icon: Icon(Icons.chat_bubble_outline),
      selectedIcon: Icon(Icons.chat_bubble),
      label: 'Tin nhắn',
    ),
    NavigationDestination(
      icon: Icon(Icons.settings_outlined),
      selectedIcon: Icon(Icons.settings),
      label: 'Cài đặt',
    ),
    NavigationDestination(
      icon: Icon(Icons.notifications_none),
      selectedIcon: Icon(Icons.notifications),
      label: 'Thông báo',
    ),
    NavigationDestination(
      icon: Icon(Icons.web_asset_outlined),
      selectedIcon: Icon(Icons.web_asset),
      label: 'Zalo Web',
    ),
    NavigationDestination(
      icon: Icon(Icons.person_outline),
      selectedIcon: Icon(Icons.person),
      label: 'Tài khoản',
    ),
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
    final stack = _buildPersistentZaloStack(
      IndexedStack(
        index: _currentIndex,
        children: pages,
      ),
    );

    return Scaffold(
      body: stack,
      bottomNavigationBar: NavigationBar(
        height: 74,
        selectedIndex: _currentIndex,
        destinations: _destinations,
        onDestinationSelected: _onDestinationSelected,
      ),
    );
  }

  Widget _buildTabletShell(bool isWide) {
    final pages = _buildPages();

    return Scaffold(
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
              destinations: const [
                NavigationRailDestination(
                  icon: Icon(Icons.radar_outlined),
                  selectedIcon: Icon(Icons.radar),
                  label: Text('Canh me'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.chat_bubble_outline),
                  selectedIcon: Icon(Icons.chat_bubble),
                  label: Text('Tin nhắn'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.settings_outlined),
                  selectedIcon: Icon(Icons.settings),
                  label: Text('Cài đặt'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.notifications_none),
                  selectedIcon: Icon(Icons.notifications),
                  label: Text('Thông báo'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.web_asset_outlined),
                  selectedIcon: Icon(Icons.web_asset),
                  label: Text('Zalo Web'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.person_outline),
                  selectedIcon: Icon(Icons.person),
                  label: Text('Tài khoản'),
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
            child: _buildPersistentZaloStack(
              IndexedStack(
                index: _currentIndex,
                children: pages,
              ),
            ),
          ),
        ],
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
      DashboardPage(onOpenZaloWeb: () => _onDestinationSelected(_zaloWebIndex)),
      const MessagesPage(),
      const SettingsPage(),
      const NotificationsPage(),
      const SizedBox.expand(),
      const AccountPage(),
    ];
  }

  Widget _buildPersistentZaloStack(Widget content) {
    final isZaloVisible = _currentIndex == _zaloWebIndex;

    return Stack(
      children: [
        const Positioned.fill(
          child: TickerMode(
            enabled: true,
            child: ZaloWebViewPage(),
          ),
        ),
        Positioned.fill(
          child: IgnorePointer(
            ignoring: isZaloVisible,
            child: AnimatedOpacity(
              opacity: isZaloVisible ? 0 : 1,
              duration: const Duration(milliseconds: 120),
              child: content,
            ),
          ),
        ),
      ],
    );
  }
}
