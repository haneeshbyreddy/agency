// Google addresses. Stored lowercase (Person_email_lowercase), compared
// lowercase, so "Neha.P@Gmail.com" and "neha.p@gmail.com" are one address.

const SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The address as stored, or null if it doesn't look like one. */
export function normalizeEmail(text: string): string | null {
  const email = text.trim().toLowerCase();
  return SHAPE.test(email) && email.length <= 254 ? email : null;
}
