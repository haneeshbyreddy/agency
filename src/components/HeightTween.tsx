"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { curveToken, durationToken, prefersReducedMotion, useOnChange } from "@/lib/motion";
import styles from "./HeightTween.module.css";

/**
 * A block that eases to its new height when `value` changes (base, settle),
 * so what sits under it slides instead of jumping: a form opening in place,
 * the next action swapping after a stage move, a save line arriving in a
 * settings panel. The height it eases from is the one last on screen,
 * whatever changed it in between (an error line). Nothing moves on the first
 * render, and with Reduce Motion the new height is simply there.
 */
/** Its height as laid out, not as drawn: inside a tilted card the box on screen is a little taller. */
const heightOf = (el: HTMLElement) => parseFloat(getComputedStyle(el).height);

export function HeightTween({ value, className, children }: { value: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const height = useRef<number | null>(null);
  const running = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => {
      height.current = heightOf(el);
    };
    measure();
    // Resize notes arrive after a commit is drawn, so during the commit that
    // changes `value` this still holds the height from before it.
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useOnChange(value, () => {
    const el = ref.current;
    const from = height.current;
    running.current?.cancel();
    if (!el || from === null || prefersReducedMotion()) return;
    const to = heightOf(el);
    if (Math.abs(to - from) < 1) return;
    el.classList.add(styles.tweening);
    const tween = el.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      duration: durationToken("--dur-base"),
      easing: curveToken("--ease-settle"),
    });
    running.current = tween;
    const done = () => {
      if (running.current === tween) el.classList.remove(styles.tweening);
    };
    tween.onfinish = done;
    tween.oncancel = done;
  });

  return (
    <div ref={ref} className={[styles.tween, className].filter(Boolean).join(" ")}>
      {children}
    </div>
  );
}
