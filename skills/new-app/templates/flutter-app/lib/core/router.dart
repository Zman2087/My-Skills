import 'package:{{APP_SNAKE}}/features/notes/ui/create_note_screen.dart';
import 'package:{{APP_SNAKE}}/features/notes/ui/notes_list_screen.dart';
import 'package:go_router/go_router.dart';

/// All routes. Paths double as deep links (`<scheme>://notes/new`, or https app
/// links once configured).
GoRouter createRouter() => GoRouter(
  routes: [
    GoRoute(
      path: '/',
      builder: (context, state) => const NotesListScreen(),
      routes: [
        GoRoute(
          path: 'notes/new',
          builder: (context, state) => const CreateNoteScreen(),
        ),
      ],
    ),
  ],
);
