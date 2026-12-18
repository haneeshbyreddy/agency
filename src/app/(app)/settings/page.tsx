import { redirect } from "next/navigation";

// Settings opens on your own profile; People and Agency are a tab away for owners.
export default function SettingsPage() {
  redirect("/settings/me");
}
