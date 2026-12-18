import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { StagePill } from "@/components/Bubble";
import { DueDot } from "@/components/Highlight";
import type { ClientCardData } from "@/lib/clients";
import { STAGE_LABEL } from "@/lib/stages";
import styles from "./clients.module.css";

/** More than this many leads and the rest fold into "+2". */
const LEADS_SHOWN = 4;

/**
 * One client, as a card you can pick up: the whole card opens the client's
 * page. Its name is in the display face because the card previews that page,
 * like the peek card previews a job's. The bottom line is money for the owner
 * and the next job for everyone else.
 */
export function ClientCard({ card }: { card: ClientCardData }) {
  const fold = card.leads.length > LEADS_SHOWN;
  const shown = fold ? card.leads.slice(0, LEADS_SHOWN - 1) : card.leads;

  return (
    <Link href={`/clients/${card.id}`} className={styles.card}>
      <div className={styles.top}>
        <div className={styles.who}>
          <h2 className={styles.name}>{card.name}</h2>
          <span className={styles.about}>{card.about}</span>
        </div>
        {shown.length > 0 && (
          <span className={styles.leads} title={card.ledBy ?? undefined}>
            {shown.map((l) => (
              <Avatar key={l.id} initials={l.initials} you={l.isYou} size="sm" />
            ))}
            {fold && <Avatar initials={`+${card.leads.length - shown.length}`} size="sm" />}
          </span>
        )}
      </div>
      {card.ledBy && <span className="visually-hidden">{card.ledBy}.</span>}

      <div className={styles.stages}>
        {card.stages.length > 0 ? (
          card.stages.map((s) => (
            <StagePill key={s.stage} stage={s.stage}>
              {s.count > 1 ? `${STAGE_LABEL[s.stage]} · ${s.count}` : STAGE_LABEL[s.stage]}
            </StagePill>
          ))
        ) : (
          <span className={styles.quiet}>No work on right now</span>
        )}
      </div>

      <div className={styles.foot}>
        {card.money ? (
          <>
            <span>
              <span className={styles.soft}>Balance </span>
              <b className={styles.figure}>{card.money.balance}</b>
            </span>
            {card.money.overdue ? (
              <span className={styles.alert}>
                <DueDot />
                {card.money.overdue}
              </span>
            ) : (
              <span className={styles.soft}>{card.money.paid}</span>
            )}
          </>
        ) : (
          card.note && (
            <>
              <span className={styles.noteMain}>
                <span className={styles.soft}>{card.note.label}</span>
                {card.note.job && <b className={styles.noteJob}> {card.note.job}</b>}
              </span>
              {card.note.when && (
                <span className={card.note.late ? styles.alert : styles.soft}>
                  {card.note.late && <DueDot />}
                  {card.note.when}
                </span>
              )}
            </>
          )
        )}
      </div>
    </Link>
  );
}
