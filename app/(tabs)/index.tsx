import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CoverArt } from '@/components/cover-art';
import { CoverTile } from '@/components/cover-tile';
import { LazySection } from '@/components/lazy-section';
import { MediaRail } from '@/components/media-rail';
import { OndeMark } from '@/components/onde-mark';
import { PlaylistArt } from '@/components/playlist-art';
import { Screen } from '@/components/screen';
import { TrackRow } from '@/components/track-row';
import { ThemedText } from '@/components/themed-text';
import { FadeIn } from '@/components/ui/fade-in';
import { SectionHeader } from '@/components/ui/section-header';
import { Palette, Radius, Spacing } from '@/constants/theme';
import { useLibrary } from '@/context/library-context';
import { usePlayer } from '@/context/player-context';
import { useToast } from '@/context/toast-context';
import { CATALOG, getTrackById } from '@/data/catalog';
import { useCatalog } from '@/hooks/use-catalog';
import { albumsByGenre, popularArtists } from '@/lib/catalog-index';
import { newestTracks, tracksByGenre, trendingTracks } from '@/lib/catalog-query';
import { openAlbum, openArtist } from '@/lib/navigation';
import { playResolvedQueue } from '@/lib/play-tracks';
import { mixesFromCatalog, recommendTracks } from '@/lib/recommendations';
import { greetingForHour } from '@/lib/text';
import type { LibraryTrack, Playlist, Track } from '@/types/music';

function findTrack(playlists: Playlist[], id: string): Track | LibraryTrack | undefined {
  return getTrackById(id) ?? playlists.flatMap((playlist) => playlist.tracks).find((track) => track.id === id);
}

