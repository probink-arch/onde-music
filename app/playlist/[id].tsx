import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { PlaylistArt } from '@/components/playlist-art';
import { ReorderList } from '@/components/reorder-list';
import { Screen } from '@/components/screen';
import { TrackActions } from '@/components/track-actions';
import { TrackList } from '@/components/track-list';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius, Spacing } from '@/constants/theme';
import { useLibrary } from '@/context/library-context';
import { usePlayer } from '@/context/player-context';
import { useToast } from '@/context/toast-context';
import { SERVICES } from '@/data/catalog';
import { loadFullCatalog } from '@/data/catalog-runtime';
import { useCatalog } from '@/hooks/use-catalog';
import { playlistDuration } from '@/lib/library-model';
import { resolvePlayableTrack } from '@/lib/playlist-fetch';
import { playResolvedQueue } from '@/lib/play-tracks';
import { buildSmartPlaylist, isSmartPlaylistId } from '@/lib/smart-playlists';
import { formatLongDuration } from '@/lib/text';
import type { LibraryTrack } from '@/types/music';

export default function PlaylistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const playlistId = Array.isArray(id) ? id[0] : id;
  const {
    ready,
    playlists,
    favoriteIds,
    recentIds,
    savedAlbumIds,
    playCounts,
    rememberPlaylistOpen,
    removePlaylist,
    duplicatePlaylist,
    clearPlaylist,
    reorderPlaylist,
  } = useLibrary();
  const { playQueue, appendQueue } = usePlayer();
  const { show } = useToast();
  const catalog = useCatalog();
  useEffect(() => {
    loadFullCatalog().catch(() => undefined);
  }, []);
  const smart = playlistId && isSmartPlaylistId(playlistId);
  const playlist = useMemo(() => {
    if (smart && playlistId) {
      return catalog.version >= 0
        ? buildSmartPlaylist(playlistId, { playlists, favoriteIds, recentIds, savedAlbumIds, playCounts })
        : undefined;
    }
    return playlists.find((item) => item.id === playlistId);
  }, [catalog.version, favoriteIds, playCounts, playlistId, playlists, recentIds, savedAlbumIds, smart]);
  const service = SERVICES.find((item) => item.id === playlist?.source);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menuTrack, setMenuTrack] = useState<LibraryTrack | null>(null);
  const [options, setOptions] = useState(false);
  const [confirm, setConfirm] = useState<'delete' | 'clear' | null>(null);
  const playToken = useRef(0);

  useEffect(() => {
    if (playlist?.id && !smart) rememberPlaylistOpen(playlist.id).catch(() => undefined);
    // rememberPlaylistOpen changes with library state; the playlist id is the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playlist?.id, smart]);

  async function playTracks(start?: LibraryTrack, shuffle = false) {
    if (!playlist) return;
    const token = playToken.current + 1;
    playToken.current = token;
    setError(null);
    setBusy(true);
    try {
      let ordered = start ? [start, ...playlist.tracks.filter((track) => track.id !== start.id)] : [...playlist.tracks];
      if (shuffle) {
        ordered = [...playlist.tracks];
        for (let index = ordered.length - 1; index > 0; index -= 1) {
          const swap = Math.floor(Math.random() * (index + 1));
          [ordered[index], ordered[swap]] = [ordered[swap], ordered[index]];
        }
      }
      await playResolvedQueue(ordered, 0, playQueue, appendQueue, playlist.name);
    } catch (caught) {
      if (playToken.current !== token) return;
      setError(caught instanceof Error ? caught.message : 'Lecture impossible pour cette playlist.');
    } finally {
      if (playToken.current === token) setBusy(false);
    }
  }

  if (!ready) {
    return (
      <Screen>
        <ThemedText themeColor="textSecondary">Chargement de la playlist…</ThemedText>
      </Screen>
    );
  }

  if (!playlist) {
    return (
      <Screen>
        <ThemedText>Playlist introuvable.</ThemedText>
      </Screen>
    );
  }

  const duration = playlistDuration(playlist.tracks);
  const created = (playlist.createdAt ?? playlist.importedAt).slice(0, 10);

  const header = (
    <View style={styles.header}>
      <View style={styles.hero}>
        <PlaylistArt playlist={playlist} size={196} />
        <ThemedText type="subtitle">{playlist.name}</ThemedText>
        {playlist.description ? <ThemedText themeColor="textSecondary">{playlist.description}</ThemedText> : null}
        <ThemedText themeColor="textSecondary">
          {smart ? 'Playlist intelligente' : service?.name ?? 'Onde'} · {playlist.tracks.length} titres
          {duration ? ` · ${formatLongDuration(duration)}` : ''}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Créée le {created}
        </ThemedText>
      </View>

      <View style={styles.actions}>
        <Pressable onPress={() => playTracks()} style={({ pressed }) => [styles.play, (busy || pressed) && styles.disabled]} disabled={busy}>
          <ThemedText type="smallBold">{busy ? 'Préparation…' : 'Lecture'}</ThemedText>
        </Pressable>
        <Pressable onPress={() => playTracks(undefined, true)} style={styles.secondary}>
          <ThemedText type="smallBold">Aléatoire</ThemedText>
        </Pressable>
        <Pressable
          onPress={() => {
            (async () => {
              for (const track of playlist.tracks) {
                const playable = await resolvePlayableTrack(track);
                if (playable) appendQueue([playable], playlist.name);
              }
              show('Playlist ajoutée à la file');
            })().catch(() => show('Impossible d’ajouter la playlist à la file'));
          }}
          style={styles.secondary}>
          <ThemedText type="smallBold">Ajouter à la file</ThemedText>
        </Pressable>
        {!smart ? (
          <Pressable onPress={() => setOptions((value) => !value)} style={styles.secondary}>
            <ThemedText type="smallBold">Options</ThemedText>
          </Pressable>
        ) : null}
      </View>

      {options && !smart ? (
        <View style={styles.menu}>
          <Pressable onPress={() => router.push({ pathname: '/edit-playlist/[id]', params: { id: playlist.id } })}>
            <ThemedText>Modifier</ThemedText>
          </Pressable>
          <Pressable
            onPress={() => {
              duplicatePlaylist(playlist.id)
                .then((copy) => {
                  show('Playlist dupliquée');
                  router.push({ pathname: '/playlist/[id]', params: { id: copy.id } });
                })
                .catch(() => show('Duplication impossible'));
            }}>
            <ThemedText>Dupliquer</ThemedText>
          </Pressable>
          <Pressable onPress={() => setConfirm('clear')}>
            <ThemedText>Vider la playlist</ThemedText>
          </Pressable>
          <Pressable onPress={() => setConfirm('delete')}>
            <ThemedText>Supprimer la playlist</ThemedText>
          </Pressable>
        </View>
      ) : null}

      {error ? (
        <View style={styles.error}>
          <ThemedText type="small">{error}</ThemedText>
        </View>
      ) : null}

      {playlist.tracks.length === 0 ? (
        <ThemedText themeColor="textSecondary">Cette playlist est vide.</ThemedText>
      ) : null}
    </View>
  );

  const overlays = (
    <>
      {menuTrack ? <TrackActions track={menuTrack} playlistId={smart ? undefined : playlist.id} onClose={() => setMenuTrack(null)} /> : null}
      {confirm ? (
        <ConfirmDialog
          title={confirm === 'delete' ? 'Supprimer la playlist ?' : 'Vider la playlist ?'}
          detail="Cette action demande une confirmation. Tes autres playlists restent intactes."
          confirmLabel={confirm === 'delete' ? 'Supprimer' : 'Vider'}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            const action = confirm === 'delete' ? removePlaylist(playlist.id) : clearPlaylist(playlist.id);
            action
              .then(() => {
                show(confirm === 'delete' ? 'Playlist supprimée' : 'Playlist vidée');
                setConfirm(null);
                if (confirm === 'delete') router.replace('/library');
              })
              .catch(() => show('Action impossible'));
          }}
        />
      ) : null}
    </>
  );

  return (
    <Screen scroll={false}>
      {smart || playlist.tracks.length === 0 ? (
        <TrackList
          tracks={playlist.tracks}
          header={header}
          footer={overlays}
          numbered
          showDuration
          onPlay={(track) => playTracks(track)}
          onMore={(track) => setMenuTrack(track)}
        />
      ) : (
        <>
          {header}
          <ReorderList
            tracks={playlist.tracks}
            onPlay={(track) => playTracks(track as LibraryTrack)}
            onMore={(track) => setMenuTrack(track as LibraryTrack)}
            onReorder={(ids) => reorderPlaylist(playlist.id, ids).catch(() => show('Réorganisation impossible'))}
          />
          {overlays}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 16,
    paddingBottom: 8,
  },
  hero: {
    alignItems: 'center',
    gap: 8,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  play: {
    backgroundColor: Palette.accent,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  secondary: {
    backgroundColor: Palette.surfaceRaised,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  menu: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: Spacing.three,
    gap: 12,
  },
  error: {
    backgroundColor: '#2A1620',
    borderRadius: Radius.md,
    padding: Spacing.three,
    borderWidth: 1,
    borderColor: Palette.danger,
  },
  disabled: {
    opacity: 0.6,
  },
});
