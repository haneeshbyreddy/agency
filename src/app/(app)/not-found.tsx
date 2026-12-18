import { Lost } from "@/components/Lost";

export const metadata = { title: "Not here" };

/** notFound() from a page inside the app (a job that doesn't exist): the layout already has the header. */
export default function NotFound() {
  return <Lost />;
}
