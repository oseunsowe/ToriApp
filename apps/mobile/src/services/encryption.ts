/**
 * Toriapp E2E Encryption — @noble/curves + @noble/ciphers
 *
 * Uses ECDH (secp256k1) for key exchange + AES-256-GCM for message encryption.
 * Private key never leaves the device (stored in SecureStore / Keystore).
 * Server only ever stores ciphertext — cannot read messages.
 */
import { secp256k1 } from '@noble/curves/secp256k1';
import { gcm } from '@noble/ciphers/aes';
import { sha256 } from '@noble/hashes/sha256';
import { hkdf } from '@noble/hashes/hkdf';
import { savePrivateKey, getPrivateKey } from './keychain';

// ─── Key generation ───────────────────────────────────────────────────────────

export async function generateKeyPair(): Promise<{ publicKeyHex: string }> {
  const privateKey = secp256k1.utils.randomPrivateKey();
  const publicKey = secp256k1.getPublicKey(privateKey, true); // compressed

  await savePrivateKey(Buffer.from(privateKey).toString('hex'));

  return { publicKeyHex: Buffer.from(publicKey).toString('hex') };
}

export async function getPublicKey(): Promise<string | null> {
  const privHex = await getPrivateKey();
  if (!privHex) return null;
  const privateKey = Buffer.from(privHex, 'hex');
  const publicKey = secp256k1.getPublicKey(privateKey, true);
  return Buffer.from(publicKey).toString('hex');
}

// ─── Shared secret derivation ─────────────────────────────────────────────────

async function deriveSharedKey(recipientPublicKeyHex: string): Promise<Uint8Array> {
  const privHex = await getPrivateKey();
  if (!privHex) throw new Error('No private key — run generateKeyPair() first.');

  const privateKey = Buffer.from(privHex, 'hex');
  const recipPubKey = Buffer.from(recipientPublicKeyHex, 'hex');

  // ECDH shared secret
  const sharedPoint = secp256k1.getSharedSecret(privateKey, recipPubKey);

  // HKDF to derive a 256-bit key
  return hkdf(sha256, sharedPoint, undefined, new TextEncoder().encode('toriapp-v1'), 32);
}

// ─── Encrypt ──────────────────────────────────────────────────────────────────

export async function encryptMessage(
  plaintext: string,
  recipientPublicKeyHex: string
): Promise<string> {
  const key = await deriveSharedKey(recipientPublicKeyHex);
  const iv = crypto.getRandomValues(new Uint8Array(12)); // 96-bit nonce for GCM
  const cipher = gcm(key, iv);
  const cipherBytes = cipher.encrypt(new TextEncoder().encode(plaintext));

  // Pack: base64(iv + ciphertext)
  const combined = new Uint8Array(12 + cipherBytes.length);
  combined.set(iv, 0);
  combined.set(cipherBytes, 12);
  return Buffer.from(combined).toString('base64');
}

// ─── Decrypt ──────────────────────────────────────────────────────────────────

export async function decryptMessage(
  ciphertextB64: string,
  senderPublicKeyHex: string
): Promise<string> {
  const key = await deriveSharedKey(senderPublicKeyHex);
  const combined = Buffer.from(ciphertextB64, 'base64');

  const iv = combined.subarray(0, 12);
  const cipherBytes = combined.subarray(12);

  const cipher = gcm(key, iv);
  const plaintext = cipher.decrypt(cipherBytes);
  return new TextDecoder().decode(plaintext);
}

// ─── Group messages (AES key per group, encrypted per member) ────────────────

export async function generateGroupKey(): Promise<string> {
  const key = crypto.getRandomValues(new Uint8Array(32));
  return Buffer.from(key).toString('hex');
}

export async function encryptWithGroupKey(plaintext: string, groupKeyHex: string): Promise<string> {
  const key = Buffer.from(groupKeyHex, 'hex');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = gcm(key, iv);
  const cipherBytes = cipher.encrypt(new TextEncoder().encode(plaintext));

  const combined = new Uint8Array(12 + cipherBytes.length);
  combined.set(iv, 0);
  combined.set(cipherBytes, 12);
  return Buffer.from(combined).toString('base64');
}

export async function decryptWithGroupKey(ciphertextB64: string, groupKeyHex: string): Promise<string> {
  const key = Buffer.from(groupKeyHex, 'hex');
  const combined = Buffer.from(ciphertextB64, 'base64');
  const iv = combined.subarray(0, 12);
  const cipherBytes = combined.subarray(12);
  const cipher = gcm(key, iv);
  return new TextDecoder().decode(cipher.decrypt(cipherBytes));
}
