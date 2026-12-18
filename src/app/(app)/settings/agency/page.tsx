import { PageHead, pageHeadStyles } from "@/components/PageHead";
import { SettingsTabs } from "@/components/SettingsTabs";
import { ChangeLog } from "@/components/settings/agency/ChangeLog";
import { HolidaysPanel } from "@/components/settings/agency/HolidaysPanel";
import { NamePanel } from "@/components/settings/agency/NamePanel";
import { PayPanel } from "@/components/settings/agency/PayPanel";
import { WeekPanel } from "@/components/settings/agency/WeekPanel";
import styles from "@/components/settings/agency/agency.module.css";
import { HALF_DAYS, holidayYear, logLines, LOP_RULES, lopExample, monthChoices, NAME_MAX, PAY_DAYS, plannedNotes, WEEKDAYS } from "@/lib/agency";
import { addDays, agencyToday, formatDayMonth, isoDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { monthOf, monthWords, nextMonth, RULE_KEYS, rulesFor, writeRule, type RuleKey } from "@/lib/history";
import { loadFirstOpenMonth } from "@/lib/rules";
import { requireOwner } from "@/lib/viewer";

export const metadata = { title: "Agency" };

const HOLIDAY_KEYS = ["holidayAdded", "holidayRemoved"];

/**
 * How the studio runs: the agency's name, the working week, holidays, the pay
 * rules, and the dated log of every change. Owners only (the layout answers
 * 404 to staff before anything here runs). What each form shows is today's
 * setting (see src/lib/agency.ts); a setting that only starts in a later month
 * says so beside it.
 */
export default async function AgencySettingsPage() {
  const viewer = await requireOwner();
  const today = agencyToday();
  const thisYear = today.getUTCFullYear();

  const [settings, entries, firstOpen, confirmedRuns] = await Promise.all([
    db.agencySettings.findUnique({ where: { id: 1 }, select: { updatedAt: true } }),
    db.settingChange.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, key: true, oldValue: true, newValue: true, effectiveMonth: true, createdAt: true, createdBy: { select: { id: true, name: true } } },
    }),
    loadFirstOpenMonth(today),
    db.payRun.findMany({ where: { confirmedAt: { not: null } }, select: { month: true } }),
  ]);
  const confirmed = confirmedRuns.map((r) => r.month);
  const settled = new Set(confirmed.map((m) => monthOf(m).getTime()));
  const months = monthChoices(firstOpen, confirmed);

  // Holidays for this year and next, and for every month a change may start from (for the worked examples).
  const from = new Date(Math.min(Date.UTC(thisYear, 0, 1), months[0].getTime()));
  const to = new Date(Math.max(Date.UTC(thisYear + 1, 11, 31), addDays(nextMonth(months.at(-1)!), -1).getTime()));
  const holidays = await db.holiday.findMany({ where: { date: { gte: from, lte: to } }, orderBy: { date: "asc" }, select: { id: true, date: true, name: true } });
  const holidayDays = new Set(holidays.map((h) => isoDay(h.date)));

  const log = entries.filter((e) => !HOLIDAY_KEYS.includes(e.key));
  const rules = rulesFor(log, null);
  const text = Object.fromEntries(RULE_KEYS.map((k) => [k, writeRule(k, rules[k])])) as Record<RuleKey, string>;
  const planned = plannedNotes(log, firstOpen);
  // When the rules last changed, as the forms open: a save is refused if one of its rules has changed since.
  const was = new Date(Math.max(settings?.updatedAt.getTime() ?? 0, ...log.map((e) => e.createdAt.getTime()))).toISOString();

  const monthOptions = months.map((m) => ({ value: isoDay(m), label: monthWords(m) }));
  const examples = Object.fromEntries(
    months.map((m) => {
      const monthRules = rulesFor(log, m);
      return [isoDay(m), { calendar_days: lopExample(m, monthRules, holidayDays, "calendar_days"), working_days: lopExample(m, monthRules, holidayDays, "working_days") }];
    }),
  );
  const years = [thisYear, thisYear + 1].map((year) => ({
    year,
    holidays: holidays
      .filter((h) => h.date.getUTCFullYear() === year)
      .map((h) => ({ id: h.id, date: isoDay(h.date), day: formatDayMonth(h.date), name: h.name, settled: settled.has(monthOf(h.date).getTime()) })),
  }));

  return (
    <>
      <section className={pageHeadStyles.row} aria-label="Agency settings">
        <PageHead name="Agency" tag="Settings · only owners">
          How the studio runs.
        </PageHead>
        <div className={pageHeadStyles.side}>
          <p className={pageHeadStyles.note}>Pay rules apply from the first month that isn&apos;t confirmed yet</p>
        </div>
      </section>
      <SettingsTabs />

      <div className={styles.columns}>
        <div className={styles.column}>
          <NamePanel name={text.name} was={was} max={NAME_MAX} />
          <WeekPanel workingDays={text.workingDays} was={was} days={WEEKDAYS} months={monthOptions} planned={planned.workingDays} />
          <HolidaysPanel years={years} year={holidayYear(today)} />
        </div>
        <div className={styles.column}>
          <PayPanel
            rules={{ payDay: text.payDay, paidLeaveDaysPerYear: text.paidLeaveDaysPerYear, lopRule: text.lopRule, halfDayRule: text.halfDayRule, carryOverCap: text.carryOverCap }}
            was={was}
            months={monthOptions}
            examples={examples}
            planned={planned}
            payDays={PAY_DAYS}
            halfDays={HALF_DAYS}
            lopRules={LOP_RULES}
          />
          <ChangeLog lines={logLines(entries, viewer.id, today)} />
        </div>
      </div>
    </>
  );
}
