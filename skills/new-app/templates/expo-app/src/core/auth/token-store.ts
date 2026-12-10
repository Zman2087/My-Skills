import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** Where the API token lives. The keychain (iOS) or keystore-backed storage (Android); never AsyncStorage. */
export interface TokenStore {
  get(): Promise<string | null>;
  set(token: string): Promise<void>;
  clear(): Promise<void>;
}

const TOKEN_KEY = 'auth.access_token';
// Readable after the first unlock (background refresh works) and never synced or restored to another device.
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

/** The device's secure store. */
export function createSecureTokenStore(): TokenStore {
  return {
    get: () => SecureStore.getItemAsync(TOKEN_KEY, OPTIONS),
    set: (token) => SecureStore.setItemAsync(TOKEN_KEY, token, OPTIONS),
    clear: () => SecureStore.deleteItemAsync(TOKEN_KEY, OPTIONS),
  };
}

/** Memory only: for the web build (no secure storage in browsers, so tokens never touch localStorage) and tests. */
export function createMemoryTokenStore(): TokenStore {
  let token: string | null = null;
  return {
    get: () => Promise.resolve(token),
    set: (value) => {
      token = value;
      return Promise.resolve();
    },
    clear: () => {
      token = null;
      return Promise.resolve();
    },
  };
}

/** The right store for this platform. */
export function createTokenStore(os: typeof Platform.OS = Platform.OS): TokenStore {
  return os === 'web' ? createMemoryTokenStore() : createSecureTokenStore();
}
