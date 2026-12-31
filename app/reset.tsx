import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AuthField } from '@/components/auth-fields';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';

export default function ResetScreen() {
  const { resetPassword } = useAuth();
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  return (
    <Screen>
      <ThemedText type="subtitle">Nouveau mot de passe</ThemedText>
      <AuthField label="Jeton" value={token} onChangeText={setToken} placeholder="Jeton reçu" />
      <AuthField label="Nouveau mot de passe" value={password} onChangeText={setPassword} placeholder="8 caractères minimum" secure />
      {error ? <ThemedText style={{ color: Palette.danger }}>{error}</ThemedText> : null}
      <Pressable
        onPress={() => {
          resetPassword(token, password)
            .then(() => router.replace('/login'))
            .catch((caught) => setError(caught instanceof Error ? caught.message : 'Réinitialisation impossible.'));
        }}
        style={styles.primary}>
        <ThemedText type="smallBold">Enregistrer</ThemedText>
      </Pressable>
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
