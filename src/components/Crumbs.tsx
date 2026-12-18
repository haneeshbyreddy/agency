import Link from "next/link";
import { TextLink } from "./Button";
import styles from "./Crumbs.module.css";

/** "Clients / Sri Lakshmi Jewellers": where you are. The last one is this page. */
export function Crumbs({ trail, here }: { trail: { href: string; label: string }[]; here: string }) {
  return (
    <nav aria-label="Where you are" className={styles.crumbs}>
      {trail.map((c) => (
        <span key={c.href} className={styles.step}>
          <Link href={c.href}>{c.label}</Link>
          <span aria-hidden="true">/</span>
        </span>
      ))}
      <span aria-current="page">{here}</span>
    </nav>
  );
}

/** "← People": the way back from a page under a settings tab (a person, Invite), as on the identity boards. */
export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <TextLink href={href} className={styles.back}>
      ← {children}
    </TextLink>
  );
}
