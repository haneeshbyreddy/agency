import { PageLoading } from "@/components/PageLoading";

/** A still headline while Office loads, then quiet panels where leave, money, the grid and pay will be. */
export default function OfficeLoading() {
  return <PageLoading headline label="Loading Office…" blocks={[300, 420, 520]} />;
}
