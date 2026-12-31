import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius, Spacing } from '@/constants/theme';
import { useLibrary } from '@/context/library-context';
import { usePlayer } from '@/context/player-context';
import { useToast } from '@/context/toast-context';
import { catalogAsLibraryTrack } from '@/data/catalog';
import { openTrackAlbum, openTrackArtist } from '@/lib/navigation';
import { resolvePlayableTrack } from '@/lib/playlist-fetch';
import type { LibraryTrack, Track } from '@/types/music';

export function TrackActions({
  track,
  playlistId,
  onClose,
}: {
  track: Track | LibraryTrack;
  playlistId?: string;
  onClose: () => void;
}) {
  const { favoriteIds, toggleFavorite, playlists, createPlaylist, addTrackToPlaylist, removeTrackFromPlaylist, moveTrackToPlaylist } =
    useLibrary();
  const { appendQueue, playNext } = usePlayer();
  const { show } = useToast();
  const libraryTrack = 'color' in track ? catalogAsLibraryTrack(track) : track;
  const liked = favoriteIds.includes(track.id);
  const ondePlaylists = playlists.filter((playlist) => playlist.source === 'onde' && !playlist.id.startsWith('smart-'));
  const [picking, setPicking] = useState<'add' | 'move' | null>(null);

  async function resolve() {
    return resolvePlayableTrack(libraryTrack);
  }

  async function addToPlaylist(targetId?: string) {
    const target = targetId ?? ondePlaylists[0]?.id ?? (await createPlaylist({ name: 'Ma playlist' })).id;
    await addTrackToPlaylist(target, libraryTrack);
    show('Titre ajouté à la playlist');
    onClose();
  }

  return (
    <GlassSurface tone="dark" style={styles.sheet}>
      <ThemedText type="smallBold">{track.title}</ThemedText>
      <Pressable
        onPress={() => {
          toggleFavorite(track.id)
            .then(() => show(liked ? 'Retiré des favoris' : 'Ajouté aux favoris'))
            .catch(() => show('Impossible de mettre à jour les favoris'));
          onClose();
        }}
        style={styles.action}>
        <ThemedText>{liked ? 'Retirer des favoris' : 'Ajouter aux favoris'}</ThemedText>
      </Pressable>
      <Pressable onPress={() => setPicking('add')} style={styles.action}>
        <ThemedText>Ajouter à une playlist personnelle</ThemedText>
      </Pressable>
      <Pressable
        onPress={() => {
          resolve()
            .then((playable) => {
              if (!playable) throw new Error('Lecture impossible');
              playNext(playable, 'À suivre');
              show('Ajouté à la suite');
              onClose();
            })
            .catch(() => show('Impossible d’ajouter à la file'));
        }}
        style={styles.action}>
        <ThemedText>Lire ensuite</ThemedText>
      </Pressable>
      <Pressable
        onPress={() => {
          resolve()
            .then((playable) => {
              if (!playable) throw new Error('Lecture impossible');
              appendQueue([playable], 'File d’attente');
              show('Ajouté à la file');
              onClose();
            })
            .catch(() => show('Impossible d’ajouter à la file'));
        }}
        style={styles.action}>
        <ThemedText>Ajouter à la file</ThemedText>
      </Pressable>
      {playlistId ? (
        <>
          <Pressable
            onPress={() => {
              removeTrackFromPlaylist(playlistId, track.id)
                .then(() => show('Titre retiré de la playlist'))
                .catch(() => show('Retrait impossible'));
              onClose();
            }}
            style={styles.action}>
            <ThemedText>Retirer de la playlist</ThemedText>
          </Pressable>
          <Pressable onPress={() => setPicking('move')} style={styles.action}>
            <ThemedText>Déplacer vers une autre playlist</ThemedText>
          </Pressable>
        </>
      ) : null}
      <Pressable
        onPress={() => {
          onClose();
          openTrackArtist(track);
        }}
        style={styles.action}>
        <ThemedText>Voir l’artiste</ThemedText>
      </Pressable>
      {track.album ? (
        <Pressable
          onPress={() => {
            onClose();
            openTrackAlbum(track);
          }}
          style={styles.action}>
          <ThemedText>Voir l’album</ThemedText>
        </Pressable>
      ) : null}
      {picking ? (
        <View style={styles.picker}>
          {ondePlaylists.length === 0 ? (
            <Pressable onPress={() => addToPlaylist().catch(() => show('Création impossible'))} style={styles.action}>
              <ThemedText>Créer « Ma playlist »</ThemedText>
            </Pressable>
          ) : (
            ondePlaylists.map((playlist) => (
              <Pressable
                key={playlist.id}
                onPress={() => {
                  const action =
                    picking === 'move' && playlistId
                      ? moveTrackToPlaylist(playlistId, playlist.id, libraryTrack)
                      : addTrackToPlaylist(playlist.id, libraryTrack);
                  action
                    .then(() => show(picking === 'move' ? 'Titre déplacé' : 'Titre ajouté à la playlist'))
                    .catch(() => show('Action impossible'));
                  onClose();
                }}
                style={styles.action}>
                <ThemedText>{playlist.name}</ThemedText>
              </Pressable>
            ))
          )}
        </View>
      ) : null}
      <Pressable onPress={onClose} style={styles.action}>
        <ThemedText themeColor="textSecondary">Fermer</ThemedText>
      </Pressable>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: Palette.surfaceRaised,
    borderRadius: Radius.lg,
    padding: Spacing.three,
    gap: 4,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  action: {
    paddingVertical: 12,
  },
  picker: {
    borderTopWidth: 1,
    borderTopColor: Palette.line,
    marginTop: 4,
  },
});
