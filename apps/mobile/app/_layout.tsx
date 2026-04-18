import '../global.css';
import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, Syne_700Bold } from '@expo-google-fonts/syne';
import { DMSans_400Regular, DMSans_500Medium } from '@expo-google-fonts/dm-sans';
import * as SplashScreen from 'expo-splash-screen';
import 'react-native-get-random-values'; // Crypto polyfill — must be first
import { startQueueWatcher, stopQueueWatcher } from '../src/services/offlineQueue';
import { getSocket } from '../src/services/socket';
import { useAuthStore } from '../src/stores/authStore';
import { useSocket } from '../src/hooks/useSocket';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Syne_700Bold,
    DMSans_400Regular,
    DMSans_500Medium,
  });

  const { isHydrated, isAuthenticated } = useAuthStore();
  const { hydrate } = useAuthStore();
  const router = useRouter();
  const segments = useSegments();

  // Initialize socket (safely no-ops when not authenticated)
  useSocket();

  // Hydrate auth state on mount
  useEffect(() => {
    console.log('[RootLayout] Hydrating auth...');
    hydrate();
  }, []);

  // Route based on auth state after hydration
  useEffect(() => {
    if (!isHydrated) return;

    const inAuthGroup = segments[0] === '(auth)';
    console.log('[RootLayout] Routing:', { isAuthenticated, inAuthGroup, segments: segments.join('/') });

    if (isAuthenticated && inAuthGroup) {
      console.log('[RootLayout] ✓ Authenticated, redirecting to tabs...');
      router.replace('/(tabs)/chats');
    } else if (!isAuthenticated && !inAuthGroup) {
      console.log('[RootLayout] ✓ Unauthenticated, redirecting to auth...');
      router.replace('/(auth)');
    }
  }, [isHydrated, isAuthenticated, segments]);

  // Hide splash when fonts loaded
  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  // Start offline queue watcher
  useEffect(() => {
    try {
      startQueueWatcher(async (_, payload) => {
        const socket = getSocket();
        if (!socket?.connected) throw new Error('socket not connected');
        await new Promise<void>((resolve, reject) => {
          socket.emit('message:send', payload, (ack: { ok: boolean; error?: string }) => {
            if (ack.ok) resolve();
            else reject(new Error(ack.error ?? 'send failed'));
          });
        });
      });
    } catch (error) {
      console.error('[RootLayout] Failed to start queue watcher:', error);
    }
    return () => stopQueueWatcher();
  }, []);

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0D0D0D', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color="#00C896" size="large" />
      </View>
    );
  }

  if (!isHydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0D0D0D', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color="#00C896" size="large" />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" backgroundColor="#0D0D0D" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0D0D0D' } }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" />
      </Stack>
    </>
  );
}
