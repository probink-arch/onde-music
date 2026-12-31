import { useState } from 'react';
import { FlatList, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { TrackRow } from '@/components/track-row';
import { ThemedText } from '@/components/themed-text';
import { Palette } from '@/constants/theme';
import type { LibraryTrack, Track } from '@/types/music';

export function ReorderList({
  tracks,
  onPlay,
  onMore,
  onReorder,
  showSource = false,
}: {
  tracks: (Track | LibraryTrack)[];
  onPlay: (track: Track | LibraryTrack, index: number) => void;
  onMore?: (track: Track | LibraryTrack) => void;
  onReorder: (ids: string[]) => void;
  showSource?: boolean;
}) {
  const [dragging, setDragging] = useState<number | null>(null);

  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= tracks.length) return;
    const ids = tracks.map((track) => track.id);
    const [item] = ids.splice(from, 1);
    ids.splice(to, 0, item);
    onReorder(ids);
  }

  return (
    <FlatList
      data={tracks}
      keyExtractor={(track, index) => `${track.id}-${index}`}
      initialNumToRender={12}
      maxToRenderPerBatch={8}
      windowSize={7}
      removeClippedSubviews
      showsVerticalScrollIndicator={false}
      style={styles.list}
      renderItem={({ item: track, index }) => {
        const responder = PanResponder.create({
          onStartShouldSetPanResponder: () => true,
          onPanResponderGrant: () => setDragging(index),
          onPanResponderRelease: (_, gesture) => {
            const offset = Math.round(gesture.dy / 64);
            move(index, index + offset);
            setDragging(null);
          },
          onPanResponderTerminate: () => setDragging(null),
        });
        return (
          <View style={[styles.row, dragging === index && styles.dragging]}>
            <View {...responder.panHandlers} style={styles.handle} accessibilityLabel="Réordonner">
              <ThemedText themeColor="textSecondary">⋮⋮</ThemedText>
            </View>
            <View style={styles.main}>
              <TrackRow
                track={track}
                index={index + 1}
                showDuration
                subtitle={
                  showSource && track.queueSource
                    ? `${track.artist}${'album' in track && track.album ? ` · ${track.album}` : ''} · ${track.queueSource}`
                    : undefined
                }
                onPress={() => onPlay(track, index)}
                onMore={onMore ? () => onMore(track) : undefined}
              />
            </View>
            <View style={styles.nudge}>
              <Pressable onPress={() => move(index, index - 1)}>
                <ThemedText type="small" themeColor="textSecondary">
                  Monter
                </ThemedText>
              </Pressable>
              <Pressable onPress={() => move(index, index + 1)}>
                <ThemedText type="small" themeColor="textSecondary">
                  Descendre
                </ThemedText>
              </Pressable>
            </View>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dragging: {
    backgroundColor: Palette.surfaceRaised,
    borderRadius: 12,
  },
  handle: {
    width: 28,
    alignItems: 'center',
    paddingVertical: 16,
  },
  main: {
    flex: 1,
  },
  nudge: {
    gap: 4,
  },
});
