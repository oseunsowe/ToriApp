import { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../src/stores/authStore';

export default function NotFoundScreen() {
  const router = useRouter();
  const { isHydrated, isAuthenticated } = useAuthStore();

  useEffect(() => {
    if (!isHydrated) return;
    const timeout = setTimeout(() => {
      router.replace(isAuthenticated ? '/(tabs)/chats' : '/(auth)');
    }, 50);

    return () => clearTimeout(timeout);
  }, [router, isHydrated, isAuthenticated]);

  return (
    <View style={{ flex: 1, backgroundColor: '#0D0D0D', justifyContent: 'center', alignItems: 'center', gap: 12 }}>
      <ActivityIndicator color="#00C896" size="large" />
      <Text style={{ color: '#FFFFFF' }}>Route not found. Redirecting…</Text>
    </View>
  );
}
