import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  countWords,
  fileDay,
  filterFiles,
  filtersToSearch,
  fold,
  isFiltering,
  kindsOnOffer,
  moreToShow,
  newestFirst,
  NO_FILTERS,
  readFilters,
  sameFilters,
  searchWords,
  splitByMatches,
  tagWords,
  type FoundFile,
} from "./fileSearch";

const file = (over: Partial<FoundFile>): FoundFile => ({
  id: over.name ?? "f",
  name: "Untitled.pdf",
  href: "https://drive.google.com/file/d/x",
  kind: "print",
  isFinal: false,
  jobId: "job-x",
  jobTitle: "Some job",
  clientId: "client-x",
  clientName: "Some client",
  by: "Anjali",
  on: "15 Dec",
  at: 0,
  ...over,
});

const FILES = [
  file({ name: "Store launch v2.mp4", kind: "video", isFinal: true, jobTitle: "Store launch video", clientId: "client-lakshmi", clientName: "Sri Lakshmi Jewellers", at: 30 }),
  file({ name: "Storyboard.pdf", kind: "design", jobTitle: "Store launch video", clientId: "client-lakshmi", clientName: "Sri Lakshmi Jewellers", at: 20 }),
  file({ name: "Hoarding copy.docx", kind: "copy", jobTitle: "Showroom hoarding", clientId: "client-apex", clientName: "Apex Motors", at: 25 }),
  file({ name: "Pongal poster A2.png", kind: "photo", jobTitle: "Pongal offer posters", clientId: "client-kalanjali", clientName: "Kalanjali Silks", at: 10 }),
  file({ name: "Founders day final.mp4", kind: "video", isFinal: true, jobTitle: "Founders’ day film", clientId: "client-oaks", clientName: "Little Oaks School", at: 5 }),
];
const names = (files: FoundFile[]) => files.map((f) => f.name);
const find = (q: string, more: Partial<typeof NO_FILTERS> = {}) => names(filterFiles(FILES, { ...NO_FILTERS, q, ...more }));

describe("search words", () => {
  it("splits on spaces and commas, ignores case, and keeps each word once", () => {
    assert.deepEqual(searchWords("  Launch, APEX  launch "), ["launch", "apex"]);
  });
  it("is empty for a blank search", () => assert.deepEqual(searchWords("   "), []));
  it("folds accents and curly quotes", () => assert.equal(fold("Café Founders’"), "cafe founders'"));
});

describe("finding files", () => {
  it("shows everything for an empty search", () => assert.equal(find("").length, FILES.length));
  it("finds by the file's own name", () => assert.deepEqual(find("storyboard"), ["Storyboard.pdf"]));
  it("finds by the job", () => assert.deepEqual(find("launch video"), ["Store launch v2.mp4", "Storyboard.pdf"]));
  it("finds by the client", () => assert.deepEqual(find("apex"), ["Hoarding copy.docx"]));
  it("needs every word, each in any of the three", () => {
    assert.deepEqual(find("lakshmi mp4"), ["Store launch v2.mp4"]);
    assert.deepEqual(find("lakshmi docx"), []);
  });
  it("doesn't match a word across two fields", () => assert.deepEqual(find("mp4 store"), ["Store launch v2.mp4"]));
  it("ignores case", () => assert.deepEqual(find("POSTER"), ["Pongal poster A2.png"]));
  it("matches a straight quote against a curly one", () => assert.deepEqual(find("founders'"), ["Founders day final.mp4"]));
  it("filters by kind", () => assert.deepEqual(find("", { kind: "video" }), ["Store launch v2.mp4", "Founders day final.mp4"]));
  it("shows only Finals", () => assert.deepEqual(find("", { finalOnly: true }), ["Store launch v2.mp4", "Founders day final.mp4"]));
  it("narrows to one client", () => assert.deepEqual(find("", { clientId: "client-lakshmi" }), ["Store launch v2.mp4", "Storyboard.pdf"]));
  it("combines every filter", () => {
    assert.deepEqual(find("store", { kind: "video", finalOnly: true, clientId: "client-lakshmi" }), ["Store launch v2.mp4"]);
    assert.deepEqual(find("store", { kind: "design", finalOnly: true }), []);
  });
});

describe("newest first", () => {
  it("puts the newest on top", () => {
    assert.deepEqual(names([...FILES].sort(newestFirst)), [
      "Store launch v2.mp4",
      "Hoarding copy.docx",
      "Storyboard.pdf",
      "Pongal poster A2.png",
      "Founders day final.mp4",
    ]);
  });
  it("reads A to Z when added at the same moment", () => {
    const same = [file({ name: "b.pdf", at: 1 }), file({ name: "A.pdf", at: 1 }), file({ name: "c.pdf", at: 2 })];
    assert.deepEqual(names(same.sort(newestFirst)), ["c.pdf", "A.pdf", "b.pdf"]);
  });
});

