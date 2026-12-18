const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** ₹3,10,000 */
export function formatRupees(amount: number): string {
  return `₹${inr.format(amount)}`;
}

/** 3,10,000: the figure alone, for a form field. */
export function formatIndian(amount: number): string {
  return inr.format(amount);
}
