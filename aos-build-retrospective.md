# Advocate of SHALOM — Build Retrospective (May–Oct 2026)

**For:** `build-tools` (Site Builder) and `build-script` (`pws-scaffolder` + the three `pws-*-template` repos), and whoever updates them next.
**Purpose:** record how the first full Foundation build went from contract to six months in. What broke, what had to be corrected, what was added, and which of those additions should become standard so the next build starts where this one ended.

**How to use it**
- **Part 4** is the actionable part: numbered tasks with file targets, in the style of `build-tools/01-build-tools-scaffolder-updates.md`.
- **Parts 1–3** explain why each task exists.
- **Part 5** lists checklist additions, and **Part 6** lists what's still open for this client.

**Sources:** git history of the three AoS repos; the Pipeline dashboard's git history and session record; the AoS project docs and notes; the signed contract; live checks of Stripe, Netlify, Sanity, Turso and Simple Analytics during Oct 2026. Where something is inferred rather than read from a record, it says so.

---

## At a glance

| | |
|---|---|
| Client | Advocate of SHALOM LLC (Elyse Parker): criminal-justice and reentry advocacy, Grand Junction CO |
| Bundle | Foundation, $5,250 + 10% installment fee = $5,775 in 6 × $962.50 |
| Maintenance | Quarterly, $850 (grandfathered; list is $875), billed from Jul 1 per contract |
| Effort | ~30 h of code, 40–45 h with communication (Aug 24 benchmark). First Foundation build to reach maintenance. |
| Repos | GitHub org `Advocate-of-SHALOM-LLC`: `advocate-of-shalom-frontend`, `-studio`, `-dashboard` |
| Hosting | Netlify account `advocate-of-shalom` (login `accounts@advocateofshalom.com`). Sites: `advocate-of-shalom` (site), `advocate-of-shalom-studio`, `aos-dashboard` |
| Staging URLs | `staging--advocate-of-shalom.netlify.app`, `staging--aos-dashboard.netlify.app`. These weren't recorded anywhere until October. |
| CMS | Sanity project `vi40cipr`, dataset `production` |
| Auth | Auth0 tenant `advocate-of-shalom` (dashboard only) |
| Data | Agency Turso DB (named `web-health-check`, which is confusing) for reports and checks; separate `aos-records` DB for her private client and P&L records |
| Analytics | Simple Analytics (custom script domain `sa.advocateofshalom.com`) |
| Key dates | Contract May 13 · scaffold May 22 (scaffolder state ≤ May 18) · first real commits Jun 9 · launch Jul 27–28 · dashboard live ~Aug/Sep · installments complete Oct 20 |

---

## Part 1 — Timeline

1. **Contract and onboarding (May 13–19).** The contract and setup modal quoted different installment amounts (see 2.4). Projections double-counted.
2. **Scaffold and pre-launch build (May 22 – Jun 9).** Scaffolded from the May 18 state. About 2.5 weeks of site and Studio work landed as two squashed commits (`1082527`, `df69426`). That window includes **a seed re-run that wiped live Sanity content**; it was restored by hand from screenshots (`studio/scripts/patch-restore-*.ts`). Because the work was squashed, the incident has no commit history.
3. **Deploy setup (Jun 11).** A two-target deploy hook (staging is free, production costs credits) and the Studio deploy button.
4. **Billing trouble (Jun 3 – Jul 13).** A wrong reminder email, a missed installment, a lump-sum recovery, and a failed local cron (see 2.4).
5. **Gap (Jun 11 – Jul 17).** Blocked on the client's domain and email setup.
6. **Launch push (Jul 17–27).** Contact details churned. CSP, JSON-LD and Sentry were added to the frontend. The dashboard got its first real work, and about a third of that was fixing template defects. **Launch Jul 27–28.** The transition modal had five defects (2.5).
7. **First maintenance day (Sep 10).** CVE sweep in both apps (13 + 12 → 0), fonts self-hosted on the site, image weight cut, more JSON-LD.
8. **The client questions the value (Oct).** Elyse: "I'm just paying a lot for your services and I'm trying to make sure I'm getting what I'm paying for." An audit found two contract items never delivered: monthly reporting and site recommendations (2.5).
9. **Catch-up (Oct 12–30).**
   - **Oct 13:** paired-invoice billing UI.
   - **Oct 15:** **security fix to the dashboard's inherited auth**.
   - **Oct 15–16:** Overview standard and Monthly Reports.
   - **Oct 16:** phone PageSpeed 42–55 → 88–94.
   - **Oct 22:** credit and offline-payment display, scheduled banners.
   - **Oct 26:** Clients and Profit & Loss pages (Rocket Matter replacement, under the first-year settle-in allowance).

