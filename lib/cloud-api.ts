import { Platform } from 'react-native';

import type { CloudUser } from '@/types/music';
import type { LibraryOp, LibrarySnapshot } from '@/lib/sync-ops';

function apiBase() {
  if (Platform.OS === 'web') return '';
  return process.env.EXPO_PUBLIC_ONDE_API_URL ?? '';
}

async function request<T>(path: string, init: RequestInit = {}, token?: string | null): Promise<T> {
  const base = apiBase();
  if (Platform.OS !== 'web' && !base) {
    throw new Error('API cloud indisponible sur cet appareil. Configure EXPO_PUBLIC_ONDE_API_URL.');
  }
  const response = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || 'Requête cloud impossible.');
  }
  return payload;
}

export function cloudAvailable() {
  return Platform.OS === 'web' || Boolean(process.env.EXPO_PUBLIC_ONDE_API_URL);
}

export function registerAccount(email: string, password: string, username: string) {
  return request<{ token: string; user: CloudUser }>('/auth', {
    method: 'POST',
    body: JSON.stringify({ action: 'register', email, password, username }),
  });
}

export function loginAccount(email: string, password: string) {
  return request<{ token: string; user: CloudUser }>('/auth', {
    method: 'POST',
    body: JSON.stringify({ action: 'login', email, password }),
  });
}

export function fetchSession(token: string) {
  return request<{ user: CloudUser }>('/auth', { method: 'GET' }, token);
}

export function logoutAccount(token: string) {
  return request<{ ok: boolean }>('/auth', { method: 'POST', body: JSON.stringify({ action: 'logout' }) }, token);
}

export function updateAccount(token: string, patch: { username?: string; avatarUrl?: string }) {
  return request<{ user: CloudUser }>('/auth', { method: 'PATCH', body: JSON.stringify(patch) }, token);
}

export function changeAccountPassword(token: string, currentPassword: string, nextPassword: string) {
  return request<{ ok: boolean; reauth?: boolean }>(
    '/auth',
    { method: 'POST', body: JSON.stringify({ action: 'password', currentPassword, nextPassword }) },
    token,
  );
}

export function deleteCloudAccount(token: string) {
  return request<{ ok: boolean }>('/auth', { method: 'POST', body: JSON.stringify({ action: 'delete' }) }, token);
}

export function requestReset(email: string) {
  return request<{ ok: boolean; message: string; resetToken?: string; emailConfigured: boolean }>('/auth', {
    method: 'POST',
    body: JSON.stringify({ action: 'forgot', email }),
  });
}

export function resetAccountPassword(token: string, nextPassword: string) {
  return request<{ ok: boolean }>('/auth', {
    method: 'POST',
    body: JSON.stringify({ action: 'reset', token, nextPassword }),
  });
}

export function pullLibrary(token: string) {
  return request<{ snapshot: LibrarySnapshot }>('/library-sync', { method: 'GET' }, token);
}

export function pushLibrary(token: string, ops: LibraryOp[], snapshot?: LibrarySnapshot, replace = false) {
  return request<{ snapshot: LibrarySnapshot }>(
    '/library-sync',
    { method: 'POST', body: JSON.stringify({ ops, snapshot, replace }) },
    token,
  );
}
