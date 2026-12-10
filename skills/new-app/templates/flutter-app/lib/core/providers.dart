import 'package:{{APP_SNAKE}}/core/api/api_client.dart';
import 'package:{{APP_SNAKE}}/core/auth/token_store.dart';
import 'package:{{APP_SNAKE}}/core/config.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// The validated config. main.dart overrides this with `AppConfig.load()`;
/// tests override it too.
final configProvider = Provider<AppConfig>(
  (ref) =>
      throw UnimplementedError('configProvider is overridden in main.dart'),
);

/// Secure storage on devices, memory on the web.
final tokenStoreProvider = Provider<TokenStore>(
  (ref) => kIsWeb ? MemoryTokenStore() : SecureTokenStore(),
);

/// The one API client.
final apiClientProvider = Provider<ApiClient>(
  (ref) => ApiClient(
    baseUrl: ref.watch(configProvider).apiUrl,
    tokenStore: ref.watch(tokenStoreProvider),
  ),
);
