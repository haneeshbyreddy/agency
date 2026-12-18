import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { describeChange, idList, type ChangeRecord } from "./changes";

const PEOPLE: Record<string, string> = { ravi: "Ravi", karthik: "Karthik", anjali: "Anjali", imran: "Imran" };
const FILES: Record<string, string> = { f1: "Store launch v2.mp4" };
const ctx = (viewerId = "ravi") => ({
  viewerId,
  today: new Date("2026-12-18T00:00:00Z"),
  personName: (id: string) => PEOPLE[id],
  fileName: (id: string) => FILES[id],
});
const say = (change: ChangeRecord, viewer?: string) => describeChange(change, ctx(viewer));

describe("history lines", () => {
  it("names who changed it, and reads your own name as you", () => {
    const rename = { field: "title", from: "Store video", to: "Store launch video", byId: "karthik" } as const;
    assert.equal(say(rename), "Karthik renamed it from “Store video”");
    assert.equal(say(rename, "karthik"), "You renamed it from “Store video”");
  });

  it("reads deadlines the way the rest of the app does", () => {
    assert.equal(say({ field: "deadline", from: null, to: "2026-12-19", byId: "ravi" }), "You set the deadline for Sat 19");
    assert.equal(
      say({ field: "deadline", from: "2026-12-19", to: "2027-01-09", byId: "anjali" }),
      "Anjali moved the deadline from Sat 19 to 9 Jan",
    );
    assert.equal(say({ field: "deadline", from: "2026-12-19", to: null, byId: "anjali" }), "Anjali took the deadline off");
  });

  it("writes amounts in rupees, the Indian way", () => {
    assert.equal(say({ field: "amount", from: "0", to: "310000", byId: "ravi" }), "You set the agreed amount at ₹3,10,000");
    assert.equal(
      say({ field: "amount", from: "80000", to: "85000", byId: "ravi" }, "karthik"),
      "Ravi changed the agreed amount from ₹80,000 to ₹85,000",
    );
    assert.equal(say({ field: "payment", from: null, to: "20000", byId: "ravi" }), "You recorded a payment of ₹20,000");
  });

  it("says who leads it now", () => {
    assert.equal(say({ field: "lead", from: "anjali", to: "karthik", byId: "ravi" }), "You made Karthik the lead");
    assert.equal(say({ field: "lead", from: "anjali", to: "karthik", byId: "ravi" }, "karthik"), "Ravi made you the lead");
    assert.equal(say({ field: "lead", from: "anjali", to: "karthik", byId: "karthik" }), "Karthik took the lead");
  });

  it("says who joined and who left the helpers", () => {
    assert.equal(
      say({ field: "helpers", from: idList(["imran"]), to: idList(["anjali", "karthik", "imran"]), byId: "ravi" }),
      "You added Anjali and Karthik to help",
    );
    assert.equal(
      say({ field: "helpers", from: idList(["imran", "anjali"]), to: idList(["karthik"]), byId: "ravi" }, "anjali"),
      "Ravi added Karthik to help and took you and Imran off it",
    );
    assert.equal(say({ field: "helpers", from: null, to: "karthik", byId: "karthik" }), "Karthik joined to help");
    assert.equal(say({ field: "helpers", from: "karthik", to: null, byId: "karthik" }, "karthik"), "You stopped helping");
    assert.equal(
      say({ field: "helpers", from: null, to: idList(["karthik", "imran"]), byId: "karthik" }),
      "Karthik added Imran and themselves to help",
    );
  });

  it("covers the brief, parking and files", () => {
    assert.equal(say({ field: "brief", from: null, to: "Six posts", byId: "anjali" }), "Anjali wrote the brief");
    assert.equal(say({ field: "brief", from: "Six posts", to: "Eight posts", byId: "anjali" }), "Anjali edited the brief");
    assert.equal(say({ field: "parked", from: null, to: "2026-12-18T10:00:00.000Z", byId: "ravi" }), "You parked it");
    assert.equal(say({ field: "parked", from: "2026-11-03T10:00:00.000Z", to: null, byId: "imran" }), "Imran took it off hold");
    assert.equal(say({ field: "final", from: null, to: "f1", byId: "karthik" }), "Karthik made Store launch v2.mp4 the Final");
    assert.equal(say({ field: "file", from: null, to: "gone", byId: "karthik" }), "Karthik added a file");
  });
});

describe("helper lists", () => {
  it("are kept sorted, and empty is none", () => {
    assert.equal(idList(["b", "a"]), "a,b");
    assert.equal(idList([]), null);
  });
});
