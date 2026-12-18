import assert from "node:assert/strict";
import { test } from "node:test";
import { closedOnWords, doorStateFrom, greetingAt, isFreshSignIn, nameTagSize, noteForOwner, oneParam } from "./doorWords";

test("the door's state comes from ?state=, and any Auth.js ?error= is Stuck.", () => {
  assert.equal(doorStateFrom({}), "come-in");
  assert.equal(doorStateFrom({ state: "signed-out" }), "signed-out");
  assert.equal(doorStateFrom({ state: "not-listed" }), "not-listed");
  assert.equal(doorStateFrom({ state: "closed" }), "closed");
  assert.equal(doorStateFrom({ state: "stuck" }), "stuck");
  assert.equal(doorStateFrom({ error: "Configuration" }), "stuck");
  assert.equal(doorStateFrom({ error: "" }), "stuck");
  assert.equal(doorStateFrom({ state: "closed", error: "AccessDenied" }), "stuck");
  // Made-up or doubled states are the plain door.
  assert.equal(doorStateFrom({ state: "owner" }), "come-in");
  assert.equal(doorStateFrom({ state: ["closed", "stuck"] }), "come-in");
});

test("a search param counts only once", () => {
  assert.equal(oneParam("abc"), "abc");
  assert.equal(oneParam(undefined), null);
  assert.equal(oneParam(["a", "b"]), null);
});

test("the greeting follows the agency's clock in India, not the server's", () => {
  // 05:00 UTC is 10:30 in India.
  assert.equal(greetingAt(new Date("2026-12-19T05:00:00Z")), "Morning");
  // 06:29 UTC is 11:59; 06:30 UTC is noon.
  assert.equal(greetingAt(new Date("2026-12-19T06:29:00Z")), "Morning");
  assert.equal(greetingAt(new Date("2026-12-19T06:30:00Z")), "Afternoon");
  // 11:29 UTC is 16:59; 11:30 UTC is 17:00.
  assert.equal(greetingAt(new Date("2026-12-19T11:29:00Z")), "Afternoon");
  assert.equal(greetingAt(new Date("2026-12-19T11:30:00Z")), "Evening");
  // 20:00 UTC on the 18th is 01:30 on the 19th in India: a new morning.
  assert.equal(greetingAt(new Date("2026-12-18T20:00:00Z")), "Morning");
  assert.equal(greetingAt(new Date("2026-12-18T18:00:00Z")), "Evening");
});

test("a closed login says the agency's day it closed, with the year once it is another year's", () => {
  const now = new Date("2026-12-19T06:00:00Z");
  assert.equal(closedOnWords(new Date("2026-11-30T13:00:00Z"), now), "Closed on 30 November");
  // 30 Nov 20:00 UTC is already 1 December in India.
  assert.equal(closedOnWords(new Date("2026-11-30T20:00:00Z"), now), "Closed on 1 December");
  assert.equal(closedOnWords(new Date("2025-03-04T06:00:00Z"), now), "Closed on 4 March 2025");
});

test("the note for the owner names the exact address", () => {
  assert.equal(noteForOwner("neha.p@gmail.com"), "Hi, can you add neha.p@gmail.com to agency.?");
});

test("the welcome moment is only for a session started in the last two minutes", () => {
  const now = new Date("2026-12-19T06:00:00Z");
  assert.equal(isFreshSignIn(new Date("2026-12-19T05:59:30Z"), now), true);
  assert.equal(isFreshSignIn(new Date("2026-12-19T05:58:00Z"), now), true);
  assert.equal(isFreshSignIn(new Date("2026-12-19T05:57:59Z"), now), false);
  assert.equal(isFreshSignIn(new Date("2026-12-18T06:00:00Z"), now), false);
  assert.equal(isFreshSignIn(null, now), false);
  // A session from the future is no fresh sign-in.
  assert.equal(isFreshSignIn(new Date("2026-12-19T06:05:00Z"), now), false);
});

test("a long short name steps down a size on the name tag", () => {
  assert.equal(nameTagSize("Anjali"), "name");
  assert.equal(nameTagSize("Karthik"), "name");
  assert.equal(nameTagSize("Venkatesh"), "headline");
  assert.equal(nameTagSize("Bhagyalakshmi"), "figure");
});
