import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/context/auth-context';
import { fillArtworkForTracks } from '@/lib/artwork-fetch';
import { pullLibrary, pushLibrary } from '@/lib/cloud-api';
import { createId, DEFAULT_PREFERENCES, migratePlaylist, nowIso } from '@/lib/library-model';
import { loadDeviceId } from '@/lib/session-store';
import {
  backupLibrary,
  loadFavoriteIds,
  loadFollowedArtistIds,
  loadMergePrompted,
  loadOpenedPlaylistIds,
  loadPendingOps,
  loadPlayCounts,
  loadPlaylists,
  loadPreferences,
  loadRecentIds,
  loadSavedAlbumIds,
  loadViewedAlbumIds,
  saveFavoriteIds,
  saveFollowedArtistIds,
  saveMergePrompted,
  saveOpenedPlaylistIds,
  savePendingOps,
  savePlayCounts,
  savePlaylists,
  savePreferences,
  saveRecentIds,
  saveSavedAlbumIds,
  saveViewedAlbumIds,
} from '@/lib/storage';
import { applyOps, mergeSnapshots, snapshotFromLibrary, snapshotsEquivalent, type LibraryOp, type LibrarySnapshot } from '@/lib/sync-ops';
import type { ImportDraft, LibraryTrack, Playlist, SyncState, UserPreferences } from '@/types/music';

function needsArtwork(playlists: Playlist[]) {
  return playlists.some((playlist) => playlist.tracks.some((track) => !track.artworkUrl));
}

async function withArtwork(playlists: Playlist[]) {
  const next: Playlist[] = [];
  for (const playlist of playlists) {
    if (playlist.tracks.every((track) => track.artworkUrl)) {
      next.push(playlist);
      continue;
    }
    next.push({ ...playlist, tracks: await fillArtworkForTracks(playlist.tracks) });
  }
  return next;
}

