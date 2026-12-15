import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@shared/lib/utils';

interface PullToRefreshProps {
  scrollContainerRef: React.RefObject<HTMLElement | null>;
}

const TRIGGER_PX = 68;
const MAX_PULL_PX = 104;

/**
 * Native-feel mobile Pull-to-Refresh indicator attached to the AppShell main scroll container.
 * Pull down at top of screen to refresh active TanStack Query data without a hard page reload.
 */
export default function PullToRefresh({ scrollContainerRef }: PullToRefreshProps) {
  const queryClient = useQueryClient();
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const startYRef = useRef<number | null>(null);
  const pullingRef = useRef(false);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const onTouchStart = (e: TouchEvent) => {
      if (refreshing || e.touches.length !== 1) return;
      if (el.scrollTop > 2) return;
      startYRef.current = e.touches[0].clientY;
      pullingRef.current = true;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pullingRef.current || startYRef.current === null || refreshing) return;
      if (el.scrollTop > 2) {
        pullingRef.current = false;
        setPullDistance(0);
        return;
      }
      const delta = e.touches[0].clientY - startYRef.current;
      if (delta > 8) {
        // Rubber-band resistance
        const damped = Math.min(MAX_PULL_PX, Math.round(delta * 0.48));
        setPullDistance(damped);
      } else {
        setPullDistance(0);
      }
    };

    const onTouchEnd = async () => {
      if (!pullingRef.current) return;
      pullingRef.current = false;
      startYRef.current = null;

      if (pullDistance >= TRIGGER_PX && !refreshing) {
        setRefreshing(true);
        setPullDistance(52);
        try {
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate(12);
          }
          await queryClient.invalidateQueries();
          await new Promise((r) => setTimeout(r, 450));
        } finally {
          setRefreshing(false);
          setPullDistance(0);
        }
      } else {
        setPullDistance(0);
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [scrollContainerRef, pullDistance, refreshing, queryClient]);

  if (pullDistance <= 4 && !refreshing) return null;

  const ready = pullDistance >= TRIGGER_PX;

  return (
    <div
      className="lg:hidden pointer-events-none flex justify-center overflow-hidden transition-[height] duration-150"
      style={{ height: `${Math.max(pullDistance, refreshing ? 52 : 0)}px` }}
      aria-live="polite"
    >
      <div className="my-auto inline-flex items-center gap-2 rounded-full bg-[#0c2340] px-3.5 py-1.5 text-[11px] font-semibold text-amber-200 shadow-lg ring-1 ring-amber-400/30">
        <RefreshCw
          className={cn(
            'w-3.5 h-3.5 text-amber-300 transition-transform duration-200',
            refreshing && 'animate-spin',
            !refreshing && ready && 'rotate-180'
          )}
        />
        <span>
          {refreshing
            ? 'Actualisation…'
            : ready
              ? 'Relâcher pour actualiser'
              : 'Tirer pour actualiser'}
        </span>
      </div>
    </div>
  );
}
