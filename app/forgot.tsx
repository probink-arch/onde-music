import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AuthField } from '@/components/auth-fields';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';

export default function ForgotScreen() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);

  return (
    <Screen>
      <ThemedText type="subtitle">Mot de passe oublié</ThemedText>
      <ThemedText themeColor="textSecondary">
        Indique ton e-mail. L’envoi réel d’un message nécessite une configuration e-mail côté serveur.
      </ThemedText>
      <AuthField label="E-mail" value={email} onChangeText={setEmail} placeholder="toi@exemple.com" />
      <Pressable
        onPress={() => {
          forgotPassword(email)
            .then((result) => {
              setMessage(result.message);
              setToken(result.resetToken ?? null);
            })
            .catch((caught) => setMessage(caught instanceof Error ? caught.message : 'Demande impossible.'));
        }}
        style={styles.primary}>
        <ThemedText type="smallBold">Préparer la réinitialisation</ThemedText>
      </Pressable>
      {message ? <ThemedText themeColor="textSecondary">{message}</ThemedText> : null}
      {token ? (
        <ThemedText type="small" themeColor="textSecondary">
          Jeton de test local : {token}
        </ThemedText>
      ) : null}
      <Link href="/reset">
        <ThemedText type="linkPrimary">J’ai un jeton de réinitialisation</ThemedText>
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
