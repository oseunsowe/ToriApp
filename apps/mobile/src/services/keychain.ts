import * as SecureStore from 'expo-secure-store';

const REFRESH_TOKEN_KEY = 'toriapp_refresh_token';
const ACCESS_TOKEN_KEY = 'toriapp_access_token';

// Refresh token stored in iOS Secure Enclave / Android Keystore
// Only accessible when device is unlocked
const SECURE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export async function saveTokens(accessToken: string, refreshToken: string): Promise<void> {
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken, SECURE_OPTIONS),
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken, SECURE_OPTIONS),
  ]);
}

export async function getRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY, SECURE_OPTIONS);
}

export async function getAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY, SECURE_OPTIONS);
}

export async function clearTokens(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
  ]);
}

// ─── E2E private key storage ─────────────────────────────────────────────────
// Private key NEVER leaves the device

const PRIVATE_KEY_KEY = 'toriapp_e2e_private_key';

export async function savePrivateKey(hexKey: string): Promise<void> {
  await SecureStore.setItemAsync(PRIVATE_KEY_KEY, hexKey, SECURE_OPTIONS);
}

export async function getPrivateKey(): Promise<string | null> {
  return SecureStore.getItemAsync(PRIVATE_KEY_KEY, SECURE_OPTIONS);
}

export async function hasPrivateKey(): Promise<boolean> {
  const key = await getPrivateKey();
  return key !== null && key.length > 0;
}
