import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const production = JSON.parse(readFileSync(path.join(root, "origins.production.json"), "utf8"));
const hub = String(production.sites.hub.origin).replace(/\/$/, "");
const ally = String(production.sites.ally.origin).replace(/\/$/, "");
const shots = process.env.SHOTS_DIR || path.join(root, "shots");

test("live Saturday bicycle composes €115 → €95 without a key", async ({ page }) => {
  await page.goto(`${hub}/`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Don't shop for products");
  await page.screenshot({ path: path.join(shots, "live-hub-landing.png"), fullPage: true });

  await page.getByRole("button", { name: "Try the Saturday bicycle" }).click();
  await expect(page.locator("#result-panel")).toBeVisible();
  await expect(page.locator("#initial-total")).toHaveText("€115");
  await expect(page.locator("#initial-flag")).toHaveText("Over budget");
  await expect(page.locator("#final-total")).toHaveText("€95");
  await expect(page.locator("#final-flag")).toContainText("Composed");
  await expect(page.locator("#package-table")).toContainText("Spoke & Salvage");
  await expect(page.locator("#package-table")).toContainText("Tuesday Workshop");
  await expect(page.locator("#package-table")).toContainText("River Runners");
  await expect(page.locator("#assistant-status")).toContainText("does not need a key");
});

test("live wow path: paste Allied Cycles Pages URL and finish at €80", async ({ page }) => {
  await page.goto(`${hub}/`);
  await page.getByRole("button", { name: "Try the Saturday bicycle" }).click();
  await expect(page.locator("#final-total")).toHaveText("€95");

  const spoke = page.locator(".consent-card", { hasText: "Spoke & Salvage" });
  await spoke.getByRole("button", { name: "Deny" }).click();
  await page.locator("#shop-url").fill(`${ally}/allied_cycles`);
  await page.getByRole("button", { name: "Add shop" }).click();
  await expect(page.locator("#add-shop-status")).toContainText("Allied Cycles");

  await page.getByRole("button", { name: "Compose from allowed shops" }).click();
  await expect(page.locator("#result-panel")).toBeVisible();
  await expect(page.locator("#initial-total")).toHaveText("€95");
  await expect(page.locator("#final-total")).toHaveText("€80");
  await expect(page.locator("#package-table")).toContainText("Allied Cycles");
  await expect(page.locator("#package-table")).toContainText("River Runners");
  await expect(page.locator("#package-table")).not.toContainText("Spoke & Salvage");
  await expect(page.locator("#package-table")).not.toContainText("Tuesday Workshop");
  await page.screenshot({ path: path.join(shots, "live-wow-allied.png"), fullPage: true });
});

test("live receipt stores policy hashes after simulated holds", async ({ page }) => {
  await page.goto(`${hub}/`);
  await page.getByRole("button", { name: "Try the Saturday bicycle" }).click();
  await expect(page.locator("#final-total")).toHaveText("€95");

  const reuseHold = page.locator(".hold-card", { hasText: "Spoke & Salvage" });
  const repairHold = page.locator(".hold-card", { hasText: "Tuesday Workshop" });
  const cargoHold = page.locator(".hold-card", { hasText: "River Runners" });
  await cargoHold.locator('input[data-field="area_token"]').fill("CW-CENTRE");
  await cargoHold.locator('input[data-field="street_address"]').fill("14 Quay Walk");
  await reuseHold.getByRole("button", { name: "Simulate hold" }).click();
  await repairHold.getByRole("button", { name: "Simulate hold" }).click();
  await cargoHold.getByRole("button", { name: "Simulate hold" }).click();

  await expect(page.locator("#receipt-panel")).toBeVisible();
  await expect(page.locator("#receipt-watermark")).toContainText("SIMULATION");
  await expect(page.locator("#receipt-body")).toContainText("SIM-001");
  const receipt = await page.evaluate(() => window.App.page.receipt);
  expect(receipt.kind).toBe("reloop-receipt");
  expect(receipt.policies).toHaveLength(3);
  for (const policy of receipt.policies) {
    expect(policy.sha256).toMatch(/^[0-9a-f]{64}$/);
  }
});

test("live shops link Back to RE:LOOP at the Pages hub, not loopback", async ({ page, request }) => {
  const shops = ["reuse", "repair", "cargo", "ally"].map((id) => String(production.sites[id].origin).replace(/\/$/, ""));
  for (const origin of shops) {
    await page.goto(`${origin}/`);
    const back = page.getByRole("link", { name: /Back to RE:LOOP/i }).first();
    await expect(back).toHaveAttribute("href", `${hub}/`);
    const hrefs = await page.locator("a[href]").evaluateAll((nodes) => nodes.map((n) => n.getAttribute("href")));
    for (const href of hrefs) {
      expect(href, `${origin} still has a loopback link`).not.toMatch(/127\.0\.0\.1|localhost/i);
    }
  }

  for (const id of Object.keys(production.sites)) {
    const origin = String(production.sites[id].origin).replace(/\/$/, "");
    const favicon = await request.get(`${origin}/favicon.ico`);
    expect(favicon.ok(), `${origin}/favicon.ico`).toBeTruthy();
    expect(favicon.headers()["content-type"] || "").not.toMatch(/text\/html/i);
    const svg = await request.get(`${origin}/favicon.svg`);
    expect(svg.ok(), `${origin}/favicon.svg`).toBeTruthy();
    expect(svg.headers()["content-type"] || "").toMatch(/svg|xml/i);
  }

  const og = await request.get(`${hub}/og.png`);
  expect(og.ok()).toBeTruthy();
  expect(og.headers()["content-type"] || "").toMatch(/image\/png/i);
});
