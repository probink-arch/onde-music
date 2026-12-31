import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Palette, Radius, Spacing } from '@/constants/theme';

export function EmptyState({
  title,
  detail,
  action,
  onPress,
}: {
  title: string;
  detail: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <View style={styles.box}>
      <ThemedText type="section">{title}</ThemedText>
      <ThemedText themeColor="textSecondary">{detail}</ThemedText>
      {action && onPress ? (
        <Pressable onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <ThemedText type="smallBold">{action}</ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: Spacing.four,
    gap: Spacing.two,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  action: {
    alignSelf: 'flex-start',
    marginTop: Spacing.two,
    backgroundColor: Palette.accent,
    borderRadius: Radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  pressed: {
    opacity: 0.8,
  },
});
