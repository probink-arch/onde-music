import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CoverArt } from '@/components/cover-art';
import { GlassInk, GlassMuted, GlassSurface } from '@/components/glass-surface';
import { SeekBar } from '@/components/seek-bar';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { BottomTabInset, MiniPlayerHeight, Palette, Radius, Spacing } from '@/constants/theme';
import { usePlayer } from '@/context/player-context';
import { usePlayerClock } from '@/lib/player-clock';

export function MiniPlayer() {
  const { current, playing, toggle, next, seek } = usePlayer();
  const { currentTime, duration } = usePlayerClock();
  const insets = useSafeAreaInsets();
  const progress = duration > 0 ? Math.min(currentTime / duration, 1) : 0;

  if (!current) {
    return null;
  }

  return (
    <GlassSurface
      style={[
        styles.bar,
        {
          bottom: BottomTabInset + Math.max(insets.bottom - 8, 0),
        },
      ]}>
      <SeekBar progress={progress} duration={duration} onSeek={seek} compact ink="dark" hitHeight={28} />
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
          <ThemedText numberOfLines={1} style={styles.title}>
            {current.title}
          </ThemedText>
          <ThemedText type="small" numberOfLines={1} style={styles.artist}>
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
          <Icon name={playing ? 'pause' : 'play'} size={20} color={Palette.white} />
        </Pressable>
        <Pressable
          onPress={(event) => {
            event.stopPropagation();
            next();
          }}
          style={({ pressed }) => [styles.next, pressed && styles.pressed]}
          accessibilityLabel="Suivant">
          <Icon name="next" size={20} color={GlassInk} />
        </Pressable>
      </Pressable>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    minHeight: MiniPlayerHeight,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing.two,
    paddingTop: 6,
    paddingBottom: 8,
    gap: 4,
    overflow: 'hidden',
    zIndex: 40,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  meta: {
    flex: 1,
  },
  title: {
    color: GlassInk,
  },
  artist: {
    color: GlassMuted,
  },
  play: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: GlassInk,
    alignItems: 'center',
    justifyContent: 'center',
  },
  next: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
});
