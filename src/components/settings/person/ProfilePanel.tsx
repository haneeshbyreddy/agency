"use client";

import { useState, type FormEvent } from "react";
import { latestProfile, saveProfile, type ProfileValues } from "@/app/(app)/settings/people/[id]/actions";
import { Button } from "@/components/Button";
import { fieldStyles } from "@/components/Field";
import { Panel, PanelLabel } from "@/components/Panel";
import { ConflictNote, SaveButton, fieldProblem, useSave } from "@/components/form";
import { useOwnWrites } from "./OwnWrites";
import { TextField } from "./TextField";
import styles from "./person.module.css";

type Profile = ProfileValues & { updatedAt: string };

const KEYS: (keyof ProfileValues)[] = ["fullName", "name", "title", "email", "joinedOn", "phone"];
const pick = (p: Profile): ProfileValues => ({ fullName: p.fullName, name: p.name, title: p.title, email: p.email, joinedOn: p.joinedOn, phone: p.phone });
const same = (a: ProfileValues, b: ProfileValues) => KEYS.every((k) => a[k].trim() === b[k].trim());
const sameAddress = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Who they are to the team: names, title, the Google address they sign in
 * with, when they joined, their phone. One Save for all of it. A new address
 * says what it will do before it is saved: the old one stops working and
 * they are signed out everywhere.
 */
export function ProfilePanel({ personId, name, isYou, profile }: { personId: string; name: string; isYou: boolean; profile: Profile }) {
  const own = useOwnWrites();
  const save = useSave();
  const [values, setValues] = useState(() => pick(profile));
  const [base, setBase] = useState(() => pick(profile));
  const [was, setWas] = useState(profile.updatedAt);
  const [seen, setSeen] = useState(profile.updatedAt);
  const dirty = !same(values, base);

  // The page was refreshed with newer values (a save here, or the role changed): take them unless something is being typed.
  if (profile.updatedAt !== seen) {
    setSeen(profile.updatedAt);
    if (!dirty) {
      setValues(pick(profile));
      setBase(pick(profile));
      setWas(profile.updatedAt);
    }
  }

  const set = (key: keyof ProfileValues) => (e: { currentTarget: { value: string } }) => {
    const value = e.currentTarget.value;
    setValues((v) => ({ ...v, [key]: value }));
    if (save.state.kind === "refused") save.reset();
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    const sent = values;
    save.run(async () => {
      let answer = await saveProfile(personId, sent, was);
      // The stamp that "got there first" was this page's own role change: nothing of anyone else's to keep.
      if (!answer.ok && answer.conflict && own.has(answer.conflict.at)) answer = await saveProfile(personId, sent, answer.conflict.at);
      if (answer.updatedAt) {
        own.add(answer.updatedAt);
        setWas(answer.updatedAt);
      }
      if (answer.ok) setBase(sent);
      return answer;
    });
  }

  async function showLatest() {
    const latest = await latestProfile(personId);
    if (!latest) return;
    setValues(pick(latest));
    setBase(pick(latest));
    setWas(latest.updatedAt);
    save.reset();
  }

  const newAddress = values.email.trim() !== "" && !sameAddress(values.email, base.email);
  const problem = (field: string) => fieldProblem(save.state, field);

  return (
    <Panel as="section" padded aria-labelledby="profile-title">
      <PanelLabel id="profile-title">Profile</PanelLabel>
      <form onSubmit={submit} noValidate>
        <div className={styles.fields}>
          <TextField label="Full name" value={values.fullName} onChange={set("fullName")} autoComplete="off" required problem={problem("fullName")} />
          <TextField
            label="Name on chips"
            value={values.name}
            onChange={set("name")}
            autoComplete="off"
            maxLength={40}
            required
            hint="On Home's rows and every job."
            problem={problem("name")}
          />
          <TextField label="Title" value={values.title} onChange={set("title")} autoComplete="off" maxLength={60} placeholder="Designer" problem={problem("title")} />
          <TextField label="Joined on" type="date" value={values.joinedOn} onChange={set("joinedOn")} required problem={problem("joinedOn")} />
          <TextField
            wide
            label={isYou ? "Google address you sign in with" : `Google address ${name} signs in with`}
            type="email"
            inputMode="email"
            autoComplete="off"
            spellCheck={false}
            value={values.email}
            onChange={set("email")}
            required
            hint={isYou ? "Change it only if you move to another Google account." : `Change it only if ${name} moves to another Google account.`}
            note={
              newAddress
                ? isYou
                  ? "When you save, the old address stops working at once and you're signed out everywhere, here too. Sign in again with the new one."
                  : `When you save, the old address stops working at once and ${name} is signed out everywhere. ${name} signs in next time with the new one.`
                : null
            }
            problem={problem("email")}
          />
          <TextField label="Phone" type="tel" inputMode="tel" autoComplete="off" value={values.phone} onChange={set("phone")} problem={problem("phone")} />
        </div>
        {/* Nothing to save until something changes: the panel stays a quiet card, as on the board. */}
        {(dirty || save.state.kind !== "idle") && (
          <div className={`${styles.formEnd} ${fieldStyles.reveal}`}>
            {save.state.kind === "conflict" ? (
              <ConflictNote by={save.state.by} what={isYou ? "your profile" : `${name}'s profile`} at={save.state.at} onShowLatest={showLatest} />
            ) : (
              <SaveButton
                state={save.state}
                onRetry={() => save.retry()}
                beside={
                  save.state.kind === "idle" || save.state.kind === "refused" ? (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setValues(base);
                        save.reset();
                      }}
                    >
                      Cancel
                    </Button>
                  ) : null
                }
              >
                {newAddress ? "Save, and change the address" : "Save profile"}
              </SaveButton>
            )}
          </div>
        )}
      </form>
    </Panel>
  );
}
