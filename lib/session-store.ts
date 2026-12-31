import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'onde.session.token';
const DEVICE_KEY = 'onde.device.id';

export async function loadSessionToken() {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function saveSessionToken(token: string) {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearSessionToken() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function loadDeviceId() {
  const existing = await SecureStore.getItemAsync(DEVICE_KEY);
  if (existing) return existing;
  const created = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await SecureStore.setItemAsync(DEVICE_KEY, created);
  return created;
}
