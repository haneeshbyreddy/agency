import { PageLoading } from "@/components/PageLoading";

/** Office's own title while it loads, then quiet panels where leave, money, the grid and pay will be. */
export default function OfficeLoading() {
  return <PageLoading title="Office." blocks={[300, 420, 520]} />;
}
