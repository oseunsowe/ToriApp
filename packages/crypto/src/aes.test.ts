/**
 * AES-256-GCM encryption tests
 *
 * These run in Node.js 20 which has built-in `crypto.subtle`.
 * Tests verify: round-trip correctness, IV uniqueness, wrong-key rejection.
 */
import { describe, it, expect } from 'vitest';
import { generateKey, exportKey, importKey, encrypt, decrypt } from './aes';

describe('AES-256-GCM', () => {
  it('round-trips plaintext correctly', async () => {
    const key = await generateKey();
    const plaintext = 'Hello from Abuja! How e dey? 🇳🇬';
    const ciphertext = await encrypt(plaintext, key);
    const decrypted = await decrypt(ciphertext, key);
    expect(decrypted).toBe(plaintext);
  });

  it('produces different ciphertext for same plaintext (IV randomness)', async () => {
    const key = await generateKey();
    const plaintext = 'test message';
    const c1 = await encrypt(plaintext, key);
    const c2 = await encrypt(plaintext, key);
    expect(c1).not.toBe(c2); // Different IVs → different outputs
  });

  it('round-trips empty string', async () => {
    const key = await generateKey();
    const ciphertext = await encrypt('', key);
    const decrypted = await decrypt(ciphertext, key);
    expect(decrypted).toBe('');
  });

  it('round-trips unicode (Yoruba/Pidgin characters)', async () => {
    const key = await generateKey();
    const text = 'Ẹ káàárọ̀! Báwo ni? ₦500 ayọ̀ mi';
    const ciphertext = await encrypt(text, key);
    expect(await decrypt(ciphertext, key)).toBe(text);
  });

  it('throws when decrypting with wrong key', async () => {
    const key1 = await generateKey();
    const key2 = await generateKey();
    const ciphertext = await encrypt('secret message', key1);
    await expect(decrypt(ciphertext, key2)).rejects.toThrow();
  });

  it('throws when ciphertext is tampered (GCM authentication tag check)', async () => {
    const key = await generateKey();
    const ciphertext = await encrypt('tamper test', key);
    // Flip a byte in the middle of the base64 payload
    const bytes = Array.from(atob(ciphertext), (c) => c.charCodeAt(0));
    bytes[20] = bytes[20] ^ 0xff; // Flip bits
    const tampered = btoa(String.fromCharCode(...bytes));
    await expect(decrypt(tampered, key)).rejects.toThrow();
  });

  it('exports and re-imports key identically', async () => {
    const key = await generateKey();
    const plaintext = 'export/import round-trip';
    const ciphertext = await encrypt(plaintext, key);

    const exported = await exportKey(key);
    const reimported = await importKey(exported);
    const decrypted = await decrypt(ciphertext, reimported);
    expect(decrypted).toBe(plaintext);
  });

  it('exported key is a valid base64 string of expected length', async () => {
    const key = await generateKey();
    const exported = await exportKey(key);
    // AES-256 raw key = 32 bytes → base64 = 44 chars (with padding)
    expect(typeof exported).toBe('string');
    expect(exported.length).toBe(44);
  });
});
