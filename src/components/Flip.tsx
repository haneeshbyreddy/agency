"use client";

import type { ReactNode } from "react";
import { useFlip } from "@/lib/motion";

type FlipProps = {
  /** The list element. Its children carry `data-flip="<stable key>"`. */
  as?: "ul" | "ol" | "div" | "tbody";
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
};

/**
 * A list whose items slide to their new places when the order changes (a sort,
 * a new Final, a request answered). Works with server-rendered children: when
 * the page refreshes after an action, this re-renders and the items move.
 */
export function Flip({ as = "ul", className, children, ...rest }: FlipProps) {
  const ref = useFlip<HTMLElement>();
  const Tag = as as "ul";
  return (
    <Tag ref={ref as React.Ref<HTMLUListElement>} className={className} {...rest}>
      {children}
    </Tag>
  );
}
