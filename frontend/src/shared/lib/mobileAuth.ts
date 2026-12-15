const MOBILE_TOKEN_KEY = 'encg_mobile_auth_token_v1';

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
}

/**
 * Returns true strictly inside a native Capacitor Android/iOS APK WebView
 * (where cross-origin SameSite=Lax cookies to https://erp.irsale.fr are blocked by WebView).
 * Uses the global window.Capacitor bridge injected natively by Capacitor (zero bundler dependency).
 * On standard web browsers, this returns false and auth remains 100% HttpOnly cookies.
 */
export function isNativeMobileApp(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
    if (typeof cap?.isNativePlatform === 'function') {
      return cap.isNativePlatform();
    }
    if (window.location.protocol === 'capacitor:') {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function getMobileAuthToken(): string | null {
  if (!isNativeMobileApp()) return null;
  try {
    return window.localStorage.getItem(MOBILE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setMobileAuthToken(token?: string | null): void {
  if (!isNativeMobileApp() || !token) return;
  try {
    window.localStorage.setItem(MOBILE_TOKEN_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function clearMobileAuthToken(): void {
  try {
    window.localStorage.removeItem(MOBILE_TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}
