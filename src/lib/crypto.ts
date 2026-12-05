import type { AppState } from '../types';

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export async function encryptSnapshot(value: unknown, passphrase: string): Promise<string> {
  if (!globalThis.crypto?.subtle)
    throw new Error('Encrypted sync requires a secure browser context (HTTPS or localhost).');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(JSON.stringify(value)),
  );
  return JSON.stringify({
    version: 1,
    algorithm: 'AES-GCM',
    kdf: 'PBKDF2-SHA-256',
    iterations: 250000,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipher)),
  });
}

export async function decryptSnapshot(envelopeText: string, passphrase: string): Promise<AppState> {
  if (!globalThis.crypto?.subtle)
    throw new Error('Encrypted sync requires a secure browser context (HTTPS or localhost).');
  const envelope = JSON.parse(envelopeText) as {
    version: number;
    salt: string;
    iv: string;
    ciphertext: string;
    iterations?: number;
  };
  if (envelope.version !== 1 || !envelope.salt || !envelope.iv || !envelope.ciphertext)
    throw new Error('This is not a supported encrypted CV Builder backup.');
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: base64ToBytes(envelope.salt),
      iterations: envelope.iterations || 250000,
      hash: 'SHA-256',
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const clear = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(envelope.iv) },
    key,
    base64ToBytes(envelope.ciphertext),
  );
  const parsed = JSON.parse(new TextDecoder().decode(clear)) as Record<string, unknown>;
  // Backups from before people existed have one "profile"; newer ones have "people".
  if (
    (!parsed.profile && !Array.isArray(parsed.people)) ||
    !Array.isArray(parsed.documents) ||
    !parsed.documents.length
  )
    throw new Error(
      'The synced backup is incomplete, so it was not opened. Upload a fresh copy from the other device and try again.',
    );
  return parsed as unknown as AppState;
}

export function encodeShareData(value: unknown): string {
  return bytesToBase64(new TextEncoder().encode(JSON.stringify(value)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}
