// Sample data for a 10-person agency. Everything is placed relative to today
// (in the agency's time zone), so the workspace always looks like a normal week.
//
// Totals this produces, for checking against design/source/01-home.html:
//   due from clients ₹3,10,000 · overdue ₹95,000 · 4 jobs with clients,
//   longest wait 9 days · 1 leave request · 13 jobs moving · 2 parked.
// Done jobs from earlier in the year are paid off, so they leave those totals
// alone and only make Clients, Files and Office look lived in.
//
// Ids are stable ("person-ravi", "client-apex", "job-store-launch-video"), so
// links and screenshots survive a re-seed.
//
// For local work and tests only. It starts by emptying the database, so it
// refuses to run in production or once anyone has really signed in with
// Google (SEED_FORCE=1 overrides that, for a database you mean to throw away).
// Every address is @example.com: real people are added in People.

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import type { AttendanceStatus, FileKind, JobField, PaymentMethod, Stage } from "../src/generated/prisma/enums";
import { addDays, agencyToday, isoDay } from "../src/lib/dates";
import { lossOfPay } from "../src/lib/derive";
import { STARTING_RULES, writeRule, type PayRunRules, type RuleKey } from "../src/lib/history";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const today = agencyToday();
const IST_OFFSET_MIN = 330;

/** A moment `daysAgo` days back at hh:mm agency time. */
function at(daysAgo: number, hh = 11, mm = 0): Date {
  return new Date(addDays(today, -daysAgo).getTime() + (hh * 60 + mm - IST_OFFSET_MIN) * 60_000);
}
const day = (offset: number) => addDays(today, offset);
/** "Store launch video" → "store-launch-video", for stable ids. */
const slug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const PEOPLE = [
  { key: "ravi", name: "Ravi", fullName: "Ravi Varma", initials: "RV", title: "Owner", role: "owner", salary: 0, joined: "2015-06-01", phone: "+91 98480 00001" },
  { key: "anjali", name: "Anjali", fullName: "Anjali Rao", initials: "AN", title: "Designer", salary: 45000, joined: "2024-03-04", phone: "+91 98480 12345" },
  { key: "karthik", name: "Karthik", fullName: "Karthik Subramanian", initials: "KA", title: "Video editor", salary: 50000, joined: "2022-08-01", phone: "" },
  { key: "sneha", name: "Sneha", fullName: "Sneha Reddy", initials: "SN", title: "Copywriter", salary: 40000, joined: "2025-01-06", phone: "" },
  { key: "imran", name: "Imran", fullName: "Imran Khan", initials: "IM", title: "Motion designer", salary: 48000, joined: "2023-05-02", phone: "" },
  { key: "divya", name: "Divya", fullName: "Divya Menon", initials: "DV", title: "Social media", salary: 35000, joined: "2024-02-01", phone: "" },
  { key: "arjun", name: "Arjun", fullName: "Arjun Das", initials: "AR", title: "Photographer", salary: 42000, joined: "2021-10-04", phone: "" },
  { key: "meera", name: "Meera", fullName: "Meera Iyer", initials: "ME", title: "Designer", salary: 38000, joined: "2025-07-01", phone: "" },
  { key: "suresh", name: "Suresh", fullName: "Suresh Babu", initials: "SU", title: "Client servicing", salary: 36000, joined: "2019-04-01", phone: "" },
  { key: "pooja", name: "Pooja", fullName: "Pooja Sharma", initials: "PO", title: "Design intern", salary: 15000, joined: "2026-11-02", phone: "" },
] as const;
type PersonKey = (typeof PEOPLE)[number]["key"];

/** "Anjali Rao" → "anjali.rao@example.com". example.com is reserved: it belongs to nobody. */
const exampleAddress = (fullName: string) => `${fullName.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`;
const date = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** Fixed days off. Real dates, so they don't move with today. */
const HOLIDAYS: [string, string][] = [
  ["2026-12-25", "Christmas"],
  ["2027-01-14", "Sankranti"],
  ["2027-01-26", "Republic Day"],
  ["2027-08-15", "Independence Day"],
  ["2027-10-02", "Gandhi Jayanti"],
];

