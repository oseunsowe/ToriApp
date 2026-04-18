/**
 * useMessages — Message CRUD + decrypt-on-load
 *
 * Responsibilities:
 * 1. Fetch message history from API (cursor-based pagination)
 * 2. Decrypt each message ciphertext on the device before storing plaintext
 * 3. Expose send/delete/react helpers that apply optimistic updates
 * 4. Handle group vs direct decryption paths
 */
import { useState, useCallback, useRef, useEffect } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import { decryptMessage, decryptWithGroupKey } from '../services/encryption';
import { useChatStore, type LocalMessage } from '../stores/chatStore';
import { useAuthStore } from '../stores/authStore';
import { getSocket } from './useSocket';
import { enqueue } from '../services/offlineQueue';
import type { WireMessage } from '@toriapp/shared';

const PAGE_SIZE = 40;

interface UseMessagesOptions {
  conversationId: string;
  conversationType: 'direct' | 'group' | 'broadcast' | 'ajo';
  /** For direct convos: the other participant's public key (hex) */
  peerPublicKeyHex?: string;
  /** For group convos: the group's symmetric key (hex) */
  groupKeyHex?: string;
}

export function useMessages({
  conversationId,
  conversationType,
  peerPublicKeyHex,
  groupKeyHex,
}: UseMessagesOptions) {
  const myUserId = useAuthStore((s) => s.user?.id ?? '');
  const { addMessage, updateMessageStatus, deleteMessageLocally, addReaction, removeReaction } =
    useChatStore.getState();
  const messages = useChatStore((s) => s.messages[conversationId] ?? []);
  const [isSending, setIsSending] = useState(false);
  const decryptedIds = useRef(new Set<string>());

  // ── Decrypt helper ─────────────────────────────────────────────────────────

  async function decrypt(msg: WireMessage): Promise<string | undefined> {
    if (msg.deletedForEveryone) return undefined;
    if (!msg.ciphertext) return undefined;
    // Only text, image, and voice_note messages are E2E encrypted
    const encryptedTypes: WireMessage['type'][] = ['text', 'image', 'voice_note'];
    if (!encryptedTypes.includes(msg.type)) {
      // payment / system messages carry plaintext metadata
      return msg.ciphertext;
    }

    try {
      if (conversationType === 'direct' && peerPublicKeyHex) {
        // Use sender's public key for ECDH — if we are the sender, peer's key still works
        // because ECDH(ourPriv, peerPub) == ECDH(peerPriv, ourPub)
        return await decryptMessage(msg.ciphertext, peerPublicKeyHex);
      }
      if ((conversationType === 'group' || conversationType === 'ajo') && groupKeyHex) {
        return await decryptWithGroupKey(msg.ciphertext, groupKeyHex);
      }
    } catch {
      return '🔒 Unable to decrypt';
    }
    return undefined;
  }

  // ── Fetch + decrypt page of messages ──────────────────────────────────────

  const {
    data: queryData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useInfiniteQuery({
    queryKey: ['messages', conversationId],
    queryFn: async ({ pageParam }: { pageParam: string | undefined }) => {
      const res = await api.get<{ data: { messages: WireMessage[]; nextCursor?: string } }>(
        `/messages/${conversationId}`,
        { params: { cursor: pageParam, limit: PAGE_SIZE } }
      );
      return res.data.data;
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: { messages: WireMessage[]; nextCursor?: string }) => last.nextCursor,
  });

  // Decrypt newly loaded pages (TanStack Query v5 removed onSuccess)
  useEffect(() => {
    if (!queryData) return;
    const latestPage = queryData.pages[queryData.pages.length - 1];
    if (!latestPage) return;

    (async () => {
      for (const wire of latestPage.messages) {
        if (decryptedIds.current.has(wire.id)) continue;
        decryptedIds.current.add(wire.id);

        const plaintext = await decrypt(wire);
        addMessage({
          id: wire.id,
          localId: wire.id,
          conversationId,
          senderId: wire.senderId,
          type: wire.type,
          text: plaintext,
          replyToId: wire.replyToId,
          status: 'read',
          createdAt: new Date(wire.createdAt),
          reactions: wire.reactions ?? [],
          deletedForMe: false,
          deletedForEveryone: wire.deletedForEveryone,
        });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryData?.pages.length]);

  // ── Send message ───────────────────────────────────────────────────────────

  const sendMessage = useCallback(
    async (options: {
      ciphertext: string; // already encrypted by caller (via useEncryption)
      plaintext: string;  // optimistic display
      type?: LocalMessage['type'];
      replyToId?: string;
      mediaUrl?: string;
    }) => {
      const localId = `local_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const optimistic: LocalMessage = {
        id: localId,
        localId,
        conversationId,
        senderId: myUserId,
        type: options.type ?? 'text',
        text: options.plaintext,
        mediaUrl: options.mediaUrl,
        replyToId: options.replyToId,
        status: 'sending',
        createdAt: new Date(),
        reactions: [],
        deletedForMe: false,
        deletedForEveryone: false,
      };

      addMessage(optimistic);
      setIsSending(true);

      const sendPayload = {
        localId,
        conversationId,
        ciphertext: options.ciphertext,
        type: options.type ?? 'text',
        replyToId: options.replyToId,
      };

      try {
        const socket = getSocket();
        if (!socket?.connected) {
          // No connection — queue for later, keep optimistic bubble visible
          enqueue(localId, sendPayload);
          updateMessageStatus(conversationId, localId, 'failed');
          return;
        }

        socket.emit(
          'message:send',
          sendPayload,
          (ack) => {
            if (ack.ok && ack.messageId) {
              updateMessageStatus(conversationId, localId, 'sent');
              // Replace localId with server id
              useChatStore.setState((s) => {
                const msgs = s.messages[conversationId]?.map((m) =>
                  m.localId === localId ? { ...m, id: ack.messageId! } : m
                );
                if (!msgs) return s;
                return { messages: { ...s.messages, [conversationId]: msgs } };
              });
            } else {
              // Server rejected — queue for retry
              enqueue(localId, sendPayload);
              updateMessageStatus(conversationId, localId, 'failed');
            }
          }
        );
      } catch {
        enqueue(localId, sendPayload);
        updateMessageStatus(conversationId, localId, 'failed');
      } finally {
        setIsSending(false);
      }
    },
    [conversationId, myUserId, addMessage, updateMessageStatus]
  );

  // ── Delete for me ──────────────────────────────────────────────────────────

  const deleteForMe = useCallback(
    async (messageId: string) => {
      deleteMessageLocally(conversationId, messageId);
      try {
        await api.delete(`/messages/${messageId}/me`);
      } catch {
        // Best-effort; local state already updated
      }
    },
    [conversationId, deleteMessageLocally]
  );

  // ── Delete for everyone ────────────────────────────────────────────────────

  const deleteForEveryone = useCallback(
    async (messageId: string) => {
      useChatStore.setState((s) => {
        const msgs = s.messages[conversationId]?.map((m) =>
          m.id === messageId ? { ...m, deletedForEveryone: true, text: undefined } : m
        );
        if (!msgs) return s;
        return { messages: { ...s.messages, [conversationId]: msgs } };
      });
      try {
        await api.delete(`/messages/${messageId}/everyone`);
      } catch {
        // Revert on failure
        useChatStore.setState((s) => {
          const msgs = s.messages[conversationId]?.map((m) =>
            m.id === messageId ? { ...m, deletedForEveryone: false } : m
          );
          if (!msgs) return s;
          return { messages: { ...s.messages, [conversationId]: msgs } };
        });
      }
    },
    [conversationId]
  );

  // ── React to message ───────────────────────────────────────────────────────

  const react = useCallback(
    async (messageId: string, emoji: string) => {
      addReaction(conversationId, messageId, emoji, myUserId);
      try {
        await api.post(`/messages/${messageId}/reactions`, { emoji });
      } catch {
        removeReaction(conversationId, messageId, myUserId);
      }
    },
    [conversationId, myUserId, addReaction, removeReaction]
  );

  const unreact = useCallback(
    async (messageId: string) => {
      removeReaction(conversationId, messageId, myUserId);
      try {
        await api.delete(`/messages/${messageId}/reactions`);
      } catch {
        // Re-fetch reactions on failure — don't bother reverting locally
      }
    },
    [conversationId, myUserId, removeReaction]
  );

  return {
    messages,
    isLoading,
    isSending,
    isFetchingNextPage,
    hasNextPage,
    loadMore: fetchNextPage,
    sendMessage,
    deleteForMe,
    deleteForEveryone,
    react,
    unreact,
  };
}
