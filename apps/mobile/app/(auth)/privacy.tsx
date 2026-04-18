/**
 * Privacy Promise screen — "Your Tori, Your Data"
 * Shown once to new users after first OTP verification
 */
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../../src/stores/authStore';

const PROMISES = [
  {
    icon: '🔐',
    title: 'We cannot read your messages. Physically impossible.',
    detail:
      'Messages are encrypted on your device with keys only you hold. Our servers only store ciphertext.',
  },
  {
    icon: '🗑️',
    title: 'Delete any message, anytime, for everyone.',
    detail:
      'You have full control. Delete single messages or entire conversations — from every device at once.',
  },
  {
    icon: '❌',
    title: 'Delete your account completely in 7 days.',
    detail:
      'We issue a cryptographic deletion certificate. No ghost data. Your wallet balance is returned first.',
  },
  {
    icon: '🚫',
    title: 'Zero ads. Zero data selling. Zero exceptions.',
    detail:
      "We don't build ad profiles. We don't sell data. We never will. Our business model is Tori Wallet fees.",
  },
];

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  const lang = useAuthStore((s) => s.language);
  const isPidgin = lang === 'pcm';

  function handleContinue() {
    router.replace('/(auth)/profile');
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + 24 }]}>
      {/* Shield + headline */}
      <View style={styles.header}>
        <Text style={styles.shieldIcon}>🛡️</Text>
        <Text style={styles.headline}>Your Tori, Your Data</Text>
        <Text style={styles.subtext}>
          {isPidgin
            ? 'Before you enter, read wetin we promise you'
            : 'These are the promises we make to every Toriapp user'}
        </Text>
      </View>

      {/* Promise list */}
      <ScrollView
        style={styles.list}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        {PROMISES.map((p, i) => (
          <View key={i} style={styles.card}>
            <View style={styles.cardLeft}>
              <Text style={styles.cardIcon}>{p.icon}</Text>
            </View>
            <View style={styles.cardRight}>
              <Text style={styles.cardTitle}>{p.title}</Text>
              <Text style={styles.cardDetail}>{p.detail}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* CTA */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 24 }]}>
        <TouchableOpacity style={styles.btn} onPress={handleContinue} activeOpacity={0.8}>
          <Text style={styles.btnText}>
            {isPidgin ? 'I Understand — Make we go! 🚀' : 'I Understand — Let\'s go! 🚀'}
          </Text>
        </TouchableOpacity>
        <Text style={styles.version}>Toriapp v1.0 · End-to-End Encrypted</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
    paddingHorizontal: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  shieldIcon: {
    fontSize: 56,
    marginBottom: 16,
  },
  headline: {
    fontFamily: 'Syne_700Bold',
    fontSize: 26,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#888888',
    textAlign: 'center',
    lineHeight: 20,
  },
  list: {
    flex: 1,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: '#111111',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#00C896',
    gap: 14,
  },
  cardLeft: {
    paddingTop: 2,
  },
  cardIcon: {
    fontSize: 22,
  },
  cardRight: {
    flex: 1,
  },
  cardTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 14,
    color: '#FFFFFF',
    lineHeight: 20,
    marginBottom: 4,
  },
  cardDetail: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#666666',
    lineHeight: 18,
  },
  footer: {
    paddingTop: 16,
    gap: 12,
  },
  btn: {
    backgroundColor: '#00C896',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  btnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#0D0D0D',
  },
  version: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 11,
    color: '#444444',
    textAlign: 'center',
  },
});
