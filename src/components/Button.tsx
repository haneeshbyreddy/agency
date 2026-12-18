import Link from "next/link";
import type { ComponentPropsWithoutRef } from "react";
import styles from "./Button.module.css";

type Look = { variant?: "primary" | "secondary" | "ghost"; size?: "md" | "large" };

const classes = ({ variant = "secondary", size = "md" }: Look, extra?: string) =>
  [styles.button, styles[variant], size === "large" && styles.large, extra].filter(Boolean).join(" ");

export function Button({ variant, size, className, type = "button", ...rest }: Look & ComponentPropsWithoutRef<"button">) {
  return <button type={type} className={classes({ variant, size }, className)} {...rest} />;
}

/** A link that looks like a button. */
export function ButtonLink({ variant, size, className, ...rest }: Look & ComponentPropsWithoutRef<typeof Link>) {
  return <Link className={classes({ variant, size }, className)} {...rest} />;
}

/** An underlined text action. */
export function LinkButton({ className, type = "button", ...rest }: ComponentPropsWithoutRef<"button">) {
  return <button type={type} className={[styles.link, className].filter(Boolean).join(" ")} {...rest} />;
}
