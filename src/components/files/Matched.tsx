import { splitByMatches } from "@/lib/fileSearch";
import styles from "./files.module.css";

/**
 * Text with the parts that match the search drawn in, so you see why a row
 * was found. In a file's name the match is bold and underlined; in the quiet
 * line under it (job, client) it turns ink. Never pink: pink means "needs you".
 */
export function Matched({ text, words, quiet }: { text: string; words: string[]; quiet?: boolean }) {
  return (
    <>
      {splitByMatches(text, words).map((piece, i) =>
        piece.match ? (
          <b key={i} className={quiet ? styles.hitQuiet : styles.hit}>
            {piece.text}
          </b>
        ) : (
          piece.text
        ),
      )}
    </>
  );
}
