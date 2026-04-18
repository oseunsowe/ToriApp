/**
 * Expo-native storage layer (works in Expo Go)
 * Uses SecureStore for auth, simple adapter for Zustand stores
 */
import * as SecureStore from 'expo-secure-store';
import { createJSONStorage } from 'zustand/middleware';

export const storage = {
  setItem: async (key: string, value: string): Promise<void> => {
    try {
      await SecureStore.setItemAsync(key, value);
      console.log(`[Storage] Saved: ${key}`);
    } catch (err) {
      console.error(`[Storage] Failed to save ${key}:`, err);
      throw err;
    }
  },

  getItem: async (key: string): Promise<string | null> => {
    try {
      const value = await SecureStore.getItemAsync(key);
      console.log(`[Storage] Loaded ${key}:`, value ? 'EXISTS' : 'NULL');
      return value;
    } catch (err) {
      console.error(`[Storage] Failed to load ${key}:`, err);
      return null;
    }
  },

  removeItem: async (key: string): Promise<void> => {
    try {
      await SecureStore.deleteItemAsync(key);
      console.log(`[Storage] Deleted: ${key}`);
    } catch (err) {
      console.error(`[Storage] Failed to delete ${key}:`, err);
    }
  },
};

/**
 * Zustand storage adapter for use with persist middleware.
 * Uses SecureStore as the underlying storage.
 */
export const createStorageAdapter = (name: string) => {
  const adapter = {
    getItem: async (key: string) => {
      try {
        const value = await SecureStore.getItemAsync(key);
        return value ? { state: JSON.parse(value) } : null;
      } catch (err) {
        console.error(`[Zustand Storage] Failed to read ${key}:`, err);
        return null;
      }
    },
    setItem: async (key: string, state: any) => {
      try {
        await SecureStore.setItemAsync(key, JSON.stringify(state));
        console.log(`[Zustand Storage] Persisted ${name}`);
      } catch (err) {
        console.error(`[Zustand Storage] Failed to write ${name}:`, err);
      }
    },
    removeItem: async (key: string) => {
      try {
        await SecureStore.deleteItemAsync(key);
        console.log(`[Zustand Storage] Cleared ${name}`);
      } catch (err) {
        console.error(`[Zustand Storage] Failed to clear ${name}:`, err);
      }
    },
  };
  return adapter;
};
