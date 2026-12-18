// OWNER_EMAILS: the first owners, set once in the server's settings. Comma
// separated, each one an address or "Name <address>":
//   OWNER_EMAILS="Haneesh Byreddy <someone@gmail.com>, ravi@example.com"
// Read by `npm run setup:owners`. Pure, so it is tested on its own.

import { normalizeEmail } from "./email";
import { initialsOf } from "./identityRules";

export type FirstOwner = { email: string; fullName: string; name: string; initials: string };

export function parseOwnerEmails(text: string | undefined): { owners: FirstOwner[]; problems: string[] } {
  const owners: FirstOwner[] = [];
  const problems: string[] = [];
  for (const raw of (text ?? "").split(",").map((s) => s.trim()).filter(Boolean)) {
    const named = /^(.*)<([^>]+)>$/.exec(raw);
    const email = normalizeEmail(named ? named[2] : raw);
    if (!email) {
      problems.push(`"${raw}" isn't an email address.`);
      continue;
    }
    if (owners.some((o) => o.email === email)) continue;
    // Without a name, the part before the @ stands in until they change it on Me.
    const fullName = (named?.[1].trim() || email.split("@")[0].replace(/[._-]+/g, " ")).replace(/\s+/g, " ");
    const pretty = fullName.replace(/\b\w/g, (c) => c.toUpperCase());
    owners.push({ email, fullName: pretty, name: pretty.split(" ")[0], initials: initialsOf(pretty) });
  }
  return { owners, problems };
}
