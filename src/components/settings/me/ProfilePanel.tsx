"use client";

import { useId, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { saveMyProfile } from "@/app/(app)/settings/me/actions";
import type { MeForm } from "@/app/(app)/settings/me/loadMe";
import { Avatar } from "@/components/Avatar";
import { Field, FormError, fieldStyles } from "@/components/Field";
import { ConflictNote, SaveButton, Segmented, fieldProblem, useSave } from "@/components/form";
import { HeightTween } from "@/components/job/Changing";
import { Panel, PanelLabel } from "@/components/Panel";
import { initialsOf } from "@/lib/identityRules";
import { sameProfile, tidyProfile, type AvatarMode, type OwnProfile } from "./meRules";
import styles from "./me.module.css";

const LOOKS: { value: AvatarMode; label: string }[] = [
  { value: "initials", label: "Initials" },
  { value: "google", label: "Google photo" },
];

/**
 * How the team sees you: the big avatar, initials or your Google photo, and
 * the names and phone. The avatar shows the choice before it's saved. Save
 * changes sleeps until something changes; a save over someone else's newer
 * one is refused and says whose it was, with Show the latest.
 */
export function ProfilePanel({ form }: { form: MeForm }) {
  const id = useId();
  const router = useRouter();
  const save = useSave();
  // What is saved (and its `was`), and what the form holds now.
  const [opened, setOpened] = useState(form);
  const [draft, setDraft] = useState<OwnProfile>(form.profile);
  const conflict = useRef<{ you: boolean; latest: MeForm } | null>(null);

  const unchanged = sameProfile(draft, opened.profile);
  const set = (key: "fullName" | "name" | "phone") => (e: ChangeEvent<HTMLInputElement>) => {
    const value = e.currentTarget.value;
    setDraft((d) => ({ ...d, [key]: value }));
  };

  // A new full name makes new initials when it's saved: the avatar shows them already.
  const initials = tidyProfile(draft).fullName === opened.profile.fullName ? opened.initials : initialsOf(draft.fullName);
  const photo = draft.avatarMode === "google" ? opened.googleImage : null;
  // Nobody has a Google photo until they've signed in with Google. (A photo chosen
  // before it went away can still be switched back to initials.)
  const noPhoto = !opened.googleImage && opened.profile.avatarMode === "initials";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (unchanged || save.state.kind === "saving") return;
    const sending = draft;
    const was = opened.was;
    save.run(async () => {
      const outcome = await saveMyProfile(sending, was);
      if (outcome.ok) {
        setOpened(outcome.form);
        // The saved words, tidied, unless something was typed while it saved.
        setDraft((d) => (d === sending ? outcome.form.profile : d));
      } else if ("conflict" in outcome) {
        conflict.current = { you: outcome.you, latest: outcome.latest };
      }
      return outcome;
    });
  }

  function showLatest() {
    const latest = conflict.current?.latest;
    if (latest) {
      setOpened(latest);
      setDraft(latest.profile);
    }
    conflict.current = null;
    save.reset();
    // Everything else on the page (and the header's avatar) catches up too.
    router.refresh();
  }

  const problem = (field: string) => fieldProblem(save.state, field);
  const invalid = (field: string) => (problem(field) ? { "aria-invalid": true, "aria-describedby": `${id}-${field}` } : {});
  const state = save.state;

  return (
    <Panel as="section" padded aria-labelledby={`${id}-title`}>
      <PanelLabel id={`${id}-title`}>How the team sees you</PanelLabel>
      <form onSubmit={submit} noValidate>
        <div className={styles.look}>
          <span className={styles.bigAvatar}>
            <Avatar initials={initials} image={photo} size="lg" />
          </span>
          <div className={styles.lookChoice}>
            <fieldset className={styles.plain} disabled={noPhoto} data-no-photo={noPhoto || undefined}>
              <Segmented
                name="avatarMode"
                legend="Show the team"
                options={LOOKS}
                value={draft.avatarMode}
                onChange={(avatarMode) => setDraft((d) => ({ ...d, avatarMode }))}
              />
            </fieldset>
            <span className={styles.hint}>
              {noPhoto ? "Your Google photo can show here once you've signed in with Google." : "Your face or your initials on every row and chip."}
            </span>
            <FormError>{problem("avatarMode")}</FormError>
          </div>
        </div>

        <div className={styles.fields}>
          <div className={styles.field}>
            <Field label="Full name">
              <input className={fieldStyles.input} name="fullName" autoComplete="name" value={draft.fullName} onChange={set("fullName")} {...invalid("fullName")} />
            </Field>
            {problem("fullName") && <div id={`${id}-fullName`}><FormError>{problem("fullName")}</FormError></div>}
          </div>
          <div className={styles.field}>
            <Field label="Name on chips">
              <input className={fieldStyles.input} name="name" autoComplete="nickname" maxLength={40} value={draft.name} onChange={set("name")} {...invalid("name")} />
            </Field>
            {problem("name") && <div id={`${id}-name`}><FormError>{problem("name")}</FormError></div>}
          </div>
          <div className={`${styles.field} ${styles.wide}`}>
            <Field label="Phone for WhatsApp">
              <input
                className={fieldStyles.input}
                name="phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                value={draft.phone}
                onChange={set("phone")}
                aria-describedby={`${id}-phoneHint${problem("phone") ? ` ${id}-phone` : ""}`}
                aria-invalid={problem("phone") ? true : undefined}
              />
            </Field>
            <span className={styles.hint} id={`${id}-phoneHint`}>
              Optional. The owners see it, to reach you on WhatsApp.
            </span>
            {problem("phone") && <div id={`${id}-phone`}><FormError>{problem("phone")}</FormError></div>}
          </div>
        </div>

        <HeightTween value={state.kind} className={styles.saveArea}>
          {state.kind === "conflict" ? (
            <ConflictNote by={state.by} what={conflict.current?.you ? "your profile in another tab" : "your profile"} at={state.at} onShowLatest={showLatest} />
          ) : (
            <SaveButton
              state={state}
              unchanged={unchanged}
              onRetry={() => save.retry()}
              beside={unchanged && state.kind === "idle" ? <span className={styles.hint}>The button wakes up when you change something.</span> : null}
            >
              Save changes
            </SaveButton>
          )}
        </HeightTween>
      </form>
    </Panel>
  );
}
