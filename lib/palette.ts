import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import {
  cachedPalette,
  extractPaletteFromUrl,
  fallbackPalette,
  rememberPalette,
  type TrackPalette,
} from '@/lib/palette-extract';

export type { TrackPalette };

const memory = new Map<string, TrackPalette>();
const inflight = new Map<string, Promise<TrackPalette>>();

function storageKey(id: string) {
  return `onde.palette.${id}`;
}

export function defaultPalette(seed?: string) {
  return fallbackPalette(seed);
}

async function readStored(id: string) {
  try {
    const raw = await AsyncStorage.getItem(storageKey(id));
    if (!raw) return undefined;
    return JSON.parse(raw) as TrackPalette;
  } catch {
    return undefined;
  }
}

async function writeStored(id: string, palette: TrackPalette) {
  try {
    await AsyncStorage.setItem(storageKey(id), JSON.stringify(palette));
  } catch {
    // Cache is optional.
  }
}

async function resolvePalette(artworkUrl: string, seed?: string) {
  if (Platform.OS === 'web') {
    const response = await fetch(`/artwork-palette?url=${encodeURIComponent(artworkUrl)}`);
    if (!response.ok) return fallbackPalette(seed);
    return (await response.json()) as TrackPalette;
  }
  return extractPaletteFromUrl(artworkUrl);
}

export async function getTrackPalette(trackId: string, artworkUrl?: string, seed?: string): Promise<TrackPalette> {
  const cached = memory.get(trackId) ?? cachedPalette(artworkUrl);
  if (cached) return cached;

  const pending = inflight.get(trackId);
  if (pending) return pending;

  const task = (async () => {
    const stored = await readStored(trackId);
    if (stored?.gradient) {
      memory.set(trackId, stored);
      if (artworkUrl) rememberPalette(artworkUrl, stored);
      return stored;
    }
    if (!artworkUrl) {
      const fallback = fallbackPalette(seed);
      memory.set(trackId, fallback);
      return fallback;
    }
    const palette = await resolvePalette(artworkUrl, seed);
    memory.set(trackId, palette);
    rememberPalette(artworkUrl, palette);
    await writeStored(trackId, palette);
    return palette;
  })().finally(() => {
    inflight.delete(trackId);
  });

  inflight.set(trackId, task);
  return task;
}
