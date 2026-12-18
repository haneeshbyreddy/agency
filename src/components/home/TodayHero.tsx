"use client";

import { useEffect, useRef, useState } from "react";
import { markIn, type MarkInResult } from "@/app/(app)/actions";
import { Bubble } from "@/components/Bubble";
import { Button } from "@/components/Button";
import { Highlight } from "@/components/Highlight";
import { PageTitle, titleOffset } from "@/components/PageTitle";
import { Sticker } from "@/components/Sticker";
import type { YouToday } from "@/lib/home";
import styles from "./TodayHero.module.css";

type Props = {
  todayLabel: string;
  you: YouToday;
  meta: string;
};

/**
 * "Today." and the one ask: mark in.
 * When it's done the pink erases right to left, the sentence fades to its new
 * words, and the button becomes a quiet "In at 9:42". No toast, no confetti.
 */
type Phase = "ask" | "erasing" | "fading" | "done";

/** A duration token in ms. The CSS minifier may rewrite "240ms" as ".24s", so read both units. */
function tokenMs(name: string): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const value = parseFloat(raw);
  if (Number.isNaN(value)) return 0;
  return raw.endsWith("ms") ? value : raw.endsWith("s") ? value * 1000 : value;
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function TodayHero({ todayLabel, you, meta }: Props) {
  const [phase, setPhase] = useState<Phase>(you.status === "not_marked" ? "ask" : "done");
  const [markedAt, setMarkedAt] = useState(you.status === "in" ? you.at : null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  // Marked in somewhere else (another tab): follow the server.
  useEffect(() => {
    if (you.status === "in" && phase === "ask") {
      setMarkedAt(you.at);
      setPhase("done");
    }
  }, [you, phase]);

  async function onMarkIn() {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    const request: Promise<MarkInResult> = markIn().catch(() => ({ ok: false, reason: "Couldn't mark you in. Try again." }));

    if (!reducedMotion()) {
      setPhase("erasing");
      await wait(tokenMs("--dur-base"));
      setPhase("fading");
      await wait(tokenMs("--dur-quick"));
    }
    const result = await request;
    if (result.ok) {
      setMarkedAt(result.at);
      setPhase("done");
    } else {
      setError(result.reason);
      setPhase("ask");
    }
    busy.current = false;
  }

  const onLeave = you.status === "on_leave";
  const asking = !onLeave && phase !== "done";

  return (
    <section className={styles.hero} aria-label="Today">
      <PageTitle
        title="Today."
        tag={todayLabel}
        tagAt={1.667}
        // The star sits on the title, between the d and the y; it scales with it.
        sticker={<Sticker name="star" className={styles.star} style={titleOffset(1.547, 0.267)} />}
        live
        sentenceClassName={[styles.sentence, phase === "fading" && styles.fading].filter(Boolean).join(" ")}
      >
        {onLeave ? (
          "You're on leave today."
        ) : asking ? (
          <>
            You haven&apos;t{" "}
            <Highlight dot draw erased={phase !== "ask"}>
              marked in
            </Highlight>{" "}
            yet.
          </>
        ) : (
          `You marked in at ${markedAt}.`
        )}
      </PageTitle>

      <div className={styles.side}>
        {onLeave ? (
          <Bubble size="small">On leave today</Bubble>
        ) : asking ? (
          <Button variant="primary" size="large" onClick={onMarkIn} disabled={phase !== "ask"} aria-busy={phase !== "ask"}>
            Mark in
          </Button>
        ) : (
          <Bubble size="small" className={styles.status}>
            In at {markedAt}
          </Bubble>
        )}
        {error && (
          <span className={styles.error} role="alert">
            {error}
          </span>
        )}
        <span className={styles.meta}>{meta}</span>
      </div>
    </section>
  );
}
