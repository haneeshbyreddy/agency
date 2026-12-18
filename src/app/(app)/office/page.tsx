import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoadingPanel, LoadingShape, PageLoading } from "@/components/PageLoading";
import { AttendanceSection } from "@/components/office/AttendanceSection";
import { LeavePanel } from "@/components/office/LeavePanel";
import { MoneyDuePanel } from "@/components/office/MoneyDuePanel";
import { OfficeHero } from "@/components/office/OfficeHero";
import { PayRunSection } from "@/components/office/PayRunSection";
import styles from "@/components/office/office.module.css";
import { loadOffice, officeHasMonth, type OfficeData } from "@/lib/office";
import { LOST_TITLE, ownerPageMetadata, requireOwner, type Viewer } from "@/lib/viewer";

type Props = { searchParams: Promise<{ month?: string | string[] }> };

/** "Office" for an owner on a month it has; "Not here" where the page is "Lost.". */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const own = await ownerPageMetadata("Office");
  if (own.title === LOST_TITLE) return own;
  const { month } = await searchParams;
  return (await officeHasMonth(typeof month === "string" ? month : undefined)) ? own : { title: LOST_TITLE };
}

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
 *
 * A month Office has no page for (`?month=2020-01`) is "Lost." with a real
 * 404, so it is checked before the loading state streams. That is why the
 * loading state is this page's own Suspense, not a loading.tsx: a layout
 * can't read `?month=`, and a loading.tsx would start the answer first.
 */
export default async function OfficePage({ searchParams }: Props) {
  const viewer = await requireOwner();
  const { month } = await searchParams;
  const asked = typeof month === "string" ? month : undefined;
  if (!(await officeHasMonth(asked))) notFound();

  return (
    <Suspense fallback={<OfficeLoading />}>
      <Office viewer={viewer} month={asked} />
    </Suspense>
  );
}

/** A still headline, then leave and money side by side, then "Who came in" and its grid, each where it will be. */
function OfficeLoading() {
  return (
    <PageLoading head="headline" lines={[2, 3]} side={[56, 15]} label="Loading Office…">
      <div className={styles.panels}>
        <LoadingPanel height={410} />
        <LoadingPanel height={410} />
      </div>
      <div className={styles.section}>
        <LoadingShape kind="section" />
        <LoadingPanel height={370} className={styles.gridPanel} />
      </div>
    </PageLoading>
  );
}

async function Office({ viewer, month }: { viewer: Viewer; month: string | undefined }) {
  const office = await loadOffice(viewer, month);
  if (!office) notFound();

  return (
    <>
      <OfficeHero
        tag={`${office.month.label} · only you see this`}
        needs={office.needs}
        monthName={office.month.name}
        payNote={payNote(office)}
      />
      <div className={styles.panels}>
        <LeavePanel requests={office.requests} comingUp={office.comingUp} />
        <MoneyDuePanel money={office.money} />
      </div>
      <AttendanceSection month={office.month} grid={office.grid} />
      <PayRunSection month={office.month} pay={office.pay} />
    </>
  );
}
