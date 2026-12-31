import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { CoverTile } from '@/components/cover-tile';
import { PlaylistArt } from '@/components/playlist-art';
import { Screen } from '@/components/screen';
import { TrackActions } from '@/components/track-actions';
import { TrackList } from '@/components/track-list';
import { TrackRow } from '@/components/track-row';
import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { SearchField } from '@/components/ui/search-field';
import { SectionHeader } from '@/components/ui/section-header';
import { Palette, Radius } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useLibrary } from '@/context/library-context';
import { usePlayer } from '@/context/player-context';
import { useToast } from '@/context/toast-context';
import { SERVICES, getTrackById } from '@/data/catalog';
import { loadFullCatalog } from '@/data/catalog-runtime';
import { useCatalog } from '@/hooks/use-catalog';
import { getAlbumById, getArtistById } from '@/lib/catalog-index';
import { openAlbum, openArtist } from '@/lib/navigation';
import { playResolvedQueue } from '@/lib/play-tracks';
import { SMART_PLAYLISTS, buildSmartPlaylist } from '@/lib/smart-playlists';
import { normalize } from '@/lib/text';
import type { LibraryTrack, Playlist, Track } from '@/types/music';

type Filter = 'all' | 'playlists' | 'imported' | 'albums' | 'favorites' | 'artists' | 'history' | 'smart';

