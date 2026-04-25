import type { MessageSendPayload } from '@toriapp/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSocket } from './socket';

export interface QueuedMessage {
  id: string;
  payload: MessageSendPayload;
  queuedAt: string;
  attempts: number;
}

const QUEUE_KEY = 'offline_queue';

async function readQueue(): Promise<QueuedMessage[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedMessage[]) : [];
  } catch {
    return [];
  }
}

async function writeQueue(queue: QueuedMessage[]): Promise<void> {
  try {
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch (err) {
    console.error('[OfflineQueue] Failed to write:', err);
  }
}

export async function enqueue(localId: string, payload: MessageSendPayload) {
  const queue = await readQueue();
  if (queue.some((m) => m.id === localId)) return;
  queue.push({ id: localId, payload, queuedAt: new Date().toISOString(), attempts: 0 });
  await writeQueue(queue);
}

export async function dequeue(localId: string) {
  const queue = await readQueue();
  const filtered = queue.filter((m) => m.id !== localId);
  await writeQueue(filtered);
}

export async function getQueue(): Promise<QueuedMessage[]> {
  return readQueue();
}

export async function queueLength(): Promise<number> {
  const queue = await readQueue();
  return queue.length;
}

let watcherTimer: ReturnType<typeof setInterval> | null = null;
const MAX_ATTEMPTS = 5;

export function startQueueWatcher(
  onFlush: (localId: string, payload: MessageSendPayload) => Promise<void>
) {
  if (watcherTimer) return;

  watcherTimer = setInterval(async () => {
    const socket = getSocket();
    if (!socket?.connected) return;

    const queue = await readQueue();
    if (!queue.length) return;

    for (const item of queue) {
      if (item.attempts >= MAX_ATTEMPTS) {
        await dequeue(item.id);
        continue;
      }

      try {
        await onFlush(item.id, item.payload);
        await dequeue(item.id);
      } catch {
        const updated = await readQueue();
        const mapped = updated.map((m) =>
          m.id === item.id ? { ...m, attempts: m.attempts + 1 } : m
        );
        await writeQueue(mapped);
      }
    }
  }, 5_000);
}

export function stopQueueWatcher() {
  if (watcherTimer) {
    clearInterval(watcherTimer);
    watcherTimer = null;
  }
}
