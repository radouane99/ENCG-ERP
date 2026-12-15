export const PIN_HASH_PREFIX = 'encg_pin_hash_v1:';
export const PIN_LOCKED_PREFIX = 'encg_pin_locked_v1:';

export async function hashPin(pin: string, userId: string | number): Promise<string> {
  const input = `ENCG-FES-PIN:${userId}:${pin}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv_${(hash >>> 0).toString(16)}`;
}

export function hasUserPin(userId?: string | number | null): boolean {
  if (!userId || typeof window === 'undefined') return false;
  try {
    return Boolean(window.localStorage.getItem(`${PIN_HASH_PREFIX}${userId}`));
  } catch {
    return false;
  }
}

export function clearUserPin(userId?: string | number | null): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${PIN_HASH_PREFIX}${userId}`);
    window.sessionStorage.removeItem(`${PIN_LOCKED_PREFIX}${userId}`);
  } catch {
    // ignore storage errors
  }
}
