import { Pressable, StyleSheet } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useLibrary } from '@/context/library-context';

export default function SyncScreen() {
  const { user } = useAuth();
  const { syncState, syncError, syncNow, mergeNeeded, resolveMerge } = useLibrary();

  return (
    <Screen>
      <ThemedText type="subtitle">Synchronisation</ThemedText>
      <ThemedText themeColor="textSecondary">
        {user
          ? 'Les playlists, favoris, albums, artistes suivis, l’historique et les préférences sont associés à ton compte.'
          : 'Mode local : aucune donnée personnelle n’est envoyée au cloud.'}
      </ThemedText>
      <ThemedText>État : {syncState}</ThemedText>
      {syncError ? <ThemedText style={{ color: Palette.danger }}>{syncError}</ThemedText> : null}
      <Pressable onPress={() => syncNow().catch(() => undefined)} style={styles.primary}>
        <ThemedText type="smallBold">Synchroniser maintenant</ThemedText>
      </Pressable>
      <ThemedText type="small" themeColor="textSecondary">
        Hors connexion, Onde continue d’utiliser la bibliothèque locale. Les modifications sont mises en file puis renvoyées au retour du réseau.
      </ThemedText>
      {mergeNeeded ? (
        <ConfirmDialog
          title="Fusionner la bibliothèque locale ?"
          detail="Un compte et une bibliothèque locale existent déjà. Choisis Fusionner pour conserver les deux, sans supprimer tes anciennes playlists."
          confirmLabel="Fusionner"
          cancelLabel="Garder le local"
          onCancel={() => resolveMerge('keep-local').catch(() => undefined)}
          onConfirm={() => resolveMerge('merge').catch(() => undefined)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  primary: {
    alignSelf: 'flex-start',
    backgroundColor: Palette.accent,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
});
