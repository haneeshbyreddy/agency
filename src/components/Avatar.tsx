import styles from "./Avatar.module.css";

type AvatarProps = {
  initials: string;
  you?: boolean;
  /** Helps on the job: a dashed edge, like the chip of a job you help on. */
  helper?: boolean;
  size?: "sm" | "md" | "lg";
  /** Accessible name. Leave out when the name is written next to it. */
  label?: string;
};

export function Avatar({ initials, you, helper, size = "md", label }: AvatarProps) {
  const cls = [styles.avatar, styles[size], helper && styles.helper, you && styles.you].filter(Boolean).join(" ");
  return (
    <span className={cls} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {initials}
    </span>
  );
}
