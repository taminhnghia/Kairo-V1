const PBKDF2_ITERATIONS = 120_000;
const VERIFIER_PLAINTEXT = 'VELOCE_VAULT_KEY_OK_V1';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function generateSalt(): string {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return bytesToBase64(salt);
}

export async function deriveVaultKey(passphrase: string, saltBase64: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  const salt = base64ToBytes(saltBase64);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptSecret(
  plaintext: string,
  key: CryptoKey
): Promise<{ cipherText: string; iv: string }> {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plaintext);

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    encoded
  );

  return {
    cipherText: bytesToBase64(new Uint8Array(encrypted)),
    iv: bytesToBase64(iv),
  };
}

export async function decryptSecret(
  cipherText: string,
  ivBase64: string,
  key: CryptoKey
): Promise<string> {
  const iv = base64ToBytes(ivBase64);
  const data = base64ToBytes(cipherText);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    data.buffer as ArrayBuffer
  );
  return new TextDecoder().decode(decrypted);
}

export async function createKeyVerifier(key: CryptoKey): Promise<string> {
  const { cipherText, iv } = await encryptSecret(VERIFIER_PLAINTEXT, key);
  return `${iv}.${cipherText}`;
}

export async function verifyVaultKey(key: CryptoKey, verifier: string): Promise<boolean> {
  const parts = verifier.split('.');
  if (parts.length !== 2) return false;
  try {
    const plain = await decryptSecret(parts[1], parts[0], key);
    return plain === VERIFIER_PLAINTEXT;
  } catch {
    return false;
  }
}

export function generateStrongPassword(options: {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
}): string {
  const sets: string[] = [];
  if (options.lowercase) sets.push('abcdefghijkmnopqrstuvwxyz');
  if (options.uppercase) sets.push('ABCDEFGHJKLMNPQRSTUVWXYZ');
  if (options.numbers) sets.push('23456789');
  if (options.symbols) sets.push('!@#$%^&*-_=+?');

  const pool = sets.join('') || 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const length = Math.max(8, Math.min(40, options.length));
  const randomValues = new Uint32Array(length);
  crypto.getRandomValues(randomValues);

  const chars: string[] = [];
  for (let i = 0; i < length; i += 1) {
    chars.push(pool[randomValues[i] % pool.length]);
  }
  return chars.join('');
}

export function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
  level: 'weak' | 'fair' | 'strong';
} {
  if (!password) return { score: 0, label: 'Chưa có', level: 'weak' };
  let score = 0;
  if (password.length >= 8) score += 20;
  if (password.length >= 12) score += 20;
  if (password.length >= 16) score += 15;
  if (/[a-z]/.test(password)) score += 10;
  if (/[A-Z]/.test(password)) score += 10;
  if (/[0-9]/.test(password)) score += 10;
  if (/[^a-zA-Z0-9]/.test(password)) score += 15;

  const clamped = Math.min(100, score);
  if (clamped >= 75) return { score: clamped, label: 'Rất mạnh', level: 'strong' };
  if (clamped >= 45) return { score: clamped, label: 'Trung bình', level: 'fair' };
  return { score: clamped, label: 'Yếu', level: 'weak' };
}
