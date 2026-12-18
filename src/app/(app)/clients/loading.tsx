import { PageLoading } from "@/components/PageLoading";

/** A still headline and two still rows where the cards will be. Nothing loops. */
export default function Loading() {
  return <PageLoading headline label="Loading Clients…" blocks={[210, 210]} />;
}
