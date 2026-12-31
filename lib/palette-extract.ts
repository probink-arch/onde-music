import { decode } from 'jpeg-js';

import { isTrustedArtworkUrl } from '@/lib/artwork';

export type TrackPalette = {
  primary: string;
  secondary: string;
  dark: string;
  accent: string;
  gradient: [string, string, string];
};

const FALLBACK: TrackPalette = {
  primary: '#2A2148',
  secondary: '#161322',
  dark: '#07070B',
  accent: '#7C5CFF',
  gradient: ['#2A2148', '#14101F', '#07070B'],
};

const memory = new Map<string, TrackPalette>();

function clamp(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function toHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((value) => clamp(value).toString(16).padStart(2, '0')).join('')}`;
}

function parseHex(hex: string) {
  const raw = hex.replace('#', '');
  return {
    r: Number.parseInt(raw.slice(0, 2), 16) || 0,
    g: Number.parseInt(raw.slice(2, 4), 16) || 0,
    b: Number.parseInt(raw.slice(4, 6), 16) || 0,
  };
}

function mix(hex: string, toward: string, amount: number) {
  const a = parseHex(hex);
  const b = parseHex(toward);
  return toHex(a.r + (b.r - a.r) * amount, a.g + (b.g - a.g) * amount, a.b + (b.b - a.b) * amount);
}

function luminance(r: number, g: number, b: number) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function saturation(r: number, g: number, b: number) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === 0) return 0;
  return (max - min) / max;
}

export function fallbackPalette(seed = '#7C5CFF'): TrackPalette {
  const dark = mix(seed, '#07070B', 0.72);
  const mid = mix(seed, '#07070B', 0.48);
  return {
    primary: mid,
    secondary: dark,
    dark: '#07070B',
    accent: mix(seed, '#FFFFFF', 0.18),
    gradient: [mid, dark, '#07070B'],
  };
}

export function paletteFromRgba(data: Uint8Array, width: number, height: number): TrackPalette {
  const buckets = new Map<string, { r: number; g: number; b: number; count: number; sat: number; lum: number }>();
  let totalLum = 0;
  let samples = 0;
  const step = Math.max(1, Math.floor(Math.min(width, height) / 24));

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const index = (y * width + x) * 4;
      const r = data[index] ?? 0;
      const g = data[index + 1] ?? 0;
      const b = data[index + 2] ?? 0;
      const a = data[index + 3] ?? 255;
      if (a < 180) continue;
      const lum = luminance(r, g, b);
      const sat = saturation(r, g, b);
      totalLum += lum;
      samples += 1;
      if (lum < 0.06 || lum > 0.94) continue;
      const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
      const current = buckets.get(key);
      if (current) {
        current.r += r;
        current.g += g;
        current.b += b;
        current.count += 1;
        current.sat += sat;
        current.lum += lum;
      } else {
        buckets.set(key, { r, g, b, count: 1, sat, lum });
      }
    }
  }

  const ranked = [...buckets.values()]
    .map((bucket) => ({
      r: bucket.r / bucket.count,
      g: bucket.g / bucket.count,
      b: bucket.b / bucket.count,
      count: bucket.count,
      sat: bucket.sat / bucket.count,
      lum: bucket.lum / bucket.count,
    }))
    .sort((a, b) => b.count * (0.55 + b.sat) - a.count * (0.55 + a.sat));

  const averageLum = samples ? totalLum / samples : 0.2;
  if (ranked.length === 0 || averageLum > 0.82) {
    return {
      primary: '#2A2A32',
      secondary: '#1A1A22',
      dark: '#0B0B10',
      accent: '#D8D4E4',
      gradient: ['#2C2C36', '#16161C', '#07070B'],
    };
  }

  const first = ranked[0];
  const second = ranked.find((item) => Math.abs(item.lum - first.lum) > 0.08 || Math.abs(item.sat - first.sat) > 0.12) ?? ranked[1] ?? first;
  const primary = mix(toHex(first.r, first.g, first.b), '#07070B', first.lum > 0.55 ? 0.68 : 0.48);
  const secondary = mix(toHex(second.r, second.g, second.b), '#07070B', second.lum > 0.55 ? 0.62 : 0.5);
  const accent = mix(toHex(first.r, first.g, first.b), '#FFFFFF', 0.22);

  return {
    primary,
    secondary,
    dark: '#07070B',
    accent,
    gradient: [primary, secondary, '#07070B'],
  };
}

export function thumbnailArtworkUrl(url: string) {
  return url
    .replace(/\/\d+x\d+-000000-80-0-0\.jpg/, '/64x64-000000-80-0-0.jpg')
    .replace(/\/\d+x\d+bb\./, '/64x64bb.')
    .replace(/\/\d+x\d+cw\./, '/64x64cw.');
}

export async function extractPaletteFromUrl(url: string): Promise<TrackPalette> {
  if (!isTrustedArtworkUrl(url)) return FALLBACK;
  const cached = memory.get(url);
  if (cached) return cached;

  const response = await fetch(thumbnailArtworkUrl(url), {
    headers: { Accept: 'image/jpeg,image/*' },
  });
  if (!response.ok) return fallbackPalette();
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    const fallback = fallbackPalette();
    memory.set(url, fallback);
    return fallback;
  }

  try {
    const decoded = decode(bytes, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 16 });
    const palette = paletteFromRgba(decoded.data, decoded.width, decoded.height);
    memory.set(url, palette);
    return palette;
  } catch {
    const fallback = fallbackPalette();
    memory.set(url, fallback);
    return fallback;
  }
}

export function cachedPalette(url?: string) {
  return url ? memory.get(url) : undefined;
}

export function rememberPalette(url: string, palette: TrackPalette) {
  memory.set(url, palette);
}
