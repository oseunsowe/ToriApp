/**
 * Push Notifications — Expo Notifications + FCM
 *
 * Handles:
 * - Permission request on first launch
 * - FCM token registration (sent to API so server can push to this device)
 * - Foreground notification display
 * - Deep link routing from tapped notifications
 */
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { api } from './api';

// ─── Configure foreground notification behaviour ──────────────────────────────

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowInBanner: true,
      shouldShowList: true,
    }),
  });
  console.log('[Notifications] Handler configured');
} catch (error) {
  console.error('[Notifications] Failed to set notification handler:', error);
}

// ─── Permission + token registration ─────────────────────────────────────────

export async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) {
    // Simulator — can't get a real token
    return null;
  }

  // Android: create a notification channel (required API 26+)
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('messages', {
      name: 'Messages',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#00C896',
      sound: 'default',
    });
    await Notifications.setNotificationChannelAsync('payments', {
      name: 'Payments',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 400],
      lightColor: '#00C896',
      sound: 'default',
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return null;
  }

  try {
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: process.env.EXPO_PUBLIC_PROJECT_ID,
    });
    return tokenData.data;
  } catch {
    return null;
  }
}

/**
 * Send the Expo push token to the server so it can reach this device.
 * Call once after successful login and on token refresh.
 */
export async function syncPushToken(): Promise<void> {
  const token = await registerForPushNotifications();
  if (!token) return;

  try {
    await api.post('/users/me/push-token', { token, platform: Platform.OS });
  } catch {
    // Non-fatal — notifications are a nice-to-have, not blocking
  }
}

// ─── Deep link routing from notification tap ─────────────────────────────────

export type NotificationData =
  | { type: 'message'; conversationId: string }
  | { type: 'payment'; transactionId: string }
  | { type: 'ajo_due'; ajoGroupId: string }
  | { type: 'story'; userId: string };

export function routeFromNotification(data: NotificationData): void {
  switch (data.type) {
    case 'message':
      router.push(`/(tabs)/chats/${data.conversationId}`);
      break;
    case 'payment':
      router.push('/(tabs)/wallet');
      break;
    case 'ajo_due':
      router.push(`/(tabs)/ajo/${data.ajoGroupId}`);
      break;
    case 'story':
      // Stories are surfaced on chat list — just navigate home
      router.push('/(tabs)/chats');
      break;
  }
}

// ─── Notification listeners (mount once in root _layout.tsx) ─────────────────

export function useNotificationListeners() {
  // This is intentionally NOT a hook — call it from a useEffect in _layout.tsx
  // Returns cleanup functions

  const responseListener = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      const data = response.notification.request.content.data as NotificationData | undefined;
      if (data?.type) {
        routeFromNotification(data);
      }
    }
  );

  return () => {
    responseListener.remove();
  };
}

// ─── Local notification helpers ───────────────────────────────────────────────

/** Show a local notification (e.g. when app is in foreground and socket fires) */
export async function showLocalNotification(
  title: string,
  body: string,
  data?: NotificationData,
  channelId = 'messages'
): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data, sound: true },
    trigger: null, // immediate
    ...(Platform.OS === 'android' ? { channelId } : {}),
  } as Notifications.NotificationRequestInput);
}

/** Clear all delivered notifications (e.g. on app foreground) */
export async function clearAllNotifications(): Promise<void> {
  await Notifications.dismissAllNotificationsAsync();
  await Notifications.setBadgeCountAsync(0);
}