const CLIENTS = [
  { key: "apex", name: "Apex Motors", kind: "Car showroom", contact: "Nikhil, marketing", since: "2021-06-01" },
  { key: "oaks", name: "Little Oaks", kind: "School", contact: "Mrs Rao, principal", since: "2019-04-10" },
  { key: "spice", name: "Spice Route", kind: "Restaurant", contact: "Farah, owner", since: "2023-01-15" },
  { key: "lakshmi", name: "Sri Lakshmi Jewellers", kind: "Jewellery shop", contact: "Venkatesh, owner", since: "2018-09-01" },
  { key: "kalanjali", name: "Kalanjali Silks", kind: "Saree store", contact: "Ramesh, manager", since: "2022-03-20" },
  { key: "greenleaf", name: "GreenLeaf Organics", kind: "Organic store", contact: "Priya, founder", since: "2024-07-01" },
  { key: "annapurna", name: "Hotel Annapurna", kind: "Hotel", contact: "Suman, GM", since: "2020-02-01" },
  { key: "vivek", name: "Vivek Dental", kind: "Clinic", contact: "Dr Vivek", since: "2025-05-12" },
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
  { title: "Store launch video", client: "lakshmi", lead: "karthik", helpers: ["imran", "arjun"], due: 4, agreed: 90000,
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

  // Done earlier in the year and paid off: they only make the history look lived in.
  { title: "Wedding season brochure", client: "annapurna", lead: "anjali", helpers: ["arjun"], due: -30, agreed: 48000,
    moves: [["brief", 60], ["making", 52], ["with_client", 38], ["done", 28]],
    paid: [[24000, "bank", 58, "Advance"], [24000, "bank", 28]],
    brief: "12-page brochure for wedding bookings: the lawn, the banquet hall, rooms for guests." },
  { title: "Rooftop menu cards", client: "annapurna", lead: "meera", due: -125, agreed: 18000,
    moves: [["brief", 140], ["making", 135], ["with_client", 128], ["done", 122]],
    paid: [[18000, "upi", 120]],
    brief: "Table menu cards for the new rooftop restaurant." },
  { title: "Clinic signage", client: "vivek", lead: "meera", helpers: ["pooja"], due: -82, agreed: 26000,
    moves: [["brief", 100], ["making", 95], ["with_client", 88], ["done", 80]],
    paid: [[13000, "upi", 99, "Advance"], [13000, "upi", 77]],
    brief: "Outside board, reception wall and treatment-room door signs." },
  { title: "Monsoon service camp ads", client: "apex", lead: "sneha", helpers: ["divya"], due: -150, agreed: 35000,
    moves: [["brief", 170], ["making", 165], ["with_client", 158], ["done", 152]],
    paid: [[35000, "bank", 140]],
    brief: "Newspaper strip ads and six posts for the free monsoon check-up camp." },
  { title: "Wedding collection shoot", client: "lakshmi", lead: "arjun", helpers: ["pooja"], due: -38, agreed: 40000,
    moves: [["brief", 52], ["making", 46], ["with_client", 42], ["done", 36]],
    paid: [[20000, "bank", 50, "Advance"], [20000, "bank", 28]],
    brief: "Two-day shoot of the bridal collection on models, for the catalogue and Instagram." },
  { title: "Akshaya Tritiya campaign", client: "lakshmi", lead: "anjali", helpers: ["sneha", "divya"], due: -228, agreed: 90000,
    moves: [["brief", 260], ["making", 252], ["with_client", 240], ["making", 236], ["with_client", 232], ["done", 226]],
    paid: [[45000, "bank", 258, "Advance"], [45000, "bank", 210]],
    brief: "Press ads, hoardings and posts for Akshaya Tritiya. Gold coin with every purchase." },
  { title: "Biryani festival posters", client: "spice", lead: "meera", due: -104, agreed: 15000,
    moves: [["brief", 118], ["making", 114], ["with_client", 108], ["done", 103]],
    paid: [[15000, "upi", 100]],
    brief: "A3 posters and a counter card for the two-week biryani festival." },
  { title: "Ugadi catalogue", client: "kalanjali", lead: "anjali", helpers: ["arjun", "meera"], due: -255, agreed: 75000,
    moves: [["brief", 290], ["making", 280], ["with_client", 262], ["done", 254]],
    paid: [[40000, "bank", 285, "Advance"], [35000, "cheque", 240]],
    brief: "32-page catalogue of the Ugadi silk collection, shot in the store." },
  { title: "Store opening video", client: "greenleaf", lead: "karthik", helpers: ["arjun", "imran"], due: -162, agreed: 60000,
    moves: [["brief", 185], ["making", 178], ["with_client", 168], ["done", 160]],
    paid: [[30000, "bank", 182, "Advance"], [30000, "bank", 150]],
    brief: "90-second film of the first store opening, for YouTube and Instagram." },
  { title: "Sports day photos", client: "oaks", lead: "arjun", due: -72, agreed: 22000,
    moves: [["brief", 80], ["making", 76], ["with_client", 74], ["done", 70]],
    paid: [[22000, "cheque", 60]],
    brief: "Cover the sports day and deliver 200 edited photos for the newsletter." },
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

  // The rest of the year's work, so Files and Client look lived in.
  { job: "Showroom hoarding", name: "Hoarding brief from Nikhil.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-hoarding-brief", by: "ravi", daysAgo: 6 },
  { job: "Showroom hoarding", name: "Hoarding moodboard", kind: "design", url: "https://www.figma.com/board/sample-hoarding-moodboard", by: "sneha", daysAgo: 4 },
  { job: "Showroom hoarding", name: "SUV renders from Apex (Drive)", kind: "photo", url: "https://drive.google.com/drive/folders/sample-suv-renders", by: "suresh", daysAgo: 5 },
  { job: "Admissions brochure", name: "Admissions brochure v2.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-brochure-v2", by: "anjali", daysAgo: 6 },
  { job: "Admissions brochure", name: "Brochure copy, Telugu and English.docx", kind: "copy", url: "https://docs.google.com/document/d/sample-brochure-copy", by: "sneha", daysAgo: 9 },
  { job: "Admissions brochure", name: "Fee table 2027-28.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-fee-table", by: "anjali", daysAgo: 12 },
  { job: "Menu redesign", name: "Menu redesign v2.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-menu-v2", by: "anjali", daysAgo: 4 },
  { job: "Menu redesign", name: "Dish photos (old menu)", kind: "photo", url: "https://drive.google.com/drive/folders/sample-dish-photos", by: "anjali", daysAgo: 7 },
  { job: "Sankranti social posts", name: "Sankranti post designs", kind: "design", url: "https://www.figma.com/design/sample-sankranti-posts", by: "divya", daysAgo: 3 },
  { job: "Sankranti social posts", name: "Sankranti captions.docx", kind: "copy", url: "https://docs.google.com/document/d/sample-sankranti-captions", by: "sneha", daysAgo: 2 },
  { job: "Annual day reel", name: "Annual day footage (all cameras)", kind: "video", url: "https://drive.google.com/drive/folders/sample-annual-footage", by: "karthik", daysAgo: 11 },
  { job: "Annual day reel", name: "Annual day reel cut 1.mp4", kind: "video", url: "https://drive.google.com/file/d/sample-annual-cut1", by: "karthik", daysAgo: 6 },
  { job: "Annual day reel", name: "Annual day reel cut 2.mp4", kind: "video", url: "https://drive.google.com/file/d/sample-annual-cut2", by: "karthik", daysAgo: 1 },
  { job: "Pongal offer reel", name: "Pongal reel animatic.mp4", kind: "video", url: "https://drive.google.com/file/d/sample-pongal-animatic", by: "imran", daysAgo: 3 },
  { job: "Pongal offer reel", name: "Kalanjali logo lock-up.ai", kind: "design", url: "https://drive.google.com/file/d/sample-kalanjali-logo", by: "imran", daysAgo: 7 },
  { job: "January Instagram grid", name: "Millets month grid plan", kind: "design", url: "https://www.figma.com/design/sample-millets-grid", by: "divya", daysAgo: 1 },
  { job: "Product shoot", name: "SKU list from Priya.xlsx", kind: "other", url: "https://docs.google.com/spreadsheets/d/sample-sku-list", by: "arjun", daysAgo: 10 },
  { job: "Product shoot", name: "Product shoot day 1 selects", kind: "photo", url: "https://drive.google.com/drive/folders/sample-shoot-day1", by: "arjun", daysAgo: 4 },
  { job: "Product shoot", name: "Lifestyle shot list.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-shot-list", by: "pooja", daysAgo: 8 },
  { job: "Pongal offer posters", name: "Pongal poster A2.png", kind: "photo", url: "https://drive.google.com/file/d/sample-pongal-a2", by: "meera", daysAgo: 2 },
  { job: "Pongal offer posters", name: "Counter standee.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-standee", by: "pooja", daysAgo: 3 },
  { job: "Brochure reprint", name: "Service brochure 2027 prices.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-service-prices", by: "ravi", daysAgo: 9 },
  { job: "Logo refresh", name: "Logo round 1 (three directions).pdf", kind: "design", url: "https://drive.google.com/file/d/sample-logo-r1", by: "anjali", daysAgo: 28 },
  { job: "Logo refresh", name: "Logo round 2.pdf", kind: "design", url: "https://drive.google.com/file/d/sample-logo-r2", by: "anjali", daysAgo: 18 },
  { job: "Admit card design", name: "Admit card with QR.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-admit-card", by: "meera", daysAgo: 2 },
  { job: "Website revamp", name: "Website sitemap", kind: "design", url: "https://www.figma.com/board/sample-apex-sitemap", by: "imran", daysAgo: 66 },
  { job: "Website revamp", name: "Home page design v1", kind: "design", url: "https://www.figma.com/design/sample-apex-home", by: "imran", daysAgo: 58 },
  { job: "2027 wall calendar", name: "Calendar grid layout.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-calendar-grid", by: "meera", daysAgo: 24 },
  { job: "Diwali print ads", name: "Diwali ad Eenadu.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-diwali-eenadu", by: "anjali", daysAgo: 52 },
  { job: "Diwali print ads", name: "Diwali ad copy.docx", kind: "copy", url: "https://docs.google.com/document/d/sample-diwali-copy", by: "sneha", daysAgo: 70 },
  { job: "Founders' day film", name: "Founders day interviews (raw)", kind: "video", url: "https://drive.google.com/drive/folders/sample-founders-raw", by: "arjun", daysAgo: 60 },
  { job: "Founders' day film", name: "Founders day script.docx", kind: "copy", url: "https://docs.google.com/document/d/sample-founders-script", by: "karthik", daysAgo: 66 },
  { job: "Navratri reels", name: "Navratri reel night 1.mp4", kind: "video", url: "https://drive.google.com/file/d/sample-navratri-1", by: "imran", daysAgo: 30 },
  { job: "Organic launch posters", name: "Organic launch posters final.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-organic-final", final: true, by: "meera", daysAgo: 61 },
  { job: "Organic launch posters", name: "Store photos (Jubilee Hills)", kind: "photo", url: "https://drive.google.com/drive/folders/sample-jubilee-photos", by: "arjun", daysAgo: 84 },
  { job: "Wedding season brochure", name: "Wedding brochure final.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-wedding-brochure-final", final: true, by: "anjali", daysAgo: 29 },
  { job: "Wedding season brochure", name: "Banquet hall photos", kind: "photo", url: "https://drive.google.com/drive/folders/sample-banquet-photos", by: "arjun", daysAgo: 50 },
  { job: "Wedding season brochure", name: "Wedding brochure v2.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-wedding-brochure-v2", by: "anjali", daysAgo: 40 },
  { job: "Rooftop menu cards", name: "Rooftop menu final.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-rooftop-final", final: true, by: "meera", daysAgo: 123 },
  { job: "Clinic signage", name: "Clinic signage final.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-signage-final", final: true, by: "meera", daysAgo: 81 },
  { job: "Clinic signage", name: "Reception wall mock-up.png", kind: "photo", url: "https://drive.google.com/file/d/sample-reception-mockup", by: "pooja", daysAgo: 92 },
  { job: "Monsoon service camp ads", name: "Service camp ads final.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-camp-final", final: true, by: "sneha", daysAgo: 153 },
  { job: "Monsoon service camp ads", name: "Service camp posts", kind: "design", url: "https://www.figma.com/design/sample-camp-posts", by: "divya", daysAgo: 160 },
  { job: "Wedding collection shoot", name: "Wedding selects (Drive)", kind: "photo", url: "https://drive.google.com/drive/folders/sample-wedding-selects", final: true, by: "arjun", daysAgo: 37 },
  { job: "Wedding collection shoot", name: "Wedding shoot day 2 (raw)", kind: "photo", url: "https://drive.google.com/drive/folders/sample-wedding-raw", by: "pooja", daysAgo: 44 },
  { job: "Akshaya Tritiya campaign", name: "Akshaya Tritiya ads final.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-akshaya-final", final: true, by: "anjali", daysAgo: 227 },
  { job: "Akshaya Tritiya campaign", name: "Gold coin offer posts", kind: "design", url: "https://www.figma.com/design/sample-akshaya-posts", by: "divya", daysAgo: 238 },
  { job: "Biryani festival posters", name: "Biryani festival poster final.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-biryani-final", final: true, by: "meera", daysAgo: 104 },
  { job: "Ugadi catalogue", name: "Ugadi catalogue print-ready.pdf", kind: "print", url: "https://drive.google.com/file/d/sample-ugadi-final", final: true, by: "anjali", daysAgo: 255 },
  { job: "Ugadi catalogue", name: "Ugadi shoot selects", kind: "photo", url: "https://drive.google.com/drive/folders/sample-ugadi-selects", by: "arjun", daysAgo: 275 },
  { job: "Store opening video", name: "Store opening film final.mp4", kind: "video", url: "https://drive.google.com/file/d/sample-opening-final", final: true, by: "karthik", daysAgo: 161 },
  { job: "Store opening video", name: "Opening day footage", kind: "video", url: "https://drive.google.com/drive/folders/sample-opening-footage", by: "imran", daysAgo: 175 },
  { job: "Sports day photos", name: "Sports day edited (200)", kind: "photo", url: "https://drive.google.com/drive/folders/sample-sports-day", final: true, by: "arjun", daysAgo: 71 },
];

/** A few changes besides stage moves, so "How it moved" shows them. Store launch video has none (it is compared with its design). */
const CHANGES: { job: string; field: JobField; from: (ids: Record<PersonKey, string>) => string | null; to: (ids: Record<PersonKey, string>) => string | null; by: PersonKey; daysAgo: number }[] = [
  { job: "Logo refresh", field: "deadline", from: () => isoDay(day(-3)), to: () => isoDay(day(2)), by: "ravi", daysAgo: 6 },
  { job: "Admissions brochure", field: "helpers", from: () => null, to: (p) => p.sneha, by: "anjali", daysAgo: 11 },
];

async function refuseLiveData() {
  if (process.env.SEED_FORCE === "1") return;
  if (process.env.NODE_ENV === "production") throw new Error("The seed empties the database. It never runs in production.");
  const real = await db.person.count({ where: { googleSub: { not: null } } });
  if (real > 0) {
    throw new Error(`${real} ${real === 1 ? "person has" : "people have"} signed in with Google here: this is live data. The seed empties the database, so it stops. (SEED_FORCE=1 if you mean it.)`);
  }
}

async function main() {
  await refuseLiveData();
  // Start from empty so the seed can be re-run.
  await db.$transaction([
    db.session.deleteMany(), db.personChange.deleteMany(), db.salaryChange.deleteMany(), db.leaveAdjustment.deleteMany(),
    db.settingChange.deleteMany(), db.holiday.deleteMany(), db.agencySettings.deleteMany(),
    db.payLine.deleteMany(), db.payRun.deleteMany(), db.attendance.deleteMany(), db.leaveRequest.deleteMany(),
    db.payment.deleteMany(), db.file.deleteMany(), db.stageEvent.deleteMany(), db.jobChange.deleteMany(), db.jobHelper.deleteMany(),
    db.job.deleteMany(), db.client.deleteMany(),
    db.person.updateMany({ data: { invitedById: null, closedById: null, updatedById: null } }),
    db.person.deleteMany(),
  ]);

  const person = {} as Record<PersonKey, string>;
  for (const [i, p] of PEOPLE.entries()) {
    const row = await db.person.create({
      data: {
        id: `person-${p.key}`,
        name: p.name, fullName: p.fullName, initials: p.initials, title: p.title,
        role: "role" in p ? p.role : "staff",
        email: exampleAddress(p.fullName),
        phone: p.phone,
        joinedOn: date(p.joined),
        status: "active",
        firstSignInAt: at(40, 9, 30),
        createdAt: new Date(Date.UTC(2018, 0, 1 + i)), // joining order = row order on Home
      },
    });
    person[p.key] = row.id;
  }

  const client = {} as Record<ClientKey, string>;
  for (const c of CLIENTS) {
    const row = await db.client.create({
      data: { id: `client-${c.key}`, name: c.name, kind: c.kind, contact: c.contact, since: new Date(`${c.since}T00:00:00Z`) },
    });
    client[c.key] = row.id;
  }

  // Store launch video is compared with its design, which shows stage moves only.
  const QUIET = "Store launch video";
  const history: { jobId: string; field: JobField; from: string | null; to: string | null; byId: string; at: Date }[] = [];

  const jobId: Record<string, string> = {};
  for (const j of JOBS) {
    const stage = j.moves[j.moves.length - 1][0];
    const created = at(j.moves[0][1], 10, 30);
    const job = await db.job.create({
      data: {
        id: `job-${slug(j.title)}`,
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
    if (j.title === QUIET) continue;
    // The owner set the amount the day it came in, and recorded each payment as it arrived.
    history.push({ jobId: job.id, field: "amount", from: null, to: String(j.agreed), byId: person.ravi, at: at(j.moves[0][1], 12) });
    for (const [amount, , daysAgo] of j.paid ?? []) {
      history.push({ jobId: job.id, field: "payment", from: null, to: String(amount), byId: person.ravi, at: at(daysAgo, 13, 10) });
    }
    if (j.parkedDaysAgo !== undefined) {
      history.push({ jobId: job.id, field: "parked", from: null, to: at(j.parkedDaysAgo, 16).toISOString(), byId: person.ravi, at: at(j.parkedDaysAgo, 16) });
    }
  }

  for (const f of FILES) {
    const file = await db.file.create({
      data: { jobId: jobId[f.job], name: f.name, kind: f.kind, url: f.url, isFinal: !!f.final, addedById: person[f.by], at: at(f.daysAgo, 17) },
    });
    if (f.job === QUIET) continue;
    history.push({ jobId: file.jobId, field: "file", from: null, to: file.id, byId: person[f.by], at: at(f.daysAgo, 17) });
    if (f.final) history.push({ jobId: file.jobId, field: "final", from: null, to: file.id, byId: person[f.by], at: at(f.daysAgo, 17, 5) });
  }

  for (const c of CHANGES) {
    history.push({ jobId: jobId[c.job], field: c.field, from: c.from(person), to: c.to(person), byId: person[c.by], at: at(c.daysAgo, 12) });
  }
  await db.jobChange.createMany({ data: history });

  // Two months of attendance. Sundays are off. Ravi hasn't marked in today.
  const thisMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const lastMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
  const inLastMonth = (n: number) => addDays(lastMonth, n - 1); // the nth day of last month
  const lastDayOfLastMonth = addDays(thisMonth, -1);

  // ── How the studio runs: the starting rules, from when the app started ──
  const ravi = person.ravi;
  await db.agencySettings.create({ data: { ...STARTING_RULES, id: 1, updatedAt: at(40, 10) } });
  await db.settingChange.createMany({
    data: (Object.keys(STARTING_RULES) as RuleKey[]).map((key) => ({
      key, oldValue: null, newValue: writeRule(key, STARTING_RULES[key]),
      effectiveMonth: key === "name" ? null : lastMonth, createdById: null, createdAt: at(40, 10),
    })),
  });
  await db.holiday.createMany({ data: HOLIDAYS.map(([d, name]) => ({ date: date(d), name, createdById: ravi, createdAt: at(30, 12) })) });
  await db.settingChange.createMany({
    data: HOLIDAYS.map(([d, name]) => ({ key: "holidayAdded" as const, newValue: `${d} ${name}`, effectiveMonth: date(`${d.slice(0, 7)}-01`), createdById: ravi, createdAt: at(30, 12) })),
  });
  const holidays = new Set(HOLIDAYS.map(([d]) => d));

  // ── Pay history: each salary from the month they joined (or when records start). Anjali had a raise in April. ──
  const firstMonth = (joined: string) => date(`${joined.slice(0, 7)}-01`);
  await db.salaryChange.createMany({
    data: PEOPLE.filter((p) => p.salary > 0).flatMap((p) =>
      p.key === "anjali"
        ? [
            { personId: person[p.key], monthlyAmount: 40000, effectiveMonth: firstMonth(p.joined), note: "When they joined", createdById: ravi, createdAt: date(p.joined) },
            { personId: person[p.key], monthlyAmount: p.salary, effectiveMonth: date("2026-04-01"), note: "Yearly raise", createdById: ravi, createdAt: date("2026-03-28") },
          ]
        : [{ personId: person[p.key], monthlyAmount: p.salary, effectiveMonth: firstMonth(p.joined), note: "When they joined", createdById: ravi, createdAt: date(p.joined) }],
    ),
  });
  await db.leaveAdjustment.create({
    data: { personId: person.pooja, days: 1, year: today.getUTCFullYear(), reason: "Worked the Diwali weekend shoot", createdById: ravi, createdAt: at(20, 15) },
  });

  // ── Someone invited who starts next month, and a login closed at the end of last month ──
  const neha = await db.person.create({
    data: {
      id: "person-neha", name: "Neha", fullName: "Neha P", initials: "NP", title: "Video editor", role: "staff", status: "invited",
      email: "neha.p@example.com", joinedOn: day(14), invitedAt: at(3, 16), invitedById: ravi, updatedById: ravi, createdAt: new Date(Date.UTC(2018, 0, 20)),
    },
  });
  await db.salaryChange.create({ data: { personId: neha.id, monthlyAmount: 30000, effectiveMonth: firstMonth(isoDay(day(14))), note: "When they joined", createdById: ravi, createdAt: at(3, 16) } });
  await db.personChange.create({ data: { personId: neha.id, field: "invited", to: "neha.p@example.com", at: at(3, 16), byId: ravi } });
  const rahul = await db.person.create({
    data: {
      id: "person-rahul", name: "Rahul", fullName: "Rahul Kumar", initials: "RK", title: "Designer", role: "staff", status: "closed",
      email: "rahul.kumar@example.com", joinedOn: date("2023-06-01"), firstSignInAt: at(40, 9, 30),
      closedAt: at(today.getUTCDate(), 18, 30), closedById: ravi, lastWorkingDay: lastDayOfLastMonth, updatedById: ravi,
      createdAt: new Date(Date.UTC(2018, 0, 21)),
    },
  });
  await db.salaryChange.create({ data: { personId: rahul.id, monthlyAmount: 40000, effectiveMonth: date("2023-06-01"), note: "When they joined", createdById: ravi, createdAt: date("2023-06-01") } });
  await db.personChange.create({ data: { personId: rahul.id, field: "status", from: "active", to: "closed", at: at(today.getUTCDate(), 18, 30), byId: ravi } });

  // Leave: Pooja is away today and tomorrow; Anjali is off after Christmas;
  // Karthik is asking for two days in January. Last month Anjali took two days
  // and Imran was told no.
  const leave: { who: PersonKey; from: Date; to: Date; reason: string; status: "approved" | "pending" | "declined"; asked: Date }[] = [
    { who: "pooja", from: day(0), to: day(1), reason: "Sister's wedding", status: "approved", asked: at(12) },
    { who: "karthik", from: day(15), to: day(16), reason: "Cousin's wedding in Madurai", status: "pending", asked: at(1, 18) },
    { who: "sneha", from: day(-9), to: day(-8), reason: "Fever", status: "approved", asked: at(9, 8) },
    { who: "anjali", from: day(10), to: day(11), reason: "Family trip to Araku", status: "approved", asked: at(6, 19) },
    { who: "anjali", from: inLastMonth(10), to: inLastMonth(11), reason: "Moving house", status: "approved", asked: at(45, 10) },
    { who: "imran", from: inLastMonth(24), to: inLastMonth(26), reason: "Trip with friends", status: "declined", asked: at(30, 17) },
  ];
  await db.leaveRequest.createMany({
    data: leave.map((l) => ({ personId: person[l.who], from: l.from, to: l.to, reason: l.reason, status: l.status, createdAt: l.asked })),
  });

  const special = new Map<string, AttendanceStatus>([
    // This month
    [`sneha:${isoDay(day(-9))}`, "leave"], [`sneha:${isoDay(day(-8))}`, "leave"], [`pooja:${isoDay(day(0))}`, "leave"],
    [`arjun:${isoDay(day(-4))}`, "half"], [`karthik:${isoDay(day(-2))}`, "half"],
    [`divya:${isoDay(day(-11))}`, "absent"], [`imran:${isoDay(day(-6))}`, "absent"],
    // Last month
    [`anjali:${isoDay(inLastMonth(10))}`, "leave"], [`anjali:${isoDay(inLastMonth(11))}`, "leave"],
    [`divya:${isoDay(inLastMonth(19))}`, "absent"], [`meera:${isoDay(inLastMonth(6))}`, "half"],
  ]);
  const attendance: { personId: string; date: Date; status: AttendanceStatus; markedAt: Date | null }[] = [];
  for (let d = lastMonth; d <= today; d = addDays(d, 1)) {
    if (d.getUTCDay() === 0 || holidays.has(isoDay(d))) continue;
    const offset = Math.round((d.getTime() - today.getTime()) / 86_400_000);
    if (d <= lastDayOfLastMonth) attendance.push({ personId: rahul.id, date: d, status: "in", markedAt: at(-offset, 9, 40) });
    for (const [i, p] of PEOPLE.entries()) {
      if (offset === 0 && p.key === "ravi") continue;
      if (d < date(p.joined)) continue;
      const status: AttendanceStatus = special.get(`${p.key}:${isoDay(d)}`) ?? "in";
      attendance.push({
        personId: person[p.key], date: d, status,
        markedAt: status === "in" || status === "half" ? at(-offset, 9, 20 + ((i * 7 + d.getUTCDate() * 3) % 50)) : null,
      });
    }
  }
  await db.attendance.createMany({ data: attendance });

  // Last month's pay run: confirmed on its last evening, paid the next morning.
  // Unpaid days are absent days plus half of each half day, as on Office.
  const daysInLastMonth = Math.round((thisMonth.getTime() - lastMonth.getTime()) / 86_400_000);
  const unpaidLastMonth = (id: string) =>
    attendance
      .filter((a) => a.personId === id && a.date < thisMonth)
      .reduce((n, a) => n + (a.status === "absent" ? 1 : a.status === "half" ? 0.5 : 0), 0);
  const onLastRun = [
    ...PEOPLE.filter((p) => p.salary > 0 && date(p.joined) < thisMonth).map((p) => ({ id: person[p.key], salary: p.salary })),
    { id: rahul.id, salary: 40000 },
  ];
  const rules: PayRunRules = {
    lopRule: STARTING_RULES.lopRule,
    halfDayRule: STARTING_RULES.halfDayRule,
    workingDays: STARTING_RULES.workingDays,
    holidays: [...holidays].filter((d) => d.startsWith(isoDay(lastMonth).slice(0, 7))),
    divisor: daysInLastMonth,
  };
  await db.payRun.create({
    data: {
      month: lastMonth,
      confirmedAt: at(today.getUTCDate(), 18),
      paidAt: at(today.getUTCDate() - 1, 11),
      rules,
      lines: {
        create: onLastRun.map(({ id, salary }) => {
          const unpaid = unpaidLastMonth(id);
          const lop = lossOfPay(salary, daysInLastMonth, unpaid);
          return { personId: id, salary, unpaidDays: unpaid, lop, toPay: salary - lop };
        }),
      },
    },
  });

  const counts = await Promise.all([db.person.count(), db.client.count(), db.job.count(), db.file.count(), db.payment.count(), db.attendance.count()]);
  console.log(`Seeded ${counts[0]} people, ${counts[1]} clients, ${counts[2]} jobs, ${counts[3]} files, ${counts[4]} payments, ${counts[5]} attendance marks.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
