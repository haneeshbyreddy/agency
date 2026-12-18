import { PageLoading } from "@/components/PageLoading";

/** A still headline while the Agency page loads, then quiet panels where the name, the week, holidays and pay will be. */
export default function AgencyLoading() {
  return <PageLoading headline label="Loading how the studio runs…" blocks={[170, 150, 360]} />;
}
