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
