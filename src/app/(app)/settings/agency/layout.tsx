import { requireOwner } from "@/lib/viewer";

// Owner only. Checked here, above the page's loading state, so staff get
// "Lost." with a real 404 before anything streams: owner pages aren't even hinted at.
export default async function OwnerSettingsLayout({ children }: { children: React.ReactNode }) {
  await requireOwner();
  return children;
}
