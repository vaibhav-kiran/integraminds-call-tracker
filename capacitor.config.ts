import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "in.integraminds.screener",
  appName: "Screening Desk",
  webDir: "dist",
  plugins: { CapacitorHttp: { enabled: true } },
};

export default config;
