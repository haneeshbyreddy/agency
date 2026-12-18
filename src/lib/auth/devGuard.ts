/**
 * The dev "sign in as" picker lets anyone be anyone. Set in production, the
 * app refuses to start rather than run with it (checked at build, in
 * next.config.ts, and when the server starts, in src/instrumentation.ts).
 */
export function refuseDevLoginInProduction(env: Record<string, string | undefined> = process.env): void {
  if (env.NODE_ENV === "production" && env.AUTH_DEV_LOGIN) {
    throw new Error("AUTH_DEV_LOGIN is set in production. Remove it: the development sign-in picker must never run on the real app.");
  }
}
