// Numbers as a person reads them, wherever they appear: days counted in
// halves. (Money is in money.ts, dates in dates.ts.)

/** Paid leave and unpaid days are counted in halves: 6.5 days, never 6.4. */
export const toHalves = (n: number) => Math.round(n * 2) / 2;

/** 15.5 → "15½", 0.5 → "½", 3 → "3". Half days are written in halves, never as decimals. */
export function halves(n: number): string {
  if (n < 0) return `−${halves(-n)}`;
  const whole = Math.floor(n);
  const half = n - whole >= 0.5;
  if (!half) return String(whole);
  return whole === 0 ? "½" : `${whole}½`;
}

/** "half a day", "1 day", "6½ days": a count of days in a sentence. */
export function daysWord(n: number): string {
  const d = Math.abs(n);
  if (d === 0.5) return "half a day";
  return `${halves(d)} ${d === 1 ? "day" : "days"}`;
}
