import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput } from 'react-native';

import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius } from '@/constants/theme';
import { useLibrary } from '@/context/library-context';
import { useToast } from '@/context/toast-context';

export default function CreatePlaylistScreen() {
  const { createPlaylist } = useLibrary();
  const { show } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <Screen>
      <ThemedText type="subtitle">Nouvelle playlist</ThemedText>
      <ThemedText themeColor="textSecondary">Donne un nom, une description, puis ajoute des titres depuis le catalogue.</ThemedText>
      <TextInput value={name} onChangeText={setName} placeholder="Nom de la playlist" placeholderTextColor={Palette.textMuted} style={styles.input} />
      <TextInput
        value={description}
        onChangeText={setDescription}
        placeholder="Description"
        placeholderTextColor={Palette.textMuted}
        style={[styles.input, styles.area]}
        multiline
      />
      <Pressable
        disabled={busy}
        onPress={() => {
          setBusy(true);
          createPlaylist({ name, description })
            .then((playlist) => {
              show('Playlist créée');
              router.replace({ pathname: '/playlist/[id]', params: { id: playlist.id } });
            })
            .catch(() => show('Création impossible'))
            .finally(() => setBusy(false));
        }}
        style={styles.primary}>
        <ThemedText type="smallBold">{busy ? 'Création…' : 'Créer'}</ThemedText>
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
  primary: {
    alignSelf: 'flex-start',
    backgroundColor: Palette.accent,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
});
