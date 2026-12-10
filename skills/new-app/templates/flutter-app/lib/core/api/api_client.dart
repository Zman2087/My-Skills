import 'package:{{APP_SNAKE}}/core/api/api_error.dart';
import 'package:{{APP_SNAKE}}/core/auth/token_store.dart';
import 'package:dio/dio.dart';

/// The app's one HTTP client: timeouts, bearer auth and problem+json errors.
/// Features build typed repositories on it and never see Dio.
class ApiClient {
  ApiClient({required String baseUrl, required TokenStore tokenStore, Dio? dio})
    : _dio = dio ?? Dio() {
    _dio.options
      ..baseUrl = baseUrl
      ..connectTimeout = const Duration(seconds: 5)
      ..sendTimeout = const Duration(seconds: 10)
      ..receiveTimeout = const Duration(seconds: 10)
      ..headers['accept'] = 'application/json, application/problem+json';
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await tokenStore.read();
          if (token != null) options.headers['authorization'] = 'Bearer $token';
          handler.next(options);
        },
      ),
    );
  }

  final Dio _dio;

  /// GETs [path] and returns the decoded JSON object.
  ///
  /// Throws [ApiException] for non-2xx responses, network failures and timeouts
  /// (status 0).
  Future<Map<String, Object?>> getJson(
    String path, {
    Map<String, Object?>? query,
  }) => _send(() => _dio.get<Object?>(path, queryParameters: query));

  /// POSTs [body] as JSON to [path] and returns the decoded JSON object.
  Future<Map<String, Object?>> postJson(
    String path,
    Map<String, Object?> body,
  ) => _send(() => _dio.post<Object?>(path, data: body));

  Future<Map<String, Object?>> _send(
    Future<Response<Object?>> Function() call,
  ) async {
    try {
      final response = await call();
      final data = response.data;
      if (data is Map<String, Object?>) return data;
      throw ApiException(
        Problem.unexpectedResponse,
        requestId: response.headers.value('x-request-id'),
      );
    } on DioException catch (e) {
      throw _toApiException(e);
    }
  }

  static ApiException _toApiException(DioException e) {
    final response = e.response;
    if (response == null) {
      final timedOut =
          e.type == DioExceptionType.connectionTimeout ||
          e.type == DioExceptionType.sendTimeout ||
          e.type == DioExceptionType.receiveTimeout;
      return ApiException(
        Problem(
          title: 'Network error',
          status: 0,
          detail: timedOut
              ? 'The server took too long to answer. Try again.'
              : 'Could not reach the server. '
                    'Check your connection and try again.',
        ),
      );
    }
    final requestId = response.headers.value('x-request-id');
    final problem =
        Problem.tryParse(response.data) ??
        Problem(
          title: 'Request failed',
          status: response.statusCode ?? 0,
          detail: 'The server answered ${response.statusCode}.',
        );
    return ApiException(problem, requestId: requestId);
  }
}
