import { ChangeList } from "@/components/ChangeList";
import type { HistoryLine } from "@/lib/person";

/** Pay or leave history, newest first: "₹32,000 from April 2026 · Ravi on 28 Mar". */
export function HistoryList({ label, lines }: { label: string; lines: HistoryLine[] }) {
  return <ChangeList label={label} lines={lines.map((line) => ({ id: line.id, lead: line.lead, rest: ` ${line.rest}`, when: line.who }))} />;
}
