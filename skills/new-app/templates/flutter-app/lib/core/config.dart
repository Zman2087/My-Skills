import 'package:flutter/foundation.dart';

/// Thrown at startup when the build was given bad configuration.
class ConfigException implements Exception {
  const ConfigException(this.message);
  final String message;

  @override
  String toString() => 'ConfigException: $message';
}

/// App configuration. Only public values: everything here is compiled into the
/// app binary.
@immutable
class AppConfig {
  const AppConfig({required this.apiUrl});

  /// Reads `API_URL` (from `--dart-define-from-file=.env`) and fails fast with
  /// a clear message, like the services do. Plain http is allowed only outside
  /// release builds.
  factory AppConfig.load({
    String raw = const String.fromEnvironment('API_URL'),
    bool isRelease = kReleaseMode,
  }) {
    final value = raw.trim();
    if (value.isEmpty) {
      throw const ConfigException(
        'API_URL is not set. '
        'Run with --dart-define-from-file=.env (make run does).',
      );
    }
    final uri = Uri.tryParse(value);
    if (uri == null || !uri.hasAuthority) {
      throw ConfigException('API_URL is not a valid URL: $value');
    }
    if (uri.scheme != 'https' && uri.scheme != 'http') {
      throw const ConfigException('API_URL must use http or https.');
    }
    if (uri.scheme == 'http' && isRelease) {
      throw const ConfigException('API_URL must use https in release builds.');
    }
    return AppConfig(apiUrl: value.replaceFirst(RegExp(r'/+$'), ''));
  }

  /// Base URL of the notes API, without a trailing slash.
  final String apiUrl;
}
