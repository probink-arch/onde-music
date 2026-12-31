import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { Palette } from '@/constants/theme';
import { AuthProvider } from '@/context/auth-context';
import { LibraryProvider } from '@/context/library-context';
import { PlayerProvider } from '@/context/player-context';
import { ToastProvider } from '@/context/toast-context';
import { loadHomeCatalog, prefetchCatalogWhenIdle } from '@/data/catalog-runtime';

SplashScreen.preventAutoHideAsync();

const ondeTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: Palette.bg,
    card: Palette.bg,
    text: Palette.text,
    border: Palette.surfaceRaised,
    primary: Palette.accent,
  },
};

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => undefined);
    loadHomeCatalog()
      .then(() => prefetchCatalogWhenIdle())
      .catch(() => undefined);
  }, []);

  return (
    <ThemeProvider value={ondeTheme}>
      <AuthProvider>
        <LibraryProvider>
          <ToastProvider>
            <PlayerProvider>
              <StatusBar style="light" />
              <Stack
                screenOptions={{
                  headerStyle: { backgroundColor: Palette.bg },
                  headerTintColor: Palette.text,
                  headerShadowVisible: false,
                  headerTitleStyle: { fontWeight: '600' },
                  contentStyle: { backgroundColor: Palette.bg },
                  animation: 'fade',
                }}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen
                  name="player"
                  options={{ presentation: 'modal', headerShown: false, animation: 'slide_from_bottom' }}
                />
                <Stack.Screen name="playlist/[id]" options={{ title: 'Playlist' }} />
                <Stack.Screen name="artist/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="album/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="import" options={{ title: 'Importer' }} />
                <Stack.Screen name="create-playlist" options={{ title: 'Nouvelle playlist' }} />
                <Stack.Screen name="edit-playlist/[id]" options={{ title: 'Modifier la playlist' }} />
                <Stack.Screen name="login" options={{ title: 'Connexion' }} />
                <Stack.Screen name="register" options={{ title: 'Inscription' }} />
                <Stack.Screen name="forgot" options={{ title: 'Mot de passe oublié' }} />
                <Stack.Screen name="reset" options={{ title: 'Réinitialiser' }} />
                <Stack.Screen name="profile" options={{ title: 'Profil' }} />
                <Stack.Screen name="account" options={{ title: 'Compte' }} />
                <Stack.Screen name="sync" options={{ title: 'Synchronisation' }} />
              </Stack>
            </PlayerProvider>
          </ToastProvider>
        </LibraryProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
