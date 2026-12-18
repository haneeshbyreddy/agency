"use client";

import { useEffect, useId, useRef, useState } from "react";
import { markIn, type MarkInResult } from "@/app/(app)/actions";
import { Bubble } from "@/components/Bubble";
import { Button, LinkButton } from "@/components/Button";
import { FormError } from "@/components/Field";
import { HeightTween } from "@/components/HeightTween";
import { Highlight } from "@/components/Highlight";
import { STUCK_WORDS } from "@/components/job/useJobForm";
import { PageHead, pageHeadStyles } from "@/components/PageHead";
import type { MyLeave, YouToday } from "@/lib/home";
import { durationToken, prefersReducedMotion } from "@/lib/motion";
import { AskLeaveForm } from "./AskLeave";
import styles from "./TodayHero.module.css";

type Props = {
  todayLabel: string;
  you: YouToday;
  meta: string;
  leave: MyLeave;
  ownerName: string;
};

/**
 * The top of Home: the date, and the one ask: mark in.
 * When it's done the pink erases right to left, the sentence fades to its new
 * words, and the button becomes a quiet "In at 9:42". No toast, no confetti.
 */
type Phase = "ask" | "erasing" | "fading" | "done";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function TodayHero({ todayLabel, you, meta, leave, ownerName }: Props) {
  const [phase, setPhase] = useState<Phase>(you.status === "not_marked" ? "ask" : "done");
  const [markedAt, setMarkedAt] = useState(you.status === "in" ? you.at : null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const [asking, setAsking] = useState(false);
  const leaveOpener = useRef<HTMLButtonElement>(null);
  const leaveFormId = useId();
  const [linesAtLoad] = useState(() => new Set(leave.lines.map((line) => `${line.id}:${line.status}`)));
  // Already in when Home opened: "In at 9:42" is simply there. Only marking in while you look drops it in.
  const [inAtLoad] = useState(you.status === "in");
  const markButton = useRef<HTMLButtonElement>(null);
  const inAt = useRef<HTMLSpanElement>(null);
  const keepFocus = useRef(false);
  const closeLeave = () => {
    setAsking(false);
    requestAnimationFrame(() => leaveOpener.current?.focus());
  };

  useEffect(() => {
    if (phase !== "done" || !keepFocus.current) return;
    keepFocus.current = false;
    inAt.current?.focus({ preventScroll: true });
  }, [phase]);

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
    const request: Promise<MarkInResult> = markIn().catch(() => ({ ok: false, reason: STUCK_WORDS.press }));

    // With Reduce Motion nothing waits for an animation: the new state is simply there.
    if (!prefersReducedMotion()) {
      setPhase("erasing");
      await wait(durationToken("--dur-base"));
      setPhase("fading");
      await wait(durationToken("--dur-quick"));
    }
    const result = await request;
    if (result.ok) {
      // The button is about to go: if the keyboard was on it, it moves to "In at 9:42".
      keepFocus.current = document.activeElement === markButton.current;
      setMarkedAt(result.at);
      setPhase("done");
    } else {
      setError(result.reason);
      setPhase("ask");
    }
    busy.current = false;
  }

  const onLeave = you.status === "on_leave";
  const toMark = !onLeave && phase !== "done";

  return (
    <>
      {/* New words can take another line (on a phone): the page under them eases to its place rather than jumping. */}
      <HeightTween value={onLeave ? "leave" : toMark ? "ask" : "in"}>
        <section className={pageHeadStyles.row} aria-label="Today">
          <PageHead
            name="Today"
            tag={todayLabel}
            // The star (today) lands beside the date.
            sticker="star"
            live
            headlineClassName={[styles.sentence, phase === "fading" && styles.fading].filter(Boolean).join(" ")}
          >
            {onLeave ? (
              "You're on leave today."
            ) : toMark ? (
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
          </PageHead>

          <div className={pageHeadStyles.side}>
            {onLeave ? (
              <Bubble size="small">On leave today</Bubble>
            ) : toMark ? (
              <Button ref={markButton} variant="primary" size="large" onClick={onMarkIn} pending={phase !== "ask"}>
                Mark in
              </Button>
            ) : (
              // Where the button was: the keyboard lands here when the button goes (only then can it hold focus).
              <span ref={inAt} tabIndex={inAtLoad ? undefined : -1} className={styles.inAt}>
                <Bubble size="small" className={inAtLoad ? undefined : styles.status}>
                  In at {markedAt}
                </Bubble>
              </span>
            )}
            <FormError>{error}</FormError>
            <span className={pageHeadStyles.note}>{meta}</span>
            {leave.lines.length > 0 && (
              <ul className={styles.leaveLines} aria-label="Your leave" aria-live="polite">
                {leave.lines.map((line) => {
                  const key = `${line.id}:${line.status}`;
                  // A request you just sent, or an answer that came while Home was open, fades in. Never on load.
                  return (
                    <li key={key} className={linesAtLoad.has(key) ? undefined : styles.lineIn}>
                      {line.words}
                    </li>
                  );
                })}
              </ul>
            )}
            {leave.canAsk && (
              <LinkButton ref={leaveOpener} aria-expanded={asking} aria-controls={leaveFormId} onClick={() => (asking ? closeLeave() : setAsking(true))}>
                Ask for leave
              </LinkButton>
            )}
          </div>
        </section>
      </HeightTween>
      <HeightTween value={asking ? "asking" : "shut"}>{asking && <AskLeaveForm id={leaveFormId} today={leave.today} ownerName={ownerName} onClose={closeLeave} />}</HeightTween>
    </>
  );
}
