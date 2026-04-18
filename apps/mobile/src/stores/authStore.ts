import { create } from 'zustand';
import type { Language } from '@toriapp/shared';
import { storage } from '../services/storage';

interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  language: Language;
  phoneMasked: string;
}

interface AuthState {
  // Hydration state
  isHydrated: boolean;

  // Auth state
  isAuthenticated: boolean;
  user: AuthUser | null;
  accessToken: string | null;
  language: Language;

  // Actions
  hydrate: () => Promise<void>;
  login: (accessToken: string, user: AuthUser) => Promise<void>;
  setAccessToken: (token: string) => void;
  setUser: (user: AuthUser) => void;
  setLanguage: (language: Language) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  isHydrated: false,
  isAuthenticated: false,
  user: null,
  accessToken: null,
  language: 'en',

  hydrate: async () => {
    console.log('[Auth] Hydrating from storage...');
    try {
      const authJson = await storage.getItem('auth_state');
      if (authJson) {
        const authData = JSON.parse(authJson) as {
          isAuthenticated: boolean;
          user: AuthUser | null;
          language: Language;
        };
        console.log('[Auth] ✓ Hydrated:', {
          isAuthenticated: authData.isAuthenticated,
          hasUser: !!authData.user,
        });
        set({
          isAuthenticated: authData.isAuthenticated,
          user: authData.user,
          language: authData.language,
          isHydrated: true,
        });
      } else {
        console.log('[Auth] No stored auth state, starting fresh');
        set({ isHydrated: true });
      }
    } catch (err) {
      console.error('[Auth] Hydration failed:', err);
      set({ isHydrated: true });
    }
  },

  login: async (accessToken, user) => {
    console.log('[Auth] Logging in...');
    const authData = {
      isAuthenticated: true,
      user,
      language: user.language,
    };
    try {
      await storage.setItem('auth_state', JSON.stringify(authData));
      console.log('[Auth] ✓ State saved to storage');
    } catch (err) {
      console.error('[Auth] Failed to save auth state:', err);
      throw err;
    }
    set({
      isAuthenticated: true,
      user,
      accessToken,
      language: user.language,
    });
    console.log('[Auth] ✓ Login complete');
  },

  setAccessToken: (token) => set({ accessToken: token }),

  setUser: (user) => set({ user }),

  setLanguage: (language) => set({ language }),

  logout: async () => {
    console.log('[Auth] Logging out...');
    try {
      await storage.removeItem('auth_state');
      console.log('[Auth] ✓ Auth state cleared');
    } catch (err) {
      console.error('[Auth] Failed to clear auth state:', err);
    }
    set({
      isAuthenticated: false,
      user: null,
      accessToken: null,
      language: 'en',
    });
  },
}));
