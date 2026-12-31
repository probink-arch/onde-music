import { Platform } from 'react-native';

import { fetchLyricsDirect, type LyricsResult } from '@/lib/lyrics';

export async function fetchLyrics(title: string, artist: string): Promise<LyricsResult> {
  if (Platform.OS === 'web') {
    const params = new URLSearchParams({ title, artist });
    const response = await fetch(`/lyrics?${params.toString()}`);
    const payload = (await response.json()) as LyricsResult & { error?: string };
    if (!response.ok || payload.error) {
      throw new Error(payload.error || 'Paroles indisponibles.');
    }
    return { lines: payload.lines ?? [], plain: payload.plain ?? '' };
  }
  return fetchLyricsDirect(title, artist);
}
