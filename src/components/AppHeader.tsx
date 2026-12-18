import Link from "next/link";
import type { Viewer } from "@/lib/viewer";
import { Avatar } from "./Avatar";
import { NavLinks } from "./NavLinks";
import styles from "./AppHeader.module.css";

export function AppHeader({ viewer }: { viewer: Viewer }) {
  const items = [
    { href: "/", label: "Home" },
    { href: "/clients", label: "Clients" },
    { href: "/files", label: "Files" },
    // Office is owner-only; the route checks the role on the server too.
    ...(viewer.role === "owner" ? [{ href: "/office", label: "Office" }] : []),
  ];
  return (
    // The bar runs the full width of the window, on paper, with a line under it: the frame every page hangs from.
    <header className={styles.bar}>
      <div className={styles.header}>
        <Link href="/" className={styles.wordmark}>
          agency.
        </Link>
        <NavLinks items={items} />
        <form action="/files" role="search" className={styles.search}>
          <label htmlFor="global-search" className="visually-hidden">
            Search
          </label>
          <input id="global-search" type="search" name="q" placeholder="Find a file, job or client" className={styles.searchInput} />
        </form>
        <Avatar initials={viewer.initials} you size="lg" label={`${viewer.name}, signed in`} />
      </div>
    </header>
  );
}