export default function LibraryScreen() {
  const { show } = useToast();
  const { user } = useAuth();
  const {
    ready,
    playlists,
    favoriteIds,
    recentIds,
    followedArtistIds,
    savedAlbumIds,
    playCounts,
    preferences,
    setPreferences,
    toggleFollowArtist,
    syncState,
    mergeNeeded,
    resolveMerge,
  } = useLibrary();
  const { playQueue, appendQueue } = usePlayer();
  const catalog = useCatalog();
  useEffect(() => {
    loadFullCatalog().catch(() => undefined);
  }, []);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [menuTrack, setMenuTrack] = useState<Track | LibraryTrack | null>(null);

  const needle = normalize(query);
  const ondePlaylists = playlists.filter((playlist) => playlist.source === 'onde');
  const imported = playlists.filter((playlist) => playlist.source !== 'onde');

  const sortedPlaylists = useMemo(() => {
    const list = [...(filter === 'imported' ? imported : filter === 'playlists' ? ondePlaylists : playlists)];
    if (preferences.librarySort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    if (preferences.librarySort === 'artist') list.sort((a, b) => (a.tracks[0]?.artist ?? '').localeCompare(b.tracks[0]?.artist ?? ''));
    if (preferences.librarySort === 'tracks') list.sort((a, b) => b.tracks.length - a.tracks.length);
    if (preferences.librarySort === 'recent') list.sort((a, b) => (b.updatedAt ?? b.importedAt).localeCompare(a.updatedAt ?? a.importedAt));
    return list.filter((playlist) => !needle || normalize(`${playlist.name} ${playlist.description ?? ''}`).includes(needle));
  }, [filter, imported, needle, ondePlaylists, playlists, preferences.librarySort]);

  const favorites = useMemo(
    () =>
      (catalog.version >= 0 ? favoriteIds : favoriteIds)
        .map((id) => getTrackById(id) ?? findImportedTrack(playlists, id))
        .filter((track): track is Track | LibraryTrack => Boolean(track))
        .filter((track) => !needle || normalize(`${track.title} ${track.artist}`).includes(needle)),
    [catalog.version, favoriteIds, needle, playlists],
  );
  const history = useMemo(
    () =>
      (catalog.version >= 0 ? recentIds : recentIds)
        .map((id) => getTrackById(id) ?? findImportedTrack(playlists, id))
        .filter((track): track is Track | LibraryTrack => Boolean(track))
        .filter((track) => !needle || normalize(`${track.title} ${track.artist}`).includes(needle)),
    [catalog.version, needle, playlists, recentIds],
  );
  const followedArtists = followedArtistIds
    .map((id) => getArtistById(id))
    .filter((artist) => artist !== undefined)
    .filter((artist) => !needle || normalize(artist.name).includes(needle));
  const savedAlbums = savedAlbumIds
    .map((id) => getAlbumById(id))
    .filter((album) => album !== undefined)
    .filter((album) => !needle || normalize(`${album.title} ${album.artist}`).includes(needle));
  const smartPlaylists = useMemo(
    () =>
      SMART_PLAYLISTS.filter((item) => !needle || normalize(`${item.name} ${item.description}`).includes(needle)).map((item) => ({
        item,
        playlist: buildSmartPlaylist(item.id, { playlists, favoriteIds, recentIds, savedAlbumIds, playCounts }),
      })),
    [favoriteIds, needle, playCounts, playlists, recentIds, savedAlbumIds],
  );

  function playTracks(tracks: (Track | LibraryTrack)[], startIndex = 0, source?: string) {
    playResolvedQueue(tracks, startIndex, playQueue, appendQueue, source).catch((error: unknown) => {
      show(error instanceof Error ? error.message : 'Lecture impossible.');
    });
  }

  function openPlaylist(playlist: Playlist) {
    router.push({ pathname: '/playlist/[id]', params: { id: playlist.id } });
  }

  if (ready && (filter === 'favorites' || filter === 'history')) {
    const tracks = filter === 'favorites' ? favorites : history;
    const source = filter === 'favorites' ? 'Favoris' : 'Historique';
    return (
      <Screen scroll={false}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <ThemedText type="subtitle">Bibliothèque</ThemedText>
            <ThemedText themeColor="textSecondary">
              {user ? `Compte ${user.username} · ${syncLabel(syncState)}` : 'Mode local · tes données restent sur cet appareil.'}
            </ThemedText>
          </View>
          <Pressable onPress={() => router.push(user ? '/profile' : '/login')} style={styles.account}>
            <ThemedText type="smallBold">{user ? 'Profil' : 'Compte'}</ThemedText>
          </Pressable>
        </View>
        <View style={styles.actions}>
          <Pressable onPress={() => router.push('/create-playlist')} style={styles.primary}>
            <ThemedText type="smallBold">Créer une playlist</ThemedText>
          </Pressable>
          <Pressable onPress={() => router.push('/import')} style={styles.secondary}>
            <ThemedText type="smallBold">Importer</ThemedText>
          </Pressable>
          <Pressable onPress={() => router.push('/sync')} style={styles.secondary}>
            <ThemedText type="smallBold">Sync</ThemedText>
          </Pressable>
        </View>
        <SearchField value={query} onChangeText={setQuery} placeholder="Rechercher dans ta bibliothèque" />
        <View style={styles.chips}>
          {(
            [
              ['all', 'Tout'],
              ['playlists', 'Playlists'],
              ['albums', 'Albums'],
              ['favorites', 'Favoris'],
              ['artists', 'Artistes'],
              ['history', 'Historique'],
              ['imported', 'Importées'],
              ['smart', 'Intelligentes'],
            ] as const
          ).map(([id, label]) => (
            <Chip key={id} label={label} active={filter === id} onPress={() => setFilter(id)} />
          ))}
        </View>
        <TrackList
          tracks={tracks}
          header={<SectionHeader title={filter === 'favorites' ? 'Morceaux favoris' : 'Historique d’écoute'} />}
          empty={
            <EmptyState
              title={filter === 'favorites' ? 'Pas encore de favoris' : 'Rien d’écouté'}
              detail={
                filter === 'favorites'
                  ? 'Ajoute un titre depuis le lecteur ou le menu d’un morceau.'
                  : 'Les titres écoutés apparaîtront ici après lecture.'
              }
            />
          }
          onPlay={(_track, index) => playTracks(tracks, index, source)}
          onMore={(track) => setMenuTrack(track)}
          footer={
            <>
              {menuTrack ? <TrackActions track={menuTrack} onClose={() => setMenuTrack(null)} /> : null}
              {mergeNeeded ? (
                <ConfirmDialog
                  title="Fusionner avec le compte ?"
                  detail="Ta bibliothèque locale et celle du compte existent déjà. La fusion conserve les deux et évite les doublons."
                  confirmLabel="Fusionner"
                  cancelLabel="Garder le local"
                  onCancel={() => resolveMerge('keep-local').catch(() => undefined)}
                  onConfirm={() => resolveMerge('merge').catch(() => undefined)}
                />
              ) : null}
            </>
          }
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <ThemedText type="subtitle">Bibliothèque</ThemedText>
          <ThemedText themeColor="textSecondary">
            {user ? `Compte ${user.username} · ${syncLabel(syncState)}` : 'Mode local · tes données restent sur cet appareil.'}
          </ThemedText>
        </View>
        <Pressable onPress={() => router.push(user ? '/profile' : '/login')} style={styles.account}>
          <ThemedText type="smallBold">{user ? 'Profil' : 'Compte'}</ThemedText>
        </Pressable>
      </View>

      <View style={styles.actions}>
        <Pressable onPress={() => router.push('/create-playlist')} style={styles.primary}>
          <ThemedText type="smallBold">Créer une playlist</ThemedText>
        </Pressable>
        <Pressable onPress={() => router.push('/import')} style={styles.secondary}>
          <ThemedText type="smallBold">Importer</ThemedText>
        </Pressable>
        <Pressable onPress={() => router.push('/sync')} style={styles.secondary}>
          <ThemedText type="smallBold">Sync</ThemedText>
        </Pressable>
      </View>

      <SearchField value={query} onChangeText={setQuery} placeholder="Rechercher dans ta bibliothèque" />

      <View style={styles.chips}>
        {(
          [
            ['all', 'Tout'],
            ['playlists', 'Playlists'],
            ['albums', 'Albums'],
            ['favorites', 'Favoris'],
            ['artists', 'Artistes'],
            ['history', 'Historique'],
            ['imported', 'Importées'],
            ['smart', 'Intelligentes'],
          ] as const
        ).map(([id, label]) => (
          <Chip key={id} label={label} active={filter === id} onPress={() => setFilter(id)} />
        ))}
      </View>

      <View style={styles.chips}>
        <Chip label="Récent" active={preferences.librarySort === 'recent'} onPress={() => setPreferences({ librarySort: 'recent' })} />
        <Chip label="A-Z" active={preferences.librarySort === 'name'} onPress={() => setPreferences({ librarySort: 'name' })} />
        <Chip label="Artiste" active={preferences.librarySort === 'artist'} onPress={() => setPreferences({ librarySort: 'artist' })} />
        <Chip label="Titres" active={preferences.librarySort === 'tracks'} onPress={() => setPreferences({ librarySort: 'tracks' })} />
        <Chip
          label={preferences.libraryView === 'grid' ? 'Grille' : 'Liste'}
          active
          onPress={() => setPreferences({ libraryView: preferences.libraryView === 'grid' ? 'list' : 'grid' })}
        />
      </View>

      {!ready ? <ThemedText themeColor="textSecondary">Chargement de la bibliothèque…</ThemedText> : null}

      {ready && (filter === 'all' || filter === 'playlists' || filter === 'imported') ? (
        <View style={styles.section}>
          <SectionHeader title={filter === 'imported' ? 'Playlists importées' : 'Playlists'} action={`${sortedPlaylists.length}`} />
          {sortedPlaylists.length === 0 ? (
            <EmptyState
              title="Aucune playlist"
              detail="Crée une playlist Onde ou importe une liste publique."
              action="Créer"
              onPress={() => router.push('/create-playlist')}
            />
          ) : preferences.libraryView === 'grid' ? (
            <View style={styles.grid}>
              {sortedPlaylists.map((playlist) => (
                <Pressable key={playlist.id} onPress={() => openPlaylist(playlist)} style={styles.gridItem}>
                  <PlaylistArt playlist={playlist} size={156} />
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {playlist.name}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                    {SERVICES.find((item) => item.id === playlist.source)?.name ?? 'Onde'} · {playlist.tracks.length}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
          ) : (
            sortedPlaylists.map((playlist) => (
              <Pressable key={playlist.id} onPress={() => openPlaylist(playlist)} style={styles.listRow}>
                <PlaylistArt playlist={playlist} size={56} />
                <View style={{ flex: 1 }}>
                  <ThemedText type="smallBold">{playlist.name}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {playlist.tracks.length} titres
                  </ThemedText>
                </View>
              </Pressable>
            ))
          )}
        </View>
      ) : null}

      {ready && (filter === 'all' || filter === 'smart') ? (
        <View style={styles.section}>
          <SectionHeader title="Playlists intelligentes" />
          {smartPlaylists.map(({ item, playlist: smart }) => (
            <Pressable
              key={item.id}
              onPress={() => router.push({ pathname: '/playlist/[id]', params: { id: item.id } })}
              style={styles.listRow}>
              <PlaylistArt playlist={smart} size={56} />
              <View style={{ flex: 1 }}>
                <ThemedText type="smallBold">{item.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {smart.tracks.length} titres · mise à jour automatique
                </ThemedText>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {ready && filter === 'all' ? (
        <View style={styles.section}>
          <SectionHeader title="Morceaux favoris" action={favorites.length > 12 ? 'Voir tout' : undefined} onPress={favorites.length > 12 ? () => setFilter('favorites') : undefined} />
          {favorites.length === 0 ? (
            <EmptyState title="Pas encore de favoris" detail="Ajoute un titre depuis le lecteur ou le menu d’un morceau." />
          ) : (
            favorites.slice(0, 12).map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                onPress={() => playTracks(favorites, favorites.findIndex((item) => item.id === track.id), 'Favoris')}
                onMore={() => setMenuTrack(track)}
              />
            ))
          )}
        </View>
      ) : null}

      {ready && (filter === 'all' || filter === 'artists') ? (
        <View style={styles.section}>
          <SectionHeader title="Artistes suivis" />
          {followedArtists.length === 0 ? (
            <EmptyState title="Aucun artiste suivi" detail="Ouvre une page artiste et touche Suivre." />
          ) : (
            <View style={styles.rail}>
              {followedArtists.map((artist) => (
                <View key={artist.id} style={styles.followItem}>
                  <CoverTile
                    title={artist.name}
                    subtitle={`${artist.trackCount} titres`}
                    artist={artist.name}
                    color="#7C5CFF"
                    uri={artist.picture ?? artist.artworkUrl}
                    size={120}
                    onPress={() => openArtist(artist.id)}
                  />
                  <Pressable onPress={() => toggleFollowArtist(artist.id).catch(() => undefined)}>
                    <ThemedText type="small" themeColor="textSecondary">
                      Ne plus suivre
                    </ThemedText>
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>
      ) : null}

      {ready && (filter === 'all' || filter === 'albums') ? (
        <View style={styles.section}>
          <SectionHeader title="Albums enregistrés" />
          {savedAlbums.length === 0 ? (
            <EmptyState title="Aucun album enregistré" detail="Ouvre un album et ajoute-le à ta bibliothèque." />
          ) : (
            <View style={styles.rail}>
              {savedAlbums.map((album) => (
                <CoverTile
                  key={album.id}
                  title={album.title}
                  subtitle={album.artist}
                  artist={album.artist}
                  album={album.title}
                  color={album.color}
                  uri={album.artworkUrl}
                  size={120}
                  onPress={() => openAlbum(album.id)}
                />
              ))}
            </View>
          )}
        </View>
      ) : null}

      {ready && filter === 'all' ? (
        <View style={styles.section}>
          <SectionHeader title="Historique d’écoute" action={history.length > 12 ? 'Voir tout' : undefined} onPress={history.length > 12 ? () => setFilter('history') : undefined} />
          {history.length === 0 ? (
            <EmptyState title="Rien d’écouté" detail="Les titres écoutés apparaîtront ici après lecture." />
          ) : (
            history.slice(0, 12).map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                onPress={() => playTracks(history, history.findIndex((item) => item.id === track.id), 'Historique')}
                onMore={() => setMenuTrack(track)}
              />
            ))
          )}
        </View>
      ) : null}

      {menuTrack ? <TrackActions track={menuTrack} onClose={() => setMenuTrack(null)} /> : null}
      {mergeNeeded ? (
        <ConfirmDialog
          title="Fusionner avec le compte ?"
          detail="Ta bibliothèque locale et celle du compte existent déjà. La fusion conserve les deux et évite les doublons."
          confirmLabel="Fusionner"
          cancelLabel="Garder le local"
          onCancel={() => resolveMerge('keep-local').catch(() => undefined)}
          onConfirm={() => resolveMerge('merge').catch(() => undefined)}
        />
      ) : null}
    </Screen>
  );
}

function findImportedTrack(playlists: Playlist[], id: string) {
  for (const playlist of playlists) {
    const track = playlist.tracks.find((item) => item.id === id);
    if (track) return track;
  }
  return undefined;
}

function syncLabel(state: string) {
  if (state === 'syncing') return 'synchronisation…';
  if (state === 'pending') return 'modifications en attente';
  if (state === 'offline') return 'hors connexion';
  if (state === 'error') return 'erreur de sync';
  return 'synchronisé';
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  account: {
    backgroundColor: Palette.surfaceRaised,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  primary: {
    backgroundColor: Palette.accent,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondary: {
    backgroundColor: Palette.surfaceRaised,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  section: {
    gap: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  gridItem: {
    width: 156,
    gap: 6,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rail: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  followItem: {
    width: 120,
    gap: 6,
  },
});
