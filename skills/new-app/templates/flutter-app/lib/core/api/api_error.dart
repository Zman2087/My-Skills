import 'package:flutter/foundation.dart';

/// One field error from a 422 problem response.
@immutable
class FieldError {
  const FieldError({required this.field, required this.message});
  final String field;
  final String message;
}

/// RFC 9457 problem details, as the API returns them.
@immutable
class Problem {
  const Problem({
    required this.title,
    required this.status,
    this.type = 'about:blank',
    this.detail,
    this.errors = const [],
  });

  /// Parses a problem+json body. Returns null when [json] is not a problem.
  static Problem? tryParse(Object? json) {
    if (json is! Map<String, Object?>) return null;
    final title = json['title'];
    final status = json['status'];
    if (title is! String || status is! int) return null;
    final errors = <FieldError>[];
    final rawErrors = json['errors'];
    if (rawErrors is List<Object?>) {
      for (final e in rawErrors) {
        if (e case {
          'field': final String field,
          'message': final String message,
        }) {
          errors.add(FieldError(field: field, message: message));
        }
      }
    }
    final type = json['type'];
    final detail = json['detail'];
    return Problem(
      type: type is String ? type : 'about:blank',
      title: title,
      status: status,
      detail: detail is String ? detail : null,
      errors: errors,
    );
  }

  /// A 2xx response whose body is not the shape this app version expects.
  static const unexpectedResponse = Problem(
    title: 'Unexpected response',
    status: 502,
    detail: 'The server sent data this version of the app does not understand.',
  );

  final String type;
  final String title;
  final int status;
  final String? detail;
  final List<FieldError> errors;
}

/// A failed API call. [problem] is the server's problem+json, or one made up
/// for network errors (status 0).
class ApiException implements Exception {
  const ApiException(this.problem, {this.requestId});

  final Problem problem;

  /// The server's X-Request-ID, to quote in bug reports and match against the
  /// API's logs.
  final String? requestId;

  int get status => problem.status;

  /// What to show a person.
  String get message => problem.detail ?? problem.title;

  /// True for failures worth retrying: no connection, rate limiting or a server
  /// error.
  bool get isRetryable => status == 0 || status == 429 || status >= 500;

  /// Field errors from a 422 response, keyed by field name (first message per
  /// field).
  Map<String, String> get fieldErrors => {
    for (final e in problem.errors.reversed) e.field: e.message,
  };

  @override
  String toString() =>
      'ApiException($status, ${problem.title}, requestId: $requestId)';
}
