import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fontSize, type Palette, spacing } from '@/core/theme';

import type { Note } from '../domain/note';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

/** One note in the list: title, a two-line preview and the date. Read as one element by screen readers. */
export const NoteRow = memo(function NoteRow({ note, palette }: { note: Note; palette: Palette }) {
  const date = dateFormat.format(note.createdAt);
  return (
    <View
      style={[styles.row, { borderBottomColor: palette.border }]}
      accessible
      accessibilityLabel={`${note.title}. ${note.body} Created ${date}.`}
    >
      <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>
        {note.title}
      </Text>
      {note.body ? (
        <Text style={[styles.body, { color: palette.textMuted }]} numberOfLines={2}>
          {note.body}
        </Text>
      ) : null}
      <Text style={[styles.date, { color: palette.textMuted }]}>{date}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: fontSize.title, fontWeight: '600' },
  body: { fontSize: fontSize.body, marginTop: spacing.xs },
  date: { fontSize: fontSize.small, marginTop: spacing.sm },
});
