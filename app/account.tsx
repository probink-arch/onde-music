import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { AuthField } from '@/components/auth-fields';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';

export default function AccountScreen() {
  const { user, updateProfile, changePassword, deleteAccount } = useAuth();
  const { show } = useToast();
  const [username, setUsername] = useState(user?.username ?? '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [confirm, setConfirm] = useState(false);

  if (!user) {
    return (
      <Screen>
        <ThemedText>Connexion requise.</ThemedText>
      </Screen>
    );
  }

  return (
    <Screen>
      <ThemedText type="subtitle">Compte</ThemedText>
      <AuthField label="Nom d’utilisateur" value={username} onChangeText={setUsername} placeholder="Nom" />
      <AuthField label="Photo de profil (URL)" value={avatarUrl} onChangeText={setAvatarUrl} placeholder="https://" />
      <Pressable
        onPress={() => {
          updateProfile({ username, avatarUrl })
            .then(() => show('Profil mis à jour'))
            .catch((caught) => show(caught instanceof Error ? caught.message : 'Mise à jour impossible'));
        }}
        style={styles.primary}>
        <ThemedText type="smallBold">Enregistrer le profil</ThemedText>
      </Pressable>
      <AuthField label="Mot de passe actuel" value={currentPassword} onChangeText={setCurrentPassword} placeholder="Actuel" secure />
      <AuthField label="Nouveau mot de passe" value={nextPassword} onChangeText={setNextPassword} placeholder="Nouveau" secure />
      <Pressable
        onPress={() => {
          changePassword(currentPassword, nextPassword)
            .then(() => {
              show('Mot de passe modifié. Reconnecte-toi.');
              router.replace('/login');
            })
            .catch((caught) => show(caught instanceof Error ? caught.message : 'Changement impossible'));
        }}
        style={styles.secondary}>
        <ThemedText type="smallBold">Changer le mot de passe</ThemedText>
      </Pressable>
      <Pressable onPress={() => setConfirm(true)} style={styles.secondary}>
        <ThemedText type="smallBold">Supprimer le compte</ThemedText>
      </Pressable>
      {confirm ? (
        <ConfirmDialog
          title="Supprimer le compte ?"
          detail="Toutes les données cloud de ce compte seront effacées. La bibliothèque locale de cet appareil est conservée."
          confirmLabel="Supprimer"
          onCancel={() => setConfirm(false)}
          onConfirm={() => {
            deleteAccount()
              .then(() => router.replace('/library'))
              .catch((caught) => show(caught instanceof Error ? caught.message : 'Suppression impossible'));
          }}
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
  secondary: {
    alignSelf: 'flex-start',
    backgroundColor: Palette.surfaceRaised,
    borderRadius: Radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
});
