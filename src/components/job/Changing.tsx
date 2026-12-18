"use client";

import { useRef, useState, type ReactNode } from "react";
import { curveToken, durationToken, fadeIn, prefersReducedMotion, useOnChange } from "@/lib/motion";
import styles from "./job.module.css";

// Things on the Job page that change in place, and how each change shows
// (Motion board): new words fade in; a line that stops being true fades and
// closes up. (A block that eases to its new height is HeightTween, shared by
// every page.) Nothing moves on the first render, and with Reduce Motion
// every change happens at once.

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
      { duration: durationToken("--dur-base"), easing: curveToken("--ease-move") },
    );
    el.classList.add(styles.goingAway);
    leave.onfinish = () => setGone(true);
  });

  if (gone) return null;
  return (
    <div ref={ref} className={className}>
      {here ? children : last}
    </div>
  );
}
