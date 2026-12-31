import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CoverArt } from '@/components/cover-art';
import { MiniPlayer } from '@/components/mini-player';
import { PlayerBackdrop } from '@/components/player-backdrop';
import { TrackActions } from '@/components/track-actions';
import { TrackRow } from '@/components/track-row';
import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { BottomTabInset, MiniPlayerHeight, Palette, Radius, Spacing } from '@/constants/theme';
import { useLibrary } from '@/context/library-context';
import { usePlayer } from '@/context/player-context';
import { useToast } from '@/context/toast-context';
import { artistIdFromName, getAlbumById } from '@/lib/catalog-index';
import { loadFullCatalog } from '@/data/catalog-runtime';
import { useCatalog } from '@/hooks/use-catalog';
import { loadAlbumMeta, type AlbumMeta } from '@/lib/album-meta';
import { goBack, openArtist } from '@/lib/navigation';
import { defaultPalette } from '@/lib/palette';
import { playResolvedQueue } from '@/lib/play-tracks';
import { formatTime } from '@/lib/text';
import type { Track } from '@/types/music';

function shuffleTracks(tracks: Track[]) {
  const next = [...tracks];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [next[index], next[swap]] = [next[swap], next[index]];
  }
  return next;
}

function releaseLabel(type: AlbumMeta['recordType'], trackCount: number) {
  if (type === 'album') return 'Album';
  if (type === 'ep') return 'EP';
  if (type === 'single') return 'Single';
  if (trackCount <= 1) return 'Single';
  return 'Parution';
}

export default function AlbumScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = (Array.isArray(params.id) ? params.id[0] : params.id) ?? '';
  const catalog = useCatalog();
  const catalogAlbum = catalog.version >= 0 ? getAlbumById(id) : undefined;
  const insets = useSafeAreaInsets();
  const [catalogError, setCatalogError] = useState<string | null>(null);
  useEffect(() => {
    loadFullCatalog().catch((error: unknown) => {
      setCatalogError(error instanceof Error ? error.message : 'Catalogue indisponible.');
    });
  }, []);
  const { show } = useToast();
  const { current, playQueue, appendQueue } = usePlayer();
  const { savedAlbumIds, toggleSavedAlbum, rememberAlbumView } = useLibrary();
  const [album, setAlbum] = useState<AlbumMeta | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);
  const saved = savedAlbumIds.includes(id);
  const loading = loadedId !== id;

  useEffect(() => {
    let mounted = true;
    loadAlbumMeta(id)
      .then((meta) => {
        if (!mounted) return;
        setAlbum(meta);
        setLoadedId(id);
      })
      .catch(() => {
        if (!mounted) return;
        setAlbum(null);
        setLoadedId(id);
      });
    rememberAlbumView(id).catch(() => undefined);
    return () => {
      mounted = false;
    };
    // rememberAlbumView changes with library state; the album id is the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function playTracks(tracks: Track[], startIndex = 0) {
    playResolvedQueue(tracks, startIndex, playQueue, appendQueue).catch((error: unknown) => {
      show(error instanceof Error ? error.message : 'Lecture impossible.');
    });
  }

  const meta = loadedId === id ? album : null;
  const tracks = meta?.tracks ?? catalogAlbum?.tracks ?? [];
  const title = meta?.title ?? catalogAlbum?.title;
  const artist = meta?.artist ?? catalogAlbum?.artist;
  const artworkUrl = meta?.artworkUrl ?? catalogAlbum?.artworkUrl;
  const color = catalogAlbum?.color ?? '#7C5CFF';
  const duration = meta?.duration ?? catalogAlbum?.duration ?? 0;
  const year = (meta?.releaseDate ?? catalogAlbum?.releaseDate)?.slice(0, 4);
  const dock = current ? MiniPlayerHeight + Spacing.three : 0;

  if (!catalog.fullReady && !title && !catalogError) {
    return (
      <View style={[styles.missing, { paddingTop: insets.top + 24 }]}>
        <ThemedText themeColor="textSecondary">Chargement de l’album…</ThemedText>
      </View>
    );
  }

  if (!loading && !title) {
    return (
      <View style={[styles.missing, { paddingTop: insets.top + 24 }]}>
        <ThemedText>
          {catalogError ? `Catalogue indisponible. ${catalogError}` : 'Album introuvable dans le catalogue Onde.'}
        </ThemedText>
        <Pressable onPress={() => goBack('/library')}>
          <ThemedText type="linkPrimary">Retour</ThemedText>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      <PlayerBackdrop artworkUrl={artworkUrl} palette={defaultPalette(color)} identity={id} />
      <FlatList
        data={tracks}
        keyExtractor={(track, index) => `${track.id}-${index}`}
        initialNumToRender={12}
        maxToRenderPerBatch={8}
        windowSize={7}
        removeClippedSubviews
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + BottomTabInset + Spacing.four + dock,
          paddingHorizontal: 20,
          gap: 16,
        }}
        ListHeaderComponent={
          <View style={{ gap: 16 }}>
            <Pressable onPress={() => goBack('/library')} style={styles.back} accessibilityLabel="Retour">
              <Icon name="back" size={24} />
            </Pressable>

            <View style={styles.hero}>
              <CoverArt title={title ?? 'Album'} artist={artist} album={title} color={color} size={220} radius={Radius.xl} uri={artworkUrl} />
              <ThemedText type="subtitle">{title ?? 'Chargement de l’album…'}</ThemedText>
              {artist ? (
                <Pressable onPress={() => openArtist(artistIdFromName(artist))}>
                  <ThemedText type="linkPrimary">{artist}</ThemedText>
                </Pressable>
              ) : null}
              <ThemedText themeColor="textSecondary">
                {[releaseLabel(meta?.recordType ?? 'unknown', tracks.length), year, `${tracks.length} titres`, duration ? formatTime(duration) : null]
                  .filter(Boolean)
                  .join(' · ')}
              </ThemedText>
              {loading ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Chargement de l’ordre officiel des pistes…
                </ThemedText>
              ) : meta?.source === 'catalog' ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Métadonnées d’album incomplètes : seuls les titres présents dans Onde sont affichés.
                </ThemedText>
              ) : null}
            </View>

            <View style={styles.actions}>
              <Pressable onPress={() => playTracks(tracks, 0)} style={styles.primary} disabled={tracks.length === 0}>
                <ThemedText type="smallBold">Lecture</ThemedText>
              </Pressable>
              <Pressable onPress={() => playTracks(shuffleTracks(tracks), 0)} style={styles.secondary} disabled={tracks.length === 0}>
                <ThemedText type="smallBold">Aléatoire</ThemedText>
              </Pressable>
              <Pressable onPress={() => toggleSavedAlbum(id).catch(() => undefined)} style={styles.secondary}>
                <ThemedText type="smallBold">{saved ? 'Dans la bibliothèque' : 'Ajouter à la bibliothèque'}</ThemedText>
              </Pressable>
            </View>
          </View>
        }
        renderItem={({ item: track, index }) => (
          <TrackRow
            track={track}
            index={index + 1}
            subtitle={`${track.artist}${track.featuredArtists?.length ? ` · ${track.featuredArtists.join(', ')}` : ''}`}
            showDuration
            onPress={() => playTracks(tracks, index)}
            onMore={() => setMenuTrack(track)}
          />
        )}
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
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7,7,11,0.45)',
  },
  hero: {
    alignItems: 'center',
    gap: 8,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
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
});
