import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// A note for the sign-in page.
//
// "Not on the list" shows the address someone tried, and "This login is
// closed" shows whose it was. The address travels in the address bar, so it
// goes encrypted and expires in ten minutes: it never sits in a log or in the
// browser's history as plain text, and a made-up note says nothing.

const NOTE_MINUTES = 10;

function noteKey(): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHash("sha256").update(`door-note:${secret}`).digest();
}

/** The address, sealed for `/signin?note=…`. */
export function sealNote(email: string, now = Date.now()): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", noteKey(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify({ email, exp: now + NOTE_MINUTES * 60_000 }), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

/** The address back, or null if the note is made up, damaged or old. */
export function openNote(note: string | undefined | null, now = Date.now()): string | null {
  if (!note) return null;
  try {
    const raw = Buffer.from(note, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", noteKey(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    const { email, exp } = JSON.parse(text) as { email?: unknown; exp?: unknown };
    return typeof email === "string" && typeof exp === "number" && exp > now ? email : null;
  } catch {
    return null;
  }
}
