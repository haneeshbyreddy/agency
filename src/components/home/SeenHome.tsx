"use client";

import { useLayoutEffect, useState, useSyncExternalStore } from "react";

// Rows rise once per visit (Motion board). If Home was already seen in this
// tab, the page is marked before its first paint so the rows are simply in place.

export const SEEN_HOME_KEY = "agency:seen-home";
export const SEEN_HOME_ATTR = "data-seen-home";

const markIfSeen = `try{if(sessionStorage.getItem("${SEEN_HOME_KEY}"))document.documentElement.setAttribute("${SEEN_HOME_ATTR}","")}catch(e){}`;

const noChanges = () => () => {};

/**
 * In the root layout's <head>. On a normal page load the server sends the
 * script and it runs before the first paint. When React draws the whole page
 * in the browser instead (a not-found or error page, after a server render
 * that stopped), a script it draws would never run, and React warns about it.
 * So in that case there is no script, and the same check runs here, before
 * that render is painted.
 */
export function SeenHomeScript() {
  // true on the server and while hydrating what it sent; false when the browser draws it afresh.
  const fromServer = useSyncExternalStore(noChanges, () => false, () => true);
  const [drawnInBrowser] = useState(!fromServer);

  useLayoutEffect(() => {
    if (!drawnInBrowser) return;
    try {
      if (sessionStorage.getItem(SEEN_HOME_KEY)) document.documentElement.setAttribute(SEEN_HOME_ATTR, "");
    } catch {}
  }, [drawnInBrowser]);

  return fromServer ? <script dangerouslySetInnerHTML={{ __html: markIfSeen }} /> : null;
}
