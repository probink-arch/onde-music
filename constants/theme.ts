import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#F4F1FA',
    background: '#07070B',
    backgroundElement: '#12121A',
    backgroundSelected: '#1C1C28',
    textSecondary: '#9C95B0',
  },
  dark: {
    text: '#F4F1FA',
    background: '#07070B',
    backgroundElement: '#12121A',
    backgroundSelected: '#1C1C28',
    textSecondary: '#9C95B0',
  },
} as const;

export const Palette = {
  bg: '#07070B',
  bgRaised: '#0E0E14',
  surface: '#14141C',
  surfaceRaised: '#1B1B26',
  line: 'rgba(255,255,255,0.08)',
  text: '#F4F1FA',
  textSecondary: '#9C95B0',
  textMuted: '#6F6982',
  accent: '#7C5CFF',
  accentSoft: '#A894FF',
  blue: '#7EB6FF',
  danger: '#E27A93',
  white: '#FFFFFF',
} as const;

export const Accent = {
  purple: Palette.accent,
  pink: '#E27A93',
  mint: '#7EB6FF',
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 86, android: 80, web: 72 }) ?? 0;
export const MiniPlayerHeight = 72;
export const MaxContentWidth = 800;
