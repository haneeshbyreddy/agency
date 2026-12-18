"use client";

import { useState } from "react";
import { Button } from "@/components/Button";
import styles from "./CopyNote.module.css";

type Said = "ready" | "copied" | "selected";

const LABEL: Record<Said, string> = {
  ready: "Copy a note for the owner",
  copied: "Copied",
  // The clipboard said no (an old browser, a page not served securely): the note is selected on screen instead.
  selected: "Selected below",
};

/**
 * "Copy a note for the owner": copies the short message with the address
 * they tried, and says so calmly in place. The button keeps its width, so
 * nothing beside it moves.
 */
export function CopyNote({ note, noteId }: { note: string; /** The note as it is written on the page, selected if copying fails. */ noteId: string }) {
  const [said, setSaid] = useState<Said>("ready");

  async function copy() {
    try {
      await navigator.clipboard.writeText(note);
      setSaid("copied");
    } catch {
      const shown = document.getElementById(noteId);
      const selection = window.getSelection();
      if (shown && selection) {
        const range = document.createRange();
        range.selectNodeContents(shown);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      setSaid("selected");
    }
  }

  return (
    <>
      <Button size="large" onClick={copy}>
        <span className={styles.labels}>
          {(Object.keys(LABEL) as Said[]).map((key) => (
            <span key={key} className={key !== said ? styles.held : said !== "ready" ? styles.arrived : undefined}>
              {LABEL[key]}
            </span>
          ))}
        </span>
      </Button>
      <span role="status" className="visually-hidden">
        {said === "copied" ? "Copied the note for the owner." : said === "selected" ? "The note is selected below. Copy it from there." : ""}
      </span>
    </>
  );
}
