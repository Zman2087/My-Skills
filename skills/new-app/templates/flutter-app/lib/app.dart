import 'package:{{APP_SNAKE}}/core/router.dart';
import 'package:{{APP_SNAKE}}/core/theme.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

/// The app shell: theme, light/dark and routes.
class App extends StatefulWidget {
  const App({super.key, this.router});

  /// Injected in tests; the real app builds its own.
  final GoRouter? router;

  @override
  State<App> createState() => _AppState();
}

class _AppState extends State<App> {
  late final GoRouter _router = widget.router ?? createRouter();

  @override
  Widget build(BuildContext context) => MaterialApp.router(
    title: '{{APP_NAME}}',
    theme: buildTheme(Brightness.light),
    darkTheme: buildTheme(Brightness.dark),
    routerConfig: _router,
  );
}
