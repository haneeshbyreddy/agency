// Sample data for a 10-person agency. Everything is placed relative to today
// (in the agency's time zone), so the workspace always looks like a normal week.
//
// Totals this produces, for checking against design/source/01-home.html:
//   due from clients ₹3,10,000 · overdue ₹95,000 · 4 jobs with clients,
//   longest wait 9 days · 1 leave request · 13 jobs moving · 2 parked.

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import type { AttendanceStatus, FileKind, JobField, PaymentMethod, Stage } from "../src/generated/prisma/enums";
import { addDays, agencyToday, isoDay } from "../src/lib/dates";
import { lossOfPay } from "../src/lib/derive";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const today = agencyToday();
const IST_OFFSET_MIN = 330;

/** A moment `daysAgo` days back at hh:mm agency time. */
function at(daysAgo: number, hh = 11, mm = 0): Date {
  return new Date(addDays(today, -daysAgo).getTime() + (hh * 60 + mm - IST_OFFSET_MIN) * 60_000);
}
const day = (offset: number) => addDays(today, offset);

const PEOPLE = [
  { key: "ravi", name: "Ravi", initials: "RV", title: "Owner", role: "owner", salary: 0 },
  { key: "anjali", name: "Anjali", initials: "AN", title: "Designer", salary: 45000 },
  { key: "karthik", name: "Karthik", initials: "KA", title: "Video editor", salary: 50000 },
  { key: "sneha", name: "Sneha", initials: "SN", title: "Copywriter", salary: 40000 },
  { key: "imran", name: "Imran", initials: "IM", title: "Motion designer", salary: 48000 },
  { key: "divya", name: "Divya", initials: "DV", title: "Social media", salary: 35000 },
  { key: "arjun", name: "Arjun", initials: "AR", title: "Photographer", salary: 42000 },
  { key: "meera", name: "Meera", initials: "ME", title: "Designer", salary: 38000 },
  { key: "suresh", name: "Suresh", initials: "SU", title: "Client servicing", salary: 36000 },
  { key: "pooja", name: "Pooja", initials: "PO", title: "Design intern", salary: 15000 },
] as const;
type PersonKey = (typeof PEOPLE)[number]["key"];

const CLIENTS = [
  { key: "apex", name: "Apex Motors", since: "2021-06-01" },
  { key: "oaks", name: "Little Oaks", since: "2019-04-10" },
  { key: "spice", name: "Spice Route", since: "2023-01-15" },
  { key: "lakshmi", name: "Sri Lakshmi Jewellers", since: "2018-09-01" },
  { key: "kalanjali", name: "Kalanjali Silks", since: "2022-03-20" },
  { key: "greenleaf", name: "GreenLeaf Organics", since: "2024-07-01" },
] as const;
type ClientKey = (typeof CLIENTS)[number]["key"];

type JobSeed = {
  title: string;
  client: ClientKey;
  lead: PersonKey;
  helpers?: PersonKey[];
  due: number; // days from today
  agreed: number;
  /** Stages entered, oldest first, as [stage, days ago]. The last one is the current stage. */
  moves: [Stage, number][];
  paid?: [number, PaymentMethod, number, string?][]; // amount, method, days ago, note
  parkedDaysAgo?: number;
  brief: string;
};

