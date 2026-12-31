import { Image } from 'expo-image';
import { View } from 'react-native';

const PATHS = {
  play: 'M8 5v14l11-7z',
  pause: 'M6 5h4v14H6zm8 0h4v14h-4z',
  previous: 'M6 6h2v12H6zm3.5 6 8.5 6V6z',
  next: 'M16 6h2v12h-2zM6 18l8.5-6L6 6z',
  heart:
    'M12 21s-7.2-4.4-9.3-8.2C.6 9.4 2.2 6 5.6 6c1.9 0 3.2 1 4.4 2.4C11.2 7 12.5 6 14.4 6c3.4 0 5 3.4 2.9 6.8C19.2 16.6 12 21 12 21zm0-2.2c1.7-1.2 6.2-4.5 6.2-7.6 0-1.7-1.1-3.2-2.8-3.2-1.3 0-2.3.8-3.4 2.2C10.9 8.8 9.9 8 8.6 8 6.9 8 5.8 9.5 5.8 11.2c0 3.1 4.5 6.4 6.2 7.6z',
  heartFill: 'M12 21s-7.2-4.4-9.3-8.2C.6 9.4 2.2 6 5.6 6c1.9 0 3.2 1 4.4 2.4C11.2 7 12.5 6 14.4 6c3.4 0 5 3.4 2.9 6.8C19.2 16.6 12 21 12 21z',
  shuffle: 'M17 3h4v4h-2V6.4l-3.2 3.2-1.4-1.4L17.6 5H17zm0 14h.6l-3.2-3.2 1.4-1.4L19 15.6V14h2v4h-4zM3 7h3.2l8 8H17v-2h4v4h-4v-2h-3.6l-8-8H3zm0 10h2.2l2.4-2.4 1.4 1.4L6.4 19H3z',
  repeat: 'M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z',
  repeatOne: 'M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2zM12 10h1.5v5H12z',
  queue: 'M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z',
  lyrics: 'M4 4h16v12H7l-3 3zm3 4h10v2H7zm0 4h7v2H7z',
  close: 'M7 10l5 5 5-5z',
  search: 'M10 4a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm6.3 9.1 3.6 3.6-1.4 1.4-3.6-3.6z',
  clear: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm3.5 12.1-1.4 1.4L12 13.4l-2.1 2.1-1.4-1.4L10.6 12 8.5 9.9l1.4-1.4L12 10.6l2.1-2.1 1.4 1.4L13.4 12z',
  home: 'M12 3 3 11h2v9h6v-6h2v6h6v-9h2z',
  music: 'M12 3v10.6A3.5 3.5 0 1 0 14 17V7h4V3z',
  more: 'M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  back: 'M15.4 4.6 8 12l7.4 7.4 1.4-1.4L10.8 12l6-6z',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, color = '#F4F1FA' }: { name: IconName; size?: number; color?: string }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24"><path d="${PATHS[name]}" fill="${color}"/></svg>`;
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden>
      <Image
        source={{ uri: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` }}
        style={{ width: size, height: size }}
        contentFit="contain"
      />
    </View>
  );
}
