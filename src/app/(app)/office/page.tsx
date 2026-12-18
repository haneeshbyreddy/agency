import { notFound } from "next/navigation";
import { Divider } from "@/components/Divider";
import { AttendanceSection } from "@/components/office/AttendanceSection";
import { LeavePanel } from "@/components/office/LeavePanel";
import { MoneyDuePanel } from "@/components/office/MoneyDuePanel";
import { OfficeHero } from "@/components/office/OfficeHero";
import { PayRunSection } from "@/components/office/PayRunSection";
import styles from "@/components/office/office.module.css";
import { loadOffice, type OfficeData } from "@/lib/office";
import { getViewer } from "@/lib/viewer";

export const metadata = { title: "Office" };

type Props = { searchParams: Promise<{ month?: string | string[] }> };

/** The quiet line under "Open December pay": what confirming does, or that it's done. */
function payNote({ month, pay }: OfficeData): string {
  if (pay.step === "paid") return `Paid ${pay.paidOn}. ${month.name}'s attendance is locked.`;
  if (pay.step === "pay") return `Confirmed. ${month.name}'s attendance is locked.`;
  if (pay.step === "review") return `Confirm it from ${pay.opensOn}; that locks ${month.name}'s attendance.`;
  return `Confirming it locks ${month.name}'s attendance.`;
}

/**
 * The owner's office: leave to answer, money due by age, who came in (which
 * is also the leave calendar) and the month's pay. Staff get "Lost.", as for
 * any page that isn't theirs: the role is checked here, on the server, before
 * anything is read.
 */
export default async function OfficePage({ searchParams }: Props) {
  const viewer = await getViewer();
  if (viewer.role !== "owner") notFound();
  const { month } = await searchParams;
  const office = await loadOffice(viewer, typeof month === "string" ? month : undefined);
  if (!office) notFound();

  return (
    <>
      <OfficeHero
        tag={`${office.month.label} · only you see this`}
        needs={office.needs}
        monthName={office.month.name}
        payNote={payNote(office)}
      />
      <Divider />
      <div className={styles.panels}>
        <LeavePanel requests={office.requests} comingUp={office.comingUp} />
        <MoneyDuePanel money={office.money} />
      </div>
      <Divider />
      <AttendanceSection month={office.month} grid={office.grid} />
      <Divider />
      <PayRunSection month={office.month} pay={office.pay} />
    </>
  );
}
