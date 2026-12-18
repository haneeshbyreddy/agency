import { Bubble } from "@/components/Bubble";
import { SummaryCard } from "@/components/SummaryCard";
import { plural } from "@/lib/dates";
import type { OwnerSummary } from "@/lib/home";
import { formatRupees } from "@/lib/money";
import { AskNote } from "./AskNote";
import styles from "./home.module.css";

/**
 * The owner's three numbers. Pink only where something is waiting on them;
 * when it's answered while Home is open, the pink erases (AskNote) and the
 * figure slides to its new value (SummaryCard's ChangingFigure).
 */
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
          note={<AskNote href="/office#money" marked={overdue > 0 ? `${formatRupees(overdue)} overdue` : null} done="Nothing overdue" />}
          sticker={{ name: "money", at: { right: -14, top: -24 } }}
        />
        <SummaryCard
          tilt={0.5}
          figure={plural(waitingJobs, "job")}
          caption="waiting on clients"
          note={
            <AskNote before="Longest wait: " marked={waitingJobs > 0 ? plural(longestWaitDays, "day") : null} done="Nothing out with clients" />
          }
          sticker={waitingJobs > 0 ? { name: "hourglass", tilt: 12, at: { right: -8, top: -26 } } : undefined}
        />
        <SummaryCard
          tilt={-0.4}
          figure={pendingLeave > 0 ? plural(pendingLeave, "request") : "No requests"}
          caption="for leave"
          note={<AskNote href="/office#leave" marked={pendingLeave > 0 ? "Waiting for your answer" : null} done="Nothing to answer" />}
          sticker={pendingLeave > 0 ? { name: "envelope", tilt: -9, at: { right: -12, top: -22 } } : undefined}
        />
      </div>
    </section>
  );
}
