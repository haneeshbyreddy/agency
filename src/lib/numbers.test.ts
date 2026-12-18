import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { daysWord, halves, toHalves } from "./numbers";

describe("halves", () => {
  it("writes half days as ½, never as decimals", () => {
    assert.deepEqual([0, 0.5, 1, 15.5, 3].map(halves), ["0", "½", "1", "15½", "3"]);
  });
  it("writes a day over as a minus", () => assert.equal(halves(-1.5), "−1½"));
  it("rounds to the nearest half", () => assert.deepEqual([6.4, 6.3, 0.2].map(toHalves), [6.5, 6.5, 0]));
  it("says days, half a day in words", () => {
    assert.deepEqual([0.5, 1, 2, 6.5, -1.5].map(daysWord), ["half a day", "1 day", "2 days", "6½ days", "1½ days"]);
  });
});
