// Files are Drive or Figma links (heavy video stays in Drive) or, later,
// uploads. Nothing here touches the database, so forms can use it too.

import type { FileKind } from "@/generated/prisma/enums";

export type { FileKind };

export const FILE_KINDS: FileKind[] = ["video", "photo", "design", "print", "copy", "other"];

export const KIND_LABEL: Record<FileKind, string> = {
  video: "Video",
  photo: "Photo",
  design: "Design",
  print: "Print",
  copy: "Copy",
  other: "Other",
};

const BY_EXTENSION: Record<string, FileKind> = {
  mp4: "video", mov: "video", m4v: "video", webm: "video", mkv: "video", avi: "video", prproj: "video", aep: "video",
  jpg: "photo", jpeg: "photo", png: "photo", heic: "photo", webp: "photo", tif: "photo", tiff: "photo", cr3: "photo", nef: "photo", arw: "photo", dng: "photo",
  ai: "design", psd: "design", fig: "design", sketch: "design", svg: "design", xd: "design",
  pdf: "print", indd: "print", eps: "print", cdr: "print",
  doc: "copy", docx: "copy", txt: "copy", rtf: "copy", md: "copy", pages: "copy",
};

/** A sensible first guess at a file's kind, from its name or link. The person can change it. */
export function guessKind(name: string, url = ""): FileKind {
  const ext = /\.([a-z0-9]{2,6})$/i.exec(name.trim())?.[1]?.toLowerCase();
  if (ext && BY_EXTENSION[ext]) return BY_EXTENSION[ext];
  const host = hostOf(url);
  if (host.endsWith("figma.com")) return "design";
  if (host === "docs.google.com") return url.includes("/document/") ? "copy" : url.includes("/presentation/") ? "design" : "other";
  if (host.endsWith("youtube.com") || host === "youtu.be" || host.endsWith("vimeo.com") || host.endsWith("frame.io")) return "video";
  return "other";
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Where a file opens: "Drive link", "Figma link", "Link", or "Uploaded". */
export function sourceOf(url: string | null, storageKey: string | null): string {
  if (storageKey) return "Uploaded";
  const host = hostOf(url ?? "");
  if (host === "drive.google.com" || host === "docs.google.com") return "Drive link";
  if (host.endsWith("figma.com")) return "Figma link";
  return "Link";
}

/** A pasted link, cleaned up: https:// added if it was left off. Null if it isn't a web link. */
export function parseLink(raw: string): string | null {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** A name to start from, where the link carries one (Figma, or a path ending in a file name). */
export function nameFromLink(raw: string): string {
  const link = parseLink(raw);
  if (!link) return "";
  const url = new URL(link);
  const parts = url.pathname.split("/").filter(Boolean).map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p;
    }
  });
  if (url.hostname.replace(/^www\./, "").endsWith("figma.com")) {
    // figma.com/design/<key>/<Name-Of-File>
    const i = parts.findIndex((p) => ["file", "design", "proto", "board", "slides"].includes(p));
    return i >= 0 && parts[i + 2] ? parts[i + 2].replace(/-/g, " ").trim() : "";
  }
  const last = parts[parts.length - 1] ?? "";
  return /\.[a-z0-9]{2,6}$/i.test(last) ? last : "";
}