const JOBS: JobSeed[] = [
  // In Brief or Making
  { title: "Showroom hoarding", client: "apex", lead: "ravi", helpers: ["sneha", "suresh"], due: 3, agreed: 120000,
    moves: [["brief", 6]], paid: [[60000, "bank", 5, "Advance"]],
    brief: "Two 40×20 ft hoardings for the new Kukatpally showroom: the launch offer, the new SUV and the address. It has to read from the flyover." },
  { title: "Admissions brochure", client: "oaks", lead: "anjali", helpers: ["sneha"], due: 1, agreed: 60000,
    moves: [["brief", 16], ["making", 12]], paid: [[30000, "bank", 14, "Advance"]],
    brief: "16-page admissions brochure for 2027–28. New campus photos, fee table on the last page, Telugu and English." },
  { title: "Menu redesign", client: "spice", lead: "anjali", due: 5, agreed: 25000,
    moves: [["brief", 10], ["making", 7]], paid: [[25000, "upi", 9]],
    brief: "Dine-in menu, A3 folded. Keep the old dish numbers so the kitchen doesn't get confused." },
  { title: "Sankranti social posts", client: "lakshmi", lead: "divya", helpers: ["anjali", "sneha"], due: 4, agreed: 40000,
    moves: [["brief", 9], ["making", 6]], paid: [[40000, "bank", 8, "December retainer"]],
    brief: "Six posts and two reels for the Sankranti collection. Gold coin offer runs 10–16 Jan." },
  { title: "Annual day reel", client: "oaks", lead: "karthik", due: 2, agreed: 55000,
    moves: [["brief", 12], ["making", 8]], paid: [[30000, "cheque", 10]],
    brief: "3-minute reel from the annual day footage for the parents' WhatsApp group, plus a 30-second cut for Instagram." },
  { title: "Pongal offer reel", client: "kalanjali", lead: "imran", due: 6, agreed: 45000,
    moves: [["brief", 8], ["making", 4]], paid: [[45000, "bank", 6]],
    brief: "20-second motion reel for the Pongal silk offer. Use the new logo lock-up." },
  { title: "January Instagram grid", client: "greenleaf", lead: "divya", helpers: ["suresh"], due: 8, agreed: 30000,
    moves: [["brief", 3]], paid: [[30000, "upi", 2]],
    brief: "Nine-post grid for January: millets month. Reuse the product shoot where we can." },
  { title: "Product shoot", client: "greenleaf", lead: "arjun", helpers: ["pooja"], due: 2, agreed: 65000,
    moves: [["brief", 11], ["making", 5]], paid: [[40000, "bank", 9, "Advance"]],
    brief: "40 SKUs on white plus 10 lifestyle shots in a kitchen. Studio booked Saturday and Sunday." },
  { title: "Pongal offer posters", client: "kalanjali", lead: "meera", helpers: ["pooja"], due: 3, agreed: 35000,
    moves: [["brief", 8], ["making", 5]], paid: [[35000, "bank", 6]],
    brief: "In-store posters in three sizes and a counter standee. Print vendor needs files by the 22nd." },

  // With the client
  { title: "Brochure reprint", client: "apex", lead: "ravi", due: 6, agreed: 18000,
    moves: [["brief", 15], ["making", 13], ["with_client", 9]], paid: [[18000, "upi", 14]],
    brief: "Reprint the service brochure with the new prices. Waiting for their sign-off on the price page." },
  { title: "Logo refresh", client: "spice", lead: "anjali", due: 2, agreed: 40000,
    moves: [["brief", 40], ["making", 36], ["with_client", 28], ["making", 25], ["with_client", 18], ["making", 14], ["with_client", 5]],
    paid: [[20000, "upi", 38, "Advance"]],
    brief: "Tidy the existing logo, don't reinvent it. Three directions went in round 1; they picked the second." },
  { title: "Store launch video", client: "kalanjali", lead: "karthik", helpers: ["imran", "arjun"], due: 4, agreed: 90000,
    moves: [["brief", 22], ["making", 18], ["with_client", 9], ["making", 7], ["with_client", 3]],
    paid: [[45000, "bank", 20, "Advance"], [30000, "bank", 8]],
    brief: "60-second launch film for the Vijayawada store. Shot on the 2nd; client asked for more of the bridal section in round 1." },
  { title: "Admit card design", client: "oaks", lead: "meera", due: 5, agreed: 12000,
    moves: [["brief", 6], ["making", 4], ["with_client", 2]], paid: [[12000, "upi", 5]],
    brief: "Admit cards for the entrance test, with a photo box and QR code." },

  // Parked
  { title: "Website revamp", client: "apex", lead: "imran", due: 30, agreed: 200000,
    moves: [["brief", 70], ["making", 60]], paid: [[50000, "bank", 62, "Advance"]], parkedDaysAgo: 45,
    brief: "New site with the vehicle finder. On hold until their dealer portal is ready." },
  { title: "2027 wall calendar", client: "oaks", lead: "meera", due: 14, agreed: 28000,
    moves: [["brief", 25]], parkedDaysAgo: 20,
    brief: "12-month wall calendar with student artwork. Waiting for the school to collect the drawings." },

  // Done
  { title: "Diwali print ads", client: "lakshmi", lead: "anjali", helpers: ["sneha"], due: -55, agreed: 150000,
    moves: [["brief", 80], ["making", 75], ["with_client", 62], ["done", 48]],
    paid: [[75000, "bank", 78, "Advance"], [15000, "upi", 40]],
    brief: "Full-page ads in Eenadu and Sakshi, two releases." },
  { title: "Founders' day film", client: "oaks", lead: "karthik", helpers: ["arjun"], due: -40, agreed: 85000,
    moves: [["brief", 70], ["making", 64], ["with_client", 45], ["done", 36]], paid: [[50000, "cheque", 66, "Advance"]],
    brief: "8-minute film on the school's 25 years." },
  { title: "Navratri reels", client: "kalanjali", lead: "imran", due: -15, agreed: 70000,
    moves: [["brief", 50], ["making", 44], ["with_client", 20], ["done", 12]], paid: [[30000, "bank", 46, "Advance"]],
    brief: "Nine reels, one a night." },
  { title: "Organic launch posters", client: "greenleaf", lead: "meera", due: -65, agreed: 32000,
    moves: [["brief", 90], ["making", 85], ["with_client", 70], ["done", 60]],
    paid: [[16000, "upi", 88, "Advance"], [16000, "upi", 55]],
    brief: "Launch posters for the Jubilee Hills store." },
];

