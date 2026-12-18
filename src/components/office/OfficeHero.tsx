"use client";

import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/Button";
import { HeightTween } from "@/components/HeightTween";
import { Highlight } from "@/components/Highlight";
import { PageHead, pageHeadStyles } from "@/components/PageHead";
import { plural } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { durationToken, prefersReducedMotion } from "@/lib/motion";
import type { Needs } from "@/lib/office";
import styles from "./office.module.css";

type Props = {
  /** "December 2026 · only you see this" */
  tag: string;
  needs: Needs;
  /** "December" */
  monthName: string;
  /** The quiet line under the button: what confirming does, or that it's done. */
  payNote: string;
};

const WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The one sentence: the thing that needs the owner most, with one Highlight; or nothing, with no pink at all. */
function Sentence({ needs, erased }: { needs: Needs; erased: boolean }) {
  if (needs.kind === "leave") {
    const n = needs.count;
    return (
      <>
        {n === 1 ? "One leave request is" : `${WORDS[n] ?? n} leave requests are`}{" "}
        <Highlight dot draw erased={erased}>
          waiting for your answer
        </Highlight>
        .
      </>
    );
  }
  if (needs.kind === "overdue") {
    return (
      <>
        <Highlight draw erased={erased}>
          {formatRupees(needs.amount)} is overdue
        </Highlight>{" "}
        from {plural(needs.clients, "client")}.
      </>
    );
  }
  return <>Nothing needs you here today.</>;
}

type Phase = "still" | "erasing" | "fading";

/**
 * The top of Office: what needs the owner. When the last leave request is answered
 * the pink erases right to left, then the sentence fades to its new words
 * (Motion board: the ask goes away). No toast.
 */
export function OfficeHero({ tag, needs, monthName, payNote }: Props) {
  const [shown, setShown] = useState(needs);
  const [phase, setPhase] = useState<Phase>("still");
  // Compared by value: every refresh from the server brings a new object.
  const wanted = JSON.stringify(needs);
  const showing = JSON.stringify(shown);

  useEffect(() => {
    if (wanted === showing) return;
    const needs: Needs = JSON.parse(wanted);
    const shown: Needs = JSON.parse(showing);
    const askDone = shown.kind === "leave" && needs.kind !== "leave";
    let cancelled = false;
    (async () => {
      if (askDone && !prefersReducedMotion()) {
        setPhase("erasing");
        await wait(durationToken("--dur-base"));
        if (cancelled) return;
        setPhase("fading");
        await wait(durationToken("--dur-quick"));
        if (cancelled) return;
      }
      setShown(needs);
      setPhase("still");
    })();
    return () => {
      cancelled = true;
    };
  }, [wanted, showing]);

  return (
    // The new sentence can be a line shorter or longer: the page under it eases to its place rather than jumping.
    <HeightTween value={showing}>
      <section className={pageHeadStyles.row} aria-label="Office">
        <PageHead name="Office" tag={tag} live headlineClassName={[styles.sentence, phase === "fading" && styles.fading].filter(Boolean).join(" ")}>
          <Sentence needs={shown} erased={phase !== "still"} />
        </PageHead>

        <div className={pageHeadStyles.side}>
          <ButtonLink href="#payrun" variant="primary" size="large">
            Open {monthName} pay
          </ButtonLink>
          <span className={`${pageHeadStyles.note} ${styles.heroNote}`}>{payNote}</span>
        </div>
      </section>
    </HeightTween>
  );
}
