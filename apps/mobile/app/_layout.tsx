import '../global.css';
import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts, Syne_700Bold } from '@expo-google-fonts/syne';
import { DMSans_400Regular, DMSans_500Medium } from '@expo-google-fonts/dm-sans';
import * as SplashScreen from 'expo-splash-screen';
import 'react-native-get-random-values';
import { startQueueWatcher, stopQueueWatcher } from '../src/services/offlineQueue';
import { syncPushToken, useNotificationListeners } from '../src/services/notifications';
import { getSocket } from '../src/services/socket';
import { useAuthStore } from '../src/stores/authStore';
import { useToastStore } from '../src/stores/toastStore';
import Toast from '../src/components/ui/Toast';
import { useSocket } from '../src/hooks/useSocket';

SplashScreen.preventAutoHideAsync();
const queryClient = new QueryClient();

function ToastOverlay() {
  const messages = useToastStore((s) => s.messages);
  const dismissToast = useToastStore((s) => s.dismissToast);

  return messages.length > 0 ? (
    <Toast
      message={messages[0]}
      onDismiss={dismissToast}
    />
  ) : null;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Syne_700Bold,
    DMSans_400Regular,
    DMSans_500Medium,
  });

  const { isHydrated, isAuthenticated } = useAuthStore();
  const { hydrate } = useAuthStore();

  useSocket();

  useEffect(() => {
    console.log('[RootLayout] Hydrating auth...');
    hydrate();
  }, []);

  useEffect(() => {
    if (!isHydrated || !isAuthenticated) return;
    syncPushToken().catch((err) => console.error('[RootLayout] Push token sync failed:', err));
  }, [isHydrated, isAuthenticated]);

  useEffect(() => {
    if (!isHydrated || !isAuthenticated) return;
    console.log('[RootLayout] Setting up notification listeners...');
    return useNotificationListeners();
  }, [isHydrated, isAuthenticated]);

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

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

  if (!fontsLoaded || !isHydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0D0D0D', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color="#00C896" size="large" />
      </View>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="light" backgroundColor="#0D0D0D" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0D0D0D' } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" />
      </Stack>
      <ToastOverlay />
    </QueryClientProvider>
  );
}
