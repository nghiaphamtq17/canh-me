import 'package:flutter/material.dart';

class AppAdaptiveLayout {
  static const double tabletBreakpoint = 768;
  static const double wideBreakpoint = 1100;

  static bool isTablet(BuildContext context) {
    return MediaQuery.sizeOf(context).width >= tabletBreakpoint;
  }

  static bool isWide(BuildContext context) {
    return MediaQuery.sizeOf(context).width >= wideBreakpoint;
  }

  static EdgeInsets pagePadding(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;

    if (width >= wideBreakpoint) {
      return const EdgeInsets.all(32);
    }
    if (width >= tabletBreakpoint) {
      return const EdgeInsets.all(24);
    }
    return const EdgeInsets.all(20);
  }
}

class AppScrollableContent extends StatelessWidget {
  const AppScrollableContent({
    super.key,
    required this.child,
    this.maxWidth = 1180,
    this.padding,
  });

  final Widget child;
  final double maxWidth;
  final EdgeInsets? padding;

  @override
  Widget build(BuildContext context) {
    final contentPadding = padding ?? AppAdaptiveLayout.pagePadding(context);

    return SingleChildScrollView(
      padding: contentPadding,
      child: Center(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: maxWidth),
          child: child,
        ),
      ),
    );
  }
}
