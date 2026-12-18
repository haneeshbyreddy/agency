"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { curveToken, durationToken, prefersReducedMotion } from "@/lib/motion";
import type { StageTone } from "@/lib/stages";
import { STAGE_LABEL } from "@/lib/stages";
import { Bubble, StagePill } from "./Bubble";
import styles from "./JobChip.module.css";

export type PeekData = {
  stage: StageTone;
  title: string;
  client: string;
  /** Short lines under the divider: when, and who. */
  lines: string[];
};

export type JobChipData = {
  jobId: string;
  /** lead = solid black, help = dashed, wait = with the client, parked = in the drawer. */
  variant: "lead" | "help" | "wait" | "parked";
  /** The chip in the lead's own row (black, or blue once it's with the client); false in a helper's row. */
  leads: boolean;
  /** With the client: the revision round, which `sub` ends with. */
  round?: number;
  title: string;
  /** The small pill: the stage, or for a waiting job, how long it has waited. */
  tag?: { label: string; stage: StageTone };
  sub: string;
  peek?: PeekData;
};

/** A pause for a screen reader between the chip's parts, which are drawn apart rather than written with commas. */
const pause = <span className="visually-hidden">, </span>;

/**
 * A job as a chip. Its name for a screen reader is its own words, in the
 * order they are drawn (the name, the pill, the second line), so it matches
 * what a voice reads off it. In a faded row (`away`, someone on leave) the
 * quiet second line is drawn a step darker, so it still reads once faded.
 */
export function JobChip({ jobId, variant, round: roundNumber, title, tag, sub, peek, away }: JobChipData & { away?: boolean }) {
  const stage: StageTone | undefined = variant === "parked" ? "parked" : tag?.stage;
  // "Revision round 2", "Helping Karthik · round 2": the number is drawn apart, so it can pop when it goes up.
  const number = roundNumber === undefined ? "" : String(roundNumber);
  const round = number && sub.endsWith(` ${number}`) ? { before: sub.slice(0, -number.length), number } : null;
  const refs = useStageChange(stage, roundNumber ?? null);

  return (
    <Link ref={refs.chip} href={`/jobs/${jobId}`} className={[styles.chip, styles[variant], away && styles.away].filter(Boolean).join(" ")}>
      <span ref={refs.top} className={styles.top}>
        {/* The pause sits inside the title, so the pill stays the second thing here (a stage change pops it). */}
        <span className={styles.title}>
          {title}
          {tag && pause}
        </span>
        {tag && <StagePill stage={tag.stage}>{tag.label}</StagePill>}
      </span>
      {pause}
      <span ref={refs.sub} className={styles.sub}>
        {round ? (
          <>
            {round.before}
            <span ref={refs.round} className={styles.round}>
              {round.number}
            </span>
          </>
        ) : (
          sub
        )}
      </span>
      {peek && <PeekCard {...peek} />}
    </Link>
  );
}

type Paint = { backgroundColor: string; borderColor: string; color: string };

const paintOf = (el: HTMLElement): Paint => {
  const style = getComputedStyle(el);
  return { backgroundColor: style.backgroundColor, borderColor: style.borderTopColor, color: style.color };
};

/**
 * A job changes stage while Home is open (Motion board, card 4): the chip
 * crossfades to its new colours and its pill pops from 85%; the round number
 * pops too when it goes up. Only on a change, never on load, and not at all
 * with Reduce Motion (the new colours and words are simply there).
 *
 * Web Animations, not CSS transitions: a chip that changes stage also changes
 * place in its row, and a moved element starts its styles afresh, so a CSS
 * transition would never run. The colours are read from the page, never written here.
 */
function useStageChange(stage: StageTone | undefined, round: number | null) {
  const chip = useRef<HTMLAnchorElement>(null);
  const top = useRef<HTMLSpanElement>(null);
  const sub = useRef<HTMLSpanElement>(null);
  const roundEl = useRef<HTMLSpanElement>(null);
  const seen = useRef<{ stage: StageTone | undefined; chip: Paint; sub: string; round: number | null } | null>(null);

  useLayoutEffect(() => {
    const el = chip.current;
    if (!el || !sub.current) return;
    const before = seen.current;
    const now = { stage, chip: paintOf(el), sub: getComputedStyle(sub.current).color };
    // The last round this chip showed, kept while it is back in Making.
    seen.current = { ...now, round: round ?? before?.round ?? null };
    if (!before || prefersReducedMotion()) return;

    const timing = { duration: durationToken("--dur-base"), easing: curveToken("--ease-settle") };
    const pop = (target: Element | null | undefined) =>
      target?.animate([{ transform: "scale(0.85)" }, { transform: "none" }], timing);

    if (before.stage !== stage) {
      el.animate([before.chip, now.chip], timing);
      sub.current.animate([{ color: before.sub }, { color: now.sub }], timing);
      pop(top.current?.children[1]);
    }
    if (round !== null && before.round !== null && round > before.round) pop(roundEl.current);
  }, [stage, round]);

  return { chip, top, sub, round: roundEl };
}

/** Shown under a chip on hover or keyboard focus. Visual only: the chip's own words carry the facts. */
export function PeekCard({ stage, title, client, lines }: PeekData) {
  return (
    <span className={styles.peek} aria-hidden="true">
      <Bubble stage={stage}>{STAGE_LABEL[stage]}</Bubble>
      <span className={styles.peekName}>{title}</span>
      <span className={styles.peekClient}>{client}</span>
      <span className={styles.peekLines}>
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </span>
      <span className={styles.peekCta}>Click to open the job</span>
    </span>
  );
}
