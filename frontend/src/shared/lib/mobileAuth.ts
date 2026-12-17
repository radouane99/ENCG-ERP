const MOBILE_TOKEN_KEY = 'encg_mobile_auth_token_v1';
export const MOBILE_APP_VERSION = '1.2.0';

export function isNewerSemver(latest?: string | null, current: string = MOBILE_APP_VERSION): boolean {
  if (!latest) return false;
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('.')
      .map((part) => Number.parseInt(part, 10) || 0);
  const [lMaj = 0, lMin = 0, lPat = 0] = parse(latest);
  const [cMaj = 0, cMin = 0, cPat = 0] = parse(current);
  if (lMaj !== cMaj) return lMaj > cMaj;
  if (lMin !== cMin) return lMin > cMin;
  return lPat > cPat;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  isNative?: boolean;
  platform?: string;
  getPlatform?: () => string;
}

/**
 * Returns true strictly inside a native Capacitor Android/iOS APK WebView
 * (where cross-origin SameSite=Lax cookies to https://erp.irsale.fr are blocked by WebView).
 * Uses the global window.Capacitor bridge + Capacitor WebView origin detection (zero bundler dependency).
 * On standard web browsers, this returns false and auth remains 100% HttpOnly cookies.
 */
export function isNativeMobileApp(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
    if (cap) {
      if (typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) return true;
      if (cap.isNative === true) return true;
      if (cap.platform === 'android' || cap.platform === 'ios') return true;
      if (typeof cap.getPlatform === 'function') {
        const p = cap.getPlatform();
        if (p === 'android' || p === 'ios') return true;
      }
    }
    if (window.location.protocol === 'capacitor:') return true;

    const apiUrl = String(import.meta.env.VITE_API_URL || '');
    if (
      window.location.origin === 'https://localhost' &&
      /^https?:\/\//i.test(apiUrl) &&
      !apiUrl.startsWith(window.location.origin)
    ) {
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

interface EncgNativeBridge {
  openExternalUrl?: (url: string) => void;
  saveAndOpenBase64File?: (base64Data: string, filename: string, mimeType: string) => void;
}

function getNativeBridge(): EncgNativeBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { EncgNative?: EncgNativeBridge }).EncgNative;
}

export async function saveAndOpenBlobInNativeApk(blob: Blob, filename?: string): Promise<boolean> {
  const bridge = getNativeBridge();
  if (!bridge || typeof bridge.saveAndOpenBase64File !== 'function') {
    return false;
  }

  try {
    const mime = blob.type || 'application/pdf';
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(new Error('FileReader failed'));
      reader.readAsDataURL(blob);
    });
    if (!base64) return false;
    bridge.saveAndOpenBase64File(base64, filename || `ENCG_Document_${Date.now()}.pdf`, mime);
    return true;
  } catch {
    return false;
  }
}

export async function downloadBlobUrlInNativeApk(blobUrl: string, filename?: string): Promise<boolean> {
  try {
    const response = await fetch(blobUrl);
    const blob = await response.blob();
    return await saveAndOpenBlobInNativeApk(blob, filename);
  } catch {
    return false;
  }
}

let interceptorInstalled = false;

/**
 * Inside the Android APK WebView, <a download href="blob:..."> and window.open("blob:...")
 * cannot be handled natively by Android WebView. This interceptor transparently routes ALL
 * blob downloads across the entire ERP (PDF, CSV, ZIP, ICS) to our native FileProvider bridge.
 */
export function installNativeApkBlobDownloadInterceptor(): void {
  if (interceptorInstalled || !isNativeMobileApp() || typeof window === 'undefined') return;
  interceptorInstalled = true;

  const originalAnchorClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function patchedClick(this: HTMLAnchorElement) {
    const href = this.getAttribute('href') || this.href || '';
    if (href.startsWith('blob:') && typeof getNativeBridge()?.saveAndOpenBase64File === 'function') {
      const filename = this.getAttribute('download') || `ENCG_Document_${Date.now()}.pdf`;
      void downloadBlobUrlInNativeApk(href, filename);
      return;
    }
    return originalAnchorClick.call(this);
  };

  const originalWindowOpen = window.open.bind(window);
  window.open = function patchedOpen(url?: string | URL, target?: string, features?: string) {
    const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : '';
    if (urlStr.startsWith('blob:') && typeof getNativeBridge()?.saveAndOpenBase64File === 'function') {
      void downloadBlobUrlInNativeApk(urlStr, `ENCG_Document_${Date.now()}.pdf`);
      return null;
    }
    if (
      (urlStr.startsWith('/api/') || /\/api\/.*(pdf|export|download|print|certificate|attestation)/i.test(urlStr)) &&
      typeof getNativeBridge()?.saveAndOpenBase64File === 'function'
    ) {
      const apiBase = String(import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/i, '');
      const fullUrl = urlStr.startsWith('http') ? urlStr : `${apiBase}${urlStr}`;
      const token = getMobileAuthToken();
      void fetch(fullUrl, {
        headers: {
          Accept: 'application/pdf, application/octet-stream, */*',
          'X-Client': 'mobile',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      })
        .then(async (res) => {
          if (!res.ok) return;
          const blob = await res.blob();
          const slug = urlStr.split('?')[0].split('/').filter(Boolean).slice(-2).join('_') || 'Document_ENCG';
          const filename = slug.endsWith('.pdf') ? slug : `${slug}.pdf`;
          await saveAndOpenBlobInNativeApk(blob, filename);
        })
        .catch(() => {
          // Ignore network errors on fallback interceptor
        });
      return null;
    }
    return originalWindowOpen(url, target, features);
  };
}

/**
 * Inside the Android APK (origin https://localhost), relative /storage/... URLs returned by
 * the backend would 404 on localhost. This rewrites them to https://erp.irsale.fr/storage/...
 * strictly inside the native APK so student photos, club logos, posters & invoices always load.
 */
export function rewriteNativeStorageUrls<T>(payload: T): T {
  if (!isNativeMobileApp() || payload == null) return payload;
  const apiUrl = String(import.meta.env.VITE_API_URL || '');
  if (!/^https?:\/\//i.test(apiUrl)) return payload;
  const origin = apiUrl.replace(/\/api\/?$/i, '');

  const walk = (val: unknown): unknown => {
    if (typeof val === 'string') {
      return val.startsWith('/storage/') ? `${origin}${val}` : val;
    }
    if (Array.isArray(val)) {
      return val.map(walk);
    }
    if (
      val &&
      typeof val === 'object' &&
      !(val instanceof Blob) &&
      !(val instanceof ArrayBuffer) &&
      !(val instanceof Date)
    ) {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        out[k] = walk(v);
      }
      return out;
    }
    return val;
  };

  return walk(payload) as T;
}
