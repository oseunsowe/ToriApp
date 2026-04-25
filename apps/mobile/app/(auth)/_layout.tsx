import { Redirect, Stack } from 'expo-router';
import { useAuthStore } from '../../src/stores/authStore';

export default function AuthLayout() {
  const { isHydrated, isAuthenticated } = useAuthStore();

  if (!isHydrated) return null;
  if (isAuthenticated) return <Redirect href="/(tabs)/chats" />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#0D0D0D' },
        animation: 'slide_from_right',
      }}
    />
  );
}
