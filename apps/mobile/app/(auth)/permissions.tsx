import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Contacts from 'expo-contacts';
import * as Location from 'expo-location';
import {
  ArrowLeft,
  Check,
  ContactRound,
  MapPin,
  ShieldCheck,
} from 'lucide-react-native';
import {
  getSavedLocationLabel,
  saveLocationLabel,
  saveOnboardingPermissionsState,
} from '../../src/services/onboarding';

export default function PermissionsScreen() {
  const insets = useSafeAreaInsets();
  const [contactsGranted, setContactsGranted] = useState<boolean>(false);
  const [locationGranted, setLocationGranted] = useState<boolean>(false);
  const [locationLabel, setLocationLabel] = useState<string>('');
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const detectAndSaveLocation = useCallback(async () => {
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const geo = await Location.reverseGeocodeAsync(position.coords);
    const place = geo[0];

    const locality =
      place?.city ??
      place?.district ??
      place?.subregion ??
      place?.region ??
      '';
    const country = place?.country ?? '';
    const resolved =
      [locality, country].filter(Boolean).join(', ') ||
      `${position.coords.latitude.toFixed(4)}, ${position.coords.longitude.toFixed(4)}`;

    setLocationLabel(resolved);
    await saveLocationLabel(resolved);
  }, []);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      const [contactsPerm, locationPerm, storedLocation] = await Promise.all([
        Contacts.getPermissionsAsync(),
        Location.getForegroundPermissionsAsync(),
        getSavedLocationLabel(),
      ]);

      if (!mounted) return;

      const hasContacts = contactsPerm.status === 'granted';
      const hasLocation = locationPerm.status === 'granted';

      setContactsGranted(hasContacts);
      setLocationGranted(hasLocation);

      if (storedLocation) {
        setLocationLabel(storedLocation);
      } else if (hasLocation) {
        try {
          await detectAndSaveLocation();
        } catch {
          // no-op; user can continue without exact label
        }
      }
    };

    load().catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [detectAndSaveLocation]);

  const requestContactsPermission = useCallback(async () => {
    setLoadingContacts(true);
    try {
      const permission = await Contacts.requestPermissionsAsync();
      setContactsGranted(permission.status === 'granted');
    } finally {
      setLoadingContacts(false);
    }
  }, []);

  const requestLocationPermission = useCallback(async () => {
    setLoadingLocation(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      const granted = permission.status === 'granted';
      setLocationGranted(granted);

      if (granted) {
        await detectAndSaveLocation();
      }
    } catch {
      Alert.alert('Location Error', 'Unable to detect your location right now.');
    } finally {
      setLoadingLocation(false);
    }
  }, [detectAndSaveLocation]);

  const handleContinue = useCallback(async () => {
    setSubmitting(true);
    try {
      await saveOnboardingPermissionsState({
        contactsGranted,
        locationGranted,
        completedAt: new Date().toISOString(),
      });
      router.replace('/(auth)/phone');
    } finally {
      setSubmitting(false);
    }
  }, [contactsGranted, locationGranted]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
      <TouchableOpacity onPress={() => router.back()} style={styles.back} activeOpacity={0.8}>
        <ArrowLeft size={22} color="#FFFFFF" strokeWidth={2.2} />
      </TouchableOpacity>

      <View style={styles.header}>
        <ShieldCheck size={36} color="#00C896" strokeWidth={2.1} />
        <Text style={styles.headline}>Set Up Privacy and Access</Text>
        <Text style={styles.subtext}>
          Allow contacts and location during onboarding, like WhatsApp.
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.cardLeft}>
          <ContactRound size={22} color="#00C896" strokeWidth={2.1} />
          <View style={styles.cardTextWrap}>
            <Text style={styles.cardTitle}>Contacts Access</Text>
            <Text style={styles.cardDetail}>Find people from your address book on Toriapp.</Text>
          </View>
        </View>
        <TouchableOpacity
          style={[styles.permissionBtn, contactsGranted && styles.permissionBtnGranted]}
          onPress={requestContactsPermission}
          disabled={loadingContacts}
        >
          {loadingContacts ? (
            <ActivityIndicator size="small" color="#0D0D0D" />
          ) : contactsGranted ? (
            <Check size={16} color="#0D0D0D" strokeWidth={2.4} />
          ) : (
            <Text style={styles.permissionBtnText}>Allow</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <View style={styles.cardLeft}>
          <MapPin size={22} color="#00C896" strokeWidth={2.1} />
          <View style={styles.cardTextWrap}>
            <Text style={styles.cardTitle}>Location Access</Text>
            <Text style={styles.cardDetail}>
              Detect your current area for local context and nearby activity.
            </Text>
            {!!locationLabel && <Text style={styles.locationPreview}>Detected: {locationLabel}</Text>}
          </View>
        </View>
        <TouchableOpacity
          style={[styles.permissionBtn, locationGranted && styles.permissionBtnGranted]}
          onPress={requestLocationPermission}
          disabled={loadingLocation}
        >
          {loadingLocation ? (
            <ActivityIndicator size="small" color="#0D0D0D" />
          ) : locationGranted ? (
            <Check size={16} color="#0D0D0D" strokeWidth={2.4} />
          ) : (
            <Text style={styles.permissionBtnText}>Allow</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 24 }]}>
        <TouchableOpacity
          style={[styles.continueBtn, submitting && styles.continueBtnDisabled]}
          onPress={handleContinue}
          disabled={submitting}
          activeOpacity={0.8}
        >
          {submitting ? (
            <ActivityIndicator color="#0D0D0D" />
          ) : (
            <Text style={styles.continueText}>Continue</Text>
          )}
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
  back: {
    marginBottom: 20,
    alignSelf: 'flex-start',
  },
  header: {
    marginBottom: 28,
    gap: 10,
  },
  headline: {
    fontFamily: 'Syne_700Bold',
    fontSize: 24,
    color: '#FFFFFF',
  },
  subtext: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: '#888888',
  },
  card: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#2A2A2A',
    backgroundColor: '#1A1A1A',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    gap: 12,
  },
  cardLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  cardTextWrap: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 15,
    color: '#FFFFFF',
  },
  cardDetail: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
    color: '#888888',
  },
  locationPreview: {
    fontFamily: 'DMSans_500Medium',
    fontSize: 12,
    color: '#00C896',
    marginTop: 2,
  },
  permissionBtn: {
    minWidth: 70,
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: '#00C896',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  permissionBtnGranted: {
    backgroundColor: '#19D8A7',
  },
  permissionBtnText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 13,
    color: '#0D0D0D',
  },
  footer: {
    marginTop: 'auto',
    paddingTop: 16,
  },
  continueBtn: {
    backgroundColor: '#00C896',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  continueBtnDisabled: {
    opacity: 0.5,
  },
  continueText: {
    fontFamily: 'DMSans_600SemiBold',
    fontSize: 16,
    color: '#0D0D0D',
  },
});
