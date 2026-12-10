import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { fontSize, minTouchTarget, type Palette, radius, spacing } from '@/core/theme';

/** A filled button with a 48 dp minimum target, a busy state and a pressed state. */
export function Button({
  label,
  onPress,
  palette,
  busy = false,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  palette: Palette;
  busy?: boolean;
  accessibilityHint?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy }}
      {...(accessibilityHint ? { accessibilityHint } : {})}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.primary, opacity: pressed || busy ? 0.8 : 1 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={palette.onPrimary} />
      ) : (
        <Text style={[styles.label, { color: palette.onPrimary }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: fontSize.body, fontWeight: '600' },
});
