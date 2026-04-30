import { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Pressable,
  Image,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../../src/stores/authStore';
import type { Language } from '@toriapp/shared';

interface LangOption {
  code: Language;
  label: string;
  nativeLabel: string;
}

const LANGUAGES: LangOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'pcm', label: 'Pidgin', nativeLabel: 'Naija Pidgin' },
  { code: 'ha', label: 'Hausa', nativeLabel: 'Hausa' },
  { code: 'yo', label: 'Yoruba', nativeLabel: 'Yorùbá' },
  { code: 'ig', label: 'Igbo', nativeLabel: 'Igbo' },
];

export default function LanguageSelectScreen() {
  const insets = useSafeAreaInsets();
  const setLanguage = useAuthStore((s) => s.setLanguage);
  const currentLang = useAuthStore((s) => s.language);
  const [selected, setSelected] = useState<Language>((currentLang as Language) ?? 'pcm');

  const isPidgin = selected === 'pcm';

  function handleContinue() {
    setLanguage(selected as Language);
    router.push('/(auth)/permissions');
  }

  // Show onboarding first if user hasn't seen it
  React.useEffect(() => {
    const checkFirstTime = async () => {
      // This will be replaced with actual first-time check logic
      // For now, we'll let router.push('/onboarding') be called from index route
    };
    checkFirstTime();
  }, []);

  return (
    <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
      <Image
        source={require('../../assets/images/toriapp-logo.png')}
        style={styles.logo}
        resizeMode="contain"
      />

      <Text style={styles.headline}>
        {isPidgin ? 'Wetin language you want?' : 'Choose your language'}
      </Text>
      <Text style={styles.subtext}>
        {isPidgin ? 'You fit change am later for settings' : 'You can change this later in settings'}
      </Text>

      <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
        {LANGUAGES.map((lang) => {
          const isActive = lang.code === selected;
          return (
            <Pressable
              key={lang.code}
              style={[styles.langCard, isActive && styles.langCardActive]}
              onPress={() => setSelected(lang.code)}
            >
              <View style={styles.langTextWrap}>
                <Text style={[styles.langLabel, isActive && styles.langLabelActive]}>
                  {lang.label}
                </Text>
                <Text style={styles.langNative}>{lang.nativeLabel}</Text>
              </View>
              {isActive && <View style={styles.checkDot} />}
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 24 }]}>
        <TouchableOpacity style={styles.btn} onPress={handleContinue} activeOpacity={0.8}>
          <Text style={styles.btnText}>Continue</Text>
        </TouchableOpacity>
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
  logo: {
    width: 136,
    height: 40,
    marginBottom: 36,
  },
  headline: {
    fontFamily: 'Syne_700Bold',
    fontSize: 22,
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    color: '#888888',
    marginBottom: 32,
  },
  grid: {
    gap: 12,
    paddingBottom: 16,
  },
  langCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#2A2A2A',
  },
  langCardActive: {
    borderColor: '#00C896',
  },
  langTextWrap: {
    flex: 1,
  },
  langLabel: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#CCCCCC',
  },
  langLabelActive: {
    color: '#FFFFFF',
  },
  langNative: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    color: '#666666',
    marginTop: 2,
  },
  checkDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#00C896',
  },
  footer: {
    paddingTop: 16,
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
});
