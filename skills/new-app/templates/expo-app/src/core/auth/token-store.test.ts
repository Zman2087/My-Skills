import * as SecureStore from 'expo-secure-store';

import { createMemoryTokenStore, createTokenStore } from './token-store';

jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'afterFirstUnlockThisDeviceOnly',
  getItemAsync: jest.fn().mockResolvedValue('stored'),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

describe('token store', () => {
  it('uses the secure store on devices, bound to this device', async () => {
    const store = createTokenStore('ios');
    await expect(store.get()).resolves.toBe('stored');
    await store.set('abc');
    await store.clear();
    const options = { keychainAccessible: 'afterFirstUnlockThisDeviceOnly' };
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('auth.access_token', 'abc', options);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('auth.access_token', options);
  });

  it('keeps web tokens in memory only', async () => {
    const store = createTokenStore('web');
    await expect(store.get()).resolves.toBeNull();
    await store.set('abc');
    await expect(store.get()).resolves.toBe('abc');
    await store.clear();
    await expect(store.get()).resolves.toBeNull();
    expect(SecureStore.setItemAsync).not.toHaveBeenCalledWith(
      'auth.access_token',
      'abc',
      expect.anything(),
    );
  });

  it('memory store starts empty', async () => {
    await expect(createMemoryTokenStore().get()).resolves.toBeNull();
  });
});
