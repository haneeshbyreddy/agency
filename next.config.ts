import type { NextConfig } from "next";
import { refuseDevLoginInProduction } from "./src/lib/auth/devGuard";

// A production build with the dev sign-in picker switched on stops here.
refuseDevLoginInProduction();

const nextConfig: NextConfig = {
  // The floating dev badge sits on top of the rows; screenshots must match the design.
  devIndicators: false,
};

export default nextConfig;