---

## Part 2 — What went wrong

Each item gives what happened, the cause, the fix, and the lesson for the pipeline.

### 2.1 Defects inherited from the scaffold and templates (the biggest lesson)

Every row here came from `build-script` output rather than from AoS-specific work, and every one will recur on the next build unless the template changes. Most were found after launch, some months later.

| # | Defect | Origin | Found and fixed |
|---|---|---|---|
| T1 | **Dashboard functions only checked that an `Authorization` header existed** (any string passed). `stripe-get-billing-summary` and `stripe-create-portal-session` took the Stripe `customerId` from the request; `analytics-proxy` had no check and took any `hostname`; `sanity-proxy` ran any GROQ query unauthenticated. Anyone could read invoices or open a billing portal for **any customer on the Stripe account**, and read any Simple Analytics site. | `pws-dashboard-template/netlify/functions/*` | Oct 15, `2b8acb7`: `requireUser` (token verified with Auth0 `/userinfo`); IDs only from config; portal return URL limited to own origin; sanity-proxy removed |
| T2 | **Dashboard never loaded any fonts.** `theme.css` says "scaffolder injects @import"; `lib/dashboard.js` never does. | template + `lib/dashboard.js` | Oct 16, `c56895f`: `@fontsource-variable/*` |
| T3 | **Site fonts wrong.** The template `index.html` hard-codes Inter and Plus Jakarta Sans from Google's CDN, and `generateThemeCSS` imports `brandKit.fonts.*.importUrl`, which Site Builder stores as a **specimen page URL**, not a stylesheet. The brand fonts never loaded and the wrong ones did. | template `index.html`; `lib/frontend.js:61-69`; `lib/transforms.js:30-43`; BT font fields | Sep 10, `11215db`: self-hosted Playfair/Source Sans |
| T4 | **Analytics chart drew random bars** around the period total (`Math.random`). | template `AnalyticsPage.vue` | Oct 14, `afe745a` |
| T5 | **Support form posted to a function that doesn't exist** (`receive-support-request`). Every submission 404'd. Listed in `SCAFFOLDER-UPDATE-REPORT.md` but never backported. | template `SupportPage.vue` | Jul 24, `4b6e4e5` |
| T6 | **Site analytics tag ships broken:** `https://sa.##CLIENT_DOMAIN##/latest.js`, and `CLIENT_DOMAIN` is never replaced. Site Builder's single "Simple Analytics Site ID" field mixes up the site hostname and the custom script domain. AoS entered the script domain, so the dashboard queried the wrong site. | template `index.html:19-20`; `lib/frontend.js:813-842`; `lib/dashboard.js:226-277`; BT dashboard settings | Jul 24, `ed82871` (dashboard ID). The custom script domain still fails TLS from some networks: open. |
| T7 | **Layout waits for two Sanity queries behind a full-screen spinner, then fades in from `opacity: 0`.** On a phone the page content took ~6 s. In headless browsers that hold back animations, Chrome sees no paint at all: Google's PageSpeed returned **NO_FCP** on the live site intermittently. | template `SiteLayout.vue:75-90, 122-132` | Oct 16, `2420566`, `e8fd23f` |
| T8 | **Footer drawn under the header, then pushed down** when content arrives. Layout shift ~1.0 (good is under 0.1). | template layout | Oct 16, `2420566` |
| T9 | **Logo is a runtime Sanity URL at original size** (1769×590 PNG, ~380 KB, drawn 52 px tall); no image sizing anywhere. | template header + Sanity logo field | Oct 16, `d4c15bf` |
| T10 | **Unused header/footer variants are generated and type-checked.** A field rename in the used header broke the Netlify build through an unused one. A variant that doesn't exist (`footer-stacked-dark`) falls back silently. | `lib/frontend.js:12-19` | Jun 11, `a67d72c` (patched, still present) |
| T11 | **0-byte favicons** in both apps. | templates | Jul 27, `7110f7d` |
| T12 | **`--color-text-inverse` turns dark in dark mode**, so text on the navy buttons was unreadable (2.4:1). Dashboard dark mode wasn't persisted and flashed light on load. | template `theme.css`, layout sidebar | Jul 27, `d8d633d`, `8853557` |
| T13 | **No security headers in the dashboard**, no CSP in the site, no Sentry anywhere. | templates | Site CSP + Sentry Jul 23. **Dashboard still has neither.** |
| T14 | **Both npm and pnpm lockfiles; `netlify.toml` runs `npm run build`;** `.DS_Store` and `.sanity/runtime` committed. | templates + `lib/shared.js` (`npm install`) | Partly cleaned; still tracked in frontend and studio |
| T15 | **Placeholder copy and data reach production paths.** "Ready to get started?", "Let's build something great together.", "Purpose-driven solutions from…", `example.com` fallbacks, PWS teal in the contact-email HTML, unreplaced `##CLIENT_DOMAIN##` in the contact email subject and footer. Address and phone are dropped (read from `client.address` while the data lives in `client.businessContact`). | `lib/frontend.js:325-326, 441`; `send-message.ts:41,60`; `lib/config.js` | Fixed in content by hand |
| T16 | **Brand-name casing.** The scaffold wrote "Shalom"; the client requires "SHALOM". | config | One-off `patch-brand-name.ts`; dashboard `clientName` still says "Shalom" |
| T17 | **`seed.ts` is safe to run once, but nothing stops a second run** over a live dataset. | `lib/studio.js:567-700` | The pre-Jun 9 content wipe; restored from screenshots |
| T18 | **Dashboard template lacks Monthly Reports** (`ReportsPage.vue` etc.), though Reports are now considered standard. A scaffold run today would also add an uncommitted `/help` nav item with no page in the cloned template (`degit` clones the **pushed** template). | `pws-dashboard-template`, uncommitted Oct 29 changes | Built per project (AoS Oct 16, `2d32a3c`) |

