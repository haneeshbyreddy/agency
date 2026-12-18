import { PageLoading } from "@/components/PageLoading";

export default function Loading() {
  return <PageLoading headline label="Loading Files…" blocks={[64, 520]} />;
}
