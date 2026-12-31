import { useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { Palette } from '@/constants/theme';

type SeekBarProps = {
  progress: number;
  duration: number;
  onSeek: (seconds: number) => void;
  compact?: boolean;
  ink?: 'light' | 'dark';
  hitHeight?: number;
};

export function SeekBar({ progress, duration, onSeek, compact = false, ink = 'light', hitHeight }: SeekBarProps) {
  const [width, setWidth] = useState(1);
  const ratio = Math.min(Math.max(progress, 0), 1);

  function seekAt(event: GestureResponderEvent) {
    if (duration <= 0) return;
    const x = event.nativeEvent.locationX;
    onSeek(Math.min(Math.max(x / width, 0), 1) * duration);
  }

  return (
    <View
      onLayout={(event) => setWidth(Math.max(event.nativeEvent.layout.width, 1))}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={seekAt}
      onResponderMove={seekAt}
      style={[styles.hit, compact && styles.hitCompact, hitHeight ? { height: hitHeight } : null]}>
      <View style={[styles.track, compact && styles.trackCompact, ink === 'dark' && styles.trackDark]}>
        <View style={[styles.fill, ink === 'dark' && styles.fillDark, { width: `${ratio * 100}%` }]} />
      </View>
      {compact ? null : <View style={[styles.thumb, ink === 'dark' && styles.fillDark, { left: `${ratio * 100}%` }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  hit: {
    height: 28,
    justifyContent: 'center',
  },
  hitCompact: {
    height: 14,
  },
  track: {
    height: 4,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
  },
  trackCompact: {
    height: 2,
  },
  fill: {
    height: '100%',
    backgroundColor: Palette.white,
  },
  trackDark: {
    backgroundColor: 'rgba(28,39,64,0.18)',
  },
  fillDark: {
    backgroundColor: '#1C2740',
  },
  thumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: -6,
    backgroundColor: Palette.white,
  },
});
