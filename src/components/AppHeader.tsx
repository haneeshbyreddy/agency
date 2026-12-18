import Link from "next/link";
import { loadAgencyName } from "@/lib/agency";
import type { Viewer } from "@/lib/viewer";
import { AvatarMenu } from "./AvatarMenu";
import { NavLinks } from "./NavLinks";
import styles from "./AppHeader.module.css";

export async function AppHeader({ viewer }: { viewer: Viewer }) {
  // The studio's own name, as set on Agency ("agency." until then).
  const agencyName = await loadAgencyName();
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
        {/* The first stop for the keyboard: past the header to the page itself (`main#main`). Out of sight until focused. */}
        <a href="#main" className={styles.skip}>
          Skip to the page
        </a>
        <Link href="/" className={styles.wordmark}>
          {agencyName}.
        </Link>
        <NavLinks items={items} />
        <form action="/files" role="search" className={styles.search}>
          <label htmlFor="global-search" className="visually-hidden">
            Find a file, job or client
          </label>
          <input id="global-search" type="search" name="q" placeholder="Find a file, job or client" className={styles.searchInput} />
        </form>
        <AvatarMenu viewer={viewer} />
      </div>
    </header>
  );
}
