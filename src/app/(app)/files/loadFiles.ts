import "server-only";
import { db } from "@/lib/db";
import { agencyToday } from "@/lib/dates";
import { fileDay, newestFirst, type FoundFile } from "@/lib/fileSearch";
import type { Viewer } from "@/lib/viewer";

// Every file on every job, parked and done included. Files are not money, so
// the owner and the team read the same list. It is sent whole and searched in
// the browser, so results keep up with typing; a 10-person agency adds a few
// hundred a year, a small payload.
export async function loadFiles(viewer: Viewer): Promise<FoundFile[]> {
  const today = agencyToday();
  const files = await db.file.findMany({
    select: {
      id: true,
      name: true,
      kind: true,
      url: true,
      isFinal: true,
      at: true,
      addedBy: { select: { id: true, name: true } },
      job: { select: { id: true, title: true, client: { select: { id: true, name: true } } } },
    },
  });
  return files
    .map((f) => ({
      id: f.id,
      name: f.name,
      href: f.url,
      kind: f.kind,
      isFinal: f.isFinal,
      jobId: f.job.id,
      jobTitle: f.job.title,
      clientId: f.job.client.id,
      clientName: f.job.client.name,
      by: f.addedBy.id === viewer.id ? "you" : f.addedBy.name,
      on: fileDay(f.at, today),
      at: f.at.getTime(),
    }))
    .sort(newestFirst);
}

/** The client a `?client=` link names, if there is one. */
export async function findClient(id: string): Promise<{ id: string; name: string } | null> {
  return db.client.findUnique({ where: { id }, select: { id: true, name: true } });
}
