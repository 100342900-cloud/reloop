# Deploying RE:LOOP

Production uses five free Cloudflare Pages projects (Direct Upload, one origin each). Local development is unchanged: `sites/` still points at loopback hosts, and `npm run serve` keeps working.

## Prerequisites

- Wrangler 4.x, already logged in to a free Cloudflare account (`npx wrangler whoami`).
- No custom domain, paid add-on, or Workers feature is required.

## Commands

```bash
npm run deploy       # rewrite origins into pages-upload/ and upload all five sites
npm run verify:live  # CORS checks + official check_partner against the live HTTPS origins
npm run e2e:live     # Playwright happy path, wow path and receipt against the live hub
```

`origins.production.json` lists the project names and `https://<project>.pages.dev` origins. `scripts/prepare-deploy.mjs` copies each `sites/*` folder into `pages-upload/` (gitignored) and replaces loopback origins with those URLs. The script exits with an error if any loopback site origin remains. `_headers` opens CORS (and sets `Content-Type: application/json`) on public artefacts; `_redirects` serves `/<network>` from `/<network>.network.json`.

To change a project name, edit `origins.production.json` and run `npm run deploy` again so every site picks up the new peer URLs.
