import { ChangeList } from "@/components/ChangeList";
import { EmptyState } from "@/components/EmptyState";
import { Panel, PanelLabel } from "@/components/Panel";
import type { LogLine } from "@/lib/agency";

/** How many of the newest lines show before the rest fold away. */
const LATEST = 6;

/**
 * Every change to how the studio runs, newest first, each saying who did what,
 * from which month, and on which day. A new line fades in at the top while the
 * others move down; the oldest fold behind "Show N earlier changes".
 */
export function ChangeLog({ lines }: { lines: LogLine[] }) {
  return (
    <Panel as="section" padded aria-labelledby="agency-log">
      <PanelLabel id="agency-log">What changed, and when</PanelLabel>
      {lines.length === 0 ? (
        <EmptyState inline>Nothing has changed yet.</EmptyState>
      ) : (
        // "18 Dec" stays on one line.
        <ChangeList lines={lines.map((line) => ({ ...line, when: line.when.replace(/ /g, "\u00a0") }))} latest={LATEST} />
      )}
    </Panel>
  );
}
