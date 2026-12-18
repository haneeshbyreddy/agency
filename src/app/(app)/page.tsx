import { OwnerOnly } from "@/components/OwnerOnly";
import { panelClass } from "@/components/Panel";
import { ParkedDrawer } from "@/components/ParkedDrawer";
import { PersonRow } from "@/components/PersonRow";
import { NewJob } from "@/components/home/NewJob";
import { OwnerStrip } from "@/components/home/OwnerStrip";
import { RiseOnce } from "@/components/home/RiseOnce";
import { TodayHero } from "@/components/home/TodayHero";
import { WhoLegend } from "@/components/home/WhoLegend";
import styles from "@/components/home/home.module.css";
import { plural } from "@/lib/dates";
import { loadHome } from "@/lib/home";
import { getViewer } from "@/lib/viewer";

export const metadata = { title: "Today" };

export default async function HomePage() {
  const viewer = await getViewer();
  const home = await loadHome(viewer);

  return (
    <>
      <TodayHero
        todayLabel={home.todayLabel}
        you={home.you}
        meta={`${plural(home.peopleCount, "person", "people")} · ${home.jobsMoving} ${home.jobsMoving === 1 ? "job" : "jobs"} moving`}
        leave={home.leave}
        ownerName={home.ownerName}
      />

      <OwnerOnly viewer={viewer}>{home.owner && <OwnerStrip summary={home.owner} />}</OwnerOnly>

      <section className={styles.who} aria-labelledby="who-title">
        <NewJob
          title={
            <h2 id="who-title" className={styles.whoTitle}>
              Who&apos;s doing what
            </h2>
          }
          legend={<WhoLegend />}
          choices={home.newJob}
          isOwner={viewer.role === "owner"}
        />
        <RiseOnce className={`${panelClass} ${styles.rows}`}>
          {home.rows.map((person, i) => (
            <PersonRow key={person.id} person={person} index={i} />
          ))}
        </RiseOnce>
        <ParkedDrawer jobs={home.parked} />
      </section>
    </>
  );
}
