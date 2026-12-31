import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CoverArt } from '@/components/cover-art';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

function CoverTileComponent({
  title,
  subtitle,
  color,
  uri,
  artist,
  album,
  isrc,
  size = 148,
  onPress,
}: {
  title: string;
  subtitle?: string;
  color: string;
  uri?: string;
  artist?: string;
  album?: string;
  isrc?: string;
  size?: number;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ width: size }, pressed && styles.pressed]}>
      <CoverArt title={title} artist={artist} album={album} isrc={isrc} color={color} size={size} uri={uri} />
      <View style={styles.meta}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {title}
        </ThemedText>
        {subtitle ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
    </Pressable>
  );
}

export const CoverTile = memo(CoverTileComponent);

const styles = StyleSheet.create({
  meta: {
    marginTop: Spacing.two,
    gap: 2,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
});
