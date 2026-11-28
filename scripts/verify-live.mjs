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
  const policy = await fetchOk(`${base}/policies/opendeal.json`, { wantCors: true });
  if (id !== "hub") {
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
console.log("\nLive validator checks passed.");
