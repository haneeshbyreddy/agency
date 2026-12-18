"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./AppHeader.module.css";

const TABS = [
  { href: "/settings/me", label: "Me" },
  { href: "/settings/people", label: "People" },
  { href: "/settings/agency", label: "Agency" },
];

/**
 * Me · People · Agency, under an owner's settings headline. Drawn like the
 * header's nav pills, so it reads as "where you are". Staff have only Me, so
 * their profile page has no tabs at all.
 */
export function SettingsTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Settings" className={`${styles.nav} ${styles.settingsTabs}`}>
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={styles.navLink}
          aria-current={pathname === tab.href || pathname.startsWith(`${tab.href}/`) ? "page" : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
