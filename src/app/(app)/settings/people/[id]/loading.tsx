import { PageLoading } from "@/components/PageLoading";

/** While a person's page loads: a long name's place, then the profile and pay panels. Nothing moves. */
export default function Loading() {
  return <PageLoading long label="Loading their page…" blocks={[360, 220]} />;
}
