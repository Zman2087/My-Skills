import 'package:{{APP_SNAKE}}/core/config.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('AppConfig.load', () {
    test('returns the API URL without trailing slashes', () {
      final config = AppConfig.load(
        raw: 'https://api.example.com/',
        isRelease: true,
      );
      expect(config.apiUrl, 'https://api.example.com');
    });

    for (final (raw, message) in [
      ('', 'not set'),
      ('  ', 'not set'),
      ('not a url', 'not a valid URL'),
      ('ftp://files.example.com', 'http or https'),
    ]) {
      test('rejects "$raw"', () {
        expect(
          () => AppConfig.load(raw: raw),
          throwsA(
            isA<ConfigException>().having(
              (e) => e.message,
              'message',
              contains(message),
            ),
          ),
        );
      });
    }

    test('allows http only outside release builds', () {
      expect(
        AppConfig.load(raw: 'http://localhost:8080').apiUrl,
        'http://localhost:8080',
      );
      expect(
        () => AppConfig.load(raw: 'http://localhost:8080', isRelease: true),
        throwsA(isA<ConfigException>()),
      );
    });
  });
}
