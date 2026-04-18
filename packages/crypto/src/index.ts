/**
 * @toriapp/crypto — Client-side E2E encryption
 *
 * All encryption/decryption happens ON THE CLIENT.
 * The server only ever sees ciphertext blobs.
 *
 * Strategy: Signal Protocol via @signalapp/libsignal-client
 * Fallback MVP: AES-256-GCM with X25519 key exchange
 */

export * from './aes';
// export * from './signal'; // Phase 2 — full Signal Protocol
