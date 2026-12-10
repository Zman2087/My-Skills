import 'package:{{APP_SNAKE}}/core/api/api_error.dart';
import 'package:{{APP_SNAKE}}/core/theme.dart';
import 'package:{{APP_SNAKE}}/features/notes/domain/note.dart';
import 'package:{{APP_SNAKE}}/features/notes/ui/notes_providers.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

/// Form for a new note. Checks the API's rules first, then shows the server's
/// 422 field errors the same way.
class CreateNoteScreen extends ConsumerStatefulWidget {
  const CreateNoteScreen({super.key});

  @override
  ConsumerState<CreateNoteScreen> createState() => _CreateNoteScreenState();
}

class _CreateNoteScreenState extends ConsumerState<CreateNoteScreen> {
  final _title = TextEditingController();
  final _body = TextEditingController();
  final _titleFocus = FocusNode();
  final _bodyFocus = FocusNode();
  Map<String, String> _errors = const {};
  String? _formError;
  bool _saving = false;

  @override
  void dispose() {
    _title.dispose();
    _body.dispose();
    _titleFocus.dispose();
    _bodyFocus.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final draft = NoteDraft(title: _title.text, body: _body.text);
    final errors = validateDraft(draft);
    setState(() {
      _errors = errors;
      _formError = null;
    });
    if (errors.isNotEmpty) {
      (errors.containsKey('title') ? _titleFocus : _bodyFocus).requestFocus();
      return;
    }
    setState(() => _saving = true);
    try {
      await createNote(ref, draft);
      if (!mounted) return;
      // Opened from a deep link there is nothing to go back to, so land on the
      // list instead.
      context.canPop() ? context.pop() : context.go('/');
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        if (e.status == 422 && e.fieldErrors.isNotEmpty) {
          _errors = e.fieldErrors;
        } else {
          _formError = e.message;
        }
      });
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: const Text('New note')),
      body: ListView(
        padding: const EdgeInsets.all(Spacing.md),
        children: [
          TextField(
            controller: _title,
            focusNode: _titleFocus,
            maxLength: titleMax,
            textInputAction: TextInputAction.next,
            onSubmitted: (_) => _bodyFocus.requestFocus(),
            decoration: InputDecoration(
              labelText: 'Title',
              errorText: _errors['title'],
            ),
          ),
          const SizedBox(height: Spacing.sm),
          TextField(
            controller: _body,
            focusNode: _bodyFocus,
            minLines: 5,
            maxLines: 12,
            decoration: InputDecoration(
              labelText: 'Note',
              alignLabelWithHint: true,
              errorText: _errors['body'],
            ),
          ),
          if (_formError != null)
            Padding(
              padding: const EdgeInsets.only(top: Spacing.sm),
              child: Semantics(
                liveRegion: true,
                child: Text(_formError!, style: TextStyle(color: colors.error)),
              ),
            ),
          const SizedBox(height: Spacing.md),
          FilledButton(
            onPressed: _saving ? null : _save,
            child: _saving
                ? const SizedBox.square(
                    dimension: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      semanticsLabel: 'Saving',
                    ),
                  )
                : const Text('Save note'),
          ),
        ],
      ),
    );
  }
}
