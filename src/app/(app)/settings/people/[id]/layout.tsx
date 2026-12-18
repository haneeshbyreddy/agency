import { notFound } from "next/navigation";
import { findPersonName } from "./load";

// A person who doesn't exist is "Lost." with a real 404. Checked here, above
// this page's loading state, so the answer is decided before anything streams.
// (The owner check is one level up, in settings/people/layout.tsx.)
export default async function PersonLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await findPersonName(id))) notFound();
  return children;
}
