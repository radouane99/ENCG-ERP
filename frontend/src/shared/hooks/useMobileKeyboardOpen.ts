import { useEffect, useState } from 'react';

/**
 * Detects when the mobile on-screen keyboard is open (< 1024px)
 * so fixed bottom chrome (MobileBottomNav, floating ChatbotWidget) hides while typing
 * instead of floating above the keyboard and blocking form inputs.
 */
export function useMobileKeyboardOpen(): boolean {
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isTextInput = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      if (tag === 'TEXTAREA') return true;
      if (tag === 'INPUT') {
        const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
        return !['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'range', 'color'].includes(type);
      }
      return el.isContentEditable;
    };

    const onFocusIn = (e: FocusEvent) => {
      if (window.innerWidth < 1024 && isTextInput(e.target)) {
        setKeyboardOpen(true);
      }
    };

    const onFocusOut = () => {
      // Slight delay so moving between two inputs doesn't flicker the nav bar
      window.setTimeout(() => {
        if (!isTextInput(document.activeElement)) {
          setKeyboardOpen(false);
        }
      }, 120);
    };

    const onViewportResize = () => {
      if (window.innerWidth >= 1024) {
        setKeyboardOpen(false);
        return;
      }
      const vv = window.visualViewport;
      if (vv && window.innerHeight > 0) {
        const ratio = vv.height / window.innerHeight;
        if (ratio < 0.75) {
          setKeyboardOpen(true);
        } else if (ratio > 0.88 && !isTextInput(document.activeElement)) {
          setKeyboardOpen(false);
        }
      }
    };

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    window.visualViewport?.addEventListener('resize', onViewportResize);

    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      window.visualViewport?.removeEventListener('resize', onViewportResize);
    };
  }, []);

  return keyboardOpen;
}
