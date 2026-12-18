import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseClientName, parseDeadline, parseRupees, parseTitle, sameClient } from "./jobFields";

const value = <T>(parsed: { ok: true; value: T } | { ok: false; reason: string }) => {
  assert.ok(parsed.ok, parsed.ok ? "" : parsed.reason);
  return parsed.value;
};

describe("a job's name", () => {
  it("tidies spaces", () => assert.equal(value(parseTitle("  Store   launch video ")), "Store launch video"));
  it("can't be empty", () => assert.equal(parseTitle("   ").ok, false));
  it("can't be a paragraph", () => assert.equal(parseTitle("x".repeat(101)).ok, false));
});

describe("a client typed in the form", () => {
  it("matches an existing client whatever the case or spacing", () => {
    assert.equal(sameClient("sri lakshmi  jewellers", "Sri Lakshmi Jewellers"), true);
    assert.equal(sameClient("Sri Lakshmi", "Sri Lakshmi Jewellers"), false);
  });
  it("needs a name", () => assert.equal(parseClientName(" ").ok, false));
});

describe("a deadline", () => {
  it("can be left empty", () => assert.equal(value(parseDeadline("")), null));
  it("reads a date input's value", () => assert.equal(value(parseDeadline("2026-12-19"))?.toISOString(), "2026-12-19T00:00:00.000Z"));
  it("refuses a date that doesn't exist", () => assert.equal(parseDeadline("2026-02-30").ok, false));
  it("refuses a mistyped year", () => assert.equal(parseDeadline("0226-12-19").ok, false));
});

describe("an amount in rupees", () => {
  it("reads it the way people write it", () => {
    assert.equal(value(parseRupees("₹ 3,10,000")), 310000);
    assert.equal(value(parseRupees("85000")), 85000);
  });
  it("allows zero (nothing agreed yet)", () => assert.equal(value(parseRupees("0")), 0));
  it("refuses paise, words and empty", () => {
    assert.equal(parseRupees("85000.50").ok, false);
    assert.equal(parseRupees("eighty").ok, false);
    assert.equal(parseRupees("").ok, false);
  });
  it("catches a zero too many", () => assert.equal(parseRupees("1000000000").ok, false));
});
