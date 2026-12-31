import { Pressable, StyleSheet, View } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius, Spacing } from '@/constants/theme';

export function ConfirmDialog({
  title,
  detail,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  onConfirm,
  onCancel,
}: {
  title: string;
  detail: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <View style={styles.overlay}>
      <GlassSurface tone="dark" style={styles.card}>
        <ThemedText type="section">{title}</ThemedText>
        <ThemedText themeColor="textSecondary">{detail}</ThemedText>
        <View style={styles.row}>
          <Pressable onPress={onCancel} style={styles.ghost}>
            <ThemedText>{cancelLabel}</ThemedText>
          </Pressable>
          <Pressable onPress={onConfirm} style={styles.danger}>
            <ThemedText type="smallBold">{confirmLabel}</ThemedText>
          </Pressable>
        </View>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(7,7,11,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Palette.surfaceRaised,
    borderRadius: Radius.lg,
    padding: Spacing.four,
    gap: 12,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },
  ghost: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  danger: {
    backgroundColor: Palette.danger,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
});
