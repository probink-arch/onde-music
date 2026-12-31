import { Platform } from 'react-native';

import { PlaylistImportError, resolvePlaylistDirect, type ResolvedPlaylist } from '@/lib/playlist-resolve';
import { resolveFullTrack, resolveFullTracksDirect } from '@/lib/full-playback';
import type { LibraryTrack, Track } from '@/types/music';

export { draftFromResolved, PlaylistImportError } from '@/lib/playlist-resolve';

async function postTracks(tracks: LibraryTrack[]) {
  const response = await fetch('/track-preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tracks }),
  });
  const payload = (await response.json()) as { tracks?: Track[]; error?: string };
  if (!response.ok || payload.error) {
    throw new PlaylistImportError(payload.error || 'Lecture impossible pour ces titres.');
  }
  return payload.tracks ?? [];
}

export async function resolvePlayableTrack(track: LibraryTrack): Promise<Track | null> {
  if (Platform.OS === 'web') {
    const tracks = await postTracks([track]);
    return tracks[0] ?? null;
  }
  return resolveFullTrack(track);
}

export async function resolvePlayableTracks(tracks: LibraryTrack[]): Promise<Track[]> {
  if (Platform.OS === 'web') {
    return postTracks(tracks);
  }
  return resolveFullTracksDirect(tracks);
}

export async function resolvePlaylistFromUrl(url: string): Promise<ResolvedPlaylist> {
  const trimmed = url.trim();
  if (!trimmed) {
    throw new PlaylistImportError('Colle un lien de playlist.');
  }

  if (Platform.OS === 'web') {
    const response = await fetch(`/playlist-import?url=${encodeURIComponent(trimmed)}`);
    let payload: (ResolvedPlaylist & { error?: string }) | null = null;
    try {
      payload = (await response.json()) as ResolvedPlaylist & { error?: string };
    } catch {
      throw new PlaylistImportError('Import impossible pour ce lien. Réessaie dans un instant.');
    }
    if (!response.ok || payload.error) {
      throw new PlaylistImportError(payload.error || 'Import impossible pour ce lien.');
    }
    return payload;
  }

  return resolvePlaylistDirect(trimmed);
}
