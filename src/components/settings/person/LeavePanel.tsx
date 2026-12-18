"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { saveLeaveAdjustment } from "@/app/(app)/settings/people/[id]/actions";
import { Bubble } from "@/components/Bubble";
import { Button, LinkButton } from "@/components/Button";
import { ChangingFigure } from "@/components/ChangingFigure";
import { fieldStyles } from "@/components/Field";
import { Panel, PanelLabel } from "@/components/Panel";
import { ConflictNote, SaveButton, Segmented, fieldProblem, useSave } from "@/components/form";
import { ADJUST_REASON_MAX, adjustButtonWords, type HistoryLine } from "@/lib/person";
import { HistoryList } from "./HistoryList";
import { TextField } from "./TextField";
import styles from "./person.module.css";

export type Leave = {
  year: number;
  /** Null before their first year: nothing to count yet, the caption says when it starts. */
  figure: string | null;
  caption: string;
  percent: number;
  hasBar: boolean;
  hint: string | null;
  lines: HistoryLine[];
  /** This year's newest adjustment when the page was drawn. */
  was: string;
};

/**
 * Paid leave left this year: the agency's days (a share for someone who
 * joined this year), what carried over, and an owner's adjustments, less
 * what was taken and booked. An owner can add or take away days, with why.
 */
export function LeavePanel({ personId, name, isYou, leave }: { personId: string; name: string; isYou: boolean; leave: Leave }) {
  const router = useRouter();
  const save = useSave();
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  }

  return (
    <Panel as="section" padded aria-labelledby="leave-title">
      <PanelLabel id="leave-title">Paid leave in {leave.year}</PanelLabel>
      <div className={styles.figureRow}>
        {leave.figure ? (
          <>
            <span className={styles.figure}>
              <ChangingFigure value={leave.figure} />
            </span>
            <span className={styles.caption}>{leave.caption}</span>
          </>
        ) : (
          <span className={styles.none}>{leave.caption}</span>
        )}
      </div>
      {leave.hasBar && (
        <div className={styles.bar} aria-hidden="true">
          <div className={styles.fill} style={{ width: `${leave.percent}%` }} />
        </div>
      )}
      {leave.hint && <p className={`${styles.hint} ${styles.leaveHint}`}>{leave.hint}</p>}

      {open ? (
        <AdjustBox
          personId={personId}
          year={leave.year}
          possessive={isYou ? "your" : `${name}'s`}
          was={leave.was}
          save={save}
          onClose={close}
          onShowLatest={() => {
            router.refresh();
            save.reset();
            close();
          }}
        />
      ) : (
        <div className={styles.links}>
          <LinkButton
            ref={opener}
            aria-expanded={false}
            onClick={() => {
              save.reset();
              setOpen(true);
            }}
          >
            Add or take away days
          </LinkButton>
          <Link href="/office" className={styles.link}>
            {isYou ? "See your attendance" : "See their attendance"}
          </Link>
          <span aria-live="polite">{save.state.kind === "saved" && <Bubble className={styles.saved}>Saved</Bubble>}</span>
        </div>
      )}

      <HistoryList label={`Added or taken away in ${leave.year}`} lines={leave.lines} />
    </Panel>
  );
}

type BoxProps = {
  personId: string;
  year: number;
  /** "Anjali's", for "Haneesh changed Anjali's leave a minute ago." */
  possessive: string;
  was: string;
  save: ReturnType<typeof useSave>;
  onClose: () => void;
  onShowLatest: () => void;
};

function AdjustBox({ personId, year, possessive, was: openedWith, save, onClose, onShowLatest }: BoxProps) {
  const [direction, setDirection] = useState<"add" | "take">("add");
  const [days, setDays] = useState("");
  const [reason, setReason] = useState("");
  const [was] = useState(openedWith);

  function submit(event: FormEvent) {
    event.preventDefault();
    const sent = { direction, days, reason };
    save.run(() => saveLeaveAdjustment(personId, sent, was), onClose);
  }

  const touched = () => save.state.kind === "refused" && save.reset();

  return (
    <form className={`${styles.box} ${fieldStyles.reveal}`} onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onClose()} noValidate>
      <p className={styles.boxTitle}>Add or take away days for {year}</p>
      <div className={styles.adjustRow}>
        <Segmented<"add" | "take">
          name="direction"
          legend="Add or take away"
          value={direction}
          onChange={(v) => {
            setDirection(v);
            touched();
          }}
          options={[
            { value: "add", label: "Add" },
            { value: "take", label: "Take away" },
          ]}
        />
        <TextField
          label="Days"
          className={styles.daysField}
          inputMode="decimal"
          autoComplete="off"
          autoFocus
          value={days}
          onChange={(e) => {
            setDays(e.currentTarget.value);
            touched();
          }}
          hint="Halves are fine: 0.5, 1.5."
          problem={fieldProblem(save.state, "days")}
        />
      </div>
      <div className={styles.boxFields}>
        <TextField
          wide
          label="Why"
          autoComplete="off"
          maxLength={ADJUST_REASON_MAX}
          placeholder="Worked the Diwali weekend shoot"
          value={reason}
          onChange={(e) => {
            setReason(e.currentTarget.value);
            touched();
          }}
          problem={fieldProblem(save.state, "reason")}
        />
      </div>
      <div className={styles.boxEnd}>
        {save.state.kind === "conflict" ? (
          <ConflictNote by={save.state.by} what={`${possessive} paid leave`} at={save.state.at} onShowLatest={onShowLatest} />
        ) : (
          <SaveButton
            state={save.state}
            unchanged={(!days.trim() || !reason.trim()) && save.state.kind !== "stuck"}
            onRetry={() => save.retry(onClose)}
            beside={
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
            }
          >
            {adjustButtonWords(days, direction)}
          </SaveButton>
        )}
      </div>
    </form>
  );
}
