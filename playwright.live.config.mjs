import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const production = JSON.parse(readFileSync(path.join(root, "origins.production.json"), "utf8"));
const hub = String(production.sites.hub.origin).replace(/\/$/, "");

export default defineConfig({
  testDir: "./e2e",
  testMatch: "live.spec.mjs",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: hub,
    headless: true,
    viewport: { width: 1280, height: 900 },
  },
});
