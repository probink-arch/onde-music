import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CoverArt } from '@/components/cover-art';
import { CoverTile } from '@/components/cover-tile';
import { MediaRail } from '@/components/media-rail';
import { PlaylistArt } from '@/components/playlist-art';
import { Screen } from '@/components/screen';
import { TrackActions } from '@/components/track-actions';
import { TrackList } from '@/components/track-list';
import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { SearchField } from '@/components/ui/search-field';
import { SectionHeader } from '@/components/ui/section-header';
import { Palette, Radius } from '@/constants/theme';
import { useLibrary } from '@/context/library-context';
import { usePlayer } from '@/context/player-context';
import { useToast } from '@/context/toast-context';
import { BROWSE_GENRES, GENRE_COLORS, GENRE_LABELS, trackHasGenre } from '@/data/catalog';
import { loadFullCatalog, loadSearchCatalog } from '@/data/catalog-runtime';
import { useCatalog } from '@/hooks/use-catalog';
import { albumIdFromTrack, albumsByGenre, getArtistById, searchAlbums, searchArtists } from '@/lib/catalog-index';
import { catalogSuggestions, searchCatalog } from '@/lib/catalog-query';
import { openAlbum, openArtist } from '@/lib/navigation';
import { playResolvedQueue } from '@/lib/play-tracks';
import { normalize } from '@/lib/text';
import type { BrowseGenre, LibraryTrack, Track } from '@/types/music';

const PAGE_SIZE = 40;

