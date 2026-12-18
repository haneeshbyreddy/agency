"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { signOut } from "@/app/signin/actions";
import type { Viewer } from "@/lib/viewer";
import { Avatar } from "./Avatar";
import styles from "./AvatarMenu.module.css";

/**
 * Settings live behind your avatar: people open them a few times a month, so
 * they stay out of the nav (Flows board, "Where settings live"). Owners get
 * Your profile, People, Agency and Sign out; staff get Your profile and Sign
 * out. A disclosure, not an ARIA menu: Tab moves through it like any list of
 * links, Escape or a click elsewhere closes it, and focus goes back to the avatar.
 */
export function AvatarMenu({ viewer }: { viewer: Viewer }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  // A link inside it was followed: close.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const owner = viewer.role === "owner";
  const links = [
    { href: "/settings/me", label: "Your profile" },
    ...(owner
      ? [
          { href: "/settings/people", label: "People" },
          { href: "/settings/agency", label: "Agency" },
        ]
      : []),
  ];

  return (
    <div
      ref={box}
      className={styles.box}
      onBlur={(e) => {
        // Tabbing out of the menu closes it.
        if (open && !e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className={styles.trigger}
        aria-expanded={open}
        aria-controls={id}
        // Starts with what it shows: the initials, when there's no photo (a voice can say "click RV").
        aria-label={viewer.image ? "Your profile and settings" : `${viewer.initials}, your profile and settings`}
        onClick={() => setOpen((o) => !o)}
      >
        <Avatar initials={viewer.initials} image={viewer.image} you size="lg" />
      </button>
      {open && (
        <div id={id} className={styles.menu}>
          <div className={styles.who}>
            <span className={styles.name}>{viewer.name}</span>
            <span className={styles.role}>{owner ? "Owner" : viewer.title || "Staff"}</span>
          </div>
          <ul className={styles.list}>
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={styles.item} aria-current={pathname === l.href || pathname.startsWith(`${l.href}/`) ? "page" : undefined}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <form action={signOut} className={styles.signOut}>
            <button type="submit" className={styles.item}>
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
