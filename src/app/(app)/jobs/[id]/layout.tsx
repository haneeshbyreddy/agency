import { notFound } from "next/navigation";
import { findJobTitle } from "@/lib/job";

// A job that doesn't exist is "Lost." with a real 404. Checked here, above
// the page's loading state, so the answer is decided before anything streams.
// (findJobTitle is cached: the tab's title reads the same row.)
export default async function JobLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  if ((await findJobTitle(id)) === null) notFound();
  return children;
}
