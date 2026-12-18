import { PageLoading } from "@/components/PageLoading";

/** "Clients." and two still rows where the cards will be. Nothing loops. */
export default function Loading() {
  return <PageLoading title="Clients." blocks={[210, 210]} />;
}
