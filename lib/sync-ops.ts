import { mergeTrackLists, migratePlaylist, nowIso, uniqueTracks } from '@/lib/library-model';
import type { LibraryTrack, Playlist, UserPreferences } from '@/types/music';

export type LibrarySnapshot = {
  playlists: Playlist[];
  favoriteIds: string[];
  savedAlbumIds: string[];
  followedArtistIds: string[];
  recentIds: string[];
  playCounts: Record<string, number>;
  preferences: UserPreferences;
  updatedAt: string;
  version: number;
};

export type LibraryOp =
  | { id: string; type: 'playlist.upsert'; playlist: Playlist; at: string; deviceId: string }
  | { id: string; type: 'playlist.delete'; playlistId: string; at: string; deviceId: string }
  | { id: string; type: 'playlist.addTrack'; playlistId: string; track: LibraryTrack; at: string; deviceId: string }
  | { id: string; type: 'playlist.removeTrack'; playlistId: string; trackId: string; at: string; deviceId: string }
  | { id: string; type: 'playlist.reorder'; playlistId: string; trackIds: string[]; at: string; deviceId: string }
  | { id: string; type: 'favorite.add'; trackId: string; at: string; deviceId: string }
  | { id: string; type: 'favorite.remove'; trackId: string; at: string; deviceId: string }
  | { id: string; type: 'album.save'; albumId: string; at: string; deviceId: string }
  | { id: string; type: 'album.unsave'; albumId: string; at: string; deviceId: string }
  | { id: string; type: 'artist.follow'; artistId: string; at: string; deviceId: string }
  | { id: string; type: 'artist.unfollow'; artistId: string; at: string; deviceId: string }
  | {
      id: string;
      type: 'history.replace';
      recentIds: string[];
      playCounts: Record<string, number>;
      at: string;
      deviceId: string;
    }
  | { id: string; type: 'prefs.update'; preferences: UserPreferences; at: string; deviceId: string };

export function emptySnapshot(): LibrarySnapshot {
  return {
    playlists: [],
    favoriteIds: [],
    savedAlbumIds: [],
    followedArtistIds: [],
    recentIds: [],
    playCounts: {},
    preferences: { libraryView: 'grid', librarySort: 'recent' },
    updatedAt: nowIso(),
    version: 1,
  };
}

function upsertPlaylist(playlists: Playlist[], playlist: Playlist) {
  const next = migratePlaylist(playlist);
  const index = playlists.findIndex((item) => item.id === next.id);
  if (index === -1) return [next, ...playlists];
  const copy = [...playlists];
  copy[index] = next;
  return copy;
}

export function applyOp(snapshot: LibrarySnapshot, op: LibraryOp): LibrarySnapshot {
  const next: LibrarySnapshot = {
    ...snapshot,
    playlists: snapshot.playlists.map((playlist) => migratePlaylist(playlist)),
    favoriteIds: [...snapshot.favoriteIds],
    savedAlbumIds: [...snapshot.savedAlbumIds],
    followedArtistIds: [...snapshot.followedArtistIds],
    recentIds: [...snapshot.recentIds],
    playCounts: { ...snapshot.playCounts },
    preferences: { ...snapshot.preferences },
    updatedAt: op.at,
    version: snapshot.version + 1,
  };

  switch (op.type) {
    case 'playlist.upsert':
      next.playlists = upsertPlaylist(next.playlists, op.playlist);
      break;
    case 'playlist.delete':
      next.playlists = next.playlists.filter((playlist) => playlist.id !== op.playlistId);
      break;
    case 'playlist.addTrack':
      next.playlists = next.playlists.map((playlist) => {
        if (playlist.id !== op.playlistId) return playlist;
        if (playlist.tracks.some((track) => track.id === op.track.id)) return playlist;
        return migratePlaylist({
          ...playlist,
          tracks: [...playlist.tracks, op.track],
          updatedAt: op.at,
          version: (playlist.version ?? 1) + 1,
        });
      });
      break;
    case 'playlist.removeTrack':
      next.playlists = next.playlists.map((playlist) => {
        if (playlist.id !== op.playlistId) return playlist;
        return migratePlaylist({
          ...playlist,
          tracks: playlist.tracks.filter((track) => track.id !== op.trackId),
          updatedAt: op.at,
          version: (playlist.version ?? 1) + 1,
        });
      });
      break;
    case 'playlist.reorder':
      next.playlists = next.playlists.map((playlist) => {
        if (playlist.id !== op.playlistId) return playlist;
        const byId = new Map(playlist.tracks.map((track) => [track.id, track]));
        const ordered = op.trackIds.map((id) => byId.get(id)).filter((track): track is LibraryTrack => Boolean(track));
        const leftover = playlist.tracks.filter((track) => !op.trackIds.includes(track.id));
        return migratePlaylist({
          ...playlist,
          tracks: [...ordered, ...leftover],
          updatedAt: op.at,
          version: (playlist.version ?? 1) + 1,
        });
      });
      break;
    case 'favorite.add':
      next.favoriteIds = [op.trackId, ...next.favoriteIds.filter((id) => id !== op.trackId)];
      break;
    case 'favorite.remove':
      next.favoriteIds = next.favoriteIds.filter((id) => id !== op.trackId);
      break;
    case 'album.save':
      next.savedAlbumIds = [op.albumId, ...next.savedAlbumIds.filter((id) => id !== op.albumId)];
      break;
    case 'album.unsave':
      next.savedAlbumIds = next.savedAlbumIds.filter((id) => id !== op.albumId);
      break;
    case 'artist.follow':
      next.followedArtistIds = [op.artistId, ...next.followedArtistIds.filter((id) => id !== op.artistId)];
      break;
    case 'artist.unfollow':
      next.followedArtistIds = next.followedArtistIds.filter((id) => id !== op.artistId);
      break;
    case 'history.replace':
      next.recentIds = op.recentIds.slice(0, 100);
      next.playCounts = { ...next.playCounts, ...op.playCounts };
      break;
    case 'prefs.update':
      next.preferences = op.preferences;
      break;
  }

  return next;
}

