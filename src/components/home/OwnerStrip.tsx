import Link from "next/link";
import { Bubble } from "@/components/Bubble";
import { Highlight } from "@/components/Highlight";
import { SummaryCard } from "@/components/SummaryCard";
import { plural } from "@/lib/dates";
import type { OwnerSummary } from "@/lib/home";
import { formatRupees } from "@/lib/money";
import styles from "./home.module.css";

/** The owner's three numbers. Pink only where something is waiting on them. */
export function OwnerStrip({ summary }: { summary: OwnerSummary }) {
  const { due, overdue, waitingJobs, longestWaitDays, pendingLeave } = summary;
  return (
    <section aria-label="Only you see this" className={styles.ownerStrip}>
      <Bubble>Only you see this</Bubble>
      <div className={styles.cards}>
        <SummaryCard
          tilt={-0.8}
          figure={formatRupees(due)}
          caption="due from clients"
          note={
            overdue > 0 ? (
              <Link href="/office#money" className={styles.noteLink}>
                <Highlight>{formatRupees(overdue)} overdue</Highlight>
              </Link>
            ) : (
              "Nothing overdue"
            )
          }
          sticker={{ name: "money", at: { right: -14, top: -24 } }}
        />
        <SummaryCard
          tilt={0.5}
          figure={plural(waitingJobs, "job")}
          caption="waiting on clients"
          note={
            waitingJobs > 0 ? (
              <>
                Longest wait: <Highlight>{plural(longestWaitDays, "day")}</Highlight>
              </>
            ) : (
              "Nothing out with clients"
            )
          }
          sticker={waitingJobs > 0 ? { name: "hourglass", tilt: 12, at: { right: -8, top: -26 } } : undefined}
        />
        <SummaryCard
          tilt={-0.4}
          figure={pendingLeave > 0 ? plural(pendingLeave, "request") : "No requests"}
          caption="for leave"
          note={
            pendingLeave > 0 ? (
              <Link href="/office#leave" className={styles.noteLink}>
                <Highlight>Waiting for your answer</Highlight>
              </Link>
            ) : (
              "Nothing to answer"
            )
          }
          sticker={pendingLeave > 0 ? { name: "envelope", tilt: -9, at: { right: -12, top: -22 } } : undefined}
        />
      </div>
    </section>
  );
}
