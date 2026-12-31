import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CoverArt } from '@/components/cover-art';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Palette, Spacing } from '@/constants/theme';
import { matchingCatalogTrack } from '@/data/catalog';
import { formatTime } from '@/lib/text';
import type { LibraryTrack, Track } from '@/types/music';

type TrackRowProps = {
  track: Track | LibraryTrack;
  subtitle?: string;
  index?: number;
  showDuration?: boolean;
  onPress?: () => void;
  onMore?: () => void;
};

function TrackRowComponent({ track, subtitle, index, showDuration, onPress, onMore }: TrackRowProps) {
  const catalog = 'color' in track ? track : matchingCatalogTrack(track);
  const color = catalog?.color ?? '#3A3450';
  const artwork = track.artworkUrl ?? catalog?.artworkUrl;
  const featured = 'featuredArtists' in track && track.featuredArtists?.length ? ` · ${track.featuredArtists.join(', ')}` : '';
  const detail = subtitle ?? `${track.artist}${featured}${'album' in track && track.album ? ` · ${track.album}` : ''}`;

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {index != null ? (
        <ThemedText type="small" style={styles.index}>
          {index}
        </ThemedText>
      ) : null}
      <CoverArt
        title={track.title}
        artist={track.artist}
        album={track.album}
        isrc={track.isrc ?? catalog?.isrc}
        color={color}
        size={52}
        uri={artwork}
      />
      <View style={styles.meta}>
        <ThemedText numberOfLines={1}>{track.title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {detail}
        </ThemedText>
      </View>
      {showDuration && track.duration ? (
        <ThemedText type="small" themeColor="textSecondary">
          {formatTime(track.duration)}
        </ThemedText>
      ) : null}
      {onMore ? (
        <Pressable
          onPress={(event) => {
            event.stopPropagation();
            onMore();
          }}
          hitSlop={8}
          accessibilityLabel="Options du titre">
          <Icon name="more" size={20} color={Palette.textSecondary} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

export const TrackRow = memo(TrackRowComponent);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: 8,
  },
  pressed: {
    opacity: 0.72,
  },
  index: {
    width: 22,
    color: Palette.textMuted,
    textAlign: 'center',
  },
  meta: {
    flex: 1,
    gap: 2,
  },
});
