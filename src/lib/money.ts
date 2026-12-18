const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** ₹3,10,000 */
export function formatRupees(amount: number): string {
  return `₹${inr.format(amount)}`;
}
