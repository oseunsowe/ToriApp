/**
 * Push Notifications — Expo Push API integration
 * Sends notifications to devices via Expo's push service
 */
import axios from 'axios';
import { db } from '../db';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';

interface ExpoNotification {
  to: string; // Expo push token
  title?: string;
  body: string;
  data?: Record<string, string>;
  badge?: number;
  sound?: string;
  priority?: 'default' | 'high';
}

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/**
 * Send a push notification to a user's device via Expo
 * Does nothing if user has no push token (e.g., simulator, app not installed)
 */
export async function sendPushNotification(
  userId: string,
  title: string,
  body: string,
  data?: { type: 'message'; conversationId: string } | { type: 'payment'; transactionId: string } | { type: 'ajo_due'; ajoGroupId: string },
): Promise<boolean> {
  try {
    const user = await db.select({ pushToken: users.pushToken }).from(users).where(eq(users.id, userId)).limit(1);
    if (!user[0]?.pushToken) return false;

    const payload: ExpoNotification = {
      to: user[0].pushToken,
      title,
      body,
      data: data ? (data as Record<string, string>) : undefined,
      sound: 'default',
      priority: 'high',
    };

    const response = await axios.post(EXPO_PUSH_URL, payload, {
      headers: { 'Accept': 'application/json', 'Accept-Encoding': 'gzip, deflate' },
      timeout: 10_000,
    });

    return response.status === 200;
  } catch (err) {
    console.error('[Notifications] Failed to send push to', userId, ':', err instanceof Error ? err.message : err);
    return false;
  }
}

/**
 * Send a message notification (used when recipient is offline/backgrounded)
 */
export async function notifyMessageReceived(
  recipientId: string,
  senderName: string,
  messagePreview: string,
  conversationId: string,
): Promise<void> {
  const body = `${senderName}: ${messagePreview.slice(0, 80)}`;
  const title = senderName;

  await sendPushNotification(recipientId, title, body, {
    type: 'message',
    conversationId,
  });
}

/**
 * Send a payment notification
 */
export async function notifyPaymentReceived(
  recipientId: string,
  transactionId: string,
  amountKobo: number,
  senderId: string,
): Promise<void> {
  try {
    // Fetch sender info
    const sender = await db.select({ displayName: users.displayName }).from(users).where(eq(users.id, senderId)).limit(1);
    const senderName = sender[0]?.displayName ?? 'Someone';
    const amountNgn = (amountKobo / 100).toFixed(2);

    const body = `Received ₦${amountNgn} from ${senderName}`;
    const title = '💸 Payment Received';

    await sendPushNotification(recipientId, title, body, {
      type: 'payment',
      transactionId,
    });
  } catch (err) {
    console.error('[Notifications] Failed to notify payment:', err);
  }
}
