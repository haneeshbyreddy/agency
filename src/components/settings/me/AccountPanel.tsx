import { signOut, signOutEverywhere } from "@/app/signin/actions";
import { Button, LinkButton, TextLink } from "@/components/Button";
import { fieldStyles } from "@/components/Field";
import { Bar } from "@/components/MoneyFigure";
import { Panel, PanelLabel } from "@/components/Panel";
import { RolePill } from "@/components/RolePill";
import type { LeaveYear } from "@/lib/leaveBalance";
import { joinedWords, leaveWords, roleWords } from "./meRules";
import styles from "./me.module.css";

type Props = {
  email: string | null;
  role: "owner" | "staff";
  title: string;
  joinedOn: Date;
  /** Paid leave this year, for someone on the pay run; null for anyone who isn't (most owners). */
  leave: LeaveYear | null;
};

/**
 * Your account, read only: the Google address you sign in with, your role
 * and title, when you joined, and your paid leave this year. An owner changes
 * these on People. Signing out lives here too, as it does in the avatar menu.
 */
export function AccountPanel({ email, role, title, joinedOn, leave }: Props) {
  const owner = role === "owner";
  const r = roleWords(role, title);
  const days = leave && leaveWords(leave);
  return (
    <Panel as="section" padded aria-labelledby="account-title">
      <PanelLabel id="account-title">Your account</PanelLabel>
      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>Signs in with</dt>
          <dd>
            <span className={styles.email}>{email ?? "No address yet"}</span>
            <span className={fieldStyles.hint}>{owner ? "Google. Change it from your own page on People." : "Google. Only an owner can change this address."}</span>
          </dd>
        </div>
        <div className={styles.fact}>
          <dt>Role</dt>
          <dd>
            <RolePill role={role} />
            {r.title && <> {r.title}</>}
          </dd>
        </div>
        <div className={styles.fact}>
          <dt>Joined</dt>
          <dd>{joinedWords(joinedOn)}</dd>
        </div>
        {days && (
          <div className={styles.fact}>
            <dt>Paid leave</dt>
            <dd>
              <span className={styles.leaveFigure}>{days.figure}</span> <span className={styles.soft}>{days.caption}</span>
              <Bar percent={days.percent} className={styles.bar} />
              {!owner && (
                <TextLink href="/" className={styles.askLeave}>
                  Ask for leave
                </TextLink>
              )}
            </dd>
          </div>
        )}
      </dl>
      <div className={styles.signOut}>
        <form action={signOut}>
          <Button type="submit">Sign out</Button>
        </form>
        <form action={signOutEverywhere}>
          <LinkButton type="submit">Sign out on every device</LinkButton>
        </form>
      </div>
    </Panel>
  );
}
