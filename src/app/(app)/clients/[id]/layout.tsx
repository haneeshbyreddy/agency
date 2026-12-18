import { notFound } from "next/navigation";
import { findClientName } from "./load";

// A client that doesn't exist is "Lost." with a real 404. Checked here, above
// the page's loading state, so the answer is decided before anything streams.
// The list's own loading state sits in its route group, (list), so it doesn't
// wrap this page too. (findClientName is cached: the tab's title reads the same row.)
export default async function ClientLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  if ((await findClientName(id)) === null) notFound();
  return children;
}
