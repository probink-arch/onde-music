import { Platform } from 'react-native';

import { fillMissingArtwork, resolveArtwork, type ArtworkQuery } from '@/lib/artwork';
import type { LibraryTrack } from '@/types/music';

const memory = new Map<string, string | undefined>();
const inflight = new Map<string, Promise<string | undefined>>();

function queryKey(query: ArtworkQuery) {
  return [query.title, query.artist, query.album ?? '', query.isrc ?? '', query.artworkUrl ?? ''].join('|');
}

export async function fetchArtwork(query: ArtworkQuery): Promise<string | undefined> {
  const key = queryKey(query);
  if (memory.has(key)) return memory.get(key);
  const pending = inflight.get(key);
  if (pending) return pending;

  const request = (async () => {
    if (Platform.OS === 'web') {
      const params = new URLSearchParams({
        title: query.title,
        artist: query.artist,
      });
      if (query.album) params.set('album', query.album);
      if (query.isrc) params.set('isrc', query.isrc);
      if (query.artworkUrl) params.set('artworkUrl', query.artworkUrl);
      const response = await fetch(`/artwork?${params.toString()}`);
      if (!response.ok) return undefined;
      const payload = (await response.json()) as { artworkUrl?: string };
      return payload.artworkUrl;
    }
    const match = await resolveArtwork(query);
    return match?.artworkUrl;
  })()
    .then((url) => {
      memory.set(key, url);
      return url;
    })
    .finally(() => {
      inflight.delete(key);
    });

  inflight.set(key, request);
  return request;
}

export async function fillArtworkForTracks(tracks: LibraryTrack[]): Promise<LibraryTrack[]> {
  if (tracks.length === 0) return tracks;
  if (Platform.OS === 'web') {
    const response = await fetch('/artwork', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tracks }),
    });
    if (!response.ok) return tracks;
    const payload = (await response.json()) as { tracks?: LibraryTrack[] };
    return payload.tracks ?? tracks;
  }
  return fillMissingArtwork(tracks);
}
