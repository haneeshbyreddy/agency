"use client";

import { useLayoutEffect, useState, useSyncExternalStore } from "react";

// Rows rise once per tab visit (Motion board). Each list that rises has a name;
// once a list has risen in this tab, the page is marked before its first paint
// (data-seen-<name> on <html>) so coming back shows the rows already in place.

export const RISE_LISTS = ["home", "clients", "client", "files", "office", "people"] as const;
export type RiseList = (typeof RISE_LISTS)[number];

export const seenKey = (name: RiseList) => `agency:seen-${name}`;
export const seenAttr = (name: RiseList) => `data-seen-${name}`;

const markSeen = () => {
  for (const name of RISE_LISTS) if (sessionStorage.getItem(seenKey(name))) document.documentElement.setAttribute(seenAttr(name), "");
};
const markIfSeen = `try{${JSON.stringify(RISE_LISTS)}.forEach(function(n){if(sessionStorage.getItem("agency:seen-"+n))document.documentElement.setAttribute("data-seen-"+n,"")})}catch(e){}`;

const noChanges = () => () => {};

/**
 * In the root layout's <head>. On a normal page load the server sends the
 * script and it runs before the first paint. When React draws the whole page
 * in the browser instead (a not-found or error page, after a server render
 * that stopped), a script it draws would never run, and React warns about it.
 * So in that case there is no script, and the same check runs here, before
 * that render is painted.
 */
export function SeenScript() {
  // true on the server and while hydrating what it sent; false when the browser draws it afresh.
  const fromServer = useSyncExternalStore(noChanges, () => false, () => true);
  const [drawnInBrowser] = useState(!fromServer);

  useLayoutEffect(() => {
    if (!drawnInBrowser) return;
    try {
      markSeen();
    } catch {}
  }, [drawnInBrowser]);

  return fromServer ? <script dangerouslySetInnerHTML={{ __html: markIfSeen }} /> : null;
}