### 2.2 Build process

- **Squashed early history.** Two and a half weeks of work in two commits hid the seed wipe and made "what did the scaffold give us" hard to answer. *Lesson:* commit the untouched scaffold, then commit at least daily.
- **Business facts live in four places.** The office address had to change in Sanity (`contactPage.mapAddress`), hard-coded JSON-LD in `frontend/src/composables/useSeo.ts`, the studio schema `initialValue`, and `seed.ts`. Phone and email changed three times (eparker@ → navigator@ → elyse@ for the dashboard). *Lesson:* one source, `siteSettings` in Sanity, read by JSON-LD, footer and contact page. The seed is initial-only, so it shouldn't need keeping in step.
- **One-off patch scripts.** Six of the eight `studio/scripts/*.ts` are hand-written migrations: brand name, contact info, card icons, logo fields, About-page twin fields, plus restores. Some need is normal; this many points at T15/T16/T17 and at the About-page experiment that was added and later removed.
- **Experiments that left residue.** The About-page "two story versions" toggle was built, then removed (Jul 22), and the `coalesce(*Alludes)` fallback is still in `About.vue`.
- **Build rewrites a tracked file.** The sitemap generator commits `public/sitemap.xml` on every build, so the tree is always dirty.

### 2.3 Accounts, environment and deploys

- **Env vars added to the wrong Netlify account, twice** (the PageSpeed key, then the records DB config). The client's sites live under the **client's** Netlify login while Pipeline sites live under the agency team. Earlier, the dashboard deploys hit "the wrong-Netlify-site landmine".
- **Netlify behaviours that cost time:**
  - **Functions see env changes only after a redeploy.**
  - **Secret values come back masked from the API**, so you can't check them from outside.
  - **Scheduled functions run only on the published production deploy**, never on staging.
  - **Env vars are capped at 4 KB.** This caused Pipeline deploy failures.
