import type { Stage } from "@/generated/prisma/enums";

export type { Stage };
/** The four stages plus Parked, which is a flag on a job but has its own pastel. */
export type StageTone = Stage | "parked";

export const STAGE_ORDER: Stage[] = ["brief", "making", "with_client", "done"];

export const STAGE_LABEL: Record<StageTone, string> = {
  brief: "Brief",
  making: "Making",
  with_client: "With client",
  done: "Done",
  parked: "Parked",
};

/** Each stage's pastel, as a token reference for inline styles. Only ever on stages. */
export const STAGE_TONE_VAR: Record<StageTone, string> = {
  brief: "var(--stage-brief)",
  making: "var(--stage-making)",
  with_client: "var(--stage-with-client)",
  done: "var(--stage-done)",
  parked: "var(--stage-parked)",
};

export type Move = { to: Stage; label: string; look: "primary" | "secondary" | "link" };

/**
 * The one next action from each stage. With the client it is one question
 * with two answers. A Done job can be reopened, quietly.
 */
export const NEXT_MOVES: Record<Stage, Move[]> = {
  brief: [{ to: "making", label: "Start making", look: "primary" }],
  making: [{ to: "with_client", label: "Send to client", look: "primary" }],
  with_client: [
    { to: "done", label: "Client approved", look: "primary" },
    { to: "making", label: "Client asked for changes", look: "secondary" },
  ],
  done: [{ to: "making", label: "Reopen it", look: "link" }],
};

export const canMove = (from: Stage, to: Stage) => NEXT_MOVES[from].some((m) => m.to === to);

/** One line per move for "How it moved", oldest first: "Sent to client, round 2". */
export function describeMoves(events: { from: Stage | null; to: Stage }[]): string[] {
  let round = 0;
  return events.map(({ from, to }) => {
    if (to === "with_client") return `Sent to client, round ${++round}`;
    if (from === null) return to === "brief" ? "Brief came in" : `Started in ${STAGE_LABEL[to]}`;
    if (from === "brief" && to === "making") return "Making started";
    if (from === "with_client" && to === "making") return "Changes asked, back to Making";
    if (from === "with_client" && to === "done") return "Client approved, done";
    if (from === "done") return `Reopened, back to ${STAGE_LABEL[to]}`;
    return `Moved to ${STAGE_LABEL[to]}`;
  });
}
