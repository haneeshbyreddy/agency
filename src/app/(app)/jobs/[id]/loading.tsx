import { PageLoading } from "@/components/PageLoading";

/** While a job's page loads: a long name's place (the name isn't known yet), then Files and Stage. Nothing moves. */
export default function Loading() {
  return <PageLoading long label="Loading the job…" blocks={[330, 300]} />;
}
