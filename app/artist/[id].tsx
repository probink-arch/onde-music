import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CoverArt } from '@/components/cover-art';
import { CoverTile } from '@/components/cover-tile';
import { MediaRail } from '@/components/media-rail';
import { MiniPlayer } from '@/components/mini-player';
import { TrackActions } from '@/components/track-actions';
import { TrackRow } from '@/components/track-row';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { BottomTabInset, MiniPlayerHeight, Palette, Radius, Spacing } from '@/constants/theme';
import { useLibrary } from '@/context/library-context';
import { usePlayer } from '@/context/player-context';
import { useToast } from '@/context/toast-context';
import { loadFullCatalog } from '@/data/catalog-runtime';
import { useCatalog } from '@/hooks/use-catalog';
import { sizedArtworkUrl } from '@/lib/artwork-size';
import {
  artistAlbums,
  artistAllTracks,
  artistCollaborations,
  artistMainTracks,
  artistSingles,
  genreLabelsForArtist,
  getArtistById,
  similarArtists,
} from '@/lib/catalog-index';
import { goBack, openAlbum, openArtist } from '@/lib/navigation';
import { playResolvedQueue } from '@/lib/play-tracks';
import { recommendTracks } from '@/lib/recommendations';
import type { Track } from '@/types/music';

function shuffleTracks(tracks: Track[]) {
  const next = [...tracks];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [next[index], next[swap]] = [next[swap], next[index]];
  }
  return next;
}

type ArtistRow =
  | { key: string; kind: 'popular-head' }
  | { key: string; kind: 'popular-track'; track: Track; index: number }
  | { key: string; kind: 'albums' }
  | { key: string; kind: 'singles' }
  | { key: string; kind: 'collab-head' }
  | { key: string; kind: 'collab-track'; track: Track; index: number }
  | { key: string; kind: 'similar' }
  | { key: string; kind: 'related' };

