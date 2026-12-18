"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { curveToken, durationToken, prefersReducedMotion, useOnChange } from "@/lib/motion";
import styles from "./HeightTween.module.css";

/** Its height as laid out, not as drawn: inside a tilted card the box on screen is a little taller. */
const heightOf = (el: HTMLElement) => parseFloat(getComputedStyle(el).height);

/**
 * Every block's height as last laid out, kept by one ResizeObserver for the
 * whole page (a page has a dozen of these). Resize notes arrive after a commit
 * is drawn, so during the commit that changes `value` this still holds the
 * height from before it. The note's border box is the laid-out height, the
 * same as heightOf (every box is border-box).
 */
const heights = new WeakMap<Element, number>();
let watcher: ResizeObserver | null = null;

function watchHeight(el: HTMLElement): () => void {
  watcher ??= new ResizeObserver((notes) => {
    for (const note of notes) heights.set(note.target, note.borderBoxSize[0]?.blockSize ?? heightOf(note.target as HTMLElement));
  });
  heights.set(el, heightOf(el));
  watcher.observe(el);
  return () => {
    watcher?.unobserve(el);
    heights.delete(el);
  };
}

/**
 * A block that eases to its new height when `value` changes (base, settle),
 * so what sits under it slides instead of jumping: a form opening in place,
 * the next action swapping after a stage move, a save line arriving in a
 * settings panel. The height it eases from is the one last on screen,
 * whatever changed it in between (an error line). Nothing moves on the first
 * render, and with Reduce Motion the new height is simply there.
 */
export function HeightTween({ value, className, children }: { value: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const running = useRef<Animation | null>(null);

  useLayoutEffect(() => watchHeight(ref.current!), []);

  useOnChange(value, () => {
    const el = ref.current;
    const from = el ? heights.get(el) : undefined;
    running.current?.cancel();
    if (!el || from === undefined || prefersReducedMotion()) return;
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
