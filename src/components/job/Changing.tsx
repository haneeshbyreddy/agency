"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { curveToken, durationToken, prefersReducedMotion } from "@/lib/motion";
import styles from "./job.module.css";

// Things on the Job page that change in place, and how each change shows
// (Motion board). A block whose content swaps eases to its new height instead
// of jumping; new words fade in; a new stage bubble pops from 85%; a line that
// stops being true fades and closes up. Nothing moves on the first render, and
// with Reduce Motion every change happens at once.

const ms = (token: `--dur-${string}`) => durationToken(token);

/** Calls `run` after a commit in which `value` changed. Never on the first render. */
export function useOnChange(value: string, run: () => void) {
  const last = useRef(value);
  useLayoutEffect(() => {
    if (last.current === value) return;
    last.current = value;
    run();
  });
}

/** Something new in place: it pops from 85% to full size (base, settle). Stage change on the board. */
export function popIn(el: Element | null | undefined) {
  if (!el || prefersReducedMotion()) return;
  el.animate([{ transform: "scale(0.85)" }, { transform: "none" }], { duration: ms("--dur-base"), easing: curveToken("--ease-settle") });
}

/** New words or new buttons where the old ones were: they fade in (quick, settle). */
export function fadeIn(el: Element | null | undefined) {
  if (!el || prefersReducedMotion()) return;
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms("--dur-quick"), easing: curveToken("--ease-settle") });
}

/**
 * A block that eases to its new height when `value` changes (base, settle),
 * so what sits under it slides instead of jumping: a form opening in place,
 * the next action swapping after a stage move. The height it eases from is
 * the one last on screen, whatever changed it in between (an error line).
 */
export function HeightTween({ value, className, children }: { value: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const height = useRef<number | null>(null);
  const running = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => {
      height.current = el.getBoundingClientRect().height;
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
    const to = el.getBoundingClientRect().height;
    if (Math.abs(to - from) < 1) return;
    el.classList.add(styles.tweening);
    const tween = el.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      duration: ms("--dur-base"),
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

/**
 * Fades its content in when `value` changes, keeping the same element, so a
 * form inside keeps what it holds (an error from the server, say).
 */
export function FadeOnChange({
  value,
  as: Tag = "div",
  className,
  children,
  ...rest
}: {
  value: string;
  as?: "div" | "span";
  className?: string;
  children: ReactNode;
  "aria-live"?: "polite";
}) {
  const ref = useRef<HTMLElement>(null);
  useOnChange(value, () => fadeIn(ref.current));
  return (
    <Tag ref={ref as React.Ref<HTMLDivElement>} className={className} {...rest}>
      {children}
    </Tag>
  );
}

/**
 * A line that is there while something is true, like "Overdue". When it stops
 * being true it doesn't just vanish: it fades and closes up (base, move), so
 * the good news is seen. Something new arriving fades in (quick).
 */
export function GoesAway({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const here = children !== null && children !== undefined && children !== false;
  // What was last shown, kept on screen while it leaves.
  const [last, setLast] = useState<ReactNode>(here ? children : null);
  const [gone, setGone] = useState(!here);
  if (here && (last !== children || gone)) {
    setLast(children);
    setGone(false);
  }

  useOnChange(here ? "here" : "away", () => {
    const el = ref.current;
    if (here) return fadeIn(el);
    if (!el || prefersReducedMotion()) return setGone(true);
    const style = getComputedStyle(el);
    const leave = el.animate(
      [
        { opacity: 1, height: `${el.offsetHeight}px`, marginTop: style.marginTop },
        { opacity: 0, height: "0px", marginTop: "0px" },
      ],
      { duration: ms("--dur-base"), easing: curveToken("--ease-move") },
    );
    el.classList.add(styles.tweening);
    leave.onfinish = () => setGone(true);
  });

  if (gone) return null;
  return (
    <div ref={ref} className={className}>
      {here ? children : last}
    </div>
  );
}
