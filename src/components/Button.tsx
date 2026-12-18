import Link from "next/link";
import type { ComponentProps, ComponentPropsWithoutRef } from "react";
import styles from "./Button.module.css";

type Look = { variant?: "primary" | "secondary" | "ghost"; size?: "small" | "md" | "large" };

const classes = ({ variant = "secondary", size = "md" }: Look, extra?: string) =>
  [styles.button, styles[variant], size !== "md" && styles[size], extra].filter(Boolean).join(" ");

export function Button({ variant, size, className, type = "button", ...rest }: Look & ComponentProps<"button">) {
  return <button type={type} className={classes({ variant, size }, className)} {...rest} />;
}

/** A link that looks like a button. */
export function ButtonLink({ variant, size, className, ...rest }: Look & ComponentPropsWithoutRef<typeof Link>) {
  return <Link className={classes({ variant, size }, className)} {...rest} />;
}

/** An underlined text action. */
export function LinkButton({ className, type = "button", ...rest }: ComponentProps<"button">) {
  return <button type={type} className={[styles.link, className].filter(Boolean).join(" ")} {...rest} />;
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
