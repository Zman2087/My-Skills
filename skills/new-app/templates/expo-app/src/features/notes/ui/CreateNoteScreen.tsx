import { type ComponentRef, type ReactNode, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';

import { ApiError } from '@/core/api/api-error';
import { fontSize, minTouchTarget, type Palette, radius, spacing, usePalette } from '@/core/theme';
import { Button } from '@/core/ui/Button';

import {
  type DraftErrors,
  hasErrors,
  type NoteDraft,
  TITLE_MAX,
  validateDraft,
} from '../domain/note';
import { useCreateNote } from './use-notes';

/** Form for a new note. Checks the API's rules first, then shows the server's 422 field errors the same way. */
export function CreateNoteScreen({ onSaved }: { onSaved: () => void }) {
  const palette = usePalette();
  const createNote = useCreateNote();
  const [draft, setDraft] = useState<NoteDraft>({ title: '', body: '' });
  const [errors, setErrors] = useState<DraftErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const titleRef = useRef<ComponentRef<typeof TextInput>>(null);
  const bodyRef = useRef<ComponentRef<typeof TextInput>>(null);

  function save() {
    const found = validateDraft(draft);
    setErrors(found);
    setFormError(null);
    if (hasErrors(found)) {
      (found.title ? titleRef : bodyRef).current?.focus();
      return;
    }
    createNote.mutate(draft, {
      onSuccess: onSaved,
      onError: (error) => {
        if (error instanceof ApiError && error.status === 422) {
          setErrors({ ...error.fieldErrors });
        } else {
          setFormError(error.message);
        }
      },
    });
  }

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: palette.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        <Field
          label="Title"
          palette={palette}
          error={errors.title}
          input={
            <TextInput
              ref={titleRef}
              accessibilityLabel="Title"
              value={draft.title}
              onChangeText={(title) => {
                setDraft((d) => ({ ...d, title }));
              }}
              maxLength={TITLE_MAX}
              returnKeyType="next"
              onSubmitEditing={() => bodyRef.current?.focus()}
              style={inputStyle(palette, errors.title)}
            />
          }
        />
        <Field
          label="Note"
          palette={palette}
          error={errors.body}
          input={
            <TextInput
              ref={bodyRef}
              accessibilityLabel="Note"
              value={draft.body}
              onChangeText={(body) => {
                setDraft((d) => ({ ...d, body }));
              }}
              multiline
              textAlignVertical="top"
              style={[inputStyle(palette, errors.body), styles.multiline]}
            />
          }
        />
        {formError ? (
          <Text accessibilityRole="alert" style={[styles.error, { color: palette.danger }]}>
            {formError}
          </Text>
        ) : null}
        <Button label="Save note" palette={palette} busy={createNote.isPending} onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  palette,
  error,
  input,
}: {
  label: string;
  palette: Palette;
  error: string | undefined;
  input: ReactNode;
}) {
  return (
    <>
      <Text style={[styles.label, { color: palette.text }]} importantForAccessibility="no">
        {label}
      </Text>
      {input}
      {error ? (
        <Text accessibilityRole="alert" style={[styles.error, { color: palette.danger }]}>
          {error}
        </Text>
      ) : null}
    </>
  );
}

const inputStyle = (palette: Palette, error: string | undefined) => [
  styles.input,
  {
    color: palette.text,
    backgroundColor: palette.surface,
    borderColor: error ? palette.danger : palette.border,
  },
];

const styles = StyleSheet.create({
  screen: { flex: 1 },
  form: { padding: spacing.md, gap: spacing.sm },
  label: { fontSize: fontSize.body, fontWeight: '600', marginTop: spacing.sm },
  input: {
    minHeight: minTouchTarget,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: fontSize.body,
  },
  multiline: { minHeight: 160 },
  error: { fontSize: fontSize.small },
});
