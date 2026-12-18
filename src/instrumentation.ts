import { refuseDevLoginInProduction } from "./lib/auth/devGuard";

// Runs once when the server starts.
export function register() {
  refuseDevLoginInProduction();
}