export default function SearchScreen() {
  const { show } = useToast();
  const params = useLocalSearchParams<{ genre?: string }>();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [genre, setGenre] = useState<BrowseGenre | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const { playlists, followedArtistIds } = useLibrary();
  const catalog = useCatalog();
  useEffect(() => {
    loadSearchCatalog()
      .then(() => loadFullCatalog())
      .catch(() => undefined);
  }, []);
  const rawGenre = Array.isArray(params.genre) ? params.genre[0] : params.genre;
  const paramGenre = BROWSE_GENRES.includes(rawGenre as BrowseGenre) ? (rawGenre as BrowseGenre) : null;
  const [menuTrack, setMenuTrack] = useState<Track | LibraryTrack | null>(null);
  const [seenParam, setSeenParam] = useState<string | null>(null);

  if (paramGenre && seenParam !== paramGenre) {
    setSeenParam(paramGenre);
    setGenre(paramGenre);
  }
  const { playQueue, appendQueue } = usePlayer();
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 140);
    return () => clearTimeout(timer);
  }, [query]);
  const key = normalize(debouncedQuery);
  const filterKey = `${genre ?? ''}|${key}`;
  const [seenFilter, setSeenFilter] = useState(filterKey);

  if (seenFilter !== filterKey) {
    setSeenFilter(filterKey);
    setVisibleCount(PAGE_SIZE);
  }

  const importedTracks = useMemo(() => {
    const seen = new Set<string>();
    const tracks: LibraryTrack[] = [];
    for (const playlist of playlists) {
      for (const track of playlist.tracks) {
        const stamp = `${normalize(track.artist)}|${normalize(track.title)}`;
        if (seen.has(stamp)) continue;
        seen.add(stamp);
        tracks.push(track);
      }
    }
    return tracks;
  }, [playlists]);

  const results = useMemo(() => {
    const catalogHits = catalog.version >= 0 ? searchCatalog(debouncedQuery, genre) : [];
    const importedHits = importedTracks.filter((track) => {
      const matchesGenre = genre
        ? track.genre
          ? trackHasGenre(
              {
                id: track.id,
                title: track.title,
                artist: track.artist,
                album: track.album ?? '',
                genre: track.genre,
                duration: track.duration ?? 0,
                audioUrl: '',
                color: '#3A3450',
              },
              genre,
            )
          : false
        : true;
      const matchesQuery = key
        ? [track.title, track.artist, track.album ?? ''].some((value) => normalize(value).includes(key))
        : true;
      return matchesGenre && matchesQuery;
    });
    const catalogKeys = new Set(catalogHits.map((track) => `${normalize(track.artist)}|${normalize(track.title)}`));
    return [...catalogHits, ...importedHits.filter((track) => !catalogKeys.has(`${normalize(track.artist)}|${normalize(track.title)}`))];
  }, [catalog.version, debouncedQuery, genre, importedTracks, key]);

  const suggestions = useMemo(() => (catalog.version >= 0 && normalize(query) ? catalogSuggestions(query, 6) : []), [catalog.version, query]);
  const visibleResults = results.slice(0, visibleCount);

  function playTracks(tracks: (Track | LibraryTrack)[], startIndex = 0) {
    playResolvedQueue(tracks, startIndex, playQueue, appendQueue).catch((error: unknown) => {
      show(error instanceof Error ? error.message : 'Lecture impossible.');
    });
  }

  const artists = useMemo(() => {
    if (key) {
      return searchArtists(debouncedQuery, 12).map((artist) => ({
        id: artist.id,
        name: artist.name,
        picture: artist.picture,
        artworkUrl: artist.artworkUrl,
      }));
    }
    const map = new Map<string, (typeof results)[number]>();
    for (const track of results) {
      if (!map.has(track.artist)) map.set(track.artist, track);
    }
    return [...map.values()].slice(0, 12).map((track) => ({
      id: track.artist,
      name: track.artist,
      picture: 'artistPicture' in track ? track.artistPicture : undefined,
      artworkUrl: track.artworkUrl,
    }));
  }, [debouncedQuery, key, results]);

  const albums = useMemo(() => {
    if (key) {
      return searchAlbums(debouncedQuery, 12).map((album) => ({
        id: album.id,
        title: album.title,
        artist: album.artist,
        artworkUrl: album.artworkUrl,
        color: album.color,
      }));
    }
    if (genre) {
      return albumsByGenre(genre, 12).map((album) => ({
        id: album.id,
        title: album.title,
        artist: album.artist,
        artworkUrl: album.artworkUrl,
        color: album.color,
      }));
    }
    const map = new Map<string, (typeof results)[number]>();
    for (const track of results) {
      if (track.album && !map.has(`${track.artist}|${track.album}`)) map.set(`${track.artist}|${track.album}`, track);
    }
    return [...map.values()].slice(0, 12).map((track) => ({
      id: track.albumId ?? albumIdFromTrack(track as Track),
      title: track.album ?? track.title,
      artist: track.artist,
      artworkUrl: track.artworkUrl,
      color: 'color' in track ? track.color : '#3A3450',
    }));
  }, [debouncedQuery, genre, key, results]);

  const followedHits = followedArtistIds
    .map((id) => getArtistById(id))
    .filter((artist): artist is NonNullable<typeof artist> => Boolean(artist))
    .filter((artist) => !key || normalize(artist.name).includes(key));

  const playlistHits = playlists.filter((playlist) => (key ? normalize(playlist.name).includes(key) : false));

  const header = (
    <View style={styles.header}>
      <ThemedText type="subtitle">Recherche</ThemedText>
      <SearchField value={query} onChangeText={setQuery} placeholder="Titre, artiste, album, genre, playlist" />

      {suggestions.length > 0 && query.trim() ? (
        <View style={styles.suggestions}>
          {suggestions.map((track) => (
            <Pressable
              key={track.id}
              onPress={() => setQuery(`${track.artist} ${track.title}`)}
              style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
              <CoverArt
                title={track.title}
                artist={track.artist}
                album={track.album}
                isrc={track.isrc}
                color={track.color}
                size={36}
                uri={track.artworkUrl}
              />
              <View style={styles.suggestionMeta}>
                <ThemedText numberOfLines={1}>{track.title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {track.artist}
                </ThemedText>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="Tout" active={genre === null} onPress={() => setGenre(null)} />
        {BROWSE_GENRES.map((item) => (
          <Chip key={item} label={GENRE_LABELS[item]} active={genre === item} onPress={() => setGenre(item)} />
        ))}
      </ScrollView>

      {!key && !genre ? (
        <View style={styles.section}>
          <SectionHeader title="Parcourir" />
          <View style={styles.genreGrid}>
            {BROWSE_GENRES.map((item) => {
              const sample = searchCatalog('', item)[0];
              return (
                <Pressable
                  key={item}
                  onPress={() => setGenre(item)}
                  style={({ pressed }) => [
                    styles.genreCard,
                    { backgroundColor: GENRE_COLORS[item] },
                    pressed && styles.pressed,
                  ]}>
                  {sample ? (
                    <CoverArt
                      title={sample.title}
                      artist={sample.artist}
                      album={sample.album}
                      isrc={sample.isrc}
                      color={sample.color}
                      size={56}
                      uri={sample.artworkUrl}
                    />
                  ) : null}
                  <ThemedText type="smallBold">{GENRE_LABELS[item]}</ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {followedHits.length > 0 && (key || !genre) ? (
        <View style={styles.section}>
          <SectionHeader title="Artistes suivis" />
          <MediaRail
            data={followedHits}
            itemWidth={112}
            keyExtractor={(artist) => `followed-${artist.id}`}
            renderItem={({ item }) => (
              <CoverTile
                title={item.name}
                subtitle="Suivi"
                artist={item.name}
                color={Palette.accent}
                uri={item.picture ?? item.artworkUrl}
                size={112}
                onPress={() => openArtist(item.id)}
              />
            )}
          />
        </View>
      ) : null}

      {results.length === 0 && playlistHits.length === 0 && followedHits.length === 0 ? (
        <EmptyState title="Aucun résultat" detail="Essaie un autre titre, artiste, album ou genre du catalogue." />
      ) : (
        <>
          {artists.length > 0 && key ? (
            <View style={styles.section}>
              <SectionHeader title="Artistes" />
              <MediaRail
                data={artists}
                itemWidth={112}
                keyExtractor={(artist) => artist.id}
                renderItem={({ item }) => (
                  <CoverTile
                    title={item.name}
                    subtitle="Artiste"
                    artist={item.name}
                    color={Palette.accent}
                    uri={item.picture ?? item.artworkUrl}
                    size={112}
                    onPress={() => openArtist(item.id)}
                  />
                )}
              />
            </View>
          ) : null}

          {albums.length > 0 && (key || genre) ? (
            <View style={styles.section}>
              <SectionHeader title="Albums" />
              <MediaRail
                data={albums}
                itemWidth={132}
                keyExtractor={(album) => album.id}
                renderItem={({ item }) => (
                  <CoverTile
                    title={item.title}
                    subtitle={item.artist}
                    artist={item.artist}
                    album={item.title}
                    color={item.color}
                    uri={item.artworkUrl}
                    size={132}
                    onPress={() => openAlbum(item.id)}
                  />
                )}
              />
            </View>
          ) : null}

          {playlistHits.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title="Playlists" />
              {playlistHits.map((playlist) => (
                <Pressable key={playlist.id} onPress={() => router.push(`/playlist/${playlist.id}`)} style={styles.playlistRow}>
                  <PlaylistArt playlist={playlist} size={52} />
                  <View style={styles.playlistMeta}>
                    <ThemedText>{playlist.name}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {playlist.tracks.length} titres
                    </ThemedText>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : null}

          {genre && !key ? (
            <View style={styles.section}>
              <SectionHeader title="Artistes du genre" />
              <MediaRail
                data={artists}
                itemWidth={112}
                keyExtractor={(artist) => `genre-${artist.id}`}
                renderItem={({ item }) => (
                  <CoverTile
                    title={item.name}
                    subtitle="Artiste"
                    artist={item.name}
                    color={Palette.accent}
                    uri={item.picture ?? item.artworkUrl}
                    size={112}
                    onPress={() => openArtist(item.id)}
                  />
                )}
              />
            </View>
          ) : null}

          {results.length > 0 ? <SectionHeader title="Morceaux" action={`${results.length}`} /> : null}
        </>
      )}
    </View>
  );

  return (
    <Screen scroll={false}>
      <TrackList
        tracks={results.length === 0 && playlistHits.length === 0 && followedHits.length === 0 ? [] : visibleResults}
        header={header}
        footer={
          <>
            {menuTrack ? <TrackActions track={menuTrack} onClose={() => setMenuTrack(null)} /> : null}
            {visibleCount < results.length ? (
              <Pressable onPress={() => setVisibleCount((count) => count + PAGE_SIZE)} style={styles.more}>
                <ThemedText type="smallBold">Afficher plus</ThemedText>
              </Pressable>
            ) : null}
          </>
        }
        onPlay={(_track, index) => playTracks(results, index)}
        onMore={(track) => setMenuTrack(track)}
        onEndReached={() => {
          if (visibleCount < results.length) setVisibleCount((count) => count + PAGE_SIZE);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 16,
    paddingBottom: 8,
  },
  chips: {
    gap: 8,
  },
  section: {
    gap: 12,
  },
  genreGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  genreCard: {
    width: '48%',
    minHeight: 92,
    borderRadius: Radius.lg,
    padding: 14,
    justifyContent: 'flex-end',
    gap: 10,
  },
  playlistRow: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.md,
    padding: 14,
    gap: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  playlistMeta: {
    flex: 1,
    gap: 2,
  },
  suggestions: {
    gap: 8,
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.surface,
    borderRadius: Radius.md,
    padding: 8,
  },
  suggestionMeta: {
    flex: 1,
    gap: 2,
  },
  more: {
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    backgroundColor: Palette.surface,
  },
  pressed: {
    opacity: 0.84,
  },
});
