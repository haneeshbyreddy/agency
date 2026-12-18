"use client";

import { useLayoutEffect, useRef } from "react";

// Motion helpers for things that move between places (CLAUDE.md §3, Motion
// board). Durations and curves are read from the tokens, never written here.

/** Live, not only at load: the operating system setting can change while a page is open. */
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** A motion token's value, read from tokens.css: `token("--dur-base")` → 240. */
export function durationToken(name: `--dur-${string}`): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const ms = parseFloat(raw);
  return raw.endsWith("ms") ? ms : ms * 1000;
}

export function curveToken(name: "--ease-settle" | "--ease-move"): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Calls `run` after a commit in which `value` changed. Never on the first render. */
export function useOnChange(value: string, run: () => void) {
  const last = useRef(value);
  useLayoutEffect(() => {
    if (last.current === value) return;
    last.current = value;
    run();
  });
}

/** Something new in place: it pops from 85% to full size (base, settle). Stage change on the Motion board. */
export function popIn(el: Element | null | undefined) {
  if (!el || prefersReducedMotion()) return;
  el.animate([{ transform: "scale(0.85)" }, { transform: "none" }], { duration: durationToken("--dur-base"), easing: curveToken("--ease-settle") });
}

/** New words or new buttons where the old ones were: they fade in (quick, settle). */
export function fadeIn(el: Element | null | undefined) {
  if (!el || prefersReducedMotion()) return;
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: durationToken("--dur-quick"), easing: curveToken("--ease-settle") });
}

type Box = { x: number; y: number };

/**
 * FLIP: when a list re-renders, every child marked `data-flip="<key>"` slides
 * from where it was to where it is now (base, move curve), so the eye follows
 * the same thing; the others close the gap. Something new fades in where it
 * lands. Nothing moves on the first render, or with Reduce Motion on: the list
 * is simply in its new order.
 *
 *   const ref = useFlip<HTMLUListElement>();
 *   <ul ref={ref}>{items.map((i) => <li key={i.id} data-flip={i.id}>…</li>)}</ul>
 */
export function useFlip<T extends HTMLElement>(enabled = true) {
  const ref = useRef<T>(null);
  const last = useRef<{ width: number; boxes: Map<string, Box> } | null>(null);

  // After every commit: compare with the last layout.
  useLayoutEffect(() => {
    const container = ref.current;
    if (!container || !enabled) return;
    const origin = container.getBoundingClientRect();
    const boxes = new Map<string, Box>();
    const items = container.querySelectorAll<HTMLElement>("[data-flip]");
    for (const el of items) boxes.set(el.dataset.flip!, placeOf(el, container, origin));

    const before = last.current;
    // Layout width, not the box on screen: a tilted parent's box changes as things inside it move.
    const width = container.offsetWidth;
    last.current = { width, boxes };
    // First render, or the page was resized: nothing moved because of a change.
    if (!before || before.width !== width || prefersReducedMotion()) return;

    const move = { duration: durationToken("--dur-base"), easing: curveToken("--ease-move") };
    const arrive = { duration: durationToken("--dur-quick"), easing: curveToken("--ease-settle") };
    for (const el of items) {
      const key = el.dataset.flip!;
      const was = before.boxes.get(key);
      const now = boxes.get(key)!;
      if (!was) {
        el.animate([{ opacity: 0 }, { opacity: 1 }], arrive);
        continue;
      }
      const dx = was.x - now.x;
      const dy = was.y - now.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], move);
    }
  });

  return ref;
}

/**
 * Where an item sits in its list. An item still rising into place, or inside
 * a row that is (a CSS animation, RiseOnce), is measured where it will land,
 * not 10px low: otherwise the first change after a visit would slide
 * everything by that much.
 */
function placeOf(el: HTMLElement, container: HTMLElement, origin: DOMRect): Box {
  const r = el.getBoundingClientRect();
  const box = { x: r.left - origin.left, y: r.top - origin.top };
  for (let node: HTMLElement | null = el; node && node !== container; node = node.parentElement) {
    if (!node.getAnimations().some((a) => a instanceof CSSAnimation)) continue;
    const m = new DOMMatrixReadOnly(getComputedStyle(node).transform);
    box.x -= m.m41;
    box.y -= m.m42;
  }
  return box;
}
