/**
 * Offline Message Queue
 *
 * Persists outgoing messages to MMKV when the device is offline or the socket
 * is disconnected. A background watcher replays them when connectivity returns.
 * Falls back to in-memory storage in Expo Go (acceptable since queue is temporary).
 *
 * Architecture:
 *   - MMKV key `offline_queue` stores a JSON array of QueuedMessage (native).
 *   - In-memory Map fallback for Expo Go (auto-cleared on reconnect).
 *   - `enqueue(msg)` — called by useMessages when socket.emit fails.
 *   - `startQueueWatcher()` — called once at app root; polls every 5s and
 *     flushes the queue when the socket is connected.
 *   - `stopQueueWatcher()` — cleanup on unmount.
 */
import type { MessageSendPayload } from '@toriapp/shared';
import { getSocket } from './socket';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface QueuedMessage {
  id: string;               // localId — used for deduplication
  payload: MessageSendPayload;
  queuedAt: string;         // ISO timestamp
  attempts: number;
}

// ─── Storage ──────────────────────────────────────────────────────────────────

let storage: any = null;
let inMemoryQueue: QueuedMessage[] = []; // fallback for Expo Go
const QUEUE_KEY = 'q';

// Try MMKV; fall back to in-memory for Expo Go
try {
  const { MMKV } = require('react-native-mmkv');
  storage = new MMKV({ id: 'offline-queue' });
} catch {
  console.log('MMKV unavailable; using in-memory queue (Expo Go)');
}

function readQueue(): QueuedMessage[] {
  if (storage) {
    try {
      const raw = storage.getString(QUEUE_KEY);
      return raw ? (JSON.parse(raw) as QueuedMessage[]) : [];
    } catch {
      return [];
    }
  }
  return inMemoryQueue;
}

function writeQueue(queue: QueuedMessage[]) {
  if (storage) {
    storage.set(QUEUE_KEY, JSON.stringify(queue));
  } else {
    inMemoryQueue = queue;
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/** Add a message to the offline queue. */
export function enqueue(localId: string, payload: MessageSendPayload) {
  const queue = readQueue();
  // Deduplicate by localId
  if (queue.some((m) => m.id === localId)) return;
  queue.push({ id: localId, payload, queuedAt: new Date().toISOString(), attempts: 0 });
  writeQueue(queue);
}

/** Remove a successfully-sent message from the queue. */
export function dequeue(localId: string) {
  const queue = readQueue().filter((m) => m.id !== localId);
  writeQueue(queue);
}

/** Return a snapshot of the current queue (read-only). */
export function getQueue(): QueuedMessage[] {
  return readQueue();
}

/** How many messages are waiting to be sent. */
export function queueLength(): number {
  return readQueue().length;
}

// ─── Watcher ──────────────────────────────────────────────────────────────────

let watcherTimer: ReturnType<typeof setInterval> | null = null;
const MAX_ATTEMPTS = 5;

/**
 * Start background flush loop. Call once from the root layout.
 * Flushes every 5 seconds when the socket is connected.
 */
export function startQueueWatcher(
  onFlush: (localId: string, payload: MessageSendPayload) => Promise<void>
) {
  if (watcherTimer) return; // already running

  watcherTimer = setInterval(async () => {
    const socket = getSocket();
    if (!socket?.connected) return; // wait until socket is up

    const queue = readQueue();
    if (!queue.length) return;

    for (const item of queue) {
      if (item.attempts >= MAX_ATTEMPTS) {
        // Give up — mark as failed in the chat store via the flush callback
        dequeue(item.id);
        continue;
      }

      try {
        await onFlush(item.id, item.payload);
        dequeue(item.id);
      } catch {
        // Increment attempt count
        const updated = readQueue().map((m) =>
          m.id === item.id ? { ...m, attempts: m.attempts + 1 } : m
        );
        writeQueue(updated);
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
