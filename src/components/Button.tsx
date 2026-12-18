import Link from "next/link";
import type { ComponentProps, ComponentPropsWithoutRef, MouseEvent } from "react";
import styles from "./Button.module.css";

type Look = { variant?: "primary" | "secondary" | "ghost"; size?: "small" | "md" | "large" };

/**
 * A button that can't be pressed for now but keeps the keyboard where it is,
 * unlike `disabled`, which drops focus to the page: it reads as unavailable
 * (aria-disabled), fades as a disabled one does, and a press (a click, Enter,
 * Enter in one of its form's fields) does nothing.
 */
type Hold = {
  /** Its press is out: "Saving…". Also says busy. */
  pending?: boolean;
  /** Can't be pressed yet ("Save changes" before anything has changed), or another button's press is out. */
  inactive?: boolean;
};

function held<P extends ComponentProps<"button">>({ pending, inactive, onClick, ...rest }: Hold & P) {
  const hold = pending || inactive;
  return {
    ...rest,
    "aria-disabled": hold || rest["aria-disabled"] || undefined,
    "aria-busy": pending || rest["aria-busy"] || undefined,
    onClick: hold ? (event: MouseEvent<HTMLButtonElement>) => event.preventDefault() : onClick,
  };
}

const classes = ({ variant = "secondary", size = "md" }: Look, extra?: string) =>
  [styles.button, styles[variant], size !== "md" && styles[size], extra].filter(Boolean).join(" ");

export function Button({ variant, size, className, type = "button", ...rest }: Look & Hold & ComponentProps<"button">) {
  return <button type={type} className={classes({ variant, size }, className)} {...held(rest)} />;
}

/** A link that looks like a button. */
export function ButtonLink({ variant, size, className, ...rest }: Look & ComponentPropsWithoutRef<typeof Link>) {
  return <Link className={classes({ variant, size }, className)} {...rest} />;
}

/** An underlined text action. */
export function LinkButton({ className, type = "button", ...rest }: Hold & ComponentProps<"button">) {
  return <button type={type} className={[styles.link, className].filter(Boolean).join(" ")} {...held(rest)} />;
}

/** A link that looks like LinkButton: "← People", "Ask for leave", "See all". */
export function TextLink({ className, ...rest }: ComponentPropsWithoutRef<typeof Link>) {
  return <Link className={[styles.link, className].filter(Boolean).join(" ")} {...rest} />;
}

/** LinkButton's look, for a <summary> that folds older lines away (Fold). */
export const linkClass = styles.link;

/**
 * A small pill that is on or off: a sort ("A to Z") or a filter ("Video",
 * "Final only"). On reads as a filled black pill.
 */
export function Toggle({ pressed, className, ...rest }: { pressed: boolean } & Omit<ComponentProps<"button">, "aria-pressed">) {
  return <Button variant="ghost" size="small" aria-pressed={pressed} className={className} {...rest} />;
}
