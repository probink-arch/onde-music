import { StyleSheet, View } from 'react-native';

import { CoverArt } from '@/components/cover-art';
import { ServiceLogo } from '@/components/service-logo';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius } from '@/constants/theme';
import { matchingCatalogTrack } from '@/data/catalog';
import type { Playlist } from '@/types/music';

const TONES = ['#241E38', '#1B2836', '#2A2230', '#1C2A28', '#2C2430'];

export function PlaylistArt({ playlist, size }: { playlist: Playlist; size: number }) {
  const samples = playlist.tracks.slice(0, 4);
  const tone = TONES[playlist.name.length % TONES.length];
  return (
    <View style={[styles.art, { width: size, height: size, backgroundColor: tone }]}>
      {playlist.coverUrl ? (
        <CoverArt title={playlist.name} color={tone} size={size} uri={playlist.coverUrl} />
      ) : samples.length >= 4 ? (
        <View style={styles.mosaic}>
          {samples.map((track) => {
            const catalog = matchingCatalogTrack(track);
            return (
              <CoverArt
                key={track.id}
                title={track.title}
                artist={track.artist}
                album={track.album}
                isrc={track.isrc}
                color={catalog?.color ?? '#3A3450'}
                size={size / 2}
                uri={track.artworkUrl ?? catalog?.artworkUrl}
              />
            );
          })}
        </View>
      ) : samples[0] ? (
        <CoverArt
          title={samples[0].title}
          artist={samples[0].artist}
          album={samples[0].album}
          isrc={samples[0].isrc}
          color={tone}
          size={size}
          uri={samples[0].artworkUrl ?? matchingCatalogTrack(samples[0])?.artworkUrl}
        />
      ) : (
        <View style={styles.center}>
          <ServiceLogo service={playlist.source} size={Math.round(size * 0.28)} />
          <ThemedText type="smallBold" numberOfLines={2} style={styles.name}>
            {playlist.name}
          </ThemedText>
        </View>
      )}
      <View style={styles.badge}>
        <ServiceLogo service={playlist.source} size={18} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  mosaic: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  name: {
    textAlign: 'center',
    color: Palette.text,
  },
  badge: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(7,7,11,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
