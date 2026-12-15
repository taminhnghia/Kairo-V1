const PIN_LOCK_STORAGE_KEY = 'kairo_pin_lock_v1';

export interface StoredPinLock {
  salt: string;
  hash: string;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`kairo-pin::${salt}::${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toHex(digest);
}

export function getStoredPinLock(): StoredPinLock | null {
  try {
    const raw = localStorage.getItem(PIN_LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPinLock>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return { salt: parsed.salt, hash: parsed.hash };
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveBrowserPin(pin: string): Promise<StoredPinLock> {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const salt = toHex(bytes.buffer);
  const hash = await hashPin(pin, salt);
  const record: StoredPinLock = { salt, hash };
  localStorage.setItem(PIN_LOCK_STORAGE_KEY, JSON.stringify(record));
  return record;
}

export async function verifyBrowserPin(pin: string, stored: StoredPinLock): Promise<boolean> {
  const computed = await hashPin(pin, stored.salt);
  return computed === stored.hash;
}

export function clearBrowserPin(): void {
  localStorage.removeItem(PIN_LOCK_STORAGE_KEY);
}
