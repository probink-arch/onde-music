import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { CoverArt } from '@/components/cover-art';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius } from '@/constants/theme';
import { useLibrary } from '@/context/library-context';
import { useToast } from '@/context/toast-context';
import { goBack } from '@/lib/navigation';

export default function EditPlaylistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const playlistId = Array.isArray(id) ? id[0] : id;
  const { ready, playlists, updatePlaylist } = useLibrary();
  const { show } = useToast();
  const playlist = playlists.find((item) => item.id === playlistId);
  const [name, setName] = useState(playlist?.name ?? '');
  const [description, setDescription] = useState(playlist?.description ?? '');
  const [coverUrl, setCoverUrl] = useState(playlist?.coverUrl ?? '');
  const [hydratedId, setHydratedId] = useState<string | null>(playlist?.id ?? null);

  if (playlist && hydratedId !== playlist.id) {
    setHydratedId(playlist.id);
    setName(playlist.name);
    setDescription(playlist.description ?? '');
    setCoverUrl(playlist.coverUrl ?? '');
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

  const covers = playlist.tracks.map((track) => track.artworkUrl).filter((url): url is string => Boolean(url));

  return (
    <Screen>
      <ThemedText type="subtitle">Modifier la playlist</ThemedText>
      <TextInput value={name} onChangeText={setName} placeholder="Nom" placeholderTextColor={Palette.textMuted} style={styles.input} />
      <TextInput
        value={description}
        onChangeText={setDescription}
        placeholder="Description"
        placeholderTextColor={Palette.textMuted}
        style={[styles.input, styles.area]}
        multiline
      />
      <ThemedText type="smallBold">Pochette</ThemedText>
      <View style={styles.covers}>
        {covers.slice(0, 8).map((url) => (
          <Pressable key={url} onPress={() => setCoverUrl(url)}>
            <CoverArt title={playlist.name} color={Palette.accent} size={72} uri={url} />
          </Pressable>
        ))}
      </View>
      <Pressable
        onPress={() => {
          updatePlaylist(playlist.id, { name, description, coverUrl: coverUrl || undefined })
            .then(() => {
              show('Playlist mise à jour');
              goBack('/library');
            })
            .catch(() => show('Enregistrement impossible'));
        }}
        style={styles.primary}>
        <ThemedText type="smallBold">Enregistrer</ThemedText>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: Palette.surface,
    color: Palette.text,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  area: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  covers: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  primary: {
    alignSelf: 'flex-start',
    backgroundColor: Palette.accent,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
});
