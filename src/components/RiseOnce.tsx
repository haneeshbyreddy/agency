"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import { useFlip } from "@/lib/motion";
import { seenAttr, seenKey, type RiseList } from "./Seen";
import styles from "./RiseOnce.module.css";

type RiseOnceProps = {
  /** Which list this is: it rises once per tab visit, by name. */
  name: RiseList;
  as?: "ul" | "ol" | "div" | "tbody";
  className?: string;
  children: ReactNode;
  /** Items also slide to their new places when the order changes (useFlip). Mark them `data-flip="<key>"`. */
  flip?: boolean;
  "aria-label"?: string;
};

/**
 * A list whose items rise 10px into place, 45ms apart, the first time it is
 * seen in this tab (Motion board). Give each item `riseClass` and
 * `riseStyle(index)`. After the last one lands, the list is remembered for
 * this tab, so coming back shows it already in place.
 */
export function RiseOnce({ name, as = "ul", className, children, flip, ...rest }: RiseOnceProps) {
  const ref = useFlip<HTMLElement>(!!flip);
  const Tag = as as "ul";

  useEffect(() => {
    try {
      sessionStorage.setItem(seenKey(name), "1");
    } catch {}
  }, [name]);

  function onAnimationEnd(event: React.AnimationEvent<HTMLElement>) {
    const items = ref.current?.querySelectorAll(`.${styles.rise}`);
    if (items && event.target === items[Math.min(items.length, 10) - 1]) {
      document.documentElement.setAttribute(seenAttr(name), "");
    }
  }

  return (
    <Tag
      ref={ref as React.Ref<HTMLUListElement>}
      data-rise={name}
      className={className}
      onAnimationEnd={onAnimationEnd}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/** Put on each item of a RiseOnce list. */
export const riseClass = styles.rise;

/** Only the first 10 items stagger, so the list is whole in under a second. */
export const riseStyle = (index: number): CSSProperties => ({ ["--i" as string]: Math.min(index, 9) });
