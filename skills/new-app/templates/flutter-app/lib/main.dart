import 'package:{{APP_SNAKE}}/app.dart';
import 'package:{{APP_SNAKE}}/core/api/api_error.dart';
import 'package:{{APP_SNAKE}}/core/config.dart';
import 'package:{{APP_SNAKE}}/core/providers.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Wiring only: validate config, then start the app with it.
void main() {
  final config = AppConfig.load();
  runApp(
    ProviderScope(
      overrides: [configProvider.overrideWithValue(config)],
      retry: retryPolicy,
      child: const App(),
    ),
  );
}

/// Riverpod retries failed providers. Retry only what can help (offline, 429,
/// 5xx), at most 3 times with backoff.
Duration? retryPolicy(int retryCount, Object error) {
  if (retryCount >= 3) return null;
  if (error is ApiException && !error.isRetryable) return null;
  return Duration(milliseconds: 500 * (1 << retryCount));
}
