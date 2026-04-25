import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

export const storage = {
  setItem: async (key: string, value: string): Promise<void> => {
    try {
      await AsyncStorage.setItem(key, value);
      console.log(`[Storage] Saved: ${key}`);
    } catch (err) {
      console.error(`[Storage] Failed to save ${key}:`, err);
      throw err;
    }
  },

  getItem: async (key: string): Promise<string | null> => {
    try {
      const value = await AsyncStorage.getItem(key);
      console.log(`[Storage] Loaded ${key}:`, value ? 'EXISTS' : 'NULL');
      return value;
    } catch (err) {
      console.error(`[Storage] Failed to load ${key}:`, err);
      return null;
    }
  },

  removeItem: async (key: string): Promise<void> => {
    try {
      await AsyncStorage.removeItem(key);
      console.log(`[Storage] Deleted: ${key}`);
    } catch (err) {
      console.error(`[Storage] Failed to delete ${key}:`, err);
    }
  },
};

export const createStorageAdapter = (name: string) => {
  const adapter = {
    getItem: async (key: string) => {
      try {
        const value = await AsyncStorage.getItem(key);
        return value ? { state: JSON.parse(value) } : null;
      } catch (err) {
        console.error(`[Zustand Storage] Failed to read ${key}:`, err);
        return null;
      }
    },
    setItem: async (key: string, state: any) => {
      try {
        await AsyncStorage.setItem(key, JSON.stringify(state));
        console.log(`[Zustand Storage] Persisted ${name}`);
      } catch (err) {
        console.error(`[Zustand Storage] Failed to write ${name}:`, err);
      }
    },
    removeItem: async (key: string) => {
      try {
        await AsyncStorage.removeItem(key);
        console.log(`[Zustand Storage] Cleared ${name}`);
      } catch (err) {
        console.error(`[Zustand Storage] Failed to clear ${name}:`, err);
      }
    },
  };
  return adapter;
};
