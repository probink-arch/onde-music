import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Screen } from '@/components/screen';
import { ServiceLogo } from '@/components/service-logo';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radius, Spacing } from '@/constants/theme';
import { useLibrary } from '@/context/library-context';
import { SERVICES } from '@/data/catalog';
import { loadFullCatalog } from '@/data/catalog-runtime';
import { buildImportDraft, detectServiceFromUrl, sampleListFor } from '@/lib/import-playlist';
import { resolvePlaylistFromUrl } from '@/lib/playlist-fetch';
import { draftFromResolved, PlaylistImportError } from '@/lib/playlist-resolve';
import type { ServiceId } from '@/types/music';

export default function ImportScreen() {
  const { importPlaylist } = useLibrary();
  const [service, setService] = useState<ServiceId>('spotify');
  const [url, setUrl] = useState('');
  const [list, setList] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = SERVICES.find((item) => item.id === service) ?? SERVICES[0];
  const detected = useMemo(() => detectServiceFromUrl(url), [url]);
  useEffect(() => {
    loadFullCatalog().catch(() => undefined);
  }, []);

  async function handleImport() {
    setError(null);
    setBusy(true);
    try {
      let draft = buildImportDraft({
        service: detected ?? service,
        url,
        list,
        name,
      });

      if (url.trim()) {
        try {
          const resolved = await resolvePlaylistFromUrl(url);
          draft = draftFromResolved(resolved, name);
        } catch (caught) {
          if (draft.tracks.length === 0) {
            throw caught;
          }
        }
      }

      if (draft.tracks.length === 0) {
        throw new PlaylistImportError(
          'Colle un lien de playlist publique, ou une liste de titres au format Artiste - Titre.',
        );
      }

      const playlist = await importPlaylist(draft);
      setList('');
      setUrl('');
      setName('');
      router.push(`/playlist/${playlist.id}`);
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : 'Import impossible. Vérifie le lien et réessaie.';
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ThemedText type="subtitle">Importer</ThemedText>
      <ThemedText themeColor="textSecondary">
        Colle le lien d’une playlist publique. Onde récupère les titres, les ajoute à ta bibliothèque, puis s’en sert
        pour les recommandations.
      </ThemedText>

      <View style={styles.services}>
        {SERVICES.map((item) => {
          const active = item.id === service;
          return (
            <Pressable
              key={item.id}
              onPress={() => setService(item.id)}
              style={({ pressed }) => [styles.service, active && styles.serviceActive, pressed && styles.pressed]}>
              <ServiceLogo service={item.id} size={28} />
              <ThemedText type="smallBold">{item.name}</ThemedText>
            </Pressable>
          );
        })}
      </View>

      <ThemedText type="small" themeColor="textSecondary">
        {selected.hint}
        {detected ? ` · lien ${SERVICES.find((item) => item.id === detected)?.name} détecté` : ''}
      </ThemedText>

      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Nom de la playlist (optionnel)"
        placeholderTextColor={Palette.textMuted}
        style={styles.input}
      />
      <TextInput
        value={url}
        onChangeText={setUrl}
        placeholder="https://open.spotify.com/playlist/..."
        placeholderTextColor={Palette.textMuted}
        autoCapitalize="none"
        style={styles.input}
      />
      <TextInput
        value={list}
        onChangeText={setList}
        placeholder={'Liste manuelle, si besoin\nArtiste - Titre'}
        placeholderTextColor={Palette.textMuted}
        multiline
        style={[styles.input, styles.area]}
      />

      {busy ? (
        <View style={styles.progress}>
          <View style={styles.progressBar} />
          <ThemedText type="small">Lecture de la playlist et préparation des titres…</ThemedText>
        </View>
      ) : null}

      {error ? (
        <View style={styles.error}>
          <ThemedText type="small">{error}</ThemedText>
        </View>
      ) : null}

      <Pressable onPress={() => handleImport()} style={({ pressed }) => [styles.primary, (busy || pressed) && styles.disabled]} disabled={busy}>
        <ThemedText type="smallBold">{busy ? 'Import en cours…' : 'Importer et recommander'}</ThemedText>
      </Pressable>

      <Pressable
        onPress={() => {
          const sample = sampleListFor(service);
          setName(sample.name);
          setList(sample.lines);
          setError(null);
        }}
        style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
        <ThemedText type="smallBold">Charger un exemple {selected.name}</ThemedText>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  services: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  service: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  serviceActive: {
    borderColor: Palette.accent,
    backgroundColor: Palette.surfaceRaised,
  },
  input: {
    backgroundColor: Palette.surface,
    color: Palette.text,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  area: {
    minHeight: 110,
    textAlignVertical: 'top',
  },
  progress: {
    gap: 8,
  },
  progressBar: {
    height: 3,
    borderRadius: 3,
    backgroundColor: Palette.accent,
    width: '62%',
  },
  error: {
    backgroundColor: '#2A1620',
    borderRadius: Radius.md,
    padding: Spacing.three,
    borderWidth: 1,
    borderColor: Palette.danger,
  },
  primary: {
    backgroundColor: Palette.accent,
    borderRadius: Radius.pill,
    alignItems: 'center',
    paddingVertical: 14,
  },
  secondary: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.pill,
    alignItems: 'center',
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.82,
  },
});
