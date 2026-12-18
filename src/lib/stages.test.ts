import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canMove, describeMoves } from "./stages";

describe("next moves", () => {
  it("goes forward one stage at a time", () => {
    assert.equal(canMove("brief", "making"), true);
    assert.equal(canMove("making", "with_client"), true);
    assert.equal(canMove("with_client", "done"), true);
  });
  it("lets the client send it back to Making", () => assert.equal(canMove("with_client", "making"), true));
  it("lets a Done job be reopened", () => assert.equal(canMove("done", "making"), true));
  it("doesn't skip a stage", () => {
    assert.equal(canMove("brief", "with_client"), false);
    assert.equal(canMove("making", "done"), false);
  });
  it("doesn't move to where it already is", () => assert.equal(canMove("making", "making"), false));
});

describe("how it moved", () => {
  it("tells the story of a job sent back once", () => {
    assert.deepEqual(
      describeMoves([
        { from: null, to: "brief" },
        { from: "brief", to: "making" },
        { from: "making", to: "with_client" },
        { from: "with_client", to: "making" },
        { from: "making", to: "with_client" },
        { from: "with_client", to: "done" },
      ]),
      [
        "Brief came in",
        "Making started",
        "Sent to client, round 1",
        "Changes asked, back to Making",
        "Sent to client, round 2",
        "Client approved, done",
      ],
    );
  });
  it("says when a job started past the brief", () => {
    assert.deepEqual(describeMoves([{ from: null, to: "making" }]), ["Started in Making"]);
  });
  it("says when a Done job was reopened", () => {
    assert.deepEqual(describeMoves([{ from: "done", to: "making" }]), ["Reopened, back to Making"]);
  });
});
