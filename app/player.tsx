import { router, useCanDismiss, useCanGoBack } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CoverArt } from '@/components/cover-art';
import { GlassSurface } from '@/components/glass-surface';
import { LyricsPanel } from '@/components/lyrics-panel';
import { ReorderList } from '@/components/reorder-list';
import { PlayerBackdrop } from '@/components/player-backdrop';
import { SeekBar } from '@/components/seek-bar';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Palette, Radius, Spacing } from '@/constants/theme';
import { useLibrary } from '@/context/library-context';
import { usePlayer } from '@/context/player-context';
import { useToast } from '@/context/toast-context';
import { useTrackPalette } from '@/hooks/use-track-palette';
import { albumIdFromTrack } from '@/lib/catalog-index';
import { openAlbum, openArtist } from '@/lib/navigation';
import { usePlayerClock } from '@/lib/player-clock';
import { formatTime } from '@/lib/text';

function LiveLyrics({ title, artist, onSeek }: { title: string; artist: string; onSeek: (seconds: number) => void }) {
  const { currentTime } = usePlayerClock();
  return <LyricsPanel key={`${artist}-${title}`} title={title} artist={artist} currentTime={currentTime} onSeek={onSeek} />;
}

function PlayerProgress({ seek }: { seek: (seconds: number) => void }) {
  const { currentTime, duration } = usePlayerClock();
  const progress = duration > 0 ? Math.min(currentTime / duration, 1) : 0;
  return (
    <>
      <SeekBar progress={progress} duration={duration} onSeek={seek} />
      <View style={styles.times}>
        <ThemedText type="small" themeColor="textSecondary">
          {formatTime(currentTime)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatTime(duration)}
        </ThemedText>
      </View>
    </>
  );
}

function closePlayer(canDismiss: boolean, canGoBack: boolean) {
  if (canDismiss) {
    router.dismiss();
    return;
  }
  if (canGoBack) {
    router.back();
    return;
  }
  router.replace('/');
}

