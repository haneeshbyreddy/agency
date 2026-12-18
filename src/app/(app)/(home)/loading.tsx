import { PageLoading } from "@/components/PageLoading";

/**
 * Home's loading state: "Today." and two still panels where the summary strip
 * and the rows will be. Nothing loops. Home sits in its own group, (home),
 * so this wraps Home alone: at the top of (app) it would show "Today." while
 * any other page loads.
 */
export default function Loading() {
  return <PageLoading title="Today." blocks={[120, 480]} />;
}