export function applyOps(snapshot: LibrarySnapshot, ops: LibraryOp[]) {
  const seen = new Set<string>();
  return [...ops]
    .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id))
    .reduce((current, op) => {
      if (seen.has(op.id)) return current;
      seen.add(op.id);
      return applyOp(current, op);
    }, snapshot);
}

export function mergeSnapshots(local: LibrarySnapshot, remote: LibrarySnapshot): LibrarySnapshot {
  const playlists = new Map<string, Playlist>();
  for (const playlist of remote.playlists.map(migratePlaylist)) playlists.set(playlist.id, playlist);
  for (const playlist of local.playlists.map(migratePlaylist)) {
    const existing = playlists.get(playlist.id);
    if (!existing) {
      playlists.set(playlist.id, playlist);
      continue;
    }
    const newer = (playlist.updatedAt ?? '') >= (existing.updatedAt ?? '') ? playlist : existing;
    const older = newer === playlist ? existing : playlist;
    playlists.set(playlist.id, {
      ...newer,
      description: newer.description || older.description,
      coverUrl: newer.coverUrl || older.coverUrl,
      tracks: mergeTrackLists(newer.tracks, older.tracks),
      version: Math.max(playlist.version ?? 1, existing.version ?? 1) + 1,
    });
  }

  const playCounts = { ...remote.playCounts };
  for (const [id, count] of Object.entries(local.playCounts)) {
    playCounts[id] = Math.max(playCounts[id] ?? 0, count);
  }

  return {
    playlists: [...playlists.values()],
    favoriteIds: [...new Set([...local.favoriteIds, ...remote.favoriteIds])],
    savedAlbumIds: [...new Set([...local.savedAlbumIds, ...remote.savedAlbumIds])],
    followedArtistIds: [...new Set([...local.followedArtistIds, ...remote.followedArtistIds])],
    recentIds: [...new Set([...local.recentIds, ...remote.recentIds])].slice(0, 100),
    playCounts,
    preferences: local.preferences,
    updatedAt: nowIso(),
    version: Math.max(local.version, remote.version) + 1,
  };
}

export function snapshotFromLibrary(input: {
  playlists: Playlist[];
  favoriteIds: string[];
  savedAlbumIds: string[];
  followedArtistIds: string[];
  recentIds: string[];
  playCounts: Record<string, number>;
  preferences: UserPreferences;
}): LibrarySnapshot {
  return {
    ...input,
    playlists: input.playlists.map(migratePlaylist),
    updatedAt: nowIso(),
    version: 1,
  };
}

function sameIds(left: string[], right: string[]) {
  if (left.length !== right.length) return false;
  const known = new Set(left);
  return right.every((id) => known.has(id));
}

function sameCounts(left: Record<string, number>, right: Record<string, number>) {
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  for (const key of keys) {
    if ((left[key] ?? 0) !== (right[key] ?? 0)) return false;
  }
  return true;
}

function samePlaylistContents(left: LibrarySnapshot['playlists'], right: LibrarySnapshot['playlists']) {
  if (left.length !== right.length) return false;
  const rightById = new Map(right.map((playlist) => [playlist.id, playlist]));
  return left.every((playlist) => {
    const other = rightById.get(playlist.id);
    if (!other) return false;
    return sameIds(
      playlist.tracks.map((track) => track.id),
      other.tracks.map((track) => track.id),
    );
  });
}

export function snapshotsEquivalent(left: LibrarySnapshot, right: LibrarySnapshot) {
  return (
    samePlaylistContents(left.playlists, right.playlists) &&
    sameIds(left.favoriteIds, right.favoriteIds) &&
    sameIds(left.savedAlbumIds, right.savedAlbumIds) &&
    sameIds(left.followedArtistIds, right.followedArtistIds) &&
    sameIds(left.recentIds, right.recentIds) &&
    sameCounts(left.playCounts, right.playCounts)
  );
}

export function dedupeOps(ops: LibraryOp[]) {
  const seen = new Set<string>();
  return ops.filter((op) => {
    if (seen.has(op.id)) return false;
    seen.add(op.id);
    return true;
  });
}

export { uniqueTracks };
