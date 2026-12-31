import { Image } from 'expo-image';
import { memo, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Palette, Radius } from '@/constants/theme';
import { fetchArtwork } from '@/lib/artwork-fetch';
import { enqueueArtworkTask } from '@/lib/artwork-queue';
import { sizedArtworkUrl } from '@/lib/artwork-size';

type CoverArtProps = {
  title: string;
  color: string;
  size?: number;
  uri?: string;
  artist?: string;
  album?: string;
  isrc?: string;
  radius?: number;
  priority?: 'low' | 'normal' | 'high';
};

function CoverPlaceholder({ size, radius }: { size: number; radius: number }) {
  const bar = Math.max(3, Math.round(size * 0.06));
  return (
    <View style={[styles.placeholder, { width: size, height: size, borderRadius: radius }]}>
      <View style={styles.waveRow}>
        <View style={[styles.wave, { width: bar, height: size * 0.22 }]} />
        <View style={[styles.wave, styles.waveMid, { width: bar, height: size * 0.34 }]} />
        <View style={[styles.wave, styles.waveShort, { width: bar, height: size * 0.16 }]} />
      </View>
      <Icon name="music" size={Math.max(14, Math.round(size * 0.22))} color={Palette.accentSoft} />
    </View>
  );
}

function CoverArtComponent({ title, color, size = 56, uri, artist, album, isrc, radius, priority }: CoverArtProps) {
  const resolvedRadius = radius ?? (size >= 120 ? Radius.lg : Math.max(8, size * 0.16));
  const identity = `${title}|${artist ?? ''}|${uri ?? ''}`;
  const [seen, setSeen] = useState(identity);
  const [recovered, setRecovered] = useState<string | undefined>();
  const [failed, setFailed] = useState(false);

  if (seen !== identity) {
    setSeen(identity);
    setRecovered(undefined);
    setFailed(false);
  }

  const source = sizedArtworkUrl(recovered ?? uri, size);
  const imagePriority = priority ?? (size >= 140 ? 'high' : size >= 80 ? 'normal' : 'low');

  useEffect(() => {
    if (source || !artist) return;
    let mounted = true;
    enqueueArtworkTask(() => fetchArtwork({ title, artist, album, isrc }))
      .then((next) => {
        if (mounted && next) setRecovered(next);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [album, artist, isrc, source, title]);

  return (
    <View
      style={[styles.frame, { width: size, height: size, borderRadius: resolvedRadius, backgroundColor: color || Palette.surface }]}
      accessibilityLabel={title}>
      <CoverPlaceholder size={size} radius={resolvedRadius} />
      {source && !failed ? (
        <Image
          source={{ uri: source }}
          style={[styles.image, { width: size, height: size, borderRadius: resolvedRadius }]}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={source}
          priority={imagePriority}
          loading={imagePriority === 'high' || size >= 200 ? 'eager' : 'lazy'}
          responsivePolicy="initial"
          transition={size >= 120 ? 180 : 0}
          onError={() => {
            if (!artist) {
              setFailed(true);
              return;
            }
            enqueueArtworkTask(() => fetchArtwork({ title, artist, album, isrc }))
              .then((next) => {
                if (next && sizedArtworkUrl(next, size) !== source) {
                  setRecovered(next);
                  setFailed(false);
                  return;
                }
                setFailed(true);
              })
              .catch(() => setFailed(true));
          }}
        />
      ) : null}
    </View>
  );
}

export const CoverArt = memo(CoverArtComponent);

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    backgroundColor: Palette.surface,
  },
  image: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#161322',
    gap: 8,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  wave: {
    borderRadius: 99,
    backgroundColor: Palette.accentSoft,
  },
  waveMid: {
    backgroundColor: Palette.accent,
  },
  waveShort: {
    backgroundColor: Palette.blue,
  },
});