export default function PlayerScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const canDismiss = useCanDismiss();
  const canGoBack = useCanGoBack();
  const { show } = useToast();
  const { favoriteIds, toggleFavorite } = useLibrary();
  const {
    current,
    playing,
    toggle,
    next,
    previous,
    seek,
    queue,
    playAt,
    removeFromQueue,
    reorderQueueTo,
    clearQueue,
    shuffle,
    repeat,
    toggleShuffle,
    cycleRepeat,
  } = usePlayer();
  const palette = useTrackPalette(current);
  const [panel, setPanel] = useState<'cover' | 'lyrics' | 'queue'>('cover');
  const [coverOpacity] = useState(() => new Animated.Value(1));
  const [coverScale] = useState(() => new Animated.Value(1));
  const coverSize = Math.min(width - 56, height * 0.42, 360);
  const liked = current ? favoriteIds.includes(current.id) : false;
  const currentId = current?.id;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!currentId) return;
    if (reduceMotion) {
      coverOpacity.setValue(1);
      coverScale.setValue(1);
      return;
    }
    coverOpacity.setValue(0.2);
    coverScale.setValue(0.94);
    Animated.parallel([
      Animated.timing(coverOpacity, { toValue: 1, duration: 380, useNativeDriver: true }),
      Animated.spring(coverScale, { toValue: 1, friction: 8, tension: 70, useNativeDriver: true }),
    ]).start();
  }, [coverOpacity, coverScale, currentId, reduceMotion]);

  if (!current) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + Spacing.four }]}>
        <ThemedText>Aucun titre en lecture.</ThemedText>
        <Pressable onPress={() => closePlayer(canDismiss, canGoBack)}>
          <ThemedText type="linkPrimary">Fermer</ThemedText>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.three },
      ]}>
      <PlayerBackdrop artworkUrl={current.artworkUrl} palette={palette} identity={current.id} />
      <View style={styles.topBar}>
        <Pressable onPress={() => closePlayer(canDismiss, canGoBack)} hitSlop={12} accessibilityLabel="Fermer">
          <Icon name="close" size={28} />
        </Pressable>
        <ThemedText type="small" themeColor="textSecondary">
          En lecture
        </ThemedText>
        <Pressable onPress={() => setPanel((value) => (value === 'lyrics' ? 'cover' : 'lyrics'))} hitSlop={12}>
          <ThemedText type="smallBold">{panel === 'lyrics' ? 'Pochette' : 'Paroles'}</ThemedText>
        </Pressable>
      </View>

      {panel === 'lyrics' ? (
        <LiveLyrics title={current.title} artist={current.artist} onSeek={seek} />
      ) : panel === 'queue' ? (
        <View style={styles.queue}>
          <Pressable onPress={clearQueue} style={{ paddingVertical: 8 }}>
            <ThemedText type="small" themeColor="textSecondary">
              Vider la file
            </ThemedText>
          </Pressable>
          <ReorderList
            tracks={queue}
            showSource
            onPlay={(_track, index) => playAt(index)}
            onMore={(track) => {
              const index = queue.findIndex((item) => item.id === track.id);
              if (index >= 0) removeFromQueue(index);
            }}
            onReorder={reorderQueueTo}
          />
        </View>
      ) : (
        <View style={styles.hero}>
          <Animated.View
            style={[
              styles.coverShadow,
              {
                width: coverSize,
                height: coverSize,
                opacity: coverOpacity,
                transform: [{ scale: coverScale }],
              },
            ]}>
            <CoverArt
              title={current.title}
              artist={current.artist}
              album={current.album}
              isrc={current.isrc}
              color={current.color}
              size={coverSize}
              radius={Radius.xl}
              uri={current.artworkUrl}
              priority="high"
            />
          </Animated.View>
        </View>
      )}

      <View style={styles.meta}>
        <ThemedText type="subtitle" numberOfLines={1}>
          {current.title}
        </ThemedText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <ThemedText themeColor="textSecondary" onPress={() => openArtist(current.artist)}>
            {current.artist}
          </ThemedText>
          {current.album ? (
            <ThemedText
              themeColor="textSecondary"
              onPress={() => openAlbum(current.albumId ?? albumIdFromTrack(current))}>
              {`· ${current.album}`}
            </ThemedText>
          ) : null}
        </View>
      </View>

      <PlayerProgress seek={seek} />

      <GlassSurface tone="dark" style={Platform.OS === 'ios' ? styles.controlsGlass : undefined}>
      <View style={styles.controls}>
        <Pressable onPress={toggleShuffle} style={styles.iconBtn} accessibilityLabel="Lecture aléatoire">
          <Icon name="shuffle" size={22} color={shuffle ? Palette.accentSoft : Palette.textSecondary} />
        </Pressable>
        <Pressable onPress={previous} style={styles.iconBtn} accessibilityLabel="Précédent">
          <Icon name="previous" size={26} />
        </Pressable>
        <Pressable onPress={toggle} style={({ pressed }) => [styles.playBtn, pressed && styles.pressed]} accessibilityLabel={playing ? 'Pause' : 'Lecture'}>
          <Icon name={playing ? 'pause' : 'play'} size={28} color={Palette.bg} />
        </Pressable>
        <Pressable onPress={next} style={styles.iconBtn} accessibilityLabel="Suivant">
          <Icon name="next" size={26} />
        </Pressable>
        <Pressable onPress={cycleRepeat} style={styles.iconBtn} accessibilityLabel="Répétition">
          <Icon name={repeat === 'one' ? 'repeatOne' : 'repeat'} size={22} color={repeat === 'off' ? Palette.textSecondary : Palette.accentSoft} />
        </Pressable>
      </View>

      <View style={styles.secondary}>
        <Pressable
          onPress={() => {
            toggleFavorite(current.id).catch(() => show('Impossible de mettre à jour les favoris'));
          }}
          style={styles.iconBtn}
          accessibilityLabel="Favori">
          <Icon name={liked ? 'heartFill' : 'heart'} size={22} color={liked ? Palette.danger : Palette.text} />
        </Pressable>
        <Pressable onPress={() => setPanel((value) => (value === 'lyrics' ? 'cover' : 'lyrics'))} style={styles.iconBtn} accessibilityLabel="Paroles">
          <Icon name="lyrics" size={22} color={panel === 'lyrics' ? Palette.accentSoft : Palette.text} />
        </Pressable>
        <Pressable onPress={() => setPanel((value) => (value === 'queue' ? 'cover' : 'queue'))} style={styles.iconBtn} accessibilityLabel="File d’attente">
          <Icon name="queue" size={22} color={panel === 'queue' ? Palette.accentSoft : Palette.text} />
        </Pressable>
      </View>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.bg,
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
    overflow: 'hidden',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hero: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  coverShadow: {
    borderRadius: Radius.xl,
    shadowColor: '#000000',
    shadowOpacity: 0.38,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 16 },
    elevation: 16,
  },
  queue: {
    flex: 1,
  },
  meta: {
    gap: 4,
  },
  times: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -8,
  },
  controlsGlass: {
    borderRadius: Radius.xl,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    gap: Spacing.two,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.one,
  },
  secondary: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 28,
    paddingBottom: Spacing.one,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.97 }],
  },
});
