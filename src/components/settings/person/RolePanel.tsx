"use client";

import { useState, type FormEvent } from "react";
import { saveRole } from "@/app/(app)/settings/people/[id]/actions";
import { Button } from "@/components/Button";
import { Panel, PanelLabel } from "@/components/Panel";
import { ChoiceCards, SaveButton, fieldProblem, useSave } from "@/components/form";
import { useOwnWrites } from "./OwnWrites";
import styles from "./person.module.css";

type Role = "owner" | "staff";

type Props = {
  personId: string;
  name: string;
  isYou: boolean;
  closed: boolean;
  role: Role;
  /** Why the other answer can't be picked, known before anyone presses anything: the only owner, yourself, a closed login. */
  problem: string | null;
};

/**
 * Staff or Owner. Works on their next click: every page reads the role fresh.
 * There must always be an owner, so the only one can't be made staff, and an
 * owner can't make themselves staff (another owner does it).
 */
export function RolePanel({ personId, name, isYou, closed, role, problem }: Props) {
  const own = useOwnWrites();
  const save = useSave();
  const [value, setValue] = useState<Role>(role);
  const [base, setBase] = useState<Role>(role);
  const [seen, setSeen] = useState<Role>(role);
  if (role !== seen) {
    setSeen(role);
    setBase(role);
    setValue(role);
  }

  // The answer that can't be picked; with a closed login, neither can.
  const locked = (option: Role) => !!problem && (closed || option !== base);

  function submit(event: FormEvent) {
    event.preventDefault();
    const to = value;
    save.run(async () => {
      const answer = await saveRole(personId, to);
      if (answer.updatedAt) own.add(answer.updatedAt);
      if (answer.ok) setBase(to);
      return answer;
    });
  }

  const refusal = fieldProblem(save.state, "role");
  const changed = value !== base;

  return (
    <Panel as="section" padded aria-labelledby="role-title">
      <PanelLabel id="role-title">{isYou ? "What you can see" : `What ${name} can see`}</PanelLabel>
      <form onSubmit={submit} className={styles.roleForm}>
        <ChoiceCards<Role>
          name="role"
          legend={isYou ? "What you can see" : `What ${name} can see`}
          value={value}
          onChange={(v) => {
            setValue(v);
            save.reset();
          }}
          options={[
            { value: "staff", label: "Staff", hint: "Home, jobs, clients' work and files. Never money, Office or settings.", disabled: locked("staff") },
            { value: "owner", label: "Owner", hint: "Everything, including money, pay, Office and these settings. Same level as you.", disabled: locked("owner") },
          ]}
        />
        {problem ? (
          <p className={styles.rule}>{problem}</p>
        ) : (
          <p className={styles.hint}>A change works on their next click. There must always be at least one owner.</p>
        )}
        {refusal && (
          <p className={styles.rule} role="alert">
            {refusal}
          </p>
        )}
        {(changed || save.state.kind !== "idle") && (
          <SaveButton
            state={save.state}
            onRetry={() => save.retry()}
            beside={
              save.state.kind === "idle" || save.state.kind === "refused" ? (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setValue(base);
                    save.reset();
                  }}
                >
                  Cancel
                </Button>
              ) : null
            }
          >
            {value === "owner" ? `Make ${name} an owner` : `Make ${name} staff`}
          </SaveButton>
        )}
      </form>
    </Panel>
  );
}
