/**
 * Prepare rewritten site trees and Direct-Upload them to five free
 * Cloudflare Pages projects (one origin per site). Requires Wrangler
 * already logged in. Does not attach custom domains or paid add-ons.
 */
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const production = JSON.parse(await readFile(path.join(root, "origins.production.json"), "utf8"));

function run(command, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      ...opts,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      const text = chunk.toString();
      stdout += text;
      process.stdout.write(text);
    });
    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();
      stderr += text;
      process.stderr.write(text);
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      resolve({ code, stdout, stderr });
    });
  });
}

function wrangler(args) {
  return run("npx", ["--yes", "wrangler", ...args]);
}

function alreadyExists(output) {
  return /already exists|already has a project|name already used|A project with this name/i.test(output);
}

console.log("Preparing production trees…");
const prepared = await run(process.execPath, [path.join(root, "scripts", "prepare-deploy.mjs")]);
if (prepared.code !== 0) process.exit(prepared.code);

for (const site of Object.values(production.sites)) {
  console.log(`\n=== ${site.project} (${site.id}) ===`);
  const created = await wrangler([
    "pages",
    "project",
    "create",
    site.project,
    "--production-branch",
    "main",
  ]);
  if (created.code !== 0 && !alreadyExists(`${created.stdout}\n${created.stderr}`)) {
    throw new Error(`Failed to create Pages project ${site.project}`);
  }
  const deployed = await wrangler([
    "pages",
    "deploy",
    path.join(root, "pages-upload", site.id),
    "--project-name",
    site.project,
    "--branch",
    "main",
    "--commit-dirty=true",
  ]);
  if (deployed.code !== 0) {
    throw new Error(`Failed to deploy ${site.project}`);
  }
}

console.log("\nLive origins:");
for (const site of Object.values(production.sites)) {
  console.log(`  ${site.id}: ${site.origin}/`);
}
