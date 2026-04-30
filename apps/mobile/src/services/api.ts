import axios, { type AxiosError } from 'axios';
import Constants from 'expo-constants';
import { getRefreshToken, saveTokens, clearTokens } from './keychain';
import { useAuthStore } from '../stores/authStore';

function resolveExpoHost(): string | null {
  const expoConfigHostUri = (Constants.expoConfig as any)?.hostUri as string | undefined;
  const manifestHostUri = (Constants as any)?.manifest2?.extra?.expoClient?.hostUri as string | undefined;
  const hostUri = expoConfigHostUri ?? manifestHostUri;
  if (!hostUri) return null;
  return hostUri.split(':')[0] ?? null;
}

const fallbackHost = resolveExpoHost() ?? '192.168.18.4';
const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? `http://${fallbackHost}:3001`;

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Request interceptor: attach access token ────────────────────────────────

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ─── Response interceptor: auto-refresh on 401 ──────────────────────────────

let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (err: unknown) => void }> = [];

function isDevBypassToken(token: string | null | undefined): boolean {
  if (!token) return false;
  return token === 'dev-send-code-access-token' || token.startsWith('dev-skip-otp-access-');
}

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token!)));
  failedQueue = [];
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as typeof error.config & { _retry?: boolean };

    if (error.response?.status !== 401 || original._retry) {
      return Promise.reject(error);
    }

    const currentToken = useAuthStore.getState().accessToken;
    if (__DEV__ && isDevBypassToken(currentToken)) {
      console.warn('[API] 401 on dev bypass token; skipping auto-logout.');
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((token) => {
        original.headers!.Authorization = `Bearer ${token}`;
        return api(original);
      });
    }

    original._retry = true;
    isRefreshing = true;

    try {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) throw new Error('No refresh token');

      const res = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
      const { accessToken, refreshToken: newRefresh } = res.data.data;

      await saveTokens(accessToken, newRefresh);
      useAuthStore.getState().setAccessToken(accessToken);
      processQueue(null, accessToken);
      original.headers!.Authorization = `Bearer ${accessToken}`;
      return api(original);
    } catch (refreshErr) {
      processQueue(refreshErr, null);
      await clearTokens();
      useAuthStore.getState().logout();
      return Promise.reject(refreshErr);
    } finally {
      isRefreshing = false;
    }
  }
);