const FILES: { job: string; name: string; kind: FileKind; url: string; final?: boolean; by: PersonKey; daysAgo: number }[] = [
  { job: "Admissions brochure", name: "Admissions brochure v3.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-brochure-v3", by: "anjali", daysAgo: 1 },
  { job: "Admissions brochure", name: "Campus photos (selects)", kind: "photo", url: "https://drive.google.com/drive/folders/sample-campus", by: "arjun", daysAgo: 10 },
  { job: "Logo refresh", name: "Logo round 3.pdf", kind: "design", url: "https://drive.google.com/file/d/sample-logo-r3", by: "anjali", daysAgo: 5 },
  // One job with a full set, so its page shows the Final among the latest files.
  { job: "Store launch video", name: "Storyboard.pdf", kind: "design", url: "https://drive.google.com/file/d/sample-store-storyboard", by: "karthik", daysAgo: 18 },
  { job: "Store launch video", name: "Shoot selects (bridal, store front)", kind: "photo", url: "https://drive.google.com/drive/folders/sample-store-selects", by: "arjun", daysAgo: 16 },
  { job: "Store launch video", name: "Store launch v1.mp4", kind: "video", url: "https://drive.google.com/file/d/sample-store-v1", by: "karthik", daysAgo: 9 },
  { job: "Store launch video", name: "Store launch v2.mp4", kind: "video", url: "https://drive.google.com/file/d/sample-store-v2", final: true, by: "karthik", daysAgo: 3 },
  { job: "Showroom hoarding", name: "Hoarding copy.docx", kind: "copy", url: "https://drive.google.com/file/d/sample-hoarding-copy", by: "sneha", daysAgo: 2 },
  { job: "Diwali print ads", name: "Diwali ad final.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-diwali-final", final: true, by: "anjali", daysAgo: 49 },
  { job: "Founders' day film", name: "Founders day final.mp4", kind: "video", url: "https://drive.google.com/file/d/sample-founders-final", final: true, by: "karthik", daysAgo: 37 },
  { job: "Navratri reels", name: "Navratri reels (all 9)", kind: "video", url: "https://drive.google.com/drive/folders/sample-navratri", final: true, by: "imran", daysAgo: 13 },
];

/** A few changes besides stage moves, so "How it moved" shows them. Store launch video has none (it is compared with its design). */
const CHANGES: { job: string; field: JobField; from: (ids: Record<PersonKey, string>) => string | null; to: (ids: Record<PersonKey, string>) => string | null; by: PersonKey; daysAgo: number }[] = [
  { job: "Logo refresh", field: "deadline", from: () => isoDay(day(-3)), to: () => isoDay(day(2)), by: "ravi", daysAgo: 6 },
  { job: "Admissions brochure", field: "helpers", from: () => null, to: (p) => p.sneha, by: "anjali", daysAgo: 11 },
];

