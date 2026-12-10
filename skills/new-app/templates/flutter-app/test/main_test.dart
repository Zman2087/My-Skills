import 'package:{{APP_SNAKE}}/core/api/api_error.dart';
import 'package:{{APP_SNAKE}}/main.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  ApiException problem(int status) =>
      ApiException(Problem(title: 't', status: status));

  test('retries offline, 429 and 5xx with backoff, at most three times', () {
    expect(retryPolicy(0, problem(0)), const Duration(milliseconds: 500));
    expect(retryPolicy(1, problem(429)), const Duration(seconds: 1));
    expect(retryPolicy(2, problem(503)), const Duration(seconds: 2));
    expect(retryPolicy(3, problem(503)), isNull);
  });

  test('never retries client errors', () {
    expect(retryPolicy(0, problem(404)), isNull);
    expect(retryPolicy(0, problem(422)), isNull);
  });
}
