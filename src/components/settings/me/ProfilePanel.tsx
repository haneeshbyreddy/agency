"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { saveMyProfile } from "@/app/(app)/settings/me/actions";
import type { MeForm } from "@/app/(app)/settings/me/loadMe";
import { Avatar } from "@/components/Avatar";
import { FormError, fieldStyles } from "@/components/Field";
import { ConflictNote, SaveButton, Segmented, TextField, fieldProblem, useSave } from "@/components/form";
import { HeightTween } from "@/components/HeightTween";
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
  const state = save.state;

  return (
    <Panel as="section" padded aria-labelledby="me-profile-title">
      <PanelLabel id="me-profile-title">How the team sees you</PanelLabel>
      <form onSubmit={submit} noValidate>
        <div className={styles.look}>
          <Avatar initials={initials} image={photo} size="xl" />
          <div className={styles.lookChoice}>
            <Segmented
              name="avatarMode"
              legend="Show the team"
              options={LOOKS.map((o) => ({ ...o, disabled: o.value === "google" && noPhoto }))}
              value={draft.avatarMode}
              onChange={(avatarMode) => setDraft((d) => ({ ...d, avatarMode }))}
            />
            <span className={fieldStyles.hint}>
              {noPhoto ? "Your Google photo can show here once you've signed in with Google." : "Your face or your initials on every row and chip."}
            </span>
            <FormError>{problem("avatarMode")}</FormError>
          </div>
        </div>

        <div className={`${fieldStyles.grid} ${styles.fields}`}>
          <TextField label="Full name" name="fullName" autoComplete="name" value={draft.fullName} onChange={set("fullName")} problem={problem("fullName")} />
          <TextField label="Name on chips" name="name" autoComplete="nickname" maxLength={40} value={draft.name} onChange={set("name")} problem={problem("name")} />
          <TextField
            wide
            label="Phone for WhatsApp"
            name="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            value={draft.phone}
            onChange={set("phone")}
            hint="Optional. The owners see it, to reach you on WhatsApp."
            problem={problem("phone")}
          />
        </div>

        <HeightTween value={state.kind} className={styles.saveArea}>
          {state.kind === "conflict" ? (
            <ConflictNote by={state.by} what={conflict.current?.you ? "your profile in another tab" : "your profile"} at={state.at} onShowLatest={showLatest} />
          ) : (
            <SaveButton
              state={state}
              unchanged={unchanged}
              onRetry={() => save.retry()}
              beside={unchanged && state.kind === "idle" ? <span className={fieldStyles.hint}>The button wakes up when you change something.</span> : null}
            >
              Save changes
            </SaveButton>
          )}
        </HeightTween>
      </form>
    </Panel>
  );
}
