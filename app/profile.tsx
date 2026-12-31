import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { CoverArt } from '@/components/cover-art';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useLibrary } from '@/context/library-context';

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const { playlists, favoriteIds, followedArtistIds, syncState } = useLibrary();

  if (!user) {
    return (
      <Screen>
        <ThemedText>Connecte-toi pour voir ton profil.</ThemedText>
        <Pressable onPress={() => router.push('/login')}>
          <ThemedText type="linkPrimary">Connexion</ThemedText>
        </Pressable>
      </Screen>
    );
  }

  const personal = playlists.filter((playlist) => playlist.source === 'onde');

  return (
    <Screen>
      <View style={styles.hero}>
        <CoverArt title={user.username} color={Palette.accent} size={112} uri={user.avatarUrl} />
        <ThemedText type="subtitle">{user.username}</ThemedText>
        <ThemedText themeColor="textSecondary">{user.email}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Compte créé le {user.createdAt.slice(0, 10)} · {syncState}
        </ThemedText>
      </View>
      <View style={styles.stats}>
        <Stat label="Playlists" value={personal.length} />
        <Stat label="Favoris" value={favoriteIds.length} />
        <Stat label="Artistes" value={followedArtistIds.length} />
      </View>
      <Pressable onPress={() => router.push('/account')} style={styles.row}>
        <ThemedText>Paramètres du compte</ThemedText>
      </Pressable>
      <Pressable onPress={() => router.push('/sync')} style={styles.row}>
        <ThemedText>Synchronisation</ThemedText>
      </Pressable>
      <Pressable
        onPress={() => {
          logout().then(() => router.replace('/library'));
        }}
        style={styles.row}>
        <ThemedText>Déconnexion</ThemedText>
      </Pressable>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <ThemedText type="section">{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: 8,
  },
  stats: {
    flexDirection: 'row',
    gap: 10,
  },
  stat: {
    flex: 1,
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 4,
  },
  row: {
    backgroundColor: Palette.surfaceRaised,
    borderRadius: Radius.md,
    padding: 14,
  },
});
