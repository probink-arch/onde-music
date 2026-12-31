import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Palette } from '@/constants/theme';

export function OndeMark() {
  return (
    <View style={styles.row}>
      <View style={styles.mark}>
        <View style={styles.wave} />
        <View style={[styles.wave, styles.waveMid]} />
        <View style={[styles.wave, styles.waveShort]} />
      </View>
      <ThemedText type="smallBold" style={styles.word}>
        ONDE
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mark: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: Palette.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 3,
  },
  wave: {
    width: 3,
    height: 14,
    borderRadius: 2,
    backgroundColor: Palette.accentSoft,
  },
  waveMid: {
    height: 18,
    backgroundColor: Palette.accent,
  },
  waveShort: {
    height: 10,
    backgroundColor: Palette.blue,
  },
  word: {
    letterSpacing: 2.4,
    color: Palette.text,
  },
});
