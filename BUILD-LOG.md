# RE:LOOP build log

## Status (26 November 2026, Europe/Madrid)

Milestone 2 is **working locally**. The source tree is published as a public repository at https://github.com/100342900-cloud/reloop (branch `main`). First push of `main`: `8ffeb4dc0f2b0b90bd8a0138eae38718d1030885` (26 November 2026, 21:31 Europe/Madrid).

- Wow path: deny Spoke & Salvage, paste `http://127.0.0.1:8084/allied_cycles` (or the Allied origin), and recompose with no code changes. The new shop is discovered from its published `/policies/opendeal.json`. Allied's road-ready tourer needs no repair, so the package is Allied Cycles + River Runners: list €95 (80 + 15) → €80 (75 + 5) after published concessions.
- Consent and deny are per origin in the hub UI. In-store pickup drops cargo and finishes at €90 (60 + 30).
- Simulated holds, with selective disclosure: every shop sees item id, ready-by and price; only the cargo shop may receive an area token or street address, and only at confirm time. Draft fields survive when another card is confirmed first.
- Receipts are `reloop-receipt` v1: simulation watermark, consent log, SHA-256 hashes of each fetched policy, hold payloads and disclosed fields. Downloadable as JSON.
- OpenDeal Kit is a reusable Apache-2.0 library in `kit/opendeal/` (README, protocol docs, `package.json`, fixtures, 11 unit tests). It runs in Node and in the browser. The composer now explores at most two concession rounds even when the list package already meets the budget, and keeps the lowest feasible package. That is why collect at a €100 budget still reaches €90, and why Allied + cargo reaches €80, without inventing prices.
- Design pass on the hub: editorial landing (hero, three-step explainer), then a guided Need → Consent → Package → Confirm → Receipt flow. The hero steps aside once the demo starts. Shop cards, a visual package board, and animated negotiation rounds (DOM values are written immediately; `prefers-reduced-motion` is honoured). Technical inspector and the official BYOK assistant are collapsed by default. Mobile layout and a skip link are in place.
- Official `build_network.mjs`: all five sites exit 0. Expected warning only: the hub lists Allied Cycles in `allowed_peers` for the URL-swap path, but no agent calls it yet.
- Official `check_partner.mjs`: each default shop, and Allied Cycles, can be called from the hub; the hub can be called from a shop. OK.
- OpenDeal Kit unit tests: **11/11 passed**.
- Playwright e2e: **6/6 passed** (original happy path and CORS/catalogues, plus wow path, collect, hashed receipt / selective disclosure, and a 390px layout check).
- Screenshots from local runs are written to `shots/` (gitignored).
- No paid APIs, no sign-ups, no live model calls (composer is deterministic; assistant is BYOK and untested against a real key).

## Pre-publish audit (26 November 2026)

The working tree, tracked files and full git history were searched for confidential or personal data, tokens, and contest materials that must stay out of this repository.

Findings and fixes:

- The only personal datum in the project sources was a first name in an earlier `BUILD-LOG.md` sentence about a Cloudflare account. That sentence was rewritten, and git history was rewritten before the first push so the old wording is not reachable.
- End-to-end tests and the build log used an absolute local path for screenshots. They now use `shots/` under the repository root (or `SHOTS_DIR`).
- Official runtime copies mention BYOK `apiKey` handling and documented key *prefixes* (`sk-or-`, `sk-proj-`, and so on). No actual keys, tokens, or credential files are in the tree or the history.
- A third-party author email appears in vendored `agent-runner.bundle.js` (js-sha256). That is upstream, not project identity.
- Council briefs, research notes and other contest workbooks live *outside* this repository and were not added. `rules.md` and `ideas-business-teams.md` are not in the tree.
- Commit authors remain `RE:LOOP <reloop@localhost>`.

## Decisions

- Use the official agentify-website runtime and validator, not a custom runtime.
- Happy path and wow path do not need an LLM. The OpenDeal engine on the hub fetches consented `/policies/opendeal.json` files over CORS and composes them in the browser. Adding a shop is generic: any origin that publishes that file can be pasted in.
- Official `serve_site.mjs` only CORS-opens spec artefacts. Local serving uses `scripts/serve-site.mjs`, a copy that also opens `/policies/opendeal.json`. Cloudflare `_headers` already includes `/policies/*` for later deploys.
- Local hosts: `127.0.0.1` and `localhost` with distinct ports (origins include the port). Avoided `::1` to keep Playwright simple. Official HTTP loopback allow-list still covers these hosts.
- Shop action bridges share no website tools. Composition reads published policy data, which stays inside the MVP (no cross-site write transport). Holds are simulations on the hub.
- Demo clock is frozen at Wednesday 2027-01-06; Saturday is 2027-01-09.
- Production hosting remains one free Cloudflare Pages project per origin (`*.pages.dev`, HTTPS). GitHub Pages under one account is a single origin, so it is not enabled: a project-pages URL would look like a live demo while breaking consent and CORS across shops.

## Next steps

1. Once a free Cloudflare account is ready: deploy each `sites/*` folder to its own `*.pages.dev` origin and switch partner URLs to HTTPS.
2. Optional: try OpenRouter `:free` / Otari only with a visitor-supplied key; WebLLM remains a stretch goal.
3. Re-check `docs/agentic_websites.md` before submission.
4. Devpost registration and submission only after an explicit go-ahead (deadline 11 January 2027, 17:00 Europe/Madrid).