describe("drawing the match", () => {
  const drawn = (text: string, q: string) =>
    splitByMatches(text, searchWords(q))
      .map((p) => (p.match ? `[${p.text}]` : p.text))
      .join("");

  it("marks the matching part as it was written", () => assert.equal(drawn("Store launch v2.mp4", "LAUNCH"), "Store [launch] v2.mp4"));
  it("marks every word and every time it appears", () => assert.equal(drawn("Launch film launch cut", "launch cut"), "[Launch] film [launch] [cut]"));
  it("joins matches that overlap", () => assert.equal(drawn("Storyboard.pdf", "story ryboa"), "[Storyboa]rd.pdf"));
  it("leaves text alone when nothing matches", () => assert.deepEqual(splitByMatches("Storyboard.pdf", ["apex"]), [{ text: "Storyboard.pdf", match: false }]));
  it("leaves text alone for an empty search", () => assert.equal(drawn("Storyboard.pdf", ""), "Storyboard.pdf"));
  it("keeps an accent with its letter", () => assert.equal(drawn("Cafe\u0301 menu", "cafe"), "[Cafe\u0301] menu"));
  it("matches across a curly quote", () => assert.equal(drawn("Founders’ day", "founders'"), "[Founders’] day"));
});

describe("the address", () => {
  const kinds = ["video", "print"] as const;

  it("reads a search, a kind, Final only and a client", () => {
    assert.deepEqual(readFilters({ q: "launch", kind: "video", final: "1", client: "client-apex" }, kinds), {
      q: "launch",
      kind: "video",
      finalOnly: true,
      clientId: "client-apex",
    });
  });
  it("drops a kind that isn't on offer", () => {
    assert.equal(readFilters({ kind: "photo" }, kinds).kind, null);
    assert.equal(readFilters({ kind: "nonsense" }, kinds).kind, null);
  });
  it("takes the first of a repeated parameter", () => assert.equal(readFilters({ q: ["a", "b"] }, kinds).q, "a"));
  it("reads nothing as no filters", () => assert.deepEqual(readFilters({}, kinds), NO_FILTERS));

  it("writes only what is set, tidied", () => {
    assert.equal(filtersToSearch(NO_FILTERS), "");
    assert.equal(filtersToSearch({ ...NO_FILTERS, q: "  store   launch " }), "?q=store+launch");
    assert.equal(
      filtersToSearch({ q: "apex", kind: "print", finalOnly: true, clientId: "client-apex" }),
      "?q=apex&kind=print&final=1&client=client-apex",
    );
  });
  it("reads back what it wrote", () => {
    const filters = { q: "store launch", kind: "video" as const, finalOnly: true, clientId: "client-lakshmi" };
    const params = Object.fromEntries(new URLSearchParams(filtersToSearch(filters)));
    assert.deepEqual(readFilters(params, kinds), filters);
  });
  it("treats a stray space as the same search", () => assert.ok(sameFilters({ ...NO_FILTERS, q: "launch " }, { ...NO_FILTERS, q: "launch" })));
});

describe("words on the page", () => {
  it("offers only kinds that have files, in the usual order", () => {
    assert.deepEqual(kindsOnOffer([{ kind: "copy" }, { kind: "video" }, { kind: "copy" }]), ["video", "copy"]);
  });
  it("counts files and Finals for the tag", () => {
    assert.equal(tagWords(68, 15), "68 files · 15 Final");
    assert.equal(tagWords(1, 1), "1 file · 1 Final");
    assert.equal(tagWords(0, 0), "No files yet");
  });
  it("says Latest first until something filters", () => {
    assert.equal(countWords(68, false), "Latest first");
    assert.equal(countWords(12, true), "12 found");
    assert.ok(!isFiltering({ ...NO_FILTERS, q: "  " }));
    assert.ok(isFiltering({ ...NO_FILTERS, finalOnly: true }));
    assert.ok(isFiltering({ ...NO_FILTERS, clientId: "client-apex" }));
  });
  it("shows the next 50 at most", () => {
    assert.equal(moreToShow(68, 50), 18);
    assert.equal(moreToShow(180, 50), 50);
    assert.equal(moreToShow(40, 50), 0);
  });
});

describe("the day a file was added", () => {
  const today = new Date("2026-12-18T00:00:00Z");
  it("is the agency's day, not UTC", () => {
    // 11:30 pm on 14 Dec in UTC is 15 Dec in India.
    assert.equal(fileDay(new Date("2026-12-14T23:30:00Z"), today), "15 Dec");
  });
  it("names the year when it isn't this one", () => assert.equal(fileDay(new Date("2025-12-15T06:00:00Z"), today), "15 Dec 2025"));
});
