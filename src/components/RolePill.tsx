import styles from "./RolePill.module.css";

/**
 * Owner or Staff, as a flat pill: an owner's in ink, staff's outlined. Never
 * a stage pastel. The same pill on People and on Me.
 */
export function RolePill({ role }: { role: "owner" | "staff" }) {
  return <span className={[styles.pill, role === "owner" && styles.owner].filter(Boolean).join(" ")}>{role === "owner" ? "Owner" : "Staff"}</span>;
}
