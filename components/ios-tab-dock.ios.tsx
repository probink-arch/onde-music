import { router, usePathname } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassContainer, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { SymbolView } from 'expo-symbols';

import { GlassInk, GlassMuted, GlassSurface } from '@/components/glass-surface';
import { useAuth } from '@/context/auth-context';

const TABS = [
  { href: '/', label: 'Accueil', icon: 'house.fill', match: ['/', '/index'] },
  { href: '/discover', label: 'Découverte', icon: 'safari.fill', match: ['/discover'] },
  { href: '/search', label: 'Recherche', icon: 'magnifyingglass', match: ['/search'] },
  { href: '/library', label: 'Bibliothèque', icon: 'square.stack.fill', match: ['/library'] },
] as const;

function isActive(pathname: string, match: readonly string[]) {
  return match.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function DockRow({ glassReady, children }: { glassReady: boolean; children: ReactNode }) {
  if (glassReady) {
    return (
      <GlassContainer spacing={12} style={styles.row}>
        {children}
      </GlassContainer>
    );
  }
  return <View style={styles.row}>{children}</View>;
}

export function IosTabDock() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [reduceMotion, setReduceMotion] = useState(false);
  const [reduceTransparency, setReduceTransparency] = useState(true);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    });
    AccessibilityInfo.isReduceTransparencyEnabled().then((enabled) => {
      if (mounted) setReduceTransparency(enabled);
    });
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    const transparency = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduceTransparency);
    return () => {
      mounted = false;
      motion.remove();
      transparency.remove();
    };
  }, []);

  const glassReady = isGlassEffectAPIAvailable() && isLiquidGlassAvailable() && !reduceTransparency;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <DockRow glassReady={glassReady}>
        <GlassSurface style={styles.pill}>
          {TABS.map((tab) => {
            const active = isActive(pathname, tab.match);
            return (
              <Pressable
                key={tab.href}
                onPress={() => router.navigate(tab.href)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={tab.label}
                style={({ pressed }) => [styles.tab, pressed && !reduceMotion && styles.pressed]}>
                <View style={[styles.iconWrap, active && styles.iconActive]}>
                  <SymbolView name={tab.icon} size={22} tintColor={GlassInk} />
                </View>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.label, active && styles.labelActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </GlassSurface>
        <Pressable
          onPress={() => router.push(user ? '/profile' : '/login')}
          accessibilityRole="button"
          accessibilityLabel="Profil"
          style={({ pressed }) => [pressed && !reduceMotion && styles.pressed]}>
          <GlassSurface style={styles.profile}>
            <SymbolView name="person.fill" size={22} tintColor={GlassInk} />
          </GlassSurface>
        </Pressable>
      </DockRow>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 0,
    zIndex: 30,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pill: {
    flex: 1,
    minHeight: 68,
    borderRadius: 34,
    paddingHorizontal: 8,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActive: {
    backgroundColor: 'rgba(28,39,64,0.12)',
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    color: GlassMuted,
  },
  labelActive: {
    color: GlassInk,
  },
  profile: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
});
