import styles from "./Avatar.module.css";

type AvatarProps = {
  initials: string;
  you?: boolean;
  size?: "md" | "lg";
  /** Accessible name. Leave out when the name is written next to it. */
  label?: string;
};

export function Avatar({ initials, you, size = "md", label }: AvatarProps) {
  const cls = [styles.avatar, styles[size], you && styles.you].filter(Boolean).join(" ");
  return (
    <span className={cls} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {initials}
    </span>
  );
}