- **Local `.env` had wrong values:** `NETLIFY_SITE_ID` held a URL.
- **Agency DB name.** The agency Turso database is called `web-health-check`, which reads as the health-check product's DB and was misidentified during this work.
- **Ownership mismatch.** The dashboard repo sits in the client's GitHub org, but the contract makes the dashboard the agency's proprietary, non-transferable tool (§7.1).
- **Google PageSpeed needs a key.** The keyless quota is always spent (429).
- **Simple Analytics custom domain.** `sa.advocateofshalom.com` failed its TLS handshake from this machine and from every Google test run (0-byte tracker). Visits were recorded through September and none since. Not resolved.
- **Domains.** `.net/.network/.online` were bought, but the planned 301 redirects were never set; they show Hover's parked page. The contract lists `advocateofshalom.net` as the project domain while the site is `.com` (BT hard-codes `project.domains` to `.com`, `FinalizeView.vue:489-493`).
- **Secrets in the wrong places:**
  - Dashboard login passwords sat in plain text in the Pipeline client notes.
  - A deploy-hook secret is in an old notes file.
  - `SANITY_STUDIO_DEPLOY_HOOK_SECRET` is compiled into the public Studio bundle (inferred from the `SANITY_STUDIO_` prefix).

### 2.4 Billing and onboarding (Pipeline side)

1. **Three different installment figures on May 13** (contract $962.50, modal $1,118.33, email $1,017.50). The modal added the first maintenance period and ignored discounts. *Lesson:* one function computes it, and the contract, modal and emails all use it.
2. **Wrong reminder email (Jun 3–5).** It said "Installment 4 of 6", "auto-charged" and "Hi Etrita". Cause: installment 1 was re-recorded three times, and the cron counted installments by dollar total. *Lesson:* count by explicit `installmentNumber`, make backfill idempotent, and get consent before auto-charging.
3. **Recovery failed on several fronts (Jun 12 – Jul 13):**
   - The deposit card was never saved to the Stripe customer.
   - No maintenance subscription existed yet.
   - A macOS LaunchAgent cron failed with EPERM.
   - Stripe had a brief connection failure.

   It was resolved with a hosted invoice; `billing_paused_until` was added. *Lesson:* save the card at deposit (`setup_future_usage`), and never run billing jobs on a laptop.
4. **One `stripe_subscription_id` per client** caused a whole class of bugs:
   - Creating the maintenance subscription overwrote the installment one, so schedules showed maintenance dates.
   - Combined invoice v49.2 **cancelled the maintenance subscription**.
   - Dates were read from `billing_cycle_anchor` instead of the next charge.

   *Lesson:* look subscriptions up by `productType`, never through a single ID field.
5. **"Pay both" wasn't designed in.** It became paired invoices where paying one voids the overlapping others. Two follow-on bugs: blanket voiding, then a `maintenance:any` key mismatch.
6. **A silent webhook failure (Oct 20)** left a paid installment unrecorded, with a double-charge risk. Errors are now logged; the root cause was never found.
7. **The cash payment needed the 5% offline discount applied by hand** ($900 paid against $807.50 → $92.50 credit). Stripe reports such invoices as $0 paid on older API versions and as fully paid on newer ones. The client dashboard now labels them "Paid offline".

### 2.5 Launch and maintenance

- **Maintenance start vs launch.** The contract bills maintenance from Jul 1; the site launched Jul 27–28, so 27 of the first quarter's 92 days were still build. The Jul 10 meeting notes had said "maintenance clock starts at launch".
- **The transition modal, on its first real use:**
  - It hard-coded maintenance to start on the 1st of next month.
  - It would have billed an extra period.
  - It showed $875 instead of the grandfathered $850.
  - It linked to the agency admin instead of the client dashboard.
  - It said "monthly" reports for Foundation.
  - It then left `billing_status` stuck at `pending_final`, which would have skipped the Oct 1 bill.

  *Lesson:* the transition should read the actual billing state, not assume defaults.
- **Contracted maintenance work not delivered.** Monthly performance and health reporting, and site recommendations, had no record of delivery by October. Maintenance hours were only partly logged (2 × 8 h on the calendar). The client noticed before the pipeline did. *Lesson:* make reporting automatic (now standard: Monthly Reports, Lighthouse, "From your web team" notes) and log maintenance time against the client.
- **Low traffic went unnoticed.** 39 visits since tracking began, and 0 in the 30 days before Oct 16. Monthly reports would have surfaced this in August.

