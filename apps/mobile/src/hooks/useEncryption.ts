/**
 * useEncryption — E2EE operations hook
 *
 * Wraps encryption.ts service with React-friendly ergonomics.
 * Ensures key pair exists on first use (generates if missing).
 * Caches the local public key so components don't re-fetch SecureStore each render.
 */
import { useState, useEffect, useCallback } from 'react';
import {
  generateKeyPair,
  getPublicKey,
  encryptMessage,
  decryptMessage,
  encryptWithGroupKey,
  decryptWithGroupKey,
} from '../services/encryption';
import { api } from '../services/api';

interface UseEncryptionReturn {
  /** Local user's public key (hex) — ready to share with server */
  localPublicKey: string | null;
  /** True while key generation is running */
  isGenerating: boolean;
  /** Encrypt a plaintext message for a direct conversation recipient */
  encrypt: (plaintext: string, recipientPublicKeyHex: string) => Promise<string>;
  /** Decrypt a ciphertext received from a direct conversation sender */
  decrypt: (ciphertextB64: string, senderPublicKeyHex: string) => Promise<string>;
  /** Encrypt with a group's symmetric key */
  encryptGroup: (plaintext: string, groupKeyHex: string) => Promise<string>;
  /** Decrypt with a group's symmetric key */
  decryptGroup: (ciphertextB64: string, groupKeyHex: string) => Promise<string>;
  /** Manually regenerate the key pair (e.g. after account transfer) */
  rotateKeys: () => Promise<void>;
}

export function useEncryption(): UseEncryptionReturn {
  const [localPublicKey, setLocalPublicKey] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // ── Bootstrap: ensure key pair exists ──────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      // Check if we already have a key
      const existing = await getPublicKey();
      if (existing) {
        if (!cancelled) setLocalPublicKey(existing);
        return;
      }

      // First install — generate and register with server
      if (!cancelled) setIsGenerating(true);
      try {
        const { publicKeyHex } = await generateKeyPair();
        // Register public key with server so other users can encrypt to us
        await api.post('/users/me/public-key', { publicKeyHex });
        if (!cancelled) setLocalPublicKey(publicKeyHex);
      } finally {
        if (!cancelled) setIsGenerating(false);
      }
    }

    bootstrap();
    return () => { cancelled = true; };
  }, []);

  // ── Encrypt / Decrypt wrappers ─────────────────────────────────────────────

  const encrypt = useCallback(
    (plaintext: string, recipientPublicKeyHex: string) =>
      encryptMessage(plaintext, recipientPublicKeyHex),
    []
  );

  const decrypt = useCallback(
    (ciphertextB64: string, senderPublicKeyHex: string) =>
      decryptMessage(ciphertextB64, senderPublicKeyHex),
    []
  );

  const encryptGroup = useCallback(
    (plaintext: string, groupKeyHex: string) =>
      encryptWithGroupKey(plaintext, groupKeyHex),
    []
  );

  const decryptGroup = useCallback(
    (ciphertextB64: string, groupKeyHex: string) =>
      decryptWithGroupKey(ciphertextB64, groupKeyHex),
    []
  );

  // ── Key rotation ───────────────────────────────────────────────────────────

  const rotateKeys = useCallback(async () => {
    setIsGenerating(true);
    try {
      const { publicKeyHex } = await generateKeyPair();
      await api.post('/users/me/public-key', { publicKeyHex });
      setLocalPublicKey(publicKeyHex);
    } finally {
      setIsGenerating(false);
    }
  }, []);

  return {
    localPublicKey,
    isGenerating,
    encrypt,
    decrypt,
    encryptGroup,
    decryptGroup,
    rotateKeys,
  };
}

// ─── Standalone helper: fetch a user's public key from server ─────────────────
// Cached in module memory so we don't hammer the API for every message.

const pubKeyCache = new Map<string, string>();

export async function fetchPublicKey(userId: string): Promise<string> {
  if (pubKeyCache.has(userId)) return pubKeyCache.get(userId)!;

  const res = await api.get<{ data: { publicKeyHex: string } }>(`/users/${userId}/public-key`);
  const { publicKeyHex } = res.data.data;
  pubKeyCache.set(userId, publicKeyHex);
  return publicKeyHex;
}

/** Invalidate cached key (e.g. after key rotation event received via socket) */
export function invalidatePublicKeyCache(userId: string) {
  pubKeyCache.delete(userId);
}
