import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CoverArt } from '@/components/cover-art';
import { CoverTile } from '@/components/cover-tile';
import { LazySection } from '@/components/lazy-section';
import { MediaRail } from '@/components/media-rail';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { SectionHeader } from '@/components/ui/section-header';
import { Palette, Radius } from '@/constants/theme';
import { useLibrary } from '@/context/library-context';
import { usePlayer } from '@/context/player-context';
import { useToast } from '@/context/toast-context';
import { GENRE_COLORS, GENRE_LABELS } from '@/data/catalog';
import { loadFullCatalog } from '@/data/catalog-runtime';
import { useCatalog } from '@/hooks/use-catalog';
import {
  albumsByGenre,
  artistAllTracks,
  artistMainTracks,
  getArtistByName,
  newestAlbums,
  popularArtists,
} from '@/lib/catalog-index';
import { newestTracks, sampleTrackForGenre, tracksByGenre, trendingTracks } from '@/lib/catalog-query';
import { openAlbum, openArtist } from '@/lib/navigation';
import { playResolvedQueue } from '@/lib/play-tracks';
import { artistsToDiscover, mixesFromCatalog, personalizedMixes, recommendTracks, tasteLevel } from '@/lib/recommendations';
import type { Track } from '@/types/music';

const FEATURED_RAP_US = ['Kendrick Lamar', 'Drake', 'Travis Scott', 'Eminem', 'Future', '21 Savage'];

const DISCOVER_GENRES = [
  'rap-fr',
  'rap-us',
  'drill',
  'trap',
  'melodic',
  'oldschool',
  'underground',
  'pop',
  'electro',
  'rnb',
  'rock',
  'afrobeat',
  'reggaeton',
  'jazz',
  'house',
  'techno',
  'classique',
  'lofi',
] as const;

function TrackRail({ tracks, onPlay }: { tracks: Track[]; onPlay: (tracks: Track[], index: number) => void }) {
  if (tracks.length === 0) return null;
  return (
    <MediaRail
      data={tracks}
      itemWidth={156}
      keyExtractor={(track) => track.id}
      renderItem={({ item, index }) => (
        <CoverTile
          title={item.title}
          subtitle={item.artist}
          artist={item.artist}
          album={item.album}
          isrc={item.isrc}
          color={item.color}
          uri={item.artworkUrl}
          size={156}
          onPress={() => onPlay(tracks, index)}
        />
      )}
    />
  );
}

