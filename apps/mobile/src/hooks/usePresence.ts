/**
 * usePresence — Online/offline status for one or many users
 *
 * Presence data arrives via socket (user:presence events) — this hook
 * subscribes to the chatStore which is updated by useSocket.
 *
 * For one-off lookups (e.g. conversation header), use `useUserPresence(userId)`.
 * For bulk (e.g. member list), use `usePresenceMap(userIds)`.
 */
import { useCallback, useEffect, useRef } from 'react';
import { useChatStore } from '../stores/chatStore';
import { getSocket } from './useSocket';
import { api } from '../services/api';

interface PresenceState {
  isOnline: boolean;
  lastSeen?: Date;
}

// Module-level cache: userId → presence
// Populated from both socket events and API fallback
const presenceCache = new Map<string, PresenceState>();

/** Subscribe to presence for a single user. Returns { isOnline, lastSeen }. */
export function useUserPresence(userId: string | undefined): PresenceState {
  const conversations = useChatStore((s) => s.conversations);

  // Try to find presence from conversation list (direct chats store isOnline)
  const convo = conversations.find(
    (c) => c.type === 'direct' && c.id.includes(userId ?? '')
  );

  if (!userId) return { isOnline: false };

  // Prefer socket-pushed cache
  const cached = presenceCache.get(userId);

  return {
    isOnline: cached?.isOnline ?? convo?.isOnline ?? false,
    lastSeen: cached?.lastSeen,
  };
}

/** Subscribe to presence for a list of users. Returns a Map<userId, PresenceState>. */
export function usePresenceMap(userIds: string[]): Map<string, PresenceState> {
  const result = new Map<string, PresenceState>();
  for (const id of userIds) {
    result.set(id, presenceCache.get(id) ?? { isOnline: false });
  }
  // Re-render on any conversation update (coarse; good enough for lists)
  useChatStore((s) => s.conversations.length);
  return result;
}

/**
 * Hook to request presence for users not yet tracked.
 * Call from a conversation header or member list component.
 * Subscribes to the socket room for each userId.
 */
export function usePresenceSubscription(userIds: string[]) {
  const fetchedRef = useRef(new Set<string>());

  useEffect(() => {
    const toFetch = userIds.filter((id) => !fetchedRef.current.has(id));
    if (!toFetch.length) return;

    toFetch.forEach((id) => fetchedRef.current.add(id));

    // Ask server for current presence via API (socket events only fire on change)
    api
      .post<{ data: Record<string, { isOnline: boolean; lastSeenAt?: string }> }>(
        '/users/presence/bulk',
        { userIds: toFetch }
      )
      .then(({ data }) => {
        Object.entries(data.data).forEach(([id, p]) => {
          presenceCache.set(id, {
            isOnline: p.isOnline,
            lastSeen: p.lastSeenAt ? new Date(p.lastSeenAt) : undefined,
          });
        });
      })
      .catch(() => {
        // Non-fatal; presence is best-effort
      });
  }, [userIds.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Update the cache when socket fires user:presence events */
export function updatePresenceCache(userId: string, state: PresenceState) {
  presenceCache.set(userId, state);
}

/**
 * Heartbeat sender — call once from root layout to maintain our own presence.
 * Returns a cleanup function.
 */
export function startPresenceHeartbeat(): () => void {
  const HEARTBEAT_INTERVAL_MS = 30_000;

  const id = setInterval(() => {
    const socket = getSocket();
    if (socket?.connected) {
      socket.emit('presence:heartbeat');
    }
  }, HEARTBEAT_INTERVAL_MS);

  return () => clearInterval(id);
}

/**
 * Hook version of heartbeat for use in root _layout.tsx
 */
export function usePresenceHeartbeat() {
  useEffect(() => {
    const stop = startPresenceHeartbeat();
    return stop;
  }, []);
}

// ─── Format last seen ─────────────────────────────────────────────────────────

export function formatLastSeen(lastSeen: Date | undefined): string {
  if (!lastSeen) return 'last seen recently';

  const diffMs = Date.now() - lastSeen.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHr = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHr / 24);

  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `last seen ${diffMin}m ago`;
  if (diffHr < 24) return `last seen ${diffHr}h ago`;
  if (diffDays === 1) return 'last seen yesterday';
  return `last seen ${lastSeen.toLocaleDateString('en-NG')}`;
}