async function main() {
  // Start from empty so the seed can be re-run.
  await db.$transaction([
    db.payLine.deleteMany(), db.payRun.deleteMany(), db.attendance.deleteMany(), db.leaveRequest.deleteMany(),
    db.payment.deleteMany(), db.file.deleteMany(), db.stageEvent.deleteMany(), db.jobChange.deleteMany(), db.jobHelper.deleteMany(),
    db.job.deleteMany(), db.client.deleteMany(), db.person.deleteMany(),
  ]);

  const person = {} as Record<PersonKey, string>;
  for (const [i, p] of PEOPLE.entries()) {
    const row = await db.person.create({
      data: {
        name: p.name, initials: p.initials, title: p.title, monthlySalary: p.salary,
        role: "role" in p ? p.role : "staff",
        createdAt: new Date(Date.UTC(2018, 0, 1 + i)), // joining order = row order on Home
      },
    });
    person[p.key] = row.id;
  }

  const client = {} as Record<ClientKey, string>;
  for (const c of CLIENTS) {
    const row = await db.client.create({ data: { name: c.name, since: new Date(`${c.since}T00:00:00Z`) } });
    client[c.key] = row.id;
  }

  const jobId: Record<string, string> = {};
  for (const j of JOBS) {
    const stage = j.moves[j.moves.length - 1][0];
    const created = at(j.moves[0][1], 10, 30);
    const job = await db.job.create({
      data: {
        title: j.title, clientId: client[j.client], leadId: person[j.lead], deadline: day(j.due),
        stage, agreedAmount: j.agreed, brief: j.brief, createdAt: created,
        parkedAt: j.parkedDaysAgo !== undefined ? at(j.parkedDaysAgo, 16) : null,
        helpers: { create: (j.helpers ?? []).map((h) => ({ personId: person[h] })) },
        stageEvents: {
          create: j.moves.map(([to, daysAgo], i) => ({
            from: i === 0 ? null : j.moves[i - 1][0],
            to,
            at: at(daysAgo, i === 0 ? 10 : 15, i === 0 ? 30 : 20),
            byId: person[j.lead],
          })),
        },
        payments: {
          create: (j.paid ?? []).map(([amount, method, daysAgo, note]) => ({
            amount, method, date: day(-daysAgo), note: note ?? "", clientId: client[j.client],
          })),
        },
      },
    });
    jobId[j.title] = job.id;
  }

  for (const f of FILES) {
    await db.file.create({
      data: { jobId: jobId[f.job], name: f.name, kind: f.kind, url: f.url, isFinal: !!f.final, addedById: person[f.by], at: at(f.daysAgo, 17) },
    });
  }

  for (const c of CHANGES) {
    await db.jobChange.create({
      data: { jobId: jobId[c.job], field: c.field, from: c.from(person), to: c.to(person), byId: person[c.by], at: at(c.daysAgo, 12) },
    });
  }

  // Leave: Pooja is away today and tomorrow; Karthik is asking for two days in January.
  await db.leaveRequest.createMany({
    data: [
      { personId: person.pooja, from: day(0), to: day(1), reason: "Sister's wedding", status: "approved", createdAt: at(12) },
      { personId: person.karthik, from: day(15), to: day(16), reason: "Cousin's wedding in Madurai", status: "pending", createdAt: at(1, 18) },
      { personId: person.sneha, from: day(-9), to: day(-8), reason: "Fever", status: "approved", createdAt: at(9, 8) },
    ],
  });

  // Attendance for this month so far. Sundays are off. Ravi hasn't marked in today.
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const special: Record<string, AttendanceStatus> = {
    [`sneha:${-9}`]: "leave", [`sneha:${-8}`]: "leave", [`arjun:${-4}`]: "half", [`divya:${-11}`]: "absent", [`pooja:0`]: "leave",
  };
  const attendance = [];
  for (let d = monthStart; d <= today; d = addDays(d, 1)) {
    if (d.getUTCDay() === 0) continue;
    const offset = Math.round((d.getTime() - today.getTime()) / 86_400_000);
    for (const [i, p] of PEOPLE.entries()) {
      if (offset === 0 && p.key === "ravi") continue;
      const status: AttendanceStatus = special[`${p.key}:${offset}`] ?? "in";
      attendance.push({
        personId: person[p.key], date: d, status,
        markedAt: status === "in" || status === "half" ? at(-offset, 9, 20 + ((i * 7 + d.getUTCDate() * 3) % 50)) : null,
      });
    }
  }
  await db.attendance.createMany({ data: attendance });

  // Last month's pay run, confirmed. Divya had one unpaid day.
  const lastMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
  const daysInLastMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0)).getUTCDate();
  await db.payRun.create({
    data: {
      month: lastMonth, confirmedAt: at(today.getUTCDate(), 18), // evening of last month's final day
      lines: {
        create: PEOPLE.filter((p) => p.salary > 0).map((p) => {
          const unpaid = p.key === "divya" ? 1 : 0;
          const lop = lossOfPay(p.salary, daysInLastMonth, unpaid);
          return { personId: person[p.key], salary: p.salary, unpaidDays: unpaid, lop, toPay: p.salary - lop };
        }),
      },
    },
  });

  const counts = await Promise.all([db.person.count(), db.client.count(), db.job.count(), db.payment.count(), db.attendance.count()]);
  console.log(`Seeded ${counts[0]} people, ${counts[1]} clients, ${counts[2]} jobs, ${counts[3]} payments, ${counts[4]} attendance marks.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