export default function DiscoverScreen() {
  const { show } = useToast();
  const { ready, playlists, recentIds, favoriteIds, followedArtistIds, viewedAlbumIds } = useLibrary();
  const { playQueue, appendQueue } = usePlayer();
  const catalog = useCatalog();
  useEffect(() => {
    loadFullCatalog().catch(() => undefined);
  }, []);
  const signals = useMemo(
    () => ({ playlists, recentIds, favoriteIds, followedArtistIds, viewedAlbumIds }),
    [favoriteIds, followedArtistIds, playlists, recentIds, viewedAlbumIds],
  );
  const level = ready ? tasteLevel(signals) : 1;
  const forYou = useMemo(() => (catalog.version >= 0 ? recommendTracks(playlists, recentIds, 14, signals) : []), [catalog.version, playlists, recentIds, signals]);
  const mixes = useMemo(() => (catalog.version >= 0 ? personalizedMixes(signals) : []), [catalog.version, signals]);
  const rapFrArtists = useMemo(() => (catalog.version >= 0 ? popularArtists(12, 'rap-fr') : []), [catalog.version]);
  const rapUsArtists = useMemo(
    () =>
      catalog.version >= 0
        ? [
            ...FEATURED_RAP_US.map((name) => getArtistByName(name)).filter((artist) => artist !== undefined),
            ...popularArtists(18, 'rap-us'),
          ]
            .filter((artist, index, list) => list.findIndex((item) => item.id === artist.id) === index)
            .slice(0, 12)
        : [],
    [catalog.version],
  );
  const discoverArtists = useMemo(() => (catalog.version >= 0 ? artistsToDiscover(signals, 12) : []), [catalog.version, signals]);
  const rapFrNews = useMemo(() => (catalog.version >= 0 ? newestTracks(12, 'rap-fr') : []), [catalog.version]);
  const rapUsNews = useMemo(() => (catalog.version >= 0 ? newestTracks(12, 'rap-us') : []), [catalog.version]);
  const thematic = useMemo(
    () =>
      catalog.version >= 0
        ? mixesFromCatalog().filter((mix) => mix.genre === 'rap-fr' || mix.genre === 'rap-us' || mix.genre === 'drill' || mix.genre === 'trap')
        : [],
    [catalog.version],
  );
  const followedNews = useMemo(
    () =>
      (catalog.version >= 0 ? followedArtistIds : [])
        .flatMap((id) => artistAllTracks(id))
        .filter((track) => track.releaseDate)
        .sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''))
        .slice(0, 12),
    [catalog.version, followedArtistIds],
  );

  function playTracks(tracks: Track[], startIndex = 0) {
    playResolvedQueue(tracks, startIndex, playQueue, appendQueue).catch((error: unknown) => {
      show(error instanceof Error ? error.message : 'Lecture impossible.');
    });
  }

  return (
    <Screen>
      <ThemedText type="subtitle">Découverte</ThemedText>
      <ThemedText themeColor="textSecondary">
        Explore le catalogue sans chercher un titre précis. Les grandes pochettes ouvrent artistes, albums et sélections.
      </ThemedText>

      <View style={styles.section}>
        <SectionHeader title="Pour toi" />
        <ThemedText type="small" themeColor="textSecondary">
          {!ready
            ? 'Chargement de tes habitudes d’écoute…'
            : level === 1
            ? 'Pas encore assez d’écoutes pour personnaliser. Voici une sélection rap du catalogue.'
            : level === 2
              ? 'Recommandations basées sur tes premiers artistes, genres et albums consultés.'
              : 'Recommandations affinées selon tes écoutes, favoris, artistes suivis et albums consultés.'}
        </ThemedText>
        <TrackRail tracks={forYou} onPlay={playTracks} />
      </View>

      <LazySection minHeight={260}>
      <View style={styles.section}>
        <SectionHeader title="Playlists personnalisées" />
        <MediaRail
          data={mixes}
          itemWidth={168}
          keyExtractor={(mix) => mix.id}
          renderItem={({ item }) => (
            <Pressable onPress={() => playTracks(item.tracks, 0)} style={({ pressed }) => [styles.mix, pressed && styles.pressed]}>
              <CoverArt
                title={item.tracks[0]?.title ?? item.title}
                artist={item.tracks[0]?.artist}
                album={item.tracks[0]?.album}
                isrc={item.tracks[0]?.isrc}
                color={item.tracks[0]?.color ?? Palette.accent}
                size={168}
                uri={item.tracks[0]?.artworkUrl}
              />
              <ThemedText type="smallBold">{item.title}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {item.tracks.length} titres
              </ThemedText>
            </Pressable>
          )}
        />
      </View>
      </LazySection>

      <LazySection minHeight={520}>
      <View style={styles.section}>
        <SectionHeader title="Rap français" />
        <MediaRail
          data={rapFrArtists}
          itemWidth={132}
          keyExtractor={(artist) => artist.id}
          renderItem={({ item }) => (
            <CoverTile
              title={item.name}
              subtitle={`${item.trackCount} titres`}
              artist={item.name}
              color={Palette.accent}
              uri={item.picture ?? item.artworkUrl}
              size={132}
              onPress={() => openArtist(item.id)}
            />
          )}
        />
        <TrackRail tracks={tracksByGenre('rap-fr', 12)} onPlay={playTracks} />
        <ThemedText type="small" themeColor="textSecondary">
          Nouveautés rap français
        </ThemedText>
        <TrackRail tracks={rapFrNews} onPlay={playTracks} />
        <ThemedText type="small" themeColor="textSecondary">
          Albums rap français
        </ThemedText>
        <MediaRail
          data={albumsByGenre('rap-fr', 12)}
          itemWidth={148}
          keyExtractor={(album) => album.id}
          renderItem={({ item }) => (
            <CoverTile
              title={item.title}
              subtitle={item.artist}
              artist={item.artist}
              album={item.title}
              color={item.color}
              uri={item.artworkUrl}
              size={148}
              onPress={() => openAlbum(item.id)}
            />
          )}
        />
      </View>
      </LazySection>

      <LazySection minHeight={520}>
      <View style={styles.section}>
        <SectionHeader title="Rap US" />
        <MediaRail
          data={rapUsArtists}
          itemWidth={132}
          keyExtractor={(artist) => artist.id}
          renderItem={({ item }) => (
            <CoverTile
              title={item.name}
              subtitle={`${item.trackCount} titres`}
              artist={item.name}
              color={Palette.accent}
              uri={item.picture ?? item.artworkUrl}
              size={132}
              onPress={() => openArtist(item.id)}
            />
          )}
        />
        <TrackRail tracks={tracksByGenre('rap-us', 12)} onPlay={playTracks} />
        <ThemedText type="small" themeColor="textSecondary">
          Nouveautés rap US
        </ThemedText>
        <TrackRail tracks={rapUsNews} onPlay={playTracks} />
        <ThemedText type="small" themeColor="textSecondary">
          Albums rap US
        </ThemedText>
        <MediaRail
          data={albumsByGenre('rap-us', 12)}
          itemWidth={148}
          keyExtractor={(album) => album.id}
          renderItem={({ item }) => (
            <CoverTile
              title={item.title}
              subtitle={item.artist}
              artist={item.artist}
              album={item.title}
              color={item.color}
              uri={item.artworkUrl}
              size={148}
              onPress={() => openAlbum(item.id)}
            />
          )}
        />
      </View>
      </LazySection>

      {followedNews.length > 0 ? (
        <LazySection minHeight={240}>
        <View style={styles.section}>
          <SectionHeader title="Sorties de tes artistes suivis" />
          <TrackRail tracks={followedNews} onPlay={playTracks} />
        </View>
        </LazySection>
      ) : null}

      <LazySection minHeight={240}>
      <View style={styles.section}>
        <SectionHeader title="Playlists thématiques" />
        <MediaRail
          data={thematic}
          itemWidth={156}
          keyExtractor={(mix) => mix.id}
          renderItem={({ item }) => (
            <Pressable onPress={() => playTracks(item.tracks, 0)} style={({ pressed }) => [styles.mix, pressed && styles.pressed]}>
              <CoverArt
                title={item.tracks[0]?.title ?? item.title}
                artist={item.tracks[0]?.artist}
                album={item.tracks[0]?.album}
                isrc={item.tracks[0]?.isrc}
                color={item.tracks[0]?.color ?? Palette.accent}
                size={156}
                uri={item.tracks[0]?.artworkUrl}
              />
              <ThemedText type="smallBold">{item.title}</ThemedText>
            </Pressable>
          )}
        />
      </View>
      </LazySection>

      <LazySection minHeight={420}>
      <View style={styles.section}>
        <SectionHeader title="Nouveautés" />
        <ThemedText type="small" themeColor="textSecondary">
          Triées selon la date de sortie réelle, pas la date d’ajout au catalogue.
        </ThemedText>
        <TrackRail tracks={newestTracks(14)} onPlay={playTracks} />
        <MediaRail
          data={newestAlbums(12)}
          itemWidth={148}
          keyExtractor={(album) => `new-${album.id}`}
          renderItem={({ item }) => (
            <CoverTile
              title={item.title}
              subtitle={item.artist}
              artist={item.artist}
              album={item.title}
              color={item.color}
              uri={item.artworkUrl}
              size={148}
              onPress={() => openAlbum(item.id)}
            />
          )}
        />
      </View>
      </LazySection>

      <LazySection minHeight={260}>
      <View style={styles.section}>
        <SectionHeader title="Artistes à découvrir" />
        <MediaRail
          data={discoverArtists}
          itemWidth={168}
          keyExtractor={(artist) => artist.id}
          renderItem={({ item }) => {
            const sample = artistMainTracks(item.id)[0] ?? artistAllTracks(item.id)[0];
            return (
              <Pressable onPress={() => openArtist(item.id)} style={styles.artistCard}>
                <CoverArt
                  title={item.name}
                  artist={item.name}
                  album={sample?.album}
                  isrc={sample?.isrc}
                  color={sample?.color ?? Palette.accent}
                  size={168}
                  uri={item.picture ?? item.artworkUrl}
                />
                <ThemedText type="smallBold">{item.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {sample?.title ?? `${item.trackCount} titres`}
                </ThemedText>
              </Pressable>
            );
          }}
        />
      </View>
      </LazySection>

      <LazySection minHeight={240}>
      <View style={styles.section}>
        <SectionHeader title="Albums incontournables" />
        <MediaRail
          data={albumsByGenre('rap', 8).concat(albumsByGenre('pop', 4))}
          itemWidth={156}
          keyExtractor={(album) => `ess-${album.id}`}
          renderItem={({ item }) => (
            <CoverTile
              title={item.title}
              subtitle={item.artist}
              artist={item.artist}
              album={item.title}
              color={item.color}
              uri={item.artworkUrl}
              size={156}
              onPress={() => openAlbum(item.id)}
            />
          )}
        />
      </View>
      </LazySection>

      <LazySection minHeight={240}>
      <View style={styles.section}>
        <SectionHeader title="Tendances du catalogue" />
        <ThemedText type="small" themeColor="textSecondary">
          Classement public Deezer, pas des écoutes Onde.
        </ThemedText>
        <TrackRail tracks={trendingTracks(12)} onPlay={playTracks} />
      </View>
      </LazySection>

      <LazySection minHeight={420}>
      <View style={styles.section}>
        <SectionHeader title="Explorer par genre" />
        <View style={styles.genreGrid}>
          {DISCOVER_GENRES.map((genre) => {
            const sample = sampleTrackForGenre(genre);
            return (
              <Pressable
                key={genre}
                onPress={() => router.push({ pathname: '/search', params: { genre } })}
                style={({ pressed }) => [styles.genreCard, { backgroundColor: GENRE_COLORS[genre] }, pressed && styles.pressed]}>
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
                <ThemedText type="smallBold">{GENRE_LABELS[genre]}</ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>
      </LazySection>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 12,
  },
  mix: {
    width: 168,
    gap: 6,
  },
  artistCard: {
    width: 168,
    gap: 6,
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
  pressed: {
    opacity: 0.84,
  },
});
