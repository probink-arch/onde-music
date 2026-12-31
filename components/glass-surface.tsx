import { View, type ViewProps } from 'react-native';

export type GlassTone = 'light' | 'dark';

export function GlassSurface({
  children,
  style,
  tone: _tone,
  ...rest
}: ViewProps & { tone?: GlassTone }) {
  return (
    <View style={style} {...rest}>
      {children}
    </View>
  );
}

export const GlassInk = '#1C2740';
export const GlassMuted = 'rgba(28,39,64,0.62)';
