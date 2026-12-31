import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View, type ViewProps } from 'react-native';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';

export type GlassTone = 'light' | 'dark';

function canUseNativeGlass() {
  return isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
}

export function GlassSurface({
  children,
  style,
  tone = 'light',
  ...rest
}: ViewProps & { tone?: GlassTone }) {
  const [reduceTransparency, setReduceTransparency] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceTransparencyEnabled().then((enabled) => {
      if (mounted) setReduceTransparency(enabled);
    });
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduceTransparency);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  if (!canUseNativeGlass() || reduceTransparency !== false) {
    return (
      <View style={[tone === 'dark' ? styles.fallbackDark : styles.fallbackLight, style]} {...rest}>
        {children}
      </View>
    );
  }

  return (
    <GlassView
      style={[style, styles.clearFill]}
      glassEffectStyle="regular"
      colorScheme={tone}
      isInteractive
      {...rest}>
      {children}
    </GlassView>
  );
}

const styles = StyleSheet.create({
  fallbackLight: {
    backgroundColor: 'rgba(244,241,250,0.92)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.55)',
    overflow: 'hidden',
  },
  fallbackDark: {
    backgroundColor: 'rgba(20,20,28,0.92)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  clearFill: {
    backgroundColor: 'transparent',
  },
});

export const GlassInk = '#1C2740';
export const GlassMuted = 'rgba(28,39,64,0.62)';
