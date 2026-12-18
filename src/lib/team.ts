// Who counts as "on the team" in a list. Pure, so loaders and tests share it.

/** Everyone on the list who can be picked for a job: anyone whose login isn't closed. */
export const onTheList = { status: { not: "closed" as const } };

/** Home's rows and the attendance grid: on the list, and their first day has come. */
export const onTheTeam = (today: Date) => ({ status: { not: "closed" as const }, joinedOn: { lte: today } });
