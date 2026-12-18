import { PageLoading } from "@/components/PageLoading";

/** A still headline and the form's panel, after --dur-slow. Its own, so People's rows don't stand in for it. */
export default function Loading() {
  return <PageLoading headline label="Loading Add someone…" blocks={[520]} />;
}