### 2.6 Performance (Oct 16)

Phone PageSpeed went from 42–55 to 88–94; layout shift from ~1.0 to 0; main content from ~6 s to ~3.5 s. Every cause was structural: T7, T8, T9, plus Sentry Session Replay in the main bundle (half the JS; added Jul 23), a 1920 px CSS-background hero, and no early connection to the Sanity API. The remaining gap to "good" (2.5 s) is the client-rendered SPA itself; see Task 31.

---

## Part 3 — Standard vs client-specific

### 3.1 Built for AoS, should be standard (template or scaffolder)

| Item | Where it is now | Notes |
|---|---|---|
| Verified login on every function (`netlify/lib/auth.ts` `requireUser`), IDs from config only | AoS dashboard `2b8acb7`; RMWS dashboard | Security baseline |
| Monthly Reports + monthly Lighthouse, daily-until-done schedules, small-number wording, web-team notes | AoS `2d32a3c`; `docs/OVERVIEW-STANDARD.md` §6 | Delivers the contract's reporting clause automatically |
| Overview layout and design tokens (greeting + quick actions, attention strip, month-so-far, report card, web-team card, site health) | AoS `c56895f`; standard §2–5 | The web-team card (latest note + next maintenance day) goes beyond the standard; recommended |
| Self-hosted fonts in both apps, lining numerals | AoS `11215db`, `c56895f` | |
| CSP + security headers (site); **add to dashboard** | AoS frontend `4884dc5` | |
| Sentry, lazy-loaded after first paint | AoS `98e54b8`, `e8fd23f` | |
| First-paint pattern: prefetch at boot, no opacity-0, footer below the fold while loading, sized logo, responsive hero `<img>` | AoS frontend `2420566`, `d4c15bf`, `e8fd23f` | |
| Real analytics history (12 months, since tracking began) | AoS `afe745a` | |
| Two-target deploy button (staging free, production confirmed) | AoS frontend `e8edc37`, studio `349e447` | Never backported to the template |
| Persisted dark mode, no light flash | AoS `8853557` | |
| Client-safe error copy, aria live regions | AoS `d6a3f0e` | |
| Scheduled banners (`announcements[]` with `showFrom`/`showUntil`) | AoS `7f98656` | |
| Paired-invoice grouping and credit/offline display on Billing | AoS `1557ed1`, `49f5d21` | Now that Pipeline issues paired invoices and credits for every client |

### 3.2 Reusable as opt-in modules (not default)

- **Private records DB pattern.** A separate Turso DB (`RECORDS_TURSO_CONFIG`), tables created on first use, `owner_id` on every row, `requirePrivateAccess` limited to a named email list, nothing logged. AoS `d1fe54a`.
- **Clients page** (name, case conclusion, notes; CSV export). AoS `d1fe54a`.
- **Profit & Loss** (Schedule C categories, CSV import with remembered layouts and dedupe, undo, CSV/Excel export). AoS `adf17ed`. Good candidate for small-business clients replacing heavier tools.

### 3.3 AoS-only (keep out of templates)

- **Installment pay-early flow** (`3e69611`), proxying to the Pipeline installment API. Templates should call a generic Pipeline billing API rather than carry this.
- **Hard-coded Social Media helper content** (`a1846f7`).
- **The settle-in work itself:** Clients and P&L were her 1–3 major first-year adjustments.

---

## Part 4 — Tasks

### Part A — build-tools (Site Builder)

**Task 1 — Fonts as family + weights, not a link.** Store `family` and `weights`, drop the free-text `importUrl`, and generate the `@fontsource-variable/*` package names (or a Google CSS2 URL only as a fallback). Validate that a font is chosen. *(T3)*

**Task 2 — Split the analytics fields.** Separate "Site hostname (as in Simple Analytics)" from "Custom script domain (optional)". Validate that the hostname has no `sa.` prefix. *(T6)*

