"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { PageTitle } from "@/components/PageTitle";
import styles from "@/components/Lost.module.css";

/**
 * Something broke while loading a page. Say so plainly, offer to try again,
 * and always a way back to Today. The header stays (it's in the layout).
 */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className={styles.lost}>
      <PageTitle title="Stuck." tag="Something went wrong" tagAt={1.15}>
        This page didn&apos;t load. Try again, or go back to Today.
      </PageTitle>
      <div className={styles.actions}>
        <Button variant="primary" onClick={() => retry()}>
          Try again
        </Button>
        <ButtonLink href="/">Back to Today</ButtonLink>
      </div>
    </div>
  );
}
