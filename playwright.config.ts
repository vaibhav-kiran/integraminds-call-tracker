import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  use: { ...devices["Pixel 7"], baseURL: "http://localhost:4173", permissions: ["clipboard-read", "clipboard-write"] },
  webServer: { command: "npm run build && npx vite preview --port 4173", env: { VITE_AUTH_OFF: "1" }, port: 4173, reuseExistingServer: !process.env.CI, timeout: 180_000 },
});