function TrackRail({
  tracks,
  onPlay,
}: {
  tracks: Track[];
  onPlay: (tracks: Track[], index: number) => void;
}) {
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

export default function HomeScreen() {
  const { show } = useToast();
  const { playlists, recentIds, recentPlaylistIds, favoriteIds, followedArtistIds, viewedAlbumIds } = useLibrary();
  const { playQueue, appendQueue } = usePlayer();
  const catalog = useCatalog();
  const recommendations = useMemo(
    () => (catalog.version >= 0 ? recommendTracks(playlists, recentIds, 12, { favoriteIds, followedArtistIds, viewedAlbumIds }) : []),
    [catalog.version, favoriteIds, followedArtistIds, playlists, recentIds, viewedAlbumIds],
  );
  const recentTracks = useMemo(
    () =>
      recentIds
        .map((id) => findTrack(playlists, id))
        .filter((track): track is Track | LibraryTrack => Boolean(track)),
    [playlists, recentIds],
  );
  const mixes = useMemo(() => (catalog.version >= 0 ? mixesFromCatalog() : []), [catalog.version]);
  const opened = useMemo(
    () =>
      recentPlaylistIds
        .map((id) => playlists.find((playlist) => playlist.id === id))
        .filter((playlist) => playlist !== undefined),
    [playlists, recentPlaylistIds],
  );
  const rapFr = useMemo(() => (catalog.version >= 0 ? tracksByGenre('rap-fr', 14) : []), [catalog.version]);
  const rapUs = useMemo(() => (catalog.version >= 0 ? tracksByGenre('rap-us', 14) : []), [catalog.version]);
  const trends = useMemo(() => (catalog.version >= 0 ? trendingTracks(14) : []), [catalog.version]);
  const news = useMemo(() => (catalog.version >= 0 ? newestTracks(14) : []), [catalog.version]);
  const albums = useMemo(() => (catalog.version >= 0 ? albumsByGenre('rap', 14) : []), [catalog.version]);
  const artists = useMemo(() => (catalog.version >= 0 ? popularArtists(14) : []), [catalog.version]);
  const featured = rapFr[0] ?? recommendations[0] ?? CATALOG[0];

  function playTracks(tracks: (Track | LibraryTrack)[], startIndex = 0) {
    playResolvedQueue(tracks, startIndex, playQueue, appendQueue).catch((error: unknown) => {
      show(error instanceof Error ? error.message : 'Lecture impossible.');
    });
  }

  return (
    <Screen>
      <FadeIn>
        <View style={styles.header}>
          <OndeMark />
          <ThemedText type="title">{greetingForHour(new Date().getHours())}</ThemedText>
          <ThemedText themeColor="textSecondary">
            {playlists.length > 0
              ? 'Tes recommandations suivent les playlists importées.'
              : 'Le rap ouvre le catalogue, avec les pochettes officielles.'}
          </ThemedText>
        </View>
      </FadeIn>

      {featured ? (
        <FadeIn delay={40}>
          <Pressable
            onPress={() => playTracks(rapFr.length ? rapFr : recommendations, 0)}
            style={({ pressed }) => [styles.hero, pressed && styles.pressed]}>
            <CoverArt
              title={featured.title}
              artist={featured.artist}
              album={featured.album}
              isrc={featured.isrc}
              color={featured.color}
              size={96}
              uri={featured.artworkUrl}
              priority="high"
            />
            <View style={styles.heroMeta}>
              <ThemedText type="smallBold" style={styles.heroKicker}>
                Rap français
              </ThemedText>
              <ThemedText type="subtitle" numberOfLines={2}>
                {featured.title}
              </ThemedText>
              <ThemedText>
                {featured.artist} · {featured.album}
              </ThemedText>
            </View>
          </Pressable>
        </FadeIn>
      ) : null}

      {playlists.length === 0 ? (
        <Pressable onPress={() => router.push('/import')} style={({ pressed }) => [styles.importCard, pressed && styles.pressed]}>
          <ThemedText type="smallBold">Importer une playlist</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Spotify, Apple Music, YouTube Music, SoundCloud, Deezer
          </ThemedText>
        </Pressable>
      ) : null}

      {rapFr.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title="Rap français" action={`${rapFr.length}`} />
          <TrackRail tracks={rapFr} onPlay={playTracks} />
        </View>
      ) : null}

      {rapUs.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title="Rap US" />
          <TrackRail tracks={rapUs} onPlay={playTracks} />
        </View>
      ) : null}

      {trends.length > 0 ? (
        <LazySection minHeight={240}>
        <View style={styles.section}>
          <SectionHeader title="Tendances" />
          <ThemedText type="small" themeColor="textSecondary">
            Classement public Deezer, pas des écoutes Onde.
          </ThemedText>
          <TrackRail tracks={trends} onPlay={playTracks} />
        </View>
        </LazySection>
      ) : null}

      {news.length > 0 ? (
        <LazySection minHeight={240}>
        <View style={styles.section}>
          <SectionHeader title="Nouveautés" />
          <TrackRail tracks={news} onPlay={playTracks} />
        </View>
        </LazySection>
      ) : null}

      <LazySection minHeight={240}>
      <View style={styles.section}>
        <SectionHeader title="Recommandé" />
        <TrackRail tracks={recommendations} onPlay={playTracks} />
      </View>
      </LazySection>

      {recentTracks.length > 0 ? (
        <LazySection minHeight={200}>
        <View style={styles.section}>
          <SectionHeader title="Écoutés récemment" />
          {recentTracks.slice(0, 5).map((track) => (
            <TrackRow
              key={track.id}
              track={track}
              onPress={() => playTracks(recentTracks, recentTracks.findIndex((item) => item.id === track.id))}
            />
          ))}
        </View>
        </LazySection>
      ) : null}

      {opened.length > 0 ? (
        <LazySection minHeight={200}>
        <View style={styles.section}>
          <SectionHeader title="Playlists récentes" />
          <MediaRail
            data={opened}
            itemWidth={132}
            keyExtractor={(playlist) => playlist.id}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => router.push(`/playlist/${item.id}`)}
                style={({ pressed }) => [styles.playlistTile, pressed && styles.pressed]}>
                <PlaylistArt playlist={item} size={132} />
                <ThemedText type="smallBold" numberOfLines={1}>
                  {item.name}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {item.tracks.length} titres
                </ThemedText>
              </Pressable>
            )}
          />
        </View>
        </LazySection>
      ) : null}

      {albums.length > 0 ? (
        <LazySection minHeight={240}>
        <View style={styles.section}>
          <SectionHeader title="Albums incontournables" />
          <MediaRail
            data={albums}
            itemWidth={156}
            keyExtractor={(album) => album.id}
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
      ) : null}

      {artists.length > 0 ? (
        <LazySection minHeight={220}>
        <View style={styles.section}>
          <SectionHeader title="Artistes populaires" />
          <MediaRail
            data={artists}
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
        </View>
        </LazySection>
      ) : null}

      {mixes.length > 0 ? (
        <LazySection minHeight={240}>
        <View style={styles.section}>
          <SectionHeader title="Playlists thématiques" />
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
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 8,
  },
  hero: {
    minHeight: 168,
    borderRadius: Radius.xl,
    padding: Spacing.four,
    backgroundColor: Palette.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  heroMeta: {
    flex: 1,
    gap: 6,
  },
  heroKicker: {
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: Palette.accentSoft,
  },
  importCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: Spacing.three,
    gap: 4,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  section: {
    gap: 12,
  },
  playlistTile: {
    width: 132,
    gap: 6,
  },
  mix: {
    width: 168,
    gap: 6,
  },
  pressed: {
    opacity: 0.84,
  },
});
