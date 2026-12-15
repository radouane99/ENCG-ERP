/**
 * Lightweight, user-scoped offline cache for critical campus mobile screens
 * (Student QR Card & Student Timetable) when students have no 4G/Wi-Fi in amphitheaters.
 */

export interface OfflineCacheEnvelope<T> {
  data: T;
  cachedAt: string;
}

const PREFIX = 'encg_offline_v1:';

export function buildUserCacheKey(scope: string, userId?: string | number | null): string {
  const uid = userId ? String(userId) : 'anon';
  return `${PREFIX}${uid}:${scope}`;
}

export function saveOfflineCache<T>(key: string, data: T): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const envelope: OfflineCacheEnvelope<T> = {
      data,
      cachedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(key, JSON.stringify(envelope));
  } catch {
    // Ignore quota or private mode storage errors
  }
}

export function loadOfflineCache<T>(key: string): OfflineCacheEnvelope<T> | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineCacheEnvelope<T>;
    if (!parsed || typeof parsed !== 'object' || !('data' in parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function formatOfflineSyncTime(iso?: string | null): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}
