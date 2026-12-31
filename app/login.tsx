import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AuthField } from '@/components/auth-fields';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';

export default function LoginScreen() {
  const { login, cloudReady } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <Screen>
      <ThemedText type="subtitle">Connexion</ThemedText>
      <ThemedText themeColor="textSecondary">
        Connecte-toi pour synchroniser playlists, favoris, albums et artistes suivis. Sans compte, Onde reste en mode local.
      </ThemedText>
      {!cloudReady ? <ThemedText themeColor="textSecondary">Le cloud n’est pas configuré sur cet appareil.</ThemedText> : null}
      <AuthField label="E-mail" value={email} onChangeText={setEmail} placeholder="toi@exemple.com" />
      <AuthField label="Mot de passe" value={password} onChangeText={setPassword} placeholder="8 caractères minimum" secure />
      {error ? <ThemedText style={{ color: Palette.danger }}>{error}</ThemedText> : null}
      <Pressable
        disabled={busy || !cloudReady}
        onPress={() => {
          setBusy(true);
          setError(null);
          login(email, password)
            .then(() => router.replace('/library'))
            .catch((caught) => setError(caught instanceof Error ? caught.message : 'Connexion impossible.'))
            .finally(() => setBusy(false));
        }}
        style={styles.primary}>
        <ThemedText type="smallBold">{busy ? 'Connexion…' : 'Se connecter'}</ThemedText>
      </Pressable>
      <Link href="/register">
        <ThemedText type="linkPrimary">Créer un compte</ThemedText>
      </Link>
      <Link href="/forgot">
        <ThemedText type="linkPrimary">Mot de passe oublié</ThemedText>
      </Link>
      <ThemedText type="small" themeColor="textSecondary">
        Google et Apple seront disponibles lorsque les identifiants OAuth seront configurés.
      </ThemedText>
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