type LibraryContextValue = {
  ready: boolean;
  playlists: Playlist[];
  recentIds: string[];
  favoriteIds: string[];
  recentPlaylistIds: string[];
  followedArtistIds: string[];
  savedAlbumIds: string[];
  viewedAlbumIds: string[];
  playCounts: Record<string, number>;
  preferences: UserPreferences;
  syncState: SyncState;
  syncError: string | null;
  mergeNeeded: boolean;
  importPlaylist: (draft: ImportDraft) => Promise<Playlist>;
  removePlaylist: (id: string) => Promise<void>;
  rememberPlay: (trackId: string) => Promise<void>;
  toggleFavorite: (trackId: string) => Promise<void>;
  rememberPlaylistOpen: (playlistId: string) => Promise<void>;
  toggleFollowArtist: (artistId: string) => Promise<void>;
  toggleSavedAlbum: (albumId: string) => Promise<void>;
  rememberAlbumView: (albumId: string) => Promise<void>;
  createPlaylist: (input: { name: string; description?: string; coverUrl?: string; tracks?: LibraryTrack[] }) => Promise<Playlist>;
  updatePlaylist: (id: string, patch: { name?: string; description?: string; coverUrl?: string }) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, track: LibraryTrack) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  reorderPlaylist: (playlistId: string, trackIds: string[]) => Promise<void>;
  duplicatePlaylist: (id: string) => Promise<Playlist>;
  clearPlaylist: (id: string) => Promise<void>;
  moveTrackToPlaylist: (fromId: string, toId: string, track: LibraryTrack) => Promise<void>;
  setPreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  syncNow: () => Promise<void>;
  resolveMerge: (mode: 'merge' | 'keep-local' | 'keep-cloud') => Promise<void>;
};

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const { ready: authReady, token, user } = useAuth();
  const [ready, setReady] = useState(false);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [recentPlaylistIds, setRecentPlaylistIds] = useState<string[]>([]);
  const [followedArtistIds, setFollowedArtistIds] = useState<string[]>([]);
  const [savedAlbumIds, setSavedAlbumIds] = useState<string[]>([]);
  const [viewedAlbumIds, setViewedAlbumIds] = useState<string[]>([]);
  const [playCounts, setPlayCounts] = useState<Record<string, number>>({});
  const [preferences, setPreferencesState] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [pendingOps, setPendingOps] = useState<LibraryOp[]>([]);
  const [syncState, setSyncState] = useState<SyncState>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [mergeNeeded, setMergeNeeded] = useState(false);
  const [remoteSnapshot, setRemoteSnapshot] = useState<LibrarySnapshot | null>(null);
  const backfillStarted = useRef(false);
  const playlistsRef = useRef(playlists);
  const pendingRef = useRef(pendingOps);
  const deviceIdRef = useRef('dev-local');
  const tokenRef = useRef(token);
  const stateRef = useRef({
    playlists,
    favoriteIds,
    savedAlbumIds,
    followedArtistIds,
    recentIds,
    playCounts,
    preferences,
  });

  useEffect(() => {
    playlistsRef.current = playlists;
  }, [playlists]);
  useEffect(() => {
    pendingRef.current = pendingOps;
  }, [pendingOps]);
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);
  useEffect(() => {
    stateRef.current = { playlists, favoriteIds, savedAlbumIds, followedArtistIds, recentIds, playCounts, preferences };
  }, [favoriteIds, followedArtistIds, playCounts, playlists, preferences, recentIds, savedAlbumIds]);

  async function persistAll(next: {
    playlists?: Playlist[];
    favoriteIds?: string[];
    savedAlbumIds?: string[];
    followedArtistIds?: string[];
    recentIds?: string[];
    playCounts?: Record<string, number>;
    preferences?: UserPreferences;
  }) {
    await Promise.all([
      next.playlists ? savePlaylists(next.playlists) : Promise.resolve(),
      next.favoriteIds ? saveFavoriteIds(next.favoriteIds) : Promise.resolve(),
      next.savedAlbumIds ? saveSavedAlbumIds(next.savedAlbumIds) : Promise.resolve(),
      next.followedArtistIds ? saveFollowedArtistIds(next.followedArtistIds) : Promise.resolve(),
      next.recentIds ? saveRecentIds(next.recentIds) : Promise.resolve(),
      next.playCounts ? savePlayCounts(next.playCounts) : Promise.resolve(),
      next.preferences ? savePreferences(next.preferences) : Promise.resolve(),
    ]);
  }

  function currentSnapshot(): LibrarySnapshot {
    const current = stateRef.current;
    return snapshotFromLibrary(current);
  }

  async function enqueue(op: LibraryOp) {
    if (!tokenRef.current) return;
    const next = [...pendingRef.current, op];
    pendingRef.current = next;
    setPendingOps(next);
    setSyncState('pending');
    await savePendingOps(next);
    syncNow().catch(() => undefined);
  }

  async function applySnapshot(snapshot: LibrarySnapshot) {
    const nextPlaylists = snapshot.playlists.map(migratePlaylist);
    setPlaylists(nextPlaylists);
    setFavoriteIds(snapshot.favoriteIds);
    setSavedAlbumIds(snapshot.savedAlbumIds);
    setFollowedArtistIds(snapshot.followedArtistIds);
    setRecentIds(snapshot.recentIds);
    setPlayCounts(snapshot.playCounts);
    setPreferencesState(snapshot.preferences);
    await persistAll({
      playlists: nextPlaylists,
      favoriteIds: snapshot.favoriteIds,
      savedAlbumIds: snapshot.savedAlbumIds,
      followedArtistIds: snapshot.followedArtistIds,
      recentIds: snapshot.recentIds,
      playCounts: snapshot.playCounts,
      preferences: snapshot.preferences,
    });
  }

  async function syncNow() {
    const currentToken = tokenRef.current;
    if (!currentToken) {
      setSyncState('local');
      return;
    }
    setSyncState('syncing');
    setSyncError(null);
    try {
      const pushed = await pushLibrary(currentToken, pendingRef.current);
      pendingRef.current = [];
      setPendingOps([]);
      await savePendingOps([]);
      await applySnapshot(pushed.snapshot);
      setSyncState('idle');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Synchronisation impossible.';
      setSyncError(message);
      setSyncState(message.toLowerCase().includes('network') || message.toLowerCase().includes('fetch') ? 'offline' : 'error');
    }
  }

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [
        storedPlaylists,
        storedRecent,
        storedFavorites,
        storedOpened,
        storedFollowed,
        storedAlbums,
        storedViewed,
        storedCounts,
        storedPrefs,
        storedOps,
      ] = await Promise.all([
        loadPlaylists(),
        loadRecentIds(),
        loadFavoriteIds(),
        loadOpenedPlaylistIds(),
        loadFollowedArtistIds(),
        loadSavedAlbumIds(),
        loadViewedAlbumIds(),
        loadPlayCounts(),
        loadPreferences(),
        loadPendingOps(),
      ]);
      if (!mounted) return;
      const seededCounts = { ...storedCounts };
      for (const id of storedRecent) {
        if (!seededCounts[id]) seededCounts[id] = 1;
      }
      setPlaylists(storedPlaylists);
      setRecentIds(storedRecent);
      setFavoriteIds(storedFavorites);
      setRecentPlaylistIds(storedOpened);
      setFollowedArtistIds(storedFollowed);
      setSavedAlbumIds(storedAlbums);
      setViewedAlbumIds(storedViewed);
      setPlayCounts(seededCounts);
      setPreferencesState(storedPrefs);
      setPendingOps(storedOps);
      deviceIdRef.current = await loadDeviceId();
      await backupLibrary(
        snapshotFromLibrary({
          playlists: storedPlaylists,
          favoriteIds: storedFavorites,
          savedAlbumIds: storedAlbums,
          followedArtistIds: storedFollowed,
          recentIds: storedRecent,
          playCounts: seededCounts,
          preferences: storedPrefs,
        }),
      );
      setReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || backfillStarted.current || !needsArtwork(playlists)) return;
    backfillStarted.current = true;
    withArtwork(playlists)
      .then(async (next) => {
        setPlaylists(next);
        await savePlaylists(next);
      })
      .catch(() => {
        backfillStarted.current = false;
      });
  }, [playlists, ready]);

  useEffect(() => {
    if (!ready || !authReady) return;
    if (!token || !user) {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const remote = await pullLibrary(token);
        if (cancelled) return;
        const local = currentSnapshot();
        const localHasData =
          local.playlists.length > 0 ||
          local.favoriteIds.length > 0 ||
          local.followedArtistIds.length > 0 ||
          local.savedAlbumIds.length > 0 ||
          local.recentIds.length > 0;
        const remoteHasData =
          remote.snapshot.playlists.length > 0 ||
          remote.snapshot.favoriteIds.length > 0 ||
          remote.snapshot.followedArtistIds.length > 0 ||
          remote.snapshot.savedAlbumIds.length > 0 ||
          remote.snapshot.recentIds.length > 0;
        const prompted = user?.id ? await loadMergePrompted(user.id) : false;
        if (localHasData && remoteHasData && !prompted && !snapshotsEquivalent(local, remote.snapshot)) {
          setRemoteSnapshot(remote.snapshot);
          setMergeNeeded(true);
          setSyncState('pending');
          return;
        }
        if (localHasData && !remoteHasData) {
          await pushLibrary(token, [], local, true);
        }
        if (user?.id) await saveMergePrompted(user.id, true);
        await syncNow();
      } catch (error) {
        if (cancelled) return;
        setSyncError(error instanceof Error ? error.message : 'Synchronisation impossible.');
        setSyncState('offline');
      }
    })();
    return () => {
      cancelled = true;
    };
    // Login/session changes trigger the first pull.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, ready, token, user?.id]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (status) => {
      if (status === 'active') syncNow().catch(() => undefined);
    });
    const timer = setInterval(() => {
      if (pendingRef.current.length > 0) syncNow().catch(() => undefined);
    }, 15000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
    // syncNow reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<LibraryContextValue>(
    () => ({
      ready,
      playlists,
      recentIds,
      favoriteIds,
      recentPlaylistIds,
      followedArtistIds,
      savedAlbumIds,
      viewedAlbumIds,
      playCounts,
      preferences,
      syncState: token ? syncState : 'local',
      syncError,
      mergeNeeded,
      importPlaylist: async (draft) => {
        const tracks = draft.tracks.some((track) => !track.artworkUrl) ? await fillArtworkForTracks(draft.tracks) : draft.tracks;
        const stamp = nowIso();
        const playlist: Playlist = migratePlaylist({
          id: createId('pl'),
          name: draft.name,
          source: draft.source,
          sourceUrl: draft.sourceUrl,
          tracks,
          importedAt: stamp,
          createdAt: stamp,
          updatedAt: stamp,
        });
        const next = [playlist, ...playlistsRef.current];
        playlistsRef.current = next;
        setPlaylists(next);
        await savePlaylists(next);
        await enqueue({ id: createId('op'), type: 'playlist.upsert', playlist, at: stamp, deviceId: deviceIdRef.current });
        return playlist;
      },
      removePlaylist: async (id) => {
        const next = playlistsRef.current.filter((playlist) => playlist.id !== id);
        const opened = recentPlaylistIds.filter((playlistId) => playlistId !== id);
        playlistsRef.current = next;
        setPlaylists(next);
        setRecentPlaylistIds(opened);
        await Promise.all([savePlaylists(next), saveOpenedPlaylistIds(opened)]);
        await enqueue({ id: createId('op'), type: 'playlist.delete', playlistId: id, at: nowIso(), deviceId: deviceIdRef.current });
      },
      rememberPlay: async (trackId) => {
        const next = [trackId, ...recentIds.filter((id) => id !== trackId)].slice(0, 100);
        const counts = { ...playCounts, [trackId]: (playCounts[trackId] ?? 0) + 1 };
        setRecentIds(next);
        setPlayCounts(counts);
        await Promise.all([saveRecentIds(next), savePlayCounts(counts)]);
        await enqueue({
          id: createId('op'),
          type: 'history.replace',
          recentIds: next,
          playCounts: counts,
          at: nowIso(),
          deviceId: deviceIdRef.current,
        });
      },
      toggleFavorite: async (trackId) => {
        const liked = favoriteIds.includes(trackId);
        const next = liked ? favoriteIds.filter((id) => id !== trackId) : [trackId, ...favoriteIds];
        setFavoriteIds(next);
        await saveFavoriteIds(next);
        await enqueue({
          id: createId('op'),
          type: liked ? 'favorite.remove' : 'favorite.add',
          trackId,
          at: nowIso(),
          deviceId: deviceIdRef.current,
        });
      },
      rememberPlaylistOpen: async (playlistId) => {
        const next = [playlistId, ...recentPlaylistIds.filter((id) => id !== playlistId)].slice(0, 12);
        setRecentPlaylistIds(next);
        await saveOpenedPlaylistIds(next);
      },
      toggleFollowArtist: async (artistId) => {
        const followed = followedArtistIds.includes(artistId);
        const next = followed ? followedArtistIds.filter((id) => id !== artistId) : [artistId, ...followedArtistIds];
        setFollowedArtistIds(next);
        await saveFollowedArtistIds(next);
        await enqueue({
          id: createId('op'),
          type: followed ? 'artist.unfollow' : 'artist.follow',
          artistId,
          at: nowIso(),
          deviceId: deviceIdRef.current,
        });
      },
      toggleSavedAlbum: async (albumId) => {
        const saved = savedAlbumIds.includes(albumId);
        const next = saved ? savedAlbumIds.filter((id) => id !== albumId) : [albumId, ...savedAlbumIds];
        setSavedAlbumIds(next);
        await saveSavedAlbumIds(next);
        await enqueue({
          id: createId('op'),
          type: saved ? 'album.unsave' : 'album.save',
          albumId,
          at: nowIso(),
          deviceId: deviceIdRef.current,
        });
      },
      rememberAlbumView: async (albumId) => {
        const next = [albumId, ...viewedAlbumIds.filter((id) => id !== albumId)].slice(0, 24);
        setViewedAlbumIds(next);
        await saveViewedAlbumIds(next);
      },
      createPlaylist: async ({ name, description, coverUrl, tracks = [] }) => {
        const stamp = nowIso();
        const playlist = migratePlaylist({
          id: createId('pl'),
          name: name.trim() || 'Nouvelle playlist',
          description: description?.trim() ?? '',
          coverUrl,
          source: 'onde',
          tracks,
          importedAt: stamp,
          createdAt: stamp,
          updatedAt: stamp,
        });
        const next = [playlist, ...playlistsRef.current];
        playlistsRef.current = next;
        setPlaylists(next);
        await savePlaylists(next);
        await enqueue({ id: createId('op'), type: 'playlist.upsert', playlist, at: stamp, deviceId: deviceIdRef.current });
        return playlist;
      },
      updatePlaylist: async (id, patch) => {
        const stamp = nowIso();
        const next = playlistsRef.current.map((playlist) =>
          playlist.id === id
            ? migratePlaylist({
                ...playlist,
                ...patch,
                name: patch.name?.trim() || playlist.name,
                updatedAt: stamp,
                version: (playlist.version ?? 1) + 1,
              })
            : playlist,
        );
        playlistsRef.current = next;
        setPlaylists(next);
        await savePlaylists(next);
        const playlist = next.find((item) => item.id === id);
        if (playlist) await enqueue({ id: createId('op'), type: 'playlist.upsert', playlist, at: stamp, deviceId: deviceIdRef.current });
      },
      addTrackToPlaylist: async (playlistId, track) => {
        const stamp = nowIso();
        const next = playlistsRef.current.map((playlist) => {
          if (playlist.id !== playlistId) return playlist;
          if (playlist.tracks.some((item) => item.id === track.id)) return playlist;
          return migratePlaylist({
            ...playlist,
            tracks: [...playlist.tracks, track],
            updatedAt: stamp,
            version: (playlist.version ?? 1) + 1,
          });
        });
        playlistsRef.current = next;
        setPlaylists(next);
        await savePlaylists(next);
        await enqueue({
          id: createId('op'),
          type: 'playlist.addTrack',
          playlistId,
          track,
          at: stamp,
          deviceId: deviceIdRef.current,
        });
      },
      removeTrackFromPlaylist: async (playlistId, trackId) => {
        const stamp = nowIso();
        const next = playlistsRef.current.map((playlist) =>
          playlist.id === playlistId
            ? migratePlaylist({
                ...playlist,
                tracks: playlist.tracks.filter((track) => track.id !== trackId),
                updatedAt: stamp,
                version: (playlist.version ?? 1) + 1,
              })
            : playlist,
        );
        playlistsRef.current = next;
        setPlaylists(next);
        await savePlaylists(next);
        await enqueue({
          id: createId('op'),
          type: 'playlist.removeTrack',
          playlistId,
          trackId,
          at: stamp,
          deviceId: deviceIdRef.current,
        });
      },
      reorderPlaylist: async (playlistId, trackIds) => {
        const stamp = nowIso();
        const next = playlistsRef.current.map((playlist) => {
          if (playlist.id !== playlistId) return playlist;
          const byId = new Map(playlist.tracks.map((track) => [track.id, track]));
          const ordered = trackIds.map((id) => byId.get(id)).filter((track): track is LibraryTrack => Boolean(track));
          return migratePlaylist({ ...playlist, tracks: ordered, updatedAt: stamp, version: (playlist.version ?? 1) + 1 });
        });
        playlistsRef.current = next;
        setPlaylists(next);
        await savePlaylists(next);
        await enqueue({
          id: createId('op'),
          type: 'playlist.reorder',
          playlistId,
          trackIds,
          at: stamp,
          deviceId: deviceIdRef.current,
        });
      },
      duplicatePlaylist: async (id) => {
        const source = playlistsRef.current.find((playlist) => playlist.id === id);
        if (!source) throw new Error('Playlist introuvable.');
        const stamp = nowIso();
        const copy = migratePlaylist({
          ...source,
          id: createId('pl'),
          name: `${source.name} (copie)`,
          source: 'onde',
          importedAt: stamp,
          createdAt: stamp,
          updatedAt: stamp,
          version: 1,
        });
        const next = [copy, ...playlistsRef.current];
        playlistsRef.current = next;
        setPlaylists(next);
        await savePlaylists(next);
        await enqueue({ id: createId('op'), type: 'playlist.upsert', playlist: copy, at: stamp, deviceId: deviceIdRef.current });
        return copy;
      },
      clearPlaylist: async (id) => {
        const stamp = nowIso();
        const next = playlistsRef.current.map((playlist) =>
          playlist.id === id ? migratePlaylist({ ...playlist, tracks: [], updatedAt: stamp, version: (playlist.version ?? 1) + 1 }) : playlist,
        );
        playlistsRef.current = next;
        setPlaylists(next);
        await savePlaylists(next);
        const playlist = next.find((item) => item.id === id);
        if (playlist) await enqueue({ id: createId('op'), type: 'playlist.upsert', playlist, at: stamp, deviceId: deviceIdRef.current });
      },
      moveTrackToPlaylist: async (fromId, toId, track) => {
        const stamp = nowIso();
        let next = playlistsRef.current.map((playlist) => {
          if (playlist.id !== toId) return playlist;
          if (playlist.tracks.some((item) => item.id === track.id)) return playlist;
          return migratePlaylist({
            ...playlist,
            tracks: [...playlist.tracks, track],
            updatedAt: stamp,
            version: (playlist.version ?? 1) + 1,
          });
        });
        if (fromId !== toId) {
          next = next.map((playlist) =>
            playlist.id === fromId
              ? migratePlaylist({
                  ...playlist,
                  tracks: playlist.tracks.filter((item) => item.id !== track.id),
                  updatedAt: stamp,
                  version: (playlist.version ?? 1) + 1,
                })
              : playlist,
          );
        }
        playlistsRef.current = next;
        setPlaylists(next);
        await savePlaylists(next);
        await enqueue({
          id: createId('op'),
          type: 'playlist.addTrack',
          playlistId: toId,
          track,
          at: stamp,
          deviceId: deviceIdRef.current,
        });
        if (fromId !== toId) {
          await enqueue({
            id: createId('op'),
            type: 'playlist.removeTrack',
            playlistId: fromId,
            trackId: track.id,
            at: stamp,
            deviceId: deviceIdRef.current,
          });
        }
      },
      setPreferences: async (patch) => {
        const next = { ...preferences, ...patch };
        setPreferencesState(next);
        await savePreferences(next);
        await enqueue({ id: createId('op'), type: 'prefs.update', preferences: next, at: nowIso(), deviceId: deviceIdRef.current });
      },
      syncNow,
      resolveMerge: async (mode) => {
        const local = currentSnapshot();
        if (!tokenRef.current) {
          setMergeNeeded(false);
          return;
        }
        const pulled = await pullLibrary(tokenRef.current);
        const remote = pulled.snapshot ?? remoteSnapshot;
        if (!remote) {
          setMergeNeeded(false);
          return;
        }
        await backupLibrary(local);
        if (mode === 'keep-cloud') await applySnapshot(remote);
        else if (mode === 'keep-local') await pushLibrary(tokenRef.current, [], local, true);
        else {
          const merged = mergeSnapshots(local, remote);
          await applySnapshot(merged);
          await pushLibrary(tokenRef.current, [], merged, true);
        }
        if (user?.id) await saveMergePrompted(user.id, true);
        setMergeNeeded(false);
        setRemoteSnapshot(null);
        await syncNow();
      },
    }),
    // applySnapshot, enqueue and syncNow read refs and stay stable enough for this store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      favoriteIds,
      followedArtistIds,
      mergeNeeded,
      playCounts,
      playlists,
      preferences,
      ready,
      recentIds,
      recentPlaylistIds,
      remoteSnapshot,
      savedAlbumIds,
      syncError,
      syncState,
      token,
      viewedAlbumIds,
    ],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const context = useContext(LibraryContext);
  if (!context) {
    throw new Error('useLibrary must be used within LibraryProvider');
  }
  return context;
}

export { applyOps };
