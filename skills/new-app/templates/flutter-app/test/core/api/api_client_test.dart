import 'package:{{APP_SNAKE}}/core/api/api_client.dart';
import 'package:{{APP_SNAKE}}/core/api/api_error.dart';
import 'package:{{APP_SNAKE}}/core/auth/token_store.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fake_adapter.dart';

ApiClient clientWith(FakeAdapter adapter, {TokenStore? tokens}) => ApiClient(
  baseUrl: 'https://api.example.com',
  tokenStore: tokens ?? MemoryTokenStore(),
  dio: Dio()..httpClientAdapter = adapter,
);

void main() {
  test('sends JSON with the bearer token when signed in', () async {
    final adapter = FakeAdapter(200, {'ok': true});
    final tokens = MemoryTokenStore();
    await tokens.write('t0ken');

    final json = await clientWith(
      adapter,
      tokens: tokens,
    ).postJson('/v1/x', {'a': 1});

    expect(json, {'ok': true});
    final sent = adapter.requests.single;
    expect(sent.uri.toString(), 'https://api.example.com/v1/x');
    expect(sent.method, 'POST');
    expect(sent.headers['authorization'], 'Bearer t0ken');
  });

  test('sends no authorization header when signed out', () async {
    final adapter = FakeAdapter(200, {'ok': true});
    await clientWith(adapter).getJson('/v1/x');
    expect(
      adapter.requests.single.headers.containsKey('authorization'),
      isFalse,
    );
  });

  test(
    'turns problem+json into an ApiException with field errors and request ID',
    () async {
      final adapter = FakeAdapter(
        422,
        {
          'type': 'https://example.com/problems/validation-error',
          'title': 'Validation failed',
          'status': 422,
          'errors': [
            {'field': 'title', 'message': 'is required'},
          ],
        },
        {'x-request-id': 'req-1'},
      );

      await expectLater(
        clientWith(adapter).getJson('/v1/x'),
        throwsA(
          isA<ApiException>()
              .having((e) => e.status, 'status', 422)
              .having((e) => e.fieldErrors, 'fieldErrors', {
                'title': 'is required',
              })
              .having((e) => e.requestId, 'requestId', 'req-1')
              .having((e) => e.isRetryable, 'isRetryable', isFalse),
        ),
      );
    },
  );

  test(
    'maps a non-problem error body to a generic, retryable ApiException',
    () async {
      await expectLater(
        clientWith(FakeAdapter(503)).getJson('/v1/x'),
        throwsA(
          isA<ApiException>()
              .having((e) => e.status, 'status', 503)
              .having((e) => e.isRetryable, 'r', isTrue),
        ),
      );
    },
  );

  test('reports network failures and timeouts as status 0', () async {
    final offline = FakeAdapter(200)
      ..failWith = DioExceptionType.connectionError;
    await expectLater(
      clientWith(offline).getJson('/v1/x'),
      throwsA(
        isA<ApiException>().having(
          (e) => e.message,
          'message',
          contains('Could not reach'),
        ),
      ),
    );
    final slow = FakeAdapter(200)..failWith = DioExceptionType.receiveTimeout;
    await expectLater(
      clientWith(slow).getJson('/v1/x'),
      throwsA(
        isA<ApiException>().having(
          (e) => e.message,
          'message',
          contains('too long'),
        ),
      ),
    );
  });

  test('rejects a response that is not a JSON object', () async {
    await expectLater(
      clientWith(FakeAdapter(200, [1, 2])).getJson('/v1/x'),
      throwsA(
        isA<ApiException>().having(
          (e) => e.problem.title,
          'title',
          'Unexpected response',
        ),
      ),
    );
  });
}
