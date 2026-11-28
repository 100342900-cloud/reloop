/**
 * Check live Pages origins: CORS on public JSON, official check_partner,
 * and a few composition-critical policy reads.
 */
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const production = JSON.parse(await readFile(path.join(root, "origins.production.json"), "utf8"));
const local = JSON.parse(await readFile(path.join(root, "origins.json"), "utf8"));

function origin(id) {
  return String(production.sites[id].origin).replace(/\/$/, "");
}

function networkUrl(id) {
  return `${origin(id)}/${local.sites[id].network}`;
}

async function fetchOk(url, { wantCors = false } = {}) {
  const response = await fetch(url, { headers: { Accept: "application/json", Origin: origin("hub") } });
  if (!response.ok) {
    throw new Error(`${url} → HTTP ${response.status}`);
  }
  if (wantCors) {
    const cors = response.headers.get("access-control-allow-origin");
    if (cors !== "*") {
      throw new Error(`${url} missing CORS * (got ${cors})`);
    }
  }
  return response;
}

console.log("Checking public artefacts and CORS…");
for (const [id, site] of Object.entries(local.sites)) {
  const base = origin(id);
  await fetchOk(`${base}/`, { wantCors: false });
  await fetchOk(`${base}/agent-manifest.json`, { wantCors: true });
  await fetchOk(`${base}/${site.network}.network.json`, { wantCors: true });
  await fetchOk(`${base}/${site.network}`, { wantCors: true });
  if (id !== "hub") {
    const policy = await fetchOk(`${base}/policies/opendeal.json`, { wantCors: true });
    const body = await policy.json();
    if (body.origin !== base) {
      throw new Error(`${id} policy.origin is ${body.origin}, expected ${base}`);
    }
  }
  console.log(`  OK ${base}`);
}

function runCheck(partnerUrl, fromOrigin) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [path.join(root, "vendor", "scripts", "check_partner.mjs"), partnerUrl, "--origin", fromOrigin],
      { cwd: root, stdio: ["ignore", "pipe", "pipe"] },
    );
    let out = "";
    child.stdout.on("data", (c) => { out += c; process.stdout.write(c); });
    child.stderr.on("data", (c) => { out += c; process.stderr.write(c); });
    child.on("exit", (code) => {
      if (code !== 0) reject(new Error(`check_partner failed for ${partnerUrl} (exit ${code})\n${out}`));
      else resolve();
    });
  });
}

console.log("\nOfficial check_partner against live HTTPS origins…");
const hub = origin("hub");
for (const id of ["reuse", "repair", "cargo", "ally"]) {
  await runCheck(networkUrl(id), hub);
}
await runCheck(networkUrl("hub"), origin("reuse"));
console.log("\nChecking live artefacts for leftover loopback hosts…");
const FIRST_PARTY = [
  "/",
  "/styles.css",
  "/assistant.css",
  "/site.js",
  "/agent-manifest.json",
  "/links.json",
  "/agent-mcp.json",
  "/.well-known/nsdeploy.json",
  "/.well-known/nsdeploy-agent.json",
  "/favicon.svg",
  "/favicon.ico",
  "/apple-touch-icon.png",
];
const HUB_EXTRA = ["/ui.js", "/app.js", "/opendeal.js", "/site-actions.js", "/reloop_hub", "/reloop_hub.network.json", "/reloop_hub.hocon", "/bridge/action-bridge.html", "/og.png"];
const SHOP_EXTRA = {
  reuse: ["/spoke_and_salvage", "/spoke_and_salvage.network.json", "/policies/opendeal.json"],
  repair: ["/tuesday_workshop", "/tuesday_workshop.network.json", "/policies/opendeal.json"],
  cargo: ["/river_runners", "/river_runners.network.json", "/policies/opendeal.json"],
  ally: ["/allied_cycles", "/allied_cycles.network.json", "/policies/opendeal.json"],
};
const loopWord = /127\.0\.0\.1|localhost/i;
const loopSiteOrigin = /https?:\/\/(localhost|127\.0\.0\.1|\[::1\]):808[0-4]/i;
const hits = [];

async function fetchText(url) {
  const response = await fetch(url, { headers: { Accept: "*/*", Origin: origin("hub") } });
  const type = response.headers.get("content-type") || "";
  const body = await response.arrayBuffer();
  return { response, type, body: Buffer.from(body) };
}

for (const [id] of Object.entries(local.sites)) {
  const base = origin(id);
  const paths = [...FIRST_PARTY, ...(id === "hub" ? HUB_EXTRA : SHOP_EXTRA[id] || [])];
  for (const pathName of paths) {
    const url = `${base}${pathName}`;
    const { response, type, body } = await fetchText(url);
    if (!response.ok) {
      // index.html may 301 to /; 404.html must exist. favicons must not be HTML.
      if (pathName === "/index.html" && response.status === 404) continue;
      throw new Error(`${url} → HTTP ${response.status}`);
    }
    if (/favicon\.(ico|svg)|apple-touch-icon|og\.png/.test(pathName)) {
      if (/text\/html/i.test(type)) {
        throw new Error(`${url} returned ${type}; expected an image, not the HTML fallback`);
      }
    }
    const text = /image\/|octet-stream|font\//i.test(type) ? "" : body.toString("utf8");
    if (!text) continue;
    const isRuntime = pathName.startsWith("/runtime/");
    if (loopSiteOrigin.test(text)) {
      hits.push(`${url} still contains a loopback site origin`);
    } else if (!isRuntime && loopWord.test(text)) {
      hits.push(`${url} still mentions localhost or 127.0.0.1`);
    }
  }
  // Official runtime: only our loopback *site origins* are forbidden
  for (const runtimePath of ["/runtime/index.js", "/runtime/engine.js", "/runtime/byok.js", "/runtime/ui.js", "/runtime/sandbox-worker.js"]) {
    const url = `${base}${runtimePath}`;
    const { response, body } = await fetchText(url);
    if (!response.ok) throw new Error(`${url} → HTTP ${response.status}`);
    if (loopSiteOrigin.test(body.toString("utf8"))) {
      hits.push(`${url} still contains a loopback site origin`);
    }
  }
}
if (hits.length) {
  console.error(hits.map((h) => `  - ${h}`).join("\n"));
  throw new Error(`Live origins still expose loopback hosts (${hits.length})`);
}
console.log("  No leftover loopback site origins on the five live sites.");

console.log("\nLive validator checks passed.");
