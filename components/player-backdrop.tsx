import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Palette } from '@/constants/theme';
import { sizedArtworkUrl } from '@/lib/artwork-size';
import type { TrackPalette } from '@/lib/palette';

export function PlayerBackdrop({
  artworkUrl,
  palette,
  identity,
}: {
  artworkUrl?: string;
  palette: TrackPalette;
  identity: string;
}) {
  const [shown, setShown] = useState({ identity, artworkUrl, palette });
  const [fade] = useState(() => new Animated.Value(1));

  if (shown.identity !== identity) {
    setShown({ identity, artworkUrl, palette });
  } else if (shown.palette !== palette || shown.artworkUrl !== artworkUrl) {
    setShown({ identity, artworkUrl, palette });
  }

  useEffect(() => {
    fade.setValue(0.35);
    Animated.timing(fade, { toValue: 1, duration: 520, useNativeDriver: true }).start();
  }, [fade, identity]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: Palette.bg }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        {shown.artworkUrl ? (
          <Image
            source={{ uri: sizedArtworkUrl(shown.artworkUrl, 500) }}
            style={styles.cover}
            contentFit="cover"
            cachePolicy="memory-disk"
            blurRadius={48}
          />
        ) : null}
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundImage: `linear-gradient(180deg, ${shown.palette.gradient[0]} 0%, ${shown.palette.gradient[1]} 42%, ${shown.palette.gradient[2]} 100%)`,
              opacity: 0.78,
            },
          ]}
        />
        <View style={styles.depth} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFill,
    transform: [{ scale: 1.18 }],
    opacity: 0.55,
  },
  depth: {
    ...StyleSheet.absoluteFill,
    backgroundImage: 'radial-gradient(circle at 50% 18%, rgba(255,255,255,0.08) 0%, rgba(7,7,11,0.18) 42%, rgba(7,7,11,0.72) 100%)',
  },
});
