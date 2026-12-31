import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CoverArt } from '@/components/cover-art';
import { SeekBar } from '@/components/seek-bar';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { BottomTabInset, MiniPlayerHeight, Palette, Radius, Spacing } from '@/constants/theme';
import { usePlayer } from '@/context/player-context';
import { useTrackPalette } from '@/hooks/use-track-palette';
import { usePlayerClock } from '@/lib/player-clock';

export function MiniPlayer() {
  const { current, playing, toggle, seek } = usePlayer();
  const { currentTime, duration } = usePlayerClock();
  const palette = useTrackPalette(current);
  const insets = useSafeAreaInsets();
  const progress = duration > 0 ? Math.min(currentTime / duration, 1) : 0;
  const [fade] = useState(() => new Animated.Value(1));
  const currentId = current?.id;

  useEffect(() => {
    if (!currentId) return;
    fade.setValue(0.45);
    Animated.timing(fade, { toValue: 1, duration: 280, useNativeDriver: true }).start();
  }, [currentId, fade]);

  if (!current) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.bar,
        {
          bottom: BottomTabInset + Math.max(insets.bottom - 8, 0),
          opacity: fade,
          backgroundColor: palette.secondary,
          borderColor: palette.primary,
        },
      ]}>
      <SeekBar progress={progress} duration={duration} onSeek={seek} compact />
      <Pressable onPress={() => router.push('/player')} style={styles.row}>
        <CoverArt
          title={current.title}
          artist={current.artist}
          album={current.album}
          isrc={current.isrc}
          color={current.color}
          size={46}
          uri={current.artworkUrl}
        />
        <View style={styles.meta}>
          <ThemedText numberOfLines={1}>{current.title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {current.artist}
          </ThemedText>
        </View>
        <Pressable
          onPress={(event) => {
            event.stopPropagation();
            toggle();
          }}
          style={({ pressed }) => [styles.play, pressed && styles.pressed]}
          accessibilityLabel={playing ? 'Pause' : 'Lecture'}>
          <Icon name={playing ? 'pause' : 'play'} size={20} color={Palette.bg} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    minHeight: MiniPlayerHeight,
    borderRadius: Radius.lg,
    backgroundColor: Palette.surfaceRaised,
    paddingHorizontal: Spacing.two,
    paddingTop: 6,
    paddingBottom: 8,
    gap: 4,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  meta: {
    flex: 1,
  },
  play: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
});
