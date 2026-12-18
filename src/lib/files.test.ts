import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { guessKind, nameFromLink, parseLink, sourceOf } from "./files";

describe("pasted links", () => {
  it("keeps a full link", () => {
    assert.equal(parseLink(" https://drive.google.com/file/d/abc/view "), "https://drive.google.com/file/d/abc/view");
  });
  it("adds https:// when it was left off", () => {
    assert.equal(parseLink("drive.google.com/file/d/abc"), "https://drive.google.com/file/d/abc");
  });
  it("refuses anything that isn't a web link", () => {
    assert.equal(parseLink("javascript:alert(1)"), null);
    assert.equal(parseLink("ftp://example.com/a"), null);
    assert.equal(parseLink("not a link"), null);
    assert.equal(parseLink("localhost"), null);
    assert.equal(parseLink(""), null);
  });
});

describe("where a file opens", () => {
  it("names Drive and Figma", () => {
    assert.equal(sourceOf("https://drive.google.com/file/d/abc", null), "Drive link");
    assert.equal(sourceOf("https://docs.google.com/document/d/abc", null), "Drive link");
    assert.equal(sourceOf("https://www.figma.com/design/KEY/Logo", null), "Figma link");
  });
  it("says Link for anything else", () => assert.equal(sourceOf("https://wetransfer.com/x", null), "Link"));
  it("says Uploaded for a stored file", () => assert.equal(sourceOf(null, "jobs/abc/v3.mp4"), "Uploaded"));
});

describe("guessing a file's kind", () => {
  it("reads the extension", () => {
    assert.equal(guessKind("Store launch v3.MP4"), "video");
    assert.equal(guessKind("Selects.heic"), "photo");
    assert.equal(guessKind("Hoarding copy.docx"), "copy");
    assert.equal(guessKind("Brochure.pdf"), "print");
  });
  it("reads the link when the name has no extension", () => {
    assert.equal(guessKind("Logo directions", "https://www.figma.com/design/KEY/Logo"), "design");
    assert.equal(guessKind("Script", "https://docs.google.com/document/d/abc/edit"), "copy");
  });
  it("falls back to Other", () => assert.equal(guessKind("Campus photos", "https://drive.google.com/drive/folders/x"), "other"));
});

describe("a name from the link", () => {
  it("takes a Figma file's name", () => {
    assert.equal(nameFromLink("https://www.figma.com/design/AbC123/Pongal-offer-posters?node-id=1-2"), "Pongal offer posters");
  });
  it("takes a file name at the end of a path", () => {
    assert.equal(nameFromLink("https://example.com/share/Launch%20film%20v3.mp4"), "Launch film v3.mp4");
  });
  it("leaves it empty for a Drive link, which carries no name", () => {
    assert.equal(nameFromLink("https://drive.google.com/file/d/abc/view"), "");
  });
});
