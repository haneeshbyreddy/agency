import type { CSSProperties } from "react";
import styles from "./RiseOnce.module.css";

// The rise-once rule's two item values, in a plain module so server
// components can use them too (a "use client" file's exports are only
// references on the server). The list itself is RiseOnce.

/** Put on each item of a RiseOnce list. */
export const riseClass = styles.rise;

/** Only the first 10 items stagger, so the list is whole in under a second. */
export const riseStyle = (index: number): CSSProperties => ({ ["--i" as string]: Math.min(index, 9) });
