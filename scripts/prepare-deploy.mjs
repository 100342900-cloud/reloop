/**
 * Build a production upload tree from sites/* with loopback origins rewritten
 * to the published *.pages.dev origins. Local files under sites/ are not
 * modified, so `npm run serve` keeps working.
 */
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const uploadRoot = path.join(root, "pages-upload");
const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
const TEXT_EXT = new Set([
  "",
  ".css",
  ".hocon",
  ".htm",
  ".html",
  ".js",
  ".json",
  ".map",
  ".md",
  ".mjs",
  ".svg",
  ".txt",
  ".xml",
]);

const local = JSON.parse(await readFile(path.join(root, "origins.json"), "utf8"));
const production = JSON.parse(await readFile(path.join(root, "origins.production.json"), "utf8"));

function replacements() {
  const pairs = [];
  for (const [id, site] of Object.entries(local.sites)) {
    const dest = String(production.sites[id].origin).replace(/\/$/, "");
    for (const host of LOOPBACK_HOSTS) {
      pairs.push([`http://${host}:${site.port}`, dest]);
    }
  }
  pairs.sort((a, b) => b[0].length - a[0].length);
  return pairs;
}

const pairs = replacements();

function rewriteText(text) {
  let out = text;
  for (const [from, to] of pairs) {
    out = out.split(from).join(to);
  }
  return out;
}

function looksText(file, buf) {
  const base = path.basename(file);
  if (base === "_headers" || base === "_redirects") return true;
  const ext = path.extname(file).toLowerCase();
  if (!TEXT_EXT.has(ext)) return false;
  return !buf.includes(0);
}

async function walkAndRewrite(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walkAndRewrite(full);
      continue;
    }
    const buf = await readFile(full);
    if (!looksText(full, buf)) continue;
    const next = rewriteText(buf.toString("utf8"));
    if (next !== buf.toString("utf8")) {
      await writeFile(full, next);
    }
  }
}

async function leftoverLoopback(dir, acc = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await leftoverLoopback(full, acc);
      continue;
    }
    const buf = await readFile(full);
    if (!looksText(full, buf)) continue;
    const text = buf.toString("utf8");
    if (/https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(text)) {
      acc.push(path.relative(uploadRoot, full));
    }
  }
  return acc;
}

await rm(uploadRoot, { recursive: true, force: true });
await mkdir(uploadRoot, { recursive: true });

for (const id of Object.keys(local.sites)) {
  if (!production.sites[id]?.origin) {
    throw new Error(`origins.production.json is missing ${id}`);
  }
  const dest = path.join(uploadRoot, id);
  await cp(path.join(root, "sites", id), dest, { recursive: true });
  await walkAndRewrite(dest);
  const info = await stat(dest);
  if (!info.isDirectory()) throw new Error(`Failed to copy ${id}`);
  console.log(`Prepared ${id} → ${production.sites[id].origin} (${production.sites[id].project})`);
}

const leftovers = await leftoverLoopback(uploadRoot);
const unexpected = leftovers.filter((file) => !file.includes("/runtime/"));
if (unexpected.length) {
  console.warn("Warning: loopback URLs still present outside the official runtime:");
  for (const file of unexpected) console.warn(`  - ${file}`);
} else {
  console.log("Site artefacts have no loopback origins. Official runtime examples (e.g. Ollama) may still mention localhost.");
}