**Task 3 — Primary domain.** Ask for the primary domain and any extra domains (to be redirected). Stop hard-coding `project.domains` to `.com` (`FinalizeView.vue:489-493`), and use the primary domain in the contract export. *(2.3)*

**Task 4 — Business contact mapping.** Export address, phone and email where the scaffolder reads them (`client.address`, `client.contactPhone`) or change the scaffolder to read `businessContact`. One source for NAP. *(T15)*

**Task 5 — Brand name casing.** Add a "name exactly as written" field (e.g. "Advocate Of SHALOM") used everywhere the name appears. *(T16)*

**Task 6 — Logos.** Have the scaffolder (or seed) upload the brand-kit logos to Sanity, rather than leaving base64 in the config (the AoS config was 591 KB). *(T9)*

**Task 7 — Only offer variants that exist.** Header and footer pickers list only implemented variants, and Finalize errors on an unknown one. Honour `darkModeEnabled`. *(T10)*

**Task 8 — Finalize checklist.** Add the items in Part 5 that Site Builder can show: Netlify account confirmation, env scopes and redeploy, PageSpeed key, records DB, staging URLs.

### Part B — build-script (scaffolder and templates)

**Dashboard template (`pws-dashboard-template`)**

**Task 9 — Auth baseline.** Add `netlify/lib/auth.ts` (copy from the AoS or RMWS dashboard). Every function calls `requireUser`. Remove `customerId`/`hostname`/`clientId` from requests and read them from `src/config/dashboard.ts`. Delete `sanity-proxy.ts`. Fix `content-kit-proxy.ts` (verified auth, config `clientId`, `@libsql/client/web`, no CORS `*`). Portal `returnUrl` is limited to the dashboard's own origin. *(T1)*

**Task 10 — Support function.** Add `receive-support-request.ts` (Resend, `requireUser`), as already described in `SCAFFOLDER-UPDATE-REPORT.md:421-424`. *(T5)*

**Task 11 — Fonts and tokens.** Install `@fontsource-variable/*` from the brand kit in `main.ts`. Add tokens `--color-on-primary`, `--color-link`, `--color-up/down/warn`, `--shadow-card`, plus off-white `--color-bg` and white `--color-surface`. Add the shared `.card`, `.btn` and dialog styles (`docs/OVERVIEW-STANDARD.md` §5). Make sure a real favicon is copied. *(T2, T11, T12)*

**Task 12 — Monthly Reports and the Overview standard.** Add `ReportsPage.vue`, `useReports.ts`, `types/report.ts`, `lib/sources.ts`, `netlify/lib/{turso,google,lighthouse,report,paths}.ts`, the functions `reports`, `site-health`, `monthly-report` (`0 14 3-31 * *`) and `lighthouse-check` (`0 14 2-31 * *`), the scripts `reports:generate` and `lighthouse:check`, and the overview components. Use AoS (Simple Analytics) or RMWS (GA4) as the reference, picked by `analytics.provider`. Follow standard §4.4 for small numbers and the partial-first-month rule. *(T18, 2.5)*

**Task 13 — Real analytics.** Replace the random chart with real histogram data (`analytics-proxy` `interval` / `period=mtd`). *(T4)*

**Task 14 — Dashboard security headers and Sentry.** Add a `netlify.toml` `[[headers]]` block (CSP, HSTS, nosniff, frame-ancestors) and optional lazy Sentry. *(T13)*

**Task 15 — Persisted dark mode, scheduled banners, web-team card.** Port `8853557`, `7f98656`, and the `web-team` function and card from AoS.

**Task 16 — Billing card patterns.** Port paired-invoice grouping, credit-on-account, "Paid offline" detection (`payments.payment.type === 'payment_record'`; `paid_out_of_band` on old API versions) and the `hideFromClient` filter. Everything comes from config, not the request. *(2.4)*

**Frontend template (`pws-foundation-template`)**

**Task 17 — Fonts.** Remove the Inter and Plus Jakarta `<link>`s from `index.html`. Self-host the brand fonts with preload, using the AoS `index.html` pattern. *(T3)*

