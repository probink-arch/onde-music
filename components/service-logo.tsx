import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import type { ServiceId } from '@/types/music';

const LOGOS: Record<ServiceId, number> = {
  spotify: require('@/assets/logos/spotify.svg'),
  apple: require('@/assets/logos/apple.svg'),
  youtube: require('@/assets/logos/youtube.svg'),
  soundcloud: require('@/assets/logos/soundcloud.svg'),
  deezer: require('@/assets/logos/deezer.svg'),
};

type ServiceLogoProps = {
  service: ServiceId | 'onde';
  size?: number;
};

export function ServiceLogo({ service, size = 22 }: ServiceLogoProps) {
  if (service === 'onde') {
    return <View style={[styles.fallback, { width: size, height: size, borderRadius: size * 0.28 }]} />;
  }

  return (
    <Image
      source={LOGOS[service]}
      style={{ width: size, height: size }}
      contentFit="contain"
      accessibilityLabel={service}
    />
  );
}

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: '#7C5CFF',
  },
});
