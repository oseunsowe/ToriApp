import { Tabs } from 'expo-router';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Tab bar icons using emoji + labels (replace with SVG icons in production)
const TAB_ITEMS = [
  { name: 'chats/index',  label: 'Chats',  icon: '💬' },
  { name: 'ajo/index',    label: 'Ajo 💰', icon: '🤝' },
  { name: 'wallet/index', label: 'Wallet', icon: '₦'  },
  { name: 'padi/index',   label: 'PADI',   icon: '🤖' },
] as const;

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#1A1A1A',
          borderTopColor: '#2A2A2A',
          borderTopWidth: 0.5,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom,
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
        options={{ title: 'Chats', tabBarIcon: ({ color }) => <TabIcon icon="💬" color={color} /> }}
      />
      <Tabs.Screen
        name="ajo"
        options={{ title: 'Ajo 💰', tabBarIcon: ({ color }) => <TabIcon icon="🤝" color={color} /> }}
      />
      {/* Centre FAB — compose */}
      <Tabs.Screen
        name="wallet"
        options={{
          title: 'Wallet',
          tabBarIcon: ({ color }) => <TabIcon icon="₦" color={color} isMoney />,
        }}
      />
      <Tabs.Screen
        name="padi"
        options={{ title: 'PADI', tabBarIcon: ({ color }) => <TabIcon icon="🤖" color={color} /> }}
      />
    </Tabs>
  );
}

function TabIcon({ icon, color, isMoney }: { icon: string; color: string; isMoney?: boolean }) {
  return (
    <Text style={[styles.icon, { color: isMoney ? color : undefined }]}>{icon}</Text>
  );
}

const styles = StyleSheet.create({
  icon: { fontSize: 22 },
});