## How to run this milestone

From the repository root:

```bash
npm test
npm run serve    # then open http://127.0.0.1:8080/ and click “Try the Saturday bicycle”
npx playwright test
```

## Milestone 3 — Claude Code passes (26 November 2026, Europe/Madrid)

Independent review with Claude Code CLI, `--model opus` (this CLI version maps that alias to `claude-opus-4-8`; no "Opus 5.5" id is present in the binary). Fable was not used. Work ran on branch `m3-claude-passes` and is merged to `main` after review. No usage-limit warning appeared.

### Pass 1 — conformance (MVP 0.2/0.3, official validators)

- Review result: **no conformance defects**. Manifests, compiled networks, links, bridges and `.well-known` files are present and in sync on all five origins. `peer_policy.mode` is `closed`. Composition is a consented, CORS-open read of `/policies/opendeal.json` plus the deterministic OpenDeal engine. Holds stay labeled as simulations. Policy files send `Access-Control-Allow-Origin: *`; ordinary site JS does not.
- Warning left in place: the hub lists Allied Cycles in `allowed_peers` for the URL-swap / wow path, with no agent tool calling that network yet.
- One tidy from the review: `resolvePolicyUrl` had two identical branches and now always resolves to `{origin}/policies/opendeal.json`.
- Re-run: OpenDeal **11/11**, Playwright **6/6**, `build_network` exit 0 (same Allied warning), `check_partner` OK for hub→all four shops and reuse→hub.

### Pass 2 — design and accessibility

- The four shop origins were redesigned as one product family with the hub: same paper/serif language, skip link, landmarks, catalogue cards, concession list, collapsed optional assistant, mobile layout, `prefers-reduced-motion`, and focus-visible. Each shop keeps its accent (Spoke & Salvage rust, Tuesday Workshop blue, River Runners purple, Allied Cycles teal). Simulation banners stay visible. Catalogue strings are HTML-escaped; prices still come only from `/policies/opendeal.json`.
- Hub a11y: muted text and receipt watermark contrast raised to WCAG AA; the active stepper step gets `aria-current="step"`. Layout and test IDs are unchanged. Inspector and assistant stay collapsed by default.
- Official `assistant.css` on each shop only had `--ns-primary` / `--ns-accent` set to the shop colour (the file's own comment invites this).
- Re-run: OpenDeal **11/11**, Playwright **6/6**, `build_network` exit 0 (same Allied warning), `check_partner` OK. Screenshots are saved as `m3-*.png` in the local contest `shots/` folder (not committed to the repository).

### Pass 3 — judge-facing English copy

- README: tighter opening, a short "What a judge should notice" section (outcome not SKU; deterministic published prices; per-origin consent and selective disclosure; runtime shop swap), and slightly clearer local-demo steps. Price facts are unchanged (€115→€95, Allied €95→€80, collect €90).
- Hub microcopy: eyebrow is now "Outcome shopping on the open agentic web"; package-board label "After up to two concession rounds"; composed flag suffix "no single shop could sell this outcome alone" (the tested "Composed" prefix is unchanged). Locked test strings were left alone.
- Re-run: OpenDeal **11/11**, Playwright **6/6**, `build_network` exit 0 (same Allied warning), `check_partner` OK. Hub landing screenshot refreshed as `m3-hub-landing.png`.

## Live deployment (28 November 2026, Europe/Madrid)

- Five free Cloudflare Pages projects (Direct Upload, production branch `main`, no custom domains or paid add-ons): `reloop-cedarwick`, `cedarwick-spoke-salvage`, `cedarwick-tuesday-workshop`, `cedarwick-river-runners`, `cedarwick-allied-cycles`.
- `scripts/prepare-deploy.mjs` rewrites loopback origins into `pages-upload/` using `origins.production.json`; `npm run deploy` creates and uploads all five.
- Production-only fix: each site's `_headers` had a specific `/<network>.network.json` rule on top of `/*.network.json`, so Pages sent `Access-Control-Allow-Origin: *, *` (invalid for browsers). The duplicate rules were removed; live headers now return a single `*`.
- Live checks: OpenDeal **11/11**; `npm run verify:live` (CORS on public artefacts plus official `check_partner` against the HTTPS origins) passed; `npm run e2e:live` **3/3** (Saturday bicycle €115→€95 with no key, wow path pasting the Allied Pages URL → €80, receipt with policy hashes).

## Production polish (28 November 2026, Europe/Madrid)

- `scripts/prepare-deploy.mjs` now fails the build if any production artefact outside the official runtime still contains loopback URLs, or if any file (including runtime) still contains a site origin on ports 8080–8084. Local files under `sites/` are unchanged, so `npm run serve` still uses loopback hosts.
- `npm run verify:live` curls each live origin's HTML, first-party JS/JSON and published policies and fails if `localhost` or `127.0.0.1` remain, except official runtime mentions of local LLM routers such as Ollama.
- Favicons (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`) and a branded `404.html` were added to all five sites. The hub gained Open Graph / Twitter tags and `og.png` (1200×630). Shop "Back to RE:LOOP" links in HTML and 404 pages are rewritten to the live hub on deploy.

