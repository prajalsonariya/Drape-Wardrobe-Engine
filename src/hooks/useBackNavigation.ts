"use client";

import { useEffect, useRef } from "react";

interface UseBackNavigationOptions {
  /**
   * Called when the user triggers Android back button / iOS swipe back.
   * Return `true` if a modal/sheet was closed or tab navigated back.
   * Return `false` if already on the root screen (triggers double-back exit lock).
   */
  onBack: () => boolean;
  /** Shows a quiet toast message (e.g. "Press back again to exit"). */
  onExitWarn: (message: string) => void;
  /** How long (ms) the second back press stays armed to quit. Defaults to 2200ms. */
  exitWindowMs?: number;
}

const SENTINEL_KEY = "__drapeBackSentinel";

// Global LIFO stack for nested modals/sheets so Back always dismisses the topmost one first.
const nestedBackStack: Array<() => void> = [];

/**
 * Registers a nested modal/sheet/action-sheet so Android Back and iOS swipe-back
 * close it before popping the parent tab or sheet.
 */
export function useNestedBackHandler(isOpen: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const handler = () => onCloseRef.current();
    nestedBackStack.push(handler);
    return () => {
      const idx = nestedBackStack.lastIndexOf(handler);
      if (idx !== -1) nestedBackStack.splice(idx, 1);
    };
  }, [isOpen]);
}

/**
 * Intercepts Android hardware/gesture Back and iOS Safari edge swipe-back
 * using a single History API sentinel entry:
 *  - Dismisses the topmost nested modal/sheet first (LIFO).
 *  - Then closes parent sheets or steps back to Outfit view.
 *  - At the root screen, requires pressing back twice within 2.2s to exit.
 */
export function useBackNavigation({
  onBack,
  onExitWarn,
  exitWindowMs = 2200,
}: UseBackNavigationOptions): void {
  const onBackRef = useRef(onBack);
  const onExitWarnRef = useRef(onExitWarn);
  const exitArmedUntilRef = useRef(0);
  const exitingRef = useRef(false);

  onBackRef.current = onBack;
  onExitWarnRef.current = onExitWarn;

  useEffect(() => {
    if (typeof window === "undefined") return;

    const pushSentinel = () => {
      const state = window.history.state;
      if (state && typeof state === "object" && state[SENTINEL_KEY]) return;
      window.history.pushState(
        { ...(typeof state === "object" && state ? state : {}), [SENTINEL_KEY]: true },
        ""
      );
    };

    pushSentinel();

    const handlePopState = () => {
      if (exitingRef.current) return;

      // 1. Always close the topmost nested modal/sheet first
      if (nestedBackStack.length > 0) {
        const dismissTop = nestedBackStack[nestedBackStack.length - 1];
        exitArmedUntilRef.current = 0;
        dismissTop();
        pushSentinel();
        return;
      }

      // 2. Otherwise let the root workbench close a parent sheet or step back a tab
      const handled = onBackRef.current();
      if (handled) {
        exitArmedUntilRef.current = 0;
        pushSentinel();
        return;
      }

      // 3. At the root screen, require pressing back twice to exit
      const now = Date.now();
      if (now < exitArmedUntilRef.current) {
        exitingRef.current = true;
        exitArmedUntilRef.current = 0;
        window.history.back();
        return;
      }

      exitArmedUntilRef.current = now + exitWindowMs;
      onExitWarnRef.current("Press back again to exit");
      pushSentinel();
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      exitingRef.current = false;
      window.removeEventListener("popstate", handlePopState);
    };
  }, [exitWindowMs]);
}