**Task 18 — First paint.**
- Remove the `opacity:0` layout fade.
- Start the settings, navigation and current-page queries in `main.ts` (`prefetchSanity`) instead of gating the layout on two of them.
- Hold the footer below the fold while loading (`#main-content:empty { min-height: 100dvh }`).
- Keep scroll-reveal off above-the-fold sections.
- Preconnect the Sanity API host.

*(T7, T8)*

**Task 19 — Images.** The logo is requested at display size (`?h=160&fit=max&auto=format`). The hero is a responsive `<img srcset>` with `fetchpriority="high"`, not a CSS background. *(T9)*

**Task 20 — Analytics tag.** Either replace `##CLIENT_DOMAIN##` in the Simple Analytics tag or, safer, load `scripts.simpleanalyticscdn.com/latest.js` with `data-hostname`. That avoids a custom-domain certificate as a single point of failure. *(T6)*

**Task 21 — CSP and Sentry.** Ship the CSP block (allowlist Sanity, the analytics host, Sentry ingest, video and map embeds) and lazy-loaded Sentry with hidden source maps. *(T13)*

**Task 22 — Contact email.** Replace `##CLIENT_DOMAIN##` in `send-message.ts` and use brand colours instead of PWS teal. Add a honeypot field. *(T15)*

**Task 23 — Business facts from one place.** JSON-LD, footer NAP and the contact page all read Sanity `siteSettings`; no hard-coded address in `useSeo.ts`. *(2.2)*

**Task 24 — Don't generate unused variants.** Copy only the chosen header and footer. *(T10)*

**Task 25 — Sitemap as a build output.** Generate it into `dist/` at build time instead of committing `public/sitemap.xml`. *(2.2)*

**Studio template and seed (`pws-studio-template`, `lib/studio.js`)**

**Task 26 — Seed safety.** `seed.ts` refuses to run if the dataset already has content, unless given `--force` plus a typed confirmation. Remove the guidance to keep schema `initialValue`s and the seed in step with live content. *(T17)*

**Task 27 — Backport the deploy button.** Studio deploy tool (two targets), the frontend `trigger-deploy` function with `target`, and a studio `netlify.toml`. The hook secret must not use a `SANITY_STUDIO_` variable, because it would be compiled into the public bundle; route the call through the frontend function. *(2.3)*

**Scaffolder (`pws-scaffolder`)**

**Task 28 — pnpm only.** Install with pnpm, generate only `pnpm-lock.yaml`, set `netlify.toml` `command = "pnpm build"`, and gitignore `.DS_Store` and `.sanity/runtime`. *(T14)*

**Task 29 — Commit the untouched scaffold, and push templates before scaffolding.** `scaffold.js` makes the first commit "scaffold (unmodified)". Add a pre-flight check that each template's working tree is clean and pushed, because `degit` clones GitHub, not your disk. *(T18, 2.2)*

**Task 30 — Placeholder audit.** Fail the scaffold, or list loudly in its output, any `##TOKEN##` left in generated files, and any default copy from T15 that wasn't replaced by config. *(T15)*

**Task 31 — Consider prerendering (decision, not yet a task).** The remaining phone-speed gap is the runtime Sanity fetch. Prerendering pages at build time (the Studio already triggers deploys) would put content in the HTML. That's a bigger change; decide per tier.

**Optional modules (behind a Site Builder checkbox)**

**Task 32 — Private records, Clients, Profit & Loss.** Package AoS `d1fe54a` and `adf17ed` as opt-in modules, with `privateDataAccess` in the dashboard config and `RECORDS_TURSO_CONFIG`. *(3.2)*

### Part C — Pipeline dashboard (outside build-tools and build-script, listed so they're not lost)

**Task 33 — One installment calculator** shared by the contract, setup modal, emails and the subscription. *(2.4.1)*

**Task 34 — Subscriptions by `productType`**, never a single `stripe_subscription_id`. *(2.4.4)*

**Task 35 — Save the card at deposit; ask the payment preference before any subscription.** *(2.4.2–3)*

**Task 36 — Transition reads real billing state.** Maintenance starts at **launch** (or say plainly in the contract that it starts on a fixed date). Use the grandfathered rate and the client-dashboard URL. *(2.5)*

**Task 37 — Monthly notes and time logging.** A simple way to publish the monthly "From your web team" note (`monthly_reports.summary` / `recommendations`, `status = 'published'`) and to log maintenance hours against the client. *(2.5)*

