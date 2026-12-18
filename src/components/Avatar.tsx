import styles from "./Avatar.module.css";

type AvatarProps = {
  initials: string;
  you?: boolean;
  /** Helps on the job: a dashed edge, like the chip of a job you help on. */
  helper?: boolean;
  /** sm stacked on a client card, md in rows, lg in the avatar menu, xl on Me. */
  size?: "sm" | "md" | "lg" | "xl";
  /** Accessible name. Leave out when the name is written next to it. */
  label?: string;
  /** Their Google photo, when they chose it on Me. Initials otherwise. */
  image?: string | null;
};

export function Avatar({ initials, you, helper, size = "md", label, image }: AvatarProps) {
  const cls = [styles.avatar, styles[size], helper && styles.helper, you && styles.you, image && styles.photo].filter(Boolean).join(" ");
  return (
    <span className={cls} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {image ? (
        // A plain img: Google's photo host needs no referrer, and next/image would proxy it for nothing.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className={styles.image} referrerPolicy="no-referrer" loading="lazy" decoding="async" />
      ) : (
        initials
      )}
    </span>
  );
}
