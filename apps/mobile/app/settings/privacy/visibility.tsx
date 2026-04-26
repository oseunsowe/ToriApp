/**
 * Visibility Settings — Control who sees your profile info
 * - Last seen visibility
 * - Profile photo visibility
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation } from '@tanstack/react-query';
import { ChevronLeft, Check } from 'lucide-react-native';
import { api } from '../../../../src/services/api';
import { showSuccessToast, showErrorToast } from '../../../../src/stores/toastStore';

type VisibilityLevel = 'everyone' | 'contacts' | 'nobody';

interface PrivacySettings {
  lastSeenVisibility: VisibilityLevel;
  profilePhotoVisibility: VisibilityLevel;
}

export default function VisibilitySettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { data: settings, isLoading } = useQuery({
    queryKey: ['privacy-settings'],
    queryFn: async () => {
      const response = await api.get('/privacy/summary');
      return response.data?.data?.privacySettings as PrivacySettings;
    },
  });

  const [lastSeenVisibility, setLastSeenVisibility] = useState<VisibilityLevel>(
    settings?.lastSeenVisibility ?? 'everyone'
  );
  const [photoVisibility, setPhotoVisibility] = useState<VisibilityLevel>(
    settings?.profilePhotoVisibility ?? 'everyone'
  );

  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<PrivacySettings>) => {
      await api.patch('/privacy/settings', updates);
    },
    onSuccess: () => {
      showSuccessToast('Privacy settings updated');
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.error?.message ?? 'Failed to update settings';
      showErrorToast(msg);
    },
  });

  React.useEffect(() => {
    if (settings) {
      setLastSeenVisibility(settings.lastSeenVisibility);
      setPhotoVisibility(settings.profilePhotoVisibility);
    }
  }, [settings]);

  const handleLastSeenChange = async (level: VisibilityLevel) => {
    setLastSeenVisibility(level);
    await updateMutation.mutateAsync({
      lastSeenVisibility: level,
    });
  };

  const handlePhotoChange = async (level: VisibilityLevel) => {
    setPhotoVisibility(level);
    await updateMutation.mutateAsync({
      profilePhotoVisibility: level,
    });
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <TouchableOpacity
          style={styles.header}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <ChevronLeft size={24} color="#00C896" strokeWidth={2.5} />
          <Text style={styles.headerTitle}>Visibility Settings</Text>
          <View style={{ width: 24 }} />
        </TouchableOpacity>
        <View style={styles.loadingContainer}>
          <ActivityIndicator color="#00C896" size="large" />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <TouchableOpacity
        style={styles.header}
        onPress={() => router.back()}
        activeOpacity={0.7}
      >
        <ChevronLeft size={24} color="#00C896" strokeWidth={2.5} />
        <Text style={styles.headerTitle}>Visibility Settings</Text>
        <View style={{ width: 24 }} />
      </TouchableOpacity>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Last Seen Visibility */}
        <View style={styles.settingSection}>
          <View style={styles.settingHeader}>
            <Text style={styles.settingTitle}>Last Seen</Text>
            <Text style={styles.settingDescription}>
              Who can see when you were last active?
            </Text>
          </View>

          <View style={styles.settingOptions}>
            <OptionRow
              label="Everyone"
              description="All Toriapp users"
              selected={lastSeenVisibility === 'everyone'}
              onPress={() => handleLastSeenChange('everyone')}
              loading={updateMutation.isPending && lastSeenVisibility === 'everyone'}
            />
            <OptionRow
              label="Contacts"
              description="Only people in your contacts"
              selected={lastSeenVisibility === 'contacts'}
              onPress={() => handleLastSeenChange('contacts')}
              loading={updateMutation.isPending && lastSeenVisibility === 'contacts'}
            />
            <OptionRow
              label="Nobody"
              description="No one can see when you're online"
              selected={lastSeenVisibility === 'nobody'}
              onPress={() => handleLastSeenChange('nobody')}
              loading={updateMutation.isPending && lastSeenVisibility === 'nobody'}
            />
          </View>
        </View>

        {/* Profile Photo Visibility */}
        <View style={styles.settingSection}>
          <View style={styles.settingHeader}>
            <Text style={styles.settingTitle}>Profile Photo</Text>
            <Text style={styles.settingDescription}>
              Who can see your profile photo?
            </Text>
          </View>

          <View style={styles.settingOptions}>
            <OptionRow
              label="Everyone"
              description="All Toriapp users"
              selected={photoVisibility === 'everyone'}
              onPress={() => handlePhotoChange('everyone')}
              loading={updateMutation.isPending && photoVisibility === 'everyone'}
            />
            <OptionRow
              label="Contacts"
              description="Only people in your contacts"
              selected={photoVisibility === 'contacts'}
              onPress={() => handlePhotoChange('contacts')}
              loading={updateMutation.isPending && photoVisibility === 'contacts'}
            />
            <OptionRow
              label="Nobody"
              description="No one can see your photo"
              selected={photoVisibility === 'nobody'}
              onPress={() => handlePhotoChange('nobody')}
              loading={updateMutation.isPending && photoVisibility === 'nobody'}
            />
          </View>
        </View>

        {/* Info Box */}
        <View style={styles.infoBox}>
          <Text style={styles.infoText}>
            💡 These settings don't prevent people from starting conversations with you. They only control what profile info is visible.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

interface OptionRowProps {
  label: string;
  description: string;
  selected: boolean;
  onPress: () => void;
  loading?: boolean;
}

function OptionRow({ label, description, selected, onPress, loading }: OptionRowProps) {
  return (
    <TouchableOpacity
      style={[styles.optionRow, selected && styles.optionRowSelected]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={loading}
    >
      <View style={styles.optionContent}>
        <Text style={styles.optionLabel}>{label}</Text>
        <Text style={styles.optionDescription}>{description}</Text>
      </View>
      {loading ? (
        <ActivityIndicator color="#00C896" size="small" />
      ) : selected ? (
        <Check size={20} color="#00C896" strokeWidth={2.5} />
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#2A2A2A',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'DMSans_500Medium',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingSection: {
    marginBottom: 28,
  },
  settingHeader: {
    marginBottom: 14,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
    fontFamily: 'DMSans_500Medium',
  },
  settingDescription: {
    fontSize: 13,
    color: '#888888',
    fontFamily: 'DMSans_400Regular',
    lineHeight: 18,
  },
  settingOptions: {
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A2A',
    backgroundColor: '#1A1A1A',
  },
  optionRowSelected: {
    backgroundColor: '#1A3A2A',
  },
  optionContent: {
    flex: 1,
    marginRight: 12,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FFFFFF',
    marginBottom: 3,
    fontFamily: 'DMSans_500Medium',
  },
  optionDescription: {
    fontSize: 12,
    color: '#888888',
    fontFamily: 'DMSans_400Regular',
  },
  infoBox: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#1A2A1A',
    borderWidth: 1,
    borderColor: '#2A4A2A',
    marginTop: 12,
  },
  infoText: {
    fontSize: 12,
    color: '#AAAAAA',
    fontFamily: 'DMSans_400Regular',
    lineHeight: 18,
  },
});