**Task 38 — Webhook failures alert,** and the Oct 20 root cause gets found. *(2.4.6)*

---

## Part 5 — Checklist additions

**Before scaffolding**
- Templates committed **and pushed**; scaffolder pre-flight passes (Task 29).
- Brand kit has font families and weights, the exact brand-name casing, logos uploaded, and the primary domain chosen with extra domains listed.
- Decide the analytics provider; for Simple Analytics, record the site hostname separately from any custom script domain.

**Accounts and environment**
- Record, in the Pipeline client record:
  - which Netlify account and login hosts each site
  - the staging URLs
  - the Sanity project ID
  - the Auth0 tenant
  - which Turso DBs are used
- Repos for transferable parts (site, studio) can live in the client's GitHub org; **the dashboard repo stays in the agency's org**.
- For every env var: **right Netlify account and site**, Functions scope, **secret** for credentials. **Redeploy after any env change.**
- Set the env the scheduled jobs need before launch: PageSpeed key (`PSI_API_KEY` or `GOOGLE_PAGESPEED_API_KEY`) and agency DB credentials.
- Auth0: create users with the exact email addresses (AoS had an `advovate` typo on record) and confirm they're verified. Set `ALLOWED_EMAILS` if sign-ups are open.
- No credentials in client notes or in project memory files.

**Launch**
- DNS for the primary domain. **301 redirects for every extra domain.** SSL checked on any custom subdomain (e.g. an analytics `sa.` CNAME).
- Run Google PageSpeed (phone): first paint must succeed; check layout shift under 0.1.
- `pnpm lighthouse:check --write` for the first baseline. Backfill reports: `pnpm reports:generate --last 12 --write`, leaving out a partial first month.
- Contact form and support form each send one real test message.
- Transition in Pipeline: check maintenance start, rate and dashboard link before sending.

**Every month (maintenance)**
- Monthly report written (automatic). Publish the "From your web team" note.
- Log maintenance time.
- Check scheduled-function logs for the Lighthouse test and the report.

---

## Part 6 — Still open for AoS (Oct 30)

- **Simple Analytics:** the `sa.advocateofshalom.com` certificate or tracker reliability; 0 recorded visits since late September.
- **Domains:** `.net/.network/.online` redirects, or let them lapse (nothing in code uses them).
- **Dashboard:** no security headers and no Sentry; `clientName` casing ("Shalom").
- **Frontend:**
  - both lockfiles still tracked
  - unused header and footer variants
  - leftover `coalesce(*Alludes)` in `About.vue`
  - committed sitemap
- **Studio:** local `staging` branch stale; deploy hook secret in a `SANITY_STUDIO_` variable.
- **Rocket Matter client export:** requested from Elyse, so her client list can be imported into the Clients page.
- **Monthly notes:** none published for Aug–Oct yet. They're the visible proof of maintenance work.
- **`RECORDS_TURSO_CONFIG`:** not marked secret in Netlify.
- **Phone speed:** at 88–94 now; the remaining gap is Task 31.

---

## References

- AoS project: `/Volumes/ERIC LAPTOP/Business/Clients/Advocate of Shalom/advocate-of-shalom/`, including:
  - `docs/OVERVIEW-STANDARD.md`
  - `docs/installment-billing-handoff.md`
  - `SHALOM Maintenance Review.md`
  - `studio/scripts/`
- RMWS dashboard: the reference implementation for auth, reports and the overview.
- `build-script/SCAFFOLDER-UPDATE-REPORT.md` (Apr 2): earlier backport list. The support function, libsql `/web`, studio `netlify.toml` and fonts were never applied, and are repeated above as Tasks 9, 10, 17 and 27.
- Pipeline commits referenced in 2.4–2.5: `1f88ea1`, `b43edc9`, `5914176`, `8c933f5`, `16e69b7`, `f3dd50f`, `abe9120`, `0010a31`, `78d201f`, `ad1ea83`, `1969d5d`, `5394253`, `07698f7`, `a369b9f`, `953c228`, `32f80cd`, `6e6e606`, `811263c`, `66dd1c6`.
