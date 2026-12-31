import type { LibraryTrack, Playlist, UserPreferences } from '@/types/music';

export const DEFAULT_PREFERENCES: UserPreferences = {
  libraryView: 'grid',
  librarySort: 'recent',
};

export function nowIso() {
  return new Date().toISOString();
}

export function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function migratePlaylist(playlist: Playlist): Playlist {
  const createdAt = playlist.createdAt ?? playlist.importedAt ?? nowIso();
  return {
    ...playlist,
    description: playlist.description ?? '',
    createdAt,
    updatedAt: playlist.updatedAt ?? createdAt,
    version: playlist.version ?? 1,
    tracks: Array.isArray(playlist.tracks) ? playlist.tracks : [],
  };
}

export function playlistDuration(tracks: LibraryTrack[]) {
  return tracks.reduce((total, track) => total + (track.duration ?? 0), 0);
}

export function uniqueTracks(tracks: LibraryTrack[]) {
  const seen = new Set<string>();
  const next: LibraryTrack[] = [];
  for (const track of tracks) {
    if (seen.has(track.id)) continue;
    seen.add(track.id);
    next.push(track);
  }
  return next;
}

export function mergeTrackLists(primary: LibraryTrack[], secondary: LibraryTrack[]) {
  return uniqueTracks([...primary, ...secondary]);
}

export function mergePlaylists(local: Playlist, remote: Playlist): Playlist {
  const newer = (local.updatedAt ?? '') >= (remote.updatedAt ?? '') ? local : remote;
  const older = newer === local ? remote : local;
  return migratePlaylist({
    ...newer,
    description: newer.description || older.description,
    coverUrl: newer.coverUrl || older.coverUrl,
    tracks: mergeTrackLists(newer.tracks, older.tracks),
    version: Math.max(local.version ?? 1, remote.version ?? 1) + 1,
    updatedAt: nowIso(),
  });
}

export function libraryTrackKey(track: LibraryTrack) {
  return track.catalogId ?? track.id;
}
