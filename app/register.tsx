import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AuthField } from '@/components/auth-fields';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';

export default function RegisterScreen() {
  const { register, cloudReady } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <Screen>
      <ThemedText type="subtitle">Inscription</ThemedText>
      <ThemedText themeColor="textSecondary">Crée un compte Onde pour retrouver ta bibliothèque sur tes autres appareils.</ThemedText>
      <AuthField label="Nom d’utilisateur" value={username} onChangeText={setUsername} placeholder="Ton nom" />
      <AuthField label="E-mail" value={email} onChangeText={setEmail} placeholder="toi@exemple.com" />
      <AuthField label="Mot de passe" value={password} onChangeText={setPassword} placeholder="8 caractères minimum" secure />
      {error ? <ThemedText style={{ color: Palette.danger }}>{error}</ThemedText> : null}
      <Pressable
        disabled={busy || !cloudReady}
        onPress={() => {
          setBusy(true);
          setError(null);
          register(email, password, username)
            .then(() => router.replace('/library'))
            .catch((caught) => setError(caught instanceof Error ? caught.message : 'Inscription impossible.'))
            .finally(() => setBusy(false));
        }}
        style={styles.primary}>
        <ThemedText type="smallBold">{busy ? 'Création…' : 'Créer mon compte'}</ThemedText>
      </Pressable>
      <Link href="/login">
        <ThemedText type="linkPrimary">J’ai déjà un compte</ThemedText>
      </Link>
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
