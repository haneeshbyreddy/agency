import { PageLoading } from "@/components/PageLoading";

/** While a client's page loads: a long title's place, the money strip's, then the jobs table's. Nothing moves. */
export default function Loading() {
  return <PageLoading title="Client." long blocks={[150, 300]} />;
}
