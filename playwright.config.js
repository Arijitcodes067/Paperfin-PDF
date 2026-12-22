import { defineConfig } from "@playwright/test";
export default defineConfig({
  workers: 2,
  timeout: 45000,
  expect: { timeout: 12000 },
  use: {
    baseURL: process.env.SITE || "http://127.0.0.1:4173",
    acceptDownloads: true,
  },
  webServer: process.env.SITE
    ? undefined
    : {
        command: "npm run preview -- --host 127.0.0.1",
        url: "http://127.0.0.1:4173",
        reuseExistingServer: true,
      },
});
