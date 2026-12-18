import { Divider } from "@/components/Divider";
import { EmptyState } from "@/components/EmptyState";
import { OwnerOnly } from "@/components/OwnerOnly";
import { panelClass } from "@/components/Panel";
import { ParkedDrawer } from "@/components/ParkedDrawer";
import { PersonRow } from "@/components/PersonRow";
import { HomeRefresh } from "@/components/home/HomeRefresh";
import { HomeRows } from "@/components/home/HomeRows";
import { NewJob } from "@/components/home/NewJob";
import { OwnerStrip } from "@/components/home/OwnerStrip";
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
  // Nothing is moving at all: one calm sentence instead of ten rows that each say so.
  const anyoneBusy = home.rows.some((person) => person.chips.length > 0);

  return (
    <>
      <HomeRefresh />
      <TodayHero
        todayLabel={home.todayLabel}
        you={home.you}
        meta={`${plural(home.peopleCount, "person", "people")} · ${home.jobsMoving} ${home.jobsMoving === 1 ? "job" : "jobs"} moving`}
        leave={home.leave}
        ownerName={home.ownerName}
      />

      <Divider />
      <OwnerOnly viewer={viewer}>
        {home.owner && (
          <>
            <OwnerStrip summary={home.owner} />
            <Divider />
          </>
        )}
      </OwnerOnly>

      <section className={styles.who} aria-labelledby="who-title">
        <NewJob
          title={
            <h2 id="who-title" className={styles.whoTitle}>
              Who&apos;s doing what
            </h2>
          }
          legend={anyoneBusy ? <WhoLegend /> : null}
          choices={home.newJob}
          isOwner={viewer.role === "owner"}
        />
        {anyoneBusy ? (
          <HomeRows className={`${panelClass} ${styles.rows}`}>
            {home.rows.map((person, i) => (
              <PersonRow key={person.id} person={person} index={i} />
            ))}
          </HomeRows>
        ) : (
          // The rows' own panel, with nothing in it yet.
          <div className={`${panelClass} ${styles.rows}`}>
            <EmptyState bare>Nobody has a job on right now. When a brief comes in, add it with New job.</EmptyState>
          </div>
        )}
        <ParkedDrawer jobs={home.parked} />
      </section>
    </>
  );
}