export default function ArtistScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = (Array.isArray(params.id) ? params.id[0] : params.id) ?? '';
  const catalog = useCatalog();
  const artist = catalog.version >= 0 ? getArtistById(id) : undefined;
  const insets = useSafeAreaInsets();
  const { show } = useToast();
  const [catalogError, setCatalogError] = useState<string | null>(null);
  useEffect(() => {
    loadFullCatalog().catch((error: unknown) => {
      setCatalogError(error instanceof Error ? error.message : 'Catalogue indisponible.');
    });
  }, []);
  const { current, playQueue, appendQueue } = usePlayer();
  const { playlists, recentIds, favoriteIds, followedArtistIds, viewedAlbumIds, toggleFollowArtist } = useLibrary();
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);
  const followed = artist ? followedArtistIds.includes(artist.id) : false;
  const playable = useMemo(() => {
    if (!artist || catalog.version < 0) return [];
    return artistMainTracks(artist.id).length ? artistMainTracks(artist.id) : artistAllTracks(artist.id);
  }, [artist, catalog.version]);
  const popular = useMemo(() => playable.slice(0, 8), [playable]);
  const albums = useMemo(() => (artist && catalog.version >= 0 ? artistAlbums(artist.id) : []), [artist, catalog.version]);
  const singles = useMemo(() => (artist && catalog.version >= 0 ? artistSingles(artist.id) : []), [artist, catalog.version]);
  const collabs = useMemo(() => (artist && catalog.version >= 0 ? artistCollaborations(artist.id).slice(0, 8) : []), [artist, catalog.version]);
  const similar = useMemo(() => (artist && catalog.version >= 0 ? similarArtists(artist.id, 10) : []), [artist, catalog.version]);
  const related = useMemo(
    () =>
      artist && catalog.version >= 0
        ? recommendTracks(playlists, recentIds, 10, { favoriteIds, followedArtistIds, viewedAlbumIds }).filter(
            (track) => track.artist !== artist.name,
          )
        : [],
    [artist, catalog.version, favoriteIds, followedArtistIds, playlists, recentIds, viewedAlbumIds],
  );
  const rows = useMemo<ArtistRow[]>(() => {
    const next: ArtistRow[] = [];
    if (popular.length > 0) {
      next.push({ key: 'popular-head', kind: 'popular-head' });
      popular.forEach((track, index) => next.push({ key: `popular-${track.id}`, kind: 'popular-track', track, index }));
    }
    if (albums.length > 0) next.push({ key: 'albums', kind: 'albums' });
    if (singles.length > 0) next.push({ key: 'singles', kind: 'singles' });
    if (collabs.length > 0) {
      next.push({ key: 'collab-head', kind: 'collab-head' });
      collabs.forEach((track, index) => next.push({ key: `collab-${track.id}`, kind: 'collab-track', track, index }));
    }
    if (similar.length > 0) next.push({ key: 'similar', kind: 'similar' });
    if (related.length > 0) next.push({ key: 'related', kind: 'related' });
    return next;
  }, [albums.length, collabs, popular, related.length, similar.length, singles.length]);

  function playTracks(tracks: Track[], startIndex = 0) {
    playResolvedQueue(tracks, startIndex, playQueue, appendQueue).catch((error: unknown) => {
      show(error instanceof Error ? error.message : 'Lecture impossible.');
    });
  }

  if (!artist && !catalog.fullReady && !catalogError) {
    return (
      <View style={[styles.missing, { paddingTop: insets.top + 24 }]}>
        <ThemedText themeColor="textSecondary">Chargement de l’artiste…</ThemedText>
      </View>
    );
  }

  if (!artist) {
    return (
      <View style={[styles.missing, { paddingTop: insets.top + 24 }]}>
        <ThemedText>
          {catalogError ? `Catalogue indisponible. ${catalogError}` : 'Artiste introuvable dans le catalogue Onde.'}
        </ThemedText>
        <Pressable onPress={() => goBack()}>
          <ThemedText type="linkPrimary">Retour</ThemedText>
        </Pressable>
      </View>
    );
  }

  const visual = artist.picture ?? artist.artworkUrl;
  const dock = current ? MiniPlayerHeight + Spacing.three : 0;

  return (
    <View style={styles.fill}>
      <FlatList
        data={rows}
        keyExtractor={(item) => item.key}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + BottomTabInset + Spacing.four + dock }}
        ListHeaderComponent={
          <View>
            <View style={styles.banner}>
              {visual ? (
                <Image
                  source={{ uri: sizedArtworkUrl(visual, 400) }}
                  style={styles.bannerImage}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  priority="high"
                  loading="eager"
                />
              ) : (
                <CoverArt title={artist.name} color={Palette.accent} size={280} uri={artist.artworkUrl} priority="high" />
              )}
              <View style={styles.bannerFade} />
              <Pressable onPress={() => goBack()} style={[styles.back, { top: insets.top + 8 }]} accessibilityLabel="Retour">
                <Icon name="back" size={24} />
              </Pressable>
            </View>

            <View style={styles.headerBody}>
              <ThemedText type="title">{artist.name}</ThemedText>
              <ThemedText themeColor="textSecondary">
                {genreLabelsForArtist(artist).join(' · ') || 'Genre non renseigné'} · {artist.trackCount} titres dans Onde
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Aucune biographie vérifiée n’est disponible pour cet artiste.
              </ThemedText>

              <View style={styles.actions}>
                <Pressable onPress={() => playTracks(playable, 0)} style={styles.primary}>
                  <ThemedText type="smallBold">Lecture</ThemedText>
                </Pressable>
                <Pressable onPress={() => playTracks(shuffleTracks(playable), 0)} style={styles.secondary}>
                  <ThemedText type="smallBold">Aléatoire</ThemedText>
                </Pressable>
                <Pressable onPress={() => toggleFollowArtist(artist.id).catch(() => undefined)} style={styles.secondary}>
                  <ThemedText type="smallBold">{followed ? 'Suivi' : 'Suivre'}</ThemedText>
                </Pressable>
              </View>
            </View>
          </View>
        }
        renderItem={({ item }) => {
          if (item.kind === 'popular-head') {
            return (
              <View style={[styles.body, styles.section]}>
                <ThemedText type="section">Morceaux populaires</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Ordre selon le classement public Deezer, pas des écoutes Onde.
                </ThemedText>
              </View>
            );
          }
          if (item.kind === 'popular-track') {
            return (
              <View style={styles.body}>
                <TrackRow
                  track={item.track}
                  index={item.index + 1}
                  showDuration
                  onPress={() => playTracks(popular, item.index)}
                  onMore={() => setMenuTrack(item.track)}
                />
              </View>
            );
          }
          if (item.kind === 'albums') {
            return (
              <View style={[styles.body, styles.section]}>
                <ThemedText type="section">Albums</ThemedText>
                <MediaRail
                  data={albums}
                  itemWidth={148}
                  keyExtractor={(album) => album.id}
                  renderItem={({ item: album }) => (
                    <CoverTile
                      title={album.title}
                      subtitle={album.year ?? album.artist}
                      artist={album.artist}
                      album={album.title}
                      color={album.color}
                      uri={album.artworkUrl}
                      size={148}
                      onPress={() => openAlbum(album.id)}
                    />
                  )}
                />
              </View>
            );
          }
          if (item.kind === 'singles') {
            return (
              <View style={[styles.body, styles.section]}>
                <ThemedText type="section">Singles</ThemedText>
                <MediaRail
                  data={singles}
                  itemWidth={132}
                  keyExtractor={(album) => album.id}
                  renderItem={({ item: album }) => (
                    <CoverTile
                      title={album.title}
                      subtitle={album.year ?? 'Single'}
                      artist={album.artist}
                      album={album.title}
                      color={album.color}
                      uri={album.artworkUrl}
                      size={132}
                      onPress={() => openAlbum(album.id)}
                    />
                  )}
                />
              </View>
            );
          }
          if (item.kind === 'collab-head') {
            return (
              <View style={[styles.body, styles.section]}>
                <ThemedText type="section">Collaborations</ThemedText>
              </View>
            );
          }
          if (item.kind === 'collab-track') {
            return (
              <View style={styles.body}>
                <TrackRow
                  track={item.track}
                  onPress={() => playTracks(collabs, item.index)}
                  onMore={() => setMenuTrack(item.track)}
                />
              </View>
            );
          }
          if (item.kind === 'similar') {
            return (
              <View style={[styles.body, styles.section]}>
                <ThemedText type="section">Artistes similaires</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Sélection éditoriale selon les genres et collaborations du catalogue.
                </ThemedText>
                <MediaRail
                  data={similar}
                  itemWidth={124}
                  keyExtractor={(entry) => entry.id}
                  renderItem={({ item: entry }) => (
                    <CoverTile
                      title={entry.name}
                      subtitle={`${entry.trackCount} titres`}
                      artist={entry.name}
                      color={Palette.accent}
                      uri={entry.picture ?? entry.artworkUrl}
                      size={124}
                      onPress={() => openArtist(entry.id)}
                    />
                  )}
                />
              </View>
            );
          }
          return (
            <View style={[styles.body, styles.section]}>
              <ThemedText type="section">Recommandations associées</ThemedText>
              <MediaRail
                data={related}
                itemWidth={140}
                keyExtractor={(track) => track.id}
                renderItem={({ item: track, index }) => (
                  <CoverTile
                    title={track.title}
                    subtitle={track.artist}
                    artist={track.artist}
                    album={track.album}
                    isrc={track.isrc}
                    color={track.color}
                    uri={track.artworkUrl}
                    size={140}
                    onPress={() => playTracks(related, index)}
                  />
                )}
              />
            </View>
          );
        }}
        ListFooterComponent={menuTrack ? <TrackActions track={menuTrack} onClose={() => setMenuTrack(null)} /> : undefined}
      />
      <MiniPlayer />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  missing: {
    flex: 1,
    backgroundColor: Palette.bg,
    paddingHorizontal: 20,
    gap: 12,
  },
  banner: {
    height: 320,
    backgroundColor: Palette.surface,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  bannerFade: {
    ...StyleSheet.absoluteFill,
    backgroundImage: 'linear-gradient(180deg, rgba(7,7,11,0.08) 0%, rgba(7,7,11,0.55) 62%, #07070B 100%)',
  },
  back: {
    position: 'absolute',
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7,7,11,0.45)',
  },
  body: {
    paddingHorizontal: 20,
    gap: 12,
  },
  headerBody: {
    paddingHorizontal: 20,
    gap: 12,
    marginTop: -36,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  primary: {
    backgroundColor: Palette.accent,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  secondary: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  section: {
    gap: 10,
    marginTop: 12,
  },
});
