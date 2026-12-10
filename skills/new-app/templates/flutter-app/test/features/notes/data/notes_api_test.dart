import 'package:{{APP_SNAKE}}/core/api/api_client.dart';
import 'package:{{APP_SNAKE}}/core/api/api_error.dart';
import 'package:{{APP_SNAKE}}/core/auth/token_store.dart';
import 'package:{{APP_SNAKE}}/features/notes/data/notes_api.dart';
import 'package:{{APP_SNAKE}}/features/notes/domain/note.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../core/api/fake_adapter.dart';

const wireNote = {
  'id': '01960000-0000-7000-8000-000000000001',
  'title': 'Groceries',
  'body': 'Milk',
  'created_at': '2026-01-02T03:04:05Z',
  'updated_at': '2026-01-02T03:04:05Z',
};

NotesApi apiWith(FakeAdapter adapter) => NotesApi(
  ApiClient(
    baseUrl: 'https://api.example.com',
    tokenStore: MemoryTokenStore(),
    dio: Dio()..httpClientAdapter = adapter,
  ),
);

void main() {
  test('lists a page and maps it to the domain', () async {
    final adapter = FakeAdapter(200, {
      'items': [wireNote],
      'next_cursor': 'abc',
    });

    final page = await apiWith(adapter).list(cursor: 'xyz', limit: 5);

    expect(
      adapter.requests.single.uri.toString(),
      'https://api.example.com/v1/notes?limit=5&cursor=xyz',
    );
    expect(page.nextCursor, 'abc');
    expect(page.items.single.title, 'Groceries');
    expect(page.items.single.createdAt, DateTime.utc(2026, 1, 2, 3, 4, 5));
  });

  test('asks for 20 notes and no cursor by default', () async {
    final adapter = FakeAdapter(200, {
      'items': <Object>[],
      'next_cursor': null,
    });
    final page = await apiWith(adapter).list();
    expect(
      adapter.requests.single.uri.toString(),
      'https://api.example.com/v1/notes?limit=20',
    );
    expect(page.nextCursor, isNull);
  });

  test('creates a note with POST', () async {
    final adapter = FakeAdapter(201, wireNote);
    final note = await apiWith(
      adapter,
    ).create(const NoteDraft(title: 'Groceries', body: 'Milk'));
    expect(adapter.requests.single.method, 'POST');
    expect(adapter.requests.single.data, {
      'title': 'Groceries',
      'body': 'Milk',
    });
    expect(note.id, wireNote['id']);
  });

  test('a malformed note becomes a clear error', () async {
    await expectLater(
      apiWith(FakeAdapter(201, {'id': 1})).create(const NoteDraft(title: 'x')),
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
