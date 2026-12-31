import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_PREFERENCES, migratePlaylist } from '@/lib/library-model';
import type { LibraryOp, LibrarySnapshot } from '@/lib/sync-ops';
import type { Playlist, UserPreferences } from '@/types/music';

const PLAYLISTS_KEY = 'onde.playlists';
const RECENT_KEY = 'onde.recent';
const FAVORITES_KEY = 'onde.favorites';
const OPENED_KEY = 'onde.opened-playlists';
const FOLLOWED_KEY = 'onde.followed-artists';
const SAVED_ALBUMS_KEY = 'onde.saved-albums';
const VIEWED_ALBUMS_KEY = 'onde.viewed-albums';
const PLAY_COUNTS_KEY = 'onde.play-counts';
const PREFS_KEY = 'onde.preferences';
const PENDING_OPS_KEY = 'onde.pending-ops';
const BACKUP_KEY = 'onde.library-backup';
const MERGE_PROMPT_KEY = 'onde.merge-prompted';

async function loadJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function loadIds(key: string): Promise<string[]> {
  const parsed = await loadJson<string[]>(key, []);
  return Array.isArray(parsed) ? parsed : [];
}

export async function loadPlaylists(): Promise<Playlist[]> {
  const parsed = await loadJson<Playlist[]>(PLAYLISTS_KEY, []);
  return Array.isArray(parsed) ? parsed.map(migratePlaylist) : [];
}

export async function savePlaylists(playlists: Playlist[]) {
  await AsyncStorage.setItem(PLAYLISTS_KEY, JSON.stringify(playlists.map(migratePlaylist)));
}

export async function loadRecentIds(): Promise<string[]> {
  return (await loadIds(RECENT_KEY)).slice(0, 100);
}

export async function saveRecentIds(ids: string[]) {
  await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(ids.slice(0, 100)));
}

export function loadFavoriteIds() {
  return loadIds(FAVORITES_KEY);
}

export async function saveFavoriteIds(ids: string[]) {
  await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));
}

export function loadOpenedPlaylistIds() {
  return loadIds(OPENED_KEY);
}

export async function saveOpenedPlaylistIds(ids: string[]) {
  await AsyncStorage.setItem(OPENED_KEY, JSON.stringify(ids.slice(0, 12)));
}

export function loadFollowedArtistIds() {
  return loadIds(FOLLOWED_KEY);
}

export async function saveFollowedArtistIds(ids: string[]) {
  await AsyncStorage.setItem(FOLLOWED_KEY, JSON.stringify(ids));
}

export function loadSavedAlbumIds() {
  return loadIds(SAVED_ALBUMS_KEY);
}

export async function saveSavedAlbumIds(ids: string[]) {
  await AsyncStorage.setItem(SAVED_ALBUMS_KEY, JSON.stringify(ids));
}

export function loadViewedAlbumIds() {
  return loadIds(VIEWED_ALBUMS_KEY);
}

export async function saveViewedAlbumIds(ids: string[]) {
  await AsyncStorage.setItem(VIEWED_ALBUMS_KEY, JSON.stringify(ids.slice(0, 24)));
}

export async function loadPlayCounts(): Promise<Record<string, number>> {
  const parsed = await loadJson<Record<string, number>>(PLAY_COUNTS_KEY, {});
  return parsed && typeof parsed === 'object' ? parsed : {};
}

export async function savePlayCounts(counts: Record<string, number>) {
  await AsyncStorage.setItem(PLAY_COUNTS_KEY, JSON.stringify(counts));
}

export async function loadPreferences(): Promise<UserPreferences> {
  const parsed = await loadJson<Partial<UserPreferences>>(PREFS_KEY, {});
  return { ...DEFAULT_PREFERENCES, ...parsed };
}

export async function savePreferences(preferences: UserPreferences) {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(preferences));
}

export async function loadPendingOps(): Promise<LibraryOp[]> {
  const parsed = await loadJson<LibraryOp[]>(PENDING_OPS_KEY, []);
  return Array.isArray(parsed) ? parsed : [];
}

export async function savePendingOps(ops: LibraryOp[]) {
  await AsyncStorage.setItem(PENDING_OPS_KEY, JSON.stringify(ops));
}

export async function backupLibrary(snapshot: LibrarySnapshot) {
  await AsyncStorage.setItem(BACKUP_KEY, JSON.stringify(snapshot));
}

export async function loadLibraryBackup(): Promise<LibrarySnapshot | null> {
  return loadJson<LibrarySnapshot | null>(BACKUP_KEY, null);
}

export async function loadMergePrompted(userId: string) {
  return (await AsyncStorage.getItem(`${MERGE_PROMPT_KEY}.${userId}`)) === '1';
}

export async function saveMergePrompted(userId: string, value: boolean) {
  await AsyncStorage.setItem(`${MERGE_PROMPT_KEY}.${userId}`, value ? '1' : '0');
}
