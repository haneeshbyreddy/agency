import { requireOwner } from "@/lib/viewer";

// Owner only. Checked here, above the page's loading state, so staff get
// "Lost." with a real 404 before anything streams.
export default async function OfficeLayout({ children }: { children: React.ReactNode }) {
  await requireOwner();
  return children;
}
