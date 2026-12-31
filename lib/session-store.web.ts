import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'onde.session.token';
const DEVICE_KEY = 'onde.device.id';

export async function loadSessionToken() {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function saveSessionToken(token: string) {
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

export async function clearSessionToken() {
  await AsyncStorage.removeItem(TOKEN_KEY);
}

export async function loadDeviceId() {
  const existing = await AsyncStorage.getItem(DEVICE_KEY);
  if (existing) return existing;
  const created = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await AsyncStorage.setItem(DEVICE_KEY, created);
  return created;
}
