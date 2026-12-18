"use client";

import { createContext, useContext, useMemo, useRef, type ReactNode } from "react";

type OwnWritesValue = { add: (stamp: string) => void; has: (stamp: string) => boolean };

const Context = createContext<OwnWritesValue | null>(null);

/**
 * The stamps (a person's updatedAt) this page wrote itself. Changing the role
 * or closing the login also moves the person's updatedAt, so a profile save
 * after one would look like someone else got there first. A conflict whose
 * stamp is one of ours isn't one: the profile form sends again from it.
 */
export function OwnWrites({ children }: { children: ReactNode }) {
  const stamps = useRef(new Set<string>());
  const value = useMemo<OwnWritesValue>(
    () => ({
      add: (stamp) => {
        stamps.current.add(stamp);
      },
      has: (stamp) => stamps.current.has(stamp),
    }),
    [],
  );
  return <Context value={value}>{children}</Context>;
}

const alone: OwnWritesValue = { add: () => {}, has: () => false };

export const useOwnWrites = () => useContext(Context) ?? alone;
