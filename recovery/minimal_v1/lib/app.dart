import 'package:flutter/material.dart';

import 'core/app_controller.dart';
import 'core/theme.dart';
import 'data/api_client.dart';
import 'features/auth/login_page.dart';
import 'features/dashboard/dashboard_page.dart';

class CanhMeApp extends StatefulWidget {
  const CanhMeApp({super.key});

  @override
  State<CanhMeApp> createState() => _CanhMeAppState();
}

class _CanhMeAppState extends State<CanhMeApp> {
  late final AppController controller;

  @override
  void initState() {
    super.initState();
    controller = AppController(ApiClient());
  }

  @override
  void dispose() {
    controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: controller,
      builder: (context, _) => MaterialApp(
        title: 'Canh Me',
        debugShowCheckedModeBanner: false,
        theme: buildAppTheme(),
        home: controller.isAuthenticated
            ? DashboardPage(controller: controller)
            : LoginPage(controller: controller),
      ),
    );
  }
}
