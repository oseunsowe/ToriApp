import { Redirect, Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MessageCircle, Handshake, Wallet, BotMessageSquare, User } from 'lucide-react-native';
import { useAuthStore } from '../../src/stores/authStore';

export default function TabsLayout() {
  const { isHydrated, isAuthenticated } = useAuthStore();
  const insets = useSafeAreaInsets();

  if (!isHydrated) return null;
  if (!isAuthenticated) return <Redirect href="/(auth)" />;

  return (
    <Tabs
      initialRouteName="chats"
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: '#1A1A1A',
          borderTopColor: '#2A2A2A',
          borderTopWidth: 0.5,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 6,
        },
        tabBarActiveTintColor: '#00C896',
        tabBarInactiveTintColor: '#555555',
        tabBarLabelStyle: {
          fontFamily: 'DMSans_500Medium',
          fontSize: 11,
        },
      }}
    >
      <Tabs.Screen
        name="chats"
        options={{ title: 'Chats', tabBarIcon: ({ color }) => <MessageCircle size={22} color={color} strokeWidth={2.2} /> }}
      />
      <Tabs.Screen
        name="ajo"
        options={{ title: 'Group Piggy', tabBarIcon: ({ color }) => <Handshake size={22} color={color} strokeWidth={2.2} /> }}
      />
      <Tabs.Screen
        name="wallet"
        options={{ title: 'Wallet', tabBarIcon: ({ color }) => <Wallet size={22} color={color} strokeWidth={2.2} /> }}
      />
      <Tabs.Screen
        name="padi/index"
        options={{
          title: 'PADI',
          tabBarIcon: ({ color }) => <BotMessageSquare size={22} color={color} strokeWidth={2.2} />,
        }}
      />
      <Tabs.Screen
        name="profile/index"
        options={{
          title: 'Me',
          tabBarIcon: ({ color }) => <User size={22} color={color} strokeWidth={2.2} />,
        }}
      />
    </Tabs>
  );
}
