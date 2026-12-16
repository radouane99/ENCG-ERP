import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import api from '@shared/lib/api';
import { isNativeMobileApp } from '@shared/lib/mobileAuth';

const SESSION_KEY_STORAGE = 'encg_visit_session_key_v1';
const HEARTBEAT_INTERVAL_MS = 45_000;

function getOrCreateSessionKey(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY_STORAGE);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
    window.sessionStorage.setItem(SESSION_KEY_STORAGE, generated);
    return generated;
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
  }
}

function detectDeviceType(): 'desktop' | 'mobile' | 'tablet' | 'apk' {
  if (isNativeMobileApp()) return 'apk';
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet/.test(ua)) return 'tablet';
  if (/mobi|android|iphone/.test(ua)) return 'mobile';
  return 'desktop';
}

/**
 * Silently reports page views and periodic active heartbeats to /api/v1/telemetry/heartbeat
 * so the Global Control Center displays real-time visitors, IPs, pages, and time spent.
 */
export function useVisitTracker(): void {
  const location = useLocation();
  const pathRef = useRef(location.pathname);

  useEffect(() => {
    pathRef.current = location.pathname;
  }, [location.pathname]);

  // Send immediate pageview on route change
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sessionKey = getOrCreateSessionKey();
    void api
      .post(
        '/v1/telemetry/heartbeat',
        {
          session_key: sessionKey,
          path: location.pathname,
          title: document.title || '',
          is_pageview: true,
          device_type: detectDeviceType(),
        },
        { suppressToast: true } as any
      )
      .catch(() => {
        // Telemetry must never interrupt user navigation
      });
  }, [location.pathname]);

  // Periodic active heartbeat every 45s while visible
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sessionKey = getOrCreateSessionKey();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void api
        .post(
          '/v1/telemetry/heartbeat',
          {
            session_key: sessionKey,
            path: pathRef.current,
            title: document.title || '',
            is_pageview: false,
            device_type: detectDeviceType(),
          },
          { suppressToast: true } as any
        )
        .catch(() => {});
    }, HEARTBEAT_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, []);
}
