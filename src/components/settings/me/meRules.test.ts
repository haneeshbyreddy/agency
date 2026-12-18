import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { joinedWords, leaveWords, readOwnProfile, roleWords, sameProfile } from "./meRules";

const anjali = { fullName: "Anjali Rao", name: "Anjali", phone: "+91 98480 12345", avatarMode: "initials" as const };

describe("what a person may change about themselves", () => {
  it("takes the four fields, tidied", () => {
    const r = readOwnProfile({ fullName: "  Anjali   Rao ", name: " Anjali ", phone: " +91 98480 12345 ", avatarMode: "google" });
    assert.deepEqual(r, { ok: true, value: { fullName: "Anjali Rao", name: "Anjali", phone: "+91 98480 12345", avatarMode: "google" } });
  });
  it("takes an empty phone: it's optional", () => {
    const r = readOwnProfile({ ...anjali, phone: "" });
    assert.ok(r.ok && r.value.phone === "");
  });
  for (const extra of ["title", "email", "role", "joinedOn", "status", "salary", "id"]) {
    it(`refuses a ${extra}, which only an owner changes`, () => {
      const r = readOwnProfile({ ...anjali, [extra]: "owner" });
      assert.equal(r.ok, false);
    });
  }
  it("refuses a missing field", () => {
    const { phone: _, ...rest } = anjali;
    assert.equal(readOwnProfile(rest).ok, false);
  });
  it("refuses a field that isn't text", () => assert.equal(readOwnProfile({ ...anjali, name: 7 }).ok, false));
  it("refuses an avatar that is neither initials nor a photo", () => {
    const r = readOwnProfile({ ...anjali, avatarMode: "emoji" });
    assert.ok(!r.ok && r.field === "avatarMode");
  });
  it("refuses something that isn't a profile at all", () => {
    for (const input of [null, "Anjali", 3, [anjali]]) assert.equal(readOwnProfile(input).ok, false);
  });
});

describe("whether anything changed", () => {
  it("is the same when only spaces differ", () => assert.ok(sameProfile(anjali, { ...anjali, fullName: " Anjali  Rao", name: "Anjali " })));
  it("changes with the photo choice", () => assert.ok(!sameProfile(anjali, { ...anjali, avatarMode: "google" })));
  it("changes with a new phone", () => assert.ok(!sameProfile(anjali, { ...anjali, phone: "" })));
});

describe("how the account reads", () => {
  it("says the month and year someone joined", () => assert.equal(joinedWords(new Date("2024-03-04T00:00:00Z")), "March 2024"));
  it("says paid leave left of the year's days, the bar full by what's left", () => {
    assert.deepEqual(leaveWords({ year: 2026, left: 7, total: 12 }), { figure: "7 of 12", caption: "days left in 2026", percent: 58 });
  });
  it("writes half days as ½", () => assert.equal(leaveWords({ year: 2026, left: 6.5, total: 9 }).figure, "6½ of 9"));
  it("says none left, and how many over, when more was taken", () => {
    assert.deepEqual(leaveWords({ year: 2026, left: -1, total: 12 }), { figure: "0 of 12", caption: "days left in 2026, 1 day over", percent: 0 });
  });
  it("has an empty bar when there are no days this year", () => assert.equal(leaveWords({ year: 2026, left: 0, total: 0 }).percent, 0));
  it("says one day in the singular", () => assert.equal(leaveWords({ year: 2026, left: 1, total: 1 }).caption, "day left in 2026"));
  it("drops a title that only repeats the role", () => {
    assert.deepEqual(roleWords("owner", "Owner"), { pill: "Owner", title: null });
    assert.deepEqual(roleWords("staff", "Designer"), { pill: "Staff", title: "Designer" });
    assert.deepEqual(roleWords("staff", ""), { pill: "Staff", title: null });
  });
});
