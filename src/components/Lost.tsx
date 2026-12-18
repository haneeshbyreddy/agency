import { ButtonLink } from "./Button";
import { PageTitle } from "./PageTitle";
import styles from "./Lost.module.css";

/** "Lost.": an address that doesn't exist, or isn't built yet. Always a way back to Today. */
export function Lost() {
  return (
    <div className={styles.lost}>
      <PageTitle title="Lost." tag="Nothing at this address" tagAt={1.2}>
        It may have moved, or it isn&apos;t built yet.
      </PageTitle>
      <ButtonLink href="/" variant="primary" className={styles.back}>
        Back to Today
      </ButtonLink>
    </div>
  );
}
