"use client";

import { useState, type ReactNode } from "react";
import { Toggle } from "@/components/Button";
import { RiseOnce, riseClass, riseStyle } from "@/components/RiseOnce";
import { SORT_MODES, type SortMode } from "@/lib/clients";
import styles from "./clients.module.css";

type Props = {
  /** The cards, drawn on the server, in the default order (Needs you first). */
  items: { id: string; card: ReactNode }[];
  /** The three orders, worked out on the server: staff never get the money a sort by money would need. */
  orders: Record<SortMode, string[]>;
};

/**
 * The sort pills and the cards. Re-sorting slides every card to its new place
 * (FLIP), so the eye can follow the one it was looking at. Cards rise once per
 * tab visit, in their first order.
 */
export function ClientGrid({ items, orders }: Props) {
  const [mode, setMode] = useState<SortMode>("needs");
  const byId = new Map(items.map((item, i) => [item.id, { ...item, rise: i }]));
  const shown = orders[mode].flatMap((id) => byId.get(id) ?? []);

  return (
    <>
      {items.length > 1 && (
        <div className={styles.sort} role="group" aria-label="Sort clients">
          <span className={styles.sortLabel} aria-hidden="true">
            Sort
          </span>
          {SORT_MODES.map((s) => (
            <Toggle key={s.mode} pressed={s.mode === mode} onClick={() => setMode(s.mode)}>
              {s.label}
            </Toggle>
          ))}
        </div>
      )}
      <RiseOnce name="clients" flip className={styles.grid} aria-label="Clients">
        {shown.map((item) => (
          // The rise delay follows the first order, so a re-sort never replays it.
          <li key={item.id} data-flip={item.id} className={`${riseClass} ${styles.item}`} style={riseStyle(item.rise)}>
            {item.card}
          </li>
        ))}
      </RiseOnce>
    </>
  );
}
