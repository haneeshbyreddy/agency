import { Flip } from "@/components/Flip";
import { Panel, PanelLabel } from "@/components/Panel";
import type { LogLine } from "@/lib/agency";
import { plural } from "@/lib/dates";
import styles from "./agency.module.css";

/** How many of the newest lines show before the rest fold away. */
const LATEST = 6;

function Line({ line, flip }: { line: LogLine; flip: boolean }) {
  return (
    <li data-flip={flip ? line.id : undefined}>
      <b className={styles.logLead}>{line.lead}</b>
      {line.rest}
      {/* A no-break space: "· today" never starts a line of its own. */}
      {"\u00a0"}
      <span className={styles.logWhen}>· {line.when}</span>
    </li>
  );
}

/**
 * Every change to how the studio runs, newest first, each saying who did what,
 * from which month, and on which day. A new line fades in at the top while the
 * others move down (Flip); the oldest fold behind "Show N earlier changes".
 */
export function ChangeLog({ lines }: { lines: LogLine[] }) {
  const latest = lines.slice(0, LATEST);
  const earlier = lines.slice(LATEST);
  return (
    <Panel as="section" padded aria-labelledby="agency-log">
      <PanelLabel id="agency-log">What changed, and when</PanelLabel>
      {lines.length === 0 ? (
        <p className={styles.quiet}>Nothing has changed yet.</p>
      ) : (
        <>
          <Flip as="ol" className={styles.log}>
            {latest.map((line) => (
              <Line key={line.id} line={line} flip />
            ))}
          </Flip>
          {earlier.length > 0 && (
            <details className={styles.earlier}>
              <summary className={styles.earlierSummary}>Show {plural(earlier.length, "earlier change")}</summary>
              <ol className={styles.log}>
                {earlier.map((line) => (
                  <Line key={line.id} line={line} flip={false} />
                ))}
              </ol>
            </details>
          )}
        </>
      )}
    </Panel>
  );
}
