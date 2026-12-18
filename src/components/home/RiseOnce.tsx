"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { SEEN_HOME_ATTR, SEEN_HOME_KEY } from "./SeenHome";

/**
 * Rows rise once per visit. After the last row has landed, remember it for
 * this tab, so coming back to Home shows the rows already in place.
 */
export function RiseOnce({ className, children }: { className?: string; children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(SEEN_HOME_KEY, "1");
    } catch {}
  }, []);

  function onAnimationEnd(event: React.AnimationEvent<HTMLUListElement>) {
    if (event.target === list.current?.lastElementChild) {
      document.documentElement.setAttribute(SEEN_HOME_ATTR, "");
    }
  }

  return (
    <ul ref={list} className={className} onAnimationEnd={onAnimationEnd} aria-label="Who's doing what">
      {children}
    </ul>
  );
}
