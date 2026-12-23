# RMWS Build Retrospective

**Project:** Rocky Mountain Wireline Service (rmws.com): a Gatsby + Sanity site rebuilt as Vue 3 + Sanity, with a client dashboard
**Built:** 2026-09-18 → launched 2026-10-29 (official launch 10/30)
**Repos:** `frontend` (Vue 3 + vite-ssg on Netlify), `studio` (Sanity), `dashboard` (Vue + Netlify functions + Auth0), each with `production` and `sandbox` branches
**Scaffolded from:** `build-script/pws-scaffolder` using `pws-foundation-template`, `pws-studio-template` and `pws-dashboard-template`
**Reference:** `phifer-web-solutions-pipeline.md` (full pipeline), `build-tools/02-joseph-center-project.md` (the per-project notes this follows on from)

---

## How to use this doc

Every item is tagged with where it should land:

- **[build-script]**: fix or add in the scaffolder or a template, so the next scaffold starts with it.
- **[build-tools]**: a Build Tools workflow change, such as a new field, export or checklist step.
- **[pipeline]**: a process note for `phifer-web-solutions-pipeline.md`, such as a checklist, launch step or rule.
- **[RMWS only]**: specific to this client. Recorded so it isn't mistaken for a standard.

Where a scaffolder defect is confirmed in the current source, the file and line are given. Template commit references are from the RMWS repos (`git log` in each), where the full reasoning lives in the commit bodies.

The prioritized change list is at the end: [Recommended changes](#recommended-changes-prioritized).

---

## Timeline in brief

| Date | Phase |
|---|---|
| 9/18 | Scaffolded all three repos. Fixed build-breaking scaffold defects. Copied the live production dataset to `staging` and migrated 17 legacy documents into the new content model. Added vite-ssg prerendering, dark mode, GA4 and the design pass against the live site. |
| 10/1 | Client-facing design feedback: hero, contact form, map, forms. GitHub repos created and `sandbox` set as the working branch. |
| 10/8 | Netlify connected (the client's own account). Branded 404, favicons and the off-white ground. Dashboard work began. |
| 10/9 | Dashboard made operational: verified Auth0, GA4, billing, Search Console, and the Form Submissions inbox with a Netlify Forms backfill. |
| 10/15 | Monthly reports, Lighthouse, overview redesign, American English pass, Studio UX pass, Studio hosting config. DNS list sent to the client's IT provider. |
| 10/22 | Client content edits. SEO, WCAG 2.2 AA, form hardening + CSP, uptime monitoring, social share image. Production promoted for client review. |
| 10/23–28 | Launch planning with a third-party DNS manager (32Waves, via Cloudflare). DNS-only switch done ahead of time. |
| 10/29 | Domain moved between Netlify accounts at 4am. Post-launch fixes, then the dataset switch (staging → production). |
| 10/30 | Help page promoted. Launch day. |

**Overall:** the scaffold provided structure, but much of it was replaced. The frontend's rendering model, the Studio's schema and most of the dashboard's functions were rewritten. The largest time costs were scaffold defects that stopped the build, the move from an SPA to prerendering, and launch coordination with a DNS provider outside our control.

---

## 1. Scaffold defects (fix first)

These shipped in the scaffold output and had to be fixed before or during the build.

### 1.1 Empty nav arrays generate a sparse array that breaks the build [build-script]

`lib/frontend.js:333-338` emits `${footerNav.join(',\n')},`. When `footerNav` is empty, the output is `footerNav: [\n,\n]`, a one-element sparse array. `vue-tsc` rejects it (TS2322), so **the scaffolded frontend did not build at all.**

- The same pattern applies to `primaryNav`, `legalNav` and `childLines` (around line 380).
- Fix: emit a trailing comma per item, `items.map((i) => `${i},`).join('\n')`, or generate the array with `JSON.stringify`.
- Add a scaffold smoke test: run `vue-tsc --noEmit` on the output with a sitemap that has no footer pages.

### 1.2 `##CLIENT_DOMAIN##` is never replaced in the frontend [build-script]

The frontend's `replacePlaceholders` call (`lib/frontend.js:813`) has no `CLIENT_DOMAIN` key, although the dashboard's call does. Two template files kept the literal placeholder:

- `pws-foundation-template/index.html:19-20`: a Simple Analytics script pointing at `sa.##CLIENT_DOMAIN##`.
- `pws-foundation-template/netlify/functions/send-message.ts:41,60`: the email subject and footer.

Fix: add `CLIENT_DOMAIN`, and fail the scaffold if any `##...##` remains in the output. One `grep -r '##[A-Z_]*##'` after replacement would have caught this.

### 1.3 npm in the scaffolder, pnpm in the projects [build-script]

`runNpmInstall` (`lib/shared.js:40`) runs `npm install`, and all three templates ship `package-lock.json`. The projects use pnpm, so both lockfiles ended up committed. Netlify picks a package manager by detection order, so local and deployed builds could resolve different trees.

Fix:

- Remove `package-lock.json` from the templates.
- Install with pnpm.
- Set `"packageManager": "pnpm@<version>"` in each template `package.json`.
- Use `pnpm build` in each template `netlify.toml`. The dashboard template still says `npm run build`.

### 1.4 Brand-kit font name passed through as a CSS family [build-script / build-tools]

`FONT_HEADING` / `FONT_BODY` take the brand kit's family string as is (`lib/frontend.js:839-840`). The brand kit said `System UI`, which matches no font, so the page downloaded Inter and Plus Jakarta Sans on every load and applied neither.

Fix:

- Map "System UI" to `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`, and load no web font for it.
- Validate family names in Build Tools.
- Self-host web fonts rather than loading from Google. Lighthouse flagged the render-blocking cross-origin stylesheet (frontend `b2b3554`).

### 1.5 Other template leftovers [build-script]

- **Package name:** the template's package name was not replaced in `package.json`.
- **Contact function color:** `send-message.ts` used the template's teal instead of the brand primary.
- **Missing social image:** `og:image` pointed at `/og-image.png`, which the template doesn't ship, so every page advertised a broken social preview. `apple-touch-icon` had the same problem. The favicon was an empty placeholder.
- **Undefined `.prose-body`:** the class is used by every section that renders Portable Text, but it is never defined. With Tailwind preflight, all CMS body copy rendered as one wall of text with no spacing, bullets or visible links.
- **`useRevealObserver`:** sets `opacity: 0` until JavaScript runs. On a prerendered site this hides the very content prerendering exists to serve. Remove it, or default to visible.
- **Studio seed:** `seed.ts` in the studio template was the only file failing typecheck. Real content made it unnecessary.
- **Analytics placeholder:** the dashboard template's `config/dashboard.ts` still had `##SIMPLE_ANALYTICS_ID##`.

### 1.6 Dashboard template security and wiring gaps [build-script]

- **No caller verification:** `netlify/functions/analytics-proxy.ts` (and the other proxies) don't verify who is calling. RMWS added Auth0 token verification to every function, plus an `ALLOWED_EMAILS` allowlist (dashboard `2aa1db3`). A header alone no longer passes. **This should be the template default.**
- **Missing support function:** `SupportPage.vue` posts to `/.netlify/functions/receive-support-request`, which doesn't exist in the template. Support requests went nowhere.
- **Dev server without functions:** `pnpm dev` ran Vite alone, which answers function calls with `index.html`. The analytics page parsed that as a report and spun forever. Fix: run functions inside dev (`netlify dev` or the Vite plugin), and reject non-JSON responses (dashboard `84c1e6c`).
- **Placeholder sections:** unconfigured sections appeared in the menu and led to placeholder pages. They now drop out of both the sidebar and the router when their feature flag is off.
- **Tracker on the dashboard:** the dashboard loaded the site's tracker and counted itself as site traffic.

### 1.7 Studio template schema didn't fit [build-script / build-tools]

The studio template's `page.sections` carried agency types: pricing, portfolio, testimonials and team projects. None of them overlapped the real content, so the scaffolded Studio could not open a single existing document. The whole schema was replaced (studio `3ddf3d0`).

- **Studio side:** section types should come from Build Tools selections, from a library of generic types. Agency-specific types should not be in the base template.
- **Frontend side:** the same applies. Seven agency sections were deleted from the frontend.

---

## 2. Frontend: changes that should become standard

### 2.1 Prerender with vite-ssg instead of shipping an SPA [build-script]

The scaffold was a client-rendered SPA whose pages fetched content in `onMounted`. Crawlers got an empty shell, and a full-screen spinner blocked the layout. For a site replacing an SSG build, that loses search position. vite-ssg now prerenders every route with its content inlined (frontend `cc35489`).

These gotchas each cost real time, and the template should handle all of them:

- **Fetch timing:** fetch in `onServerPrefetch`, keyed into a Pinia store that vite-ssg serializes. Keep `onMounted` only as a fallback for routes the build didn't cover.
- **Derived state:** derive sitewide state with computeds, not watchers. Vue doesn't rerun watchers during SSR. The watcher version prerendered an empty header and footer while looking correct in the browser.
- **Composable return shape:** return a reactive object from composables, not a bag of refs. Nested refs don't unwrap in templates, so `site.logo` renders `[object Object]`.
- **Build-time credentials:** copy `VITE_` vars into `process.env` in `vite.config`. SSG hooks run in plain Node, where `import.meta.env` doesn't exist. Without this, the build found no credentials and prerendered zero service pages.
- **Route module:** the route module should export the route table only. `createRouter` at module scope touched `window` during the build.
- **Shared page component:** when several routes share one page component (seven CMS routes → one `CmsPage`), **key `RouterView` by path**. Otherwise vue-router reuses the instance, and nav links change the URL but not the page.
- **Meta tags:** compute meta tags. During prerender a page's data arrived after the tags were decided, so no page ever had `og:image` (frontend `4613c9b`).
- **Analytics during prerender:** skip `page_view` while prerendering.

**Verify against the built HTML, not the dev server.** Several of these bugs looked fine in the browser and were only caught by asserting on `dist/`.

### 2.2 Sanity CORS origins for the site itself [build-script / pipeline]

A Gatsby site queries at build time, so the Sanity project only had the Studio's origin. With prerender plus client-side navigation, the browser queries Sanity, and **every navigation after the first failed with a CORS error.** Origins needed:

- `localhost:4173` (preview)
- the production domain and `www`
- the netlify.app address

All are read-only, without credentials. Make this a scaffold or Build Tools step.

### 2.3 SEO baseline [build-script]

- **Sitemap:** generate it from the routes actually prerendered, not a hand-maintained file. Take `lastmod` from each document's `_updatedAt`.
- **Real 404:** prerender a 404 page with a real 404 status. A catch-all rewrite to `index.html` is a soft 404 for every unknown URL.
- **Client-owned search copy:** meta title and description come from a per-document Search & Social tab, with warnings at Google's truncation points. Don't use a map hardcoded in the frontend. The client owns their search results.
- **Long titles:** titles over ~60 characters end in `| <short name>` instead of the full business name. Descriptions over ~158 characters end at a whole word.
- **Structured data:**
  - JSON-LD Organization/LocalBusiness built from the CMS, listing every location, with phone, email, founding year and social profiles.
  - Service and breadcrumb data on service pages.
  - WebSite data with the site name.
- **netlify.app builds:** builds served on `*.netlify.app` are `noindex`, and the site URL follows Netlify's `URL` env var.
- **Default share image:** one branded image, generated from the brand kit, is used on every page unless the page sets its own. Page photos crop badly to 1200×630. [build-tools: generate the share image from the brand kit]

### 2.4 Performance baseline [build-script]

- **Plain HTTP for Sanity:** query Sanity over plain HTTP (GROQ URL + `fetch`) instead of `@sanity/client`. The main bundle dropped from 99KB to 62KB gzipped.
- **Image sizes:** Sanity asset IDs carry the original dimensions. Use them for intrinsic `width`/`height` so images reserve space (no layout shift).
- **Image settings:** quality 72, a 768px size step, and the contact map added only as it scrolls into view.
- **Result:** Lighthouse accessibility and SEO at 100.

### 2.5 Dark mode as a designed feature [build-script / build-tools]

Every new site gets dark mode (Eric's standard). Derived dark values failed badly: brand red as text on a dark ground measured 1.80–2.16:1.

- **One color, two jobs:** split the primary color into **`--color-primary`** (a surface that white sits on) and **`--color-primary-ink`** (text or accent on the page). The two only agree in light mode.
- **Pair the values:** declare each token once with `light-dark()`, so light and dark values sit side by side and can't drift apart.
- **No white flash:** an inline script in `index.html` applies the stored theme before first paint. Don't read `localStorage` during setup, or hydration won't match.
- **Two-state toggle:** a plain on/off toggle that shows its destination. The system preference sets the starting state. The three-state system/light/dark cycle confused people (Eric rejected it).
- **Dark bands:** links inherited the page link color onto dark bands, such as the footer and utility bar. That failed in light mode at 1:1–1.47:1. Dark bands should set their own link color.
- **Logos in dark mode:** accreditation and partner logos go on white plates.
- **Build Tools:** collect or derive a primary ink value for each theme, and check contrast at export.

### 2.6 Contrast audit tool [build-script]

`frontend/tools/contrast-audit.mjs` measures every route in both themes. It is worth moving into the template, along with what it had to get right:

- **oklab colors:** Tailwind opacity utilities compute to `oklab()`. Reading them as RGB reported 137 failures that didn't exist.
- **Hero backgrounds:** these come from absolutely positioned siblings, not ancestors. Walking up the DOM tree flags every hero as white-on-white.
- **Text alpha:** text alpha must be composited against the actual background before measuring.
- **Screenshot confirmation:** confirm each suspected failure by screenshot (hide the text, then sample the worst background pixel).
- **Self-test:** a self-test (`AUDIT_SELFTEST=1`) injects known-bad cases. A checker that only ever prints "ok" proves nothing.

### 2.7 Analytics (GA4) [build-script]

- **Privacy:**
  - Honor **Do Not Track and Global Privacy Control**: analytics never loads.
  - Turn off Google signals and ad personalization.
  - Make the privacy policy say so.
- **Page views:**
  - Send `page_view` on router navigation, with automatic sending off so the first load counts once.
  - **Send it from `useSeo` once the page has loaded**, not from a router hook. The hook fired before content arrived and reported the previous page's title.
- **Events that answer "is the site winning work?":**
  - `generate_lead` on form submit, but not on honeypot hits.
  - `contact_click` for tel/mailto, from one delegated listener, so links inside CMS copy are covered too.
  - `quote_cta_click`, with the service name.
  - `content_group` on page views.
- **[pipeline]:** at launch, mark `generate_lead` as a key event in GA4 and confirm Enhanced Measurement is on.

### 2.8 Forms [build-script]

- **CMS-defined forms:** forms are defined in the CMS (`dynamicForm`): fields, widths, file fields, tone, recipient address and spam settings. The frontend renders whatever is published.
- **Server-side guards** (`netlify/lib/formGuard.ts`, frontend `63b979c`). Everything is enforced in the function, because anything can POST to it:
  - **Form token:** a server-signed token with minimum and maximum age replaces the browser-reported elapsed time.
  - **Rate limit:** 10 requests/minute per visitor, on a dedicated `/api/send-message` path. The default `/.netlify/functions/` path is retired.
  - **Origin check:** cross-site POSTs are refused by Origin.
  - **Validation against Studio:** the submission is checked against the form as published. Unknown or inactive forms are refused, undefined fields dropped and required fields enforced.
  - **Attachments:** limited to the form's file fields and to PDF/Word/RTF/ODT/text, verified by their first bytes. Filenames are cleaned.
  - **Link stuffing:** link-stuffed messages are filed as archived, with a note, instead of emailed.
- **Recipient lookup:** the recipient is looked up by form ID on the server, never taken from the request. It falls back to `CONTACT_TO_EMAIL`.
- **Two destinations:** each submission is emailed through Resend **and** written to the dashboard's Turso database, when `TURSO_CONFIG` + `FORMS_CLIENT_ID` are set. Either alone is enough to succeed.
- **Uptime check:** `GET /api/send-message` reports delivery readiness (`"ready":true`) for keyword uptime monitoring.
- **Design:**
  - Labels stay above fields; no placeholder-as-label.
  - Validation raises a form-level summary that takes focus, so screen readers hear it.
  - Fields can share a row. Order and width are set together so rows add up.
  - Everything is full width on phones.
- **Content Security Policy:** set CSP, Permissions-Policy, and HSTS scoped to the real domain in `netlify.toml`.

### 2.9 Accessibility baseline: WCAG 2.2 AA [build-script]

From frontend `ae809cc` and earlier passes:

- **Rich-text headings:** heading levels stay in order (no skipped levels), while keeping the size the editor chose.
- **Focus rings:** use the ink color (3:1+). File inputs show a visible focus ring.
- **Autofill:** `autocomplete` hints on name, email, phone and address fields.
- **Mobile menu:** Escape closes it and returns focus to its button.
- **Link text:** "Read More" links name their destination.
- **Maps:** a map embed requires an accessible description and an "open in maps" link.
- **Hero scrims:** darker on small screens, so titles hold contrast.

### 2.10 Smaller patterns worth keeping [build-script]

- **Phone numbers:** formatted as `(XXX) XXX-XXXX` everywhere they're displayed, with bare digits in `tel:` hrefs. This is Eric's standard.
- **`SmartLink`:** the component routes internal links through the router and renders external ones as plain links. A footer link to an external compliance page was 404ing through the router.
- **`useHashScroll`:** anchored links, such as "Contact Sales" → `#form`, wait for the page's ready flag before scrolling. The router's `scrollBehavior` runs before content loads.
- **Hero variant from content:** a hero with copy or buttons gets the solid brand panel. A title-only hero gets a compact overlay. An empty panel read as a blank block on phones.
- **Header button as content:** the header button's label and target come from site settings ("Request a Quote" → "Contact Sales" without a deploy).
- **Map embeds:** keyless (`output=embed`, taken from Google Maps' Share → Embed panel, which pins the business listing). The host allowlist is checked in both the schema and the component.

---

## 3. Studio: changes that should become standard

### 3.1 Content model principles [build-script]

- **Alt text:** `figure` binds alt text to the image, with a "decorative" flag. The legacy sibling alt fields drifted or went unfilled.
- **Links:** references, not hand-typed strings, so indexes and detail pages can't diverge.
- **Duplicates:** one shared type where two types differ only by name (mission/vision → `statementCards`). One shared block where two copies drift (contact cards in the footer and on the contact page).
- **SEO fields:** `seo` on every routable document.
- **Fixed documents:** singletons open directly. `FIXED_TYPES` blocks create/delete for documents mapped to fixed routes.
- **Unrendered fields:** **a field an editor can fill in that renders nowhere is a trap.** Remove it (the map `address` field was removed).
- **Unused queries:** the frontend queried `navType`, which the schema never defined, so navigation could not populate. A scaffold check should compare the frontend's GROQ projections against the schema.

### 3.2 Studio arranged for the client [build-script]

From studio `0ec517e`:

- **Sidebar:** organized the way the client thinks about the site: pages in menu order, Services, Legal, Forms, Menus, Footer, Social, Settings.
- **Locked addresses:** page, legal and menu addresses are read-only for client editors. Service addresses lock once created. Form field keys lock once set.
- **Text editor:** offers only what the site styles: paragraph, three heading sizes, quote, lists, bold, italic, checked links.
- **Forms in plain words:** "Questions", "Answer type", "Send submissions to". Spam settings are web-team only.
- **Per-document extras:** section icons, page thumbnails, and "Open on site" in each document.
- **Logo guidance:** the logo fields explain what each slot needs (wide header mark, square mobile mark, reversed footer mark).

### 3.3 Studio hosting [build-script]

The studio template should ship a `netlify.toml` (studio `d082ed2`, `22ccdb7`) with:

- `noindex` + `X-Frame-Options: DENY` headers;
- the SPA fallback;
- **`NODE_OPTIONS = "--max-old-space-size=4096"`**. The Studio build peaks near 3GB, and the first production build on Netlify ran out of memory at Node's default ~2GB.

Set `SANITY_STUDIO_DATASET` per environment. The Studio bakes the dataset into its bundle at build time.

### 3.4 Migration scripts [build-script, as a reusable migration kit]

- **Reruns:** use deterministic `_id`s + `createOrReplace`, so a rerun reproduces the first run. Verified by running twice.
- **Staging only:** the scripts **refuse to write to production.** Promotion happens as a reviewed dataset export/import.
- **Purge:** remove legacy documents in a separate purge step, **by ID, not by type**. The new navigation documents reused the legacy `navigation` type, so a blanket delete would remove what was just written.
- **Flags:** pass flags as environment variables, because `sanity exec` doesn't forward argv.
- **Alt text:** report images arriving without alt text. Don't silently mark them decorative.
- **Hardcoded content:** for content that existed only hardcoded in the old markup (hero buttons, card summaries, social links, compliance links, interior taglines), write targeted patch scripts. Each should skip what's already populated and be safe to rerun.

---

## 4. Dashboard: changes that should become standard

The template's dashboard needed most of its functions rewritten. Section 1.6 covers the defects. These features were added and belong in the template:

- **Sign-in:** verified Auth0 on every function, plus `ALLOWED_EMAILS`.
- **GA4 analytics through a service account:**
  - **Engaged sessions only.** Over half of RMWS sessions were bots, which doubled every figure and made "Direct" the top source. The page says how many hits it left out.
  - Measures: inquiries split by form type, US state, city, phone share, returning share, interest by service, and the same stretch a year ago.
  - Periods from this month to all time, charted by month for long ranges.
  - Tracking parameters stripped from page paths; `/contact/` and `/contact` merged.
  - AI assistants named as sources.
- **Search Console search terms** through the same service account. The page shows "not connected yet" until access is granted.
- **Lighthouse through PageSpeed Insights:** a scheduled run on the 2nd of each month, with results stored. The **service account works with the `openid` scope, so no API key is needed** (the Cloud Console offered no API key option).
- **Monthly reports:** a snapshot built by a scheduled function on the 3rd and stored, so a month reads the same every time it's opened. A report uses the first Lighthouse test of its own month, so before and after a launch both show.
- **Form Submissions inbox:**
  - Search, filters, statuses, private notes, résumé download and CSV export of everything matching.
  - Pages of 100 rows.
  - Every query is filtered by the dashboard's client ID.
  - Phone numbers are formatted for display only; the stored value is unchanged.
- **Netlify Forms backfill script:** for migrations from sites that used Netlify Forms. It is idempotent, fetches attachments, skips spam-trap rows and drops IP and browser strings.
- **Billing:**
  - Takes multiple Stripe customer IDs (comma-separated, primary first), since a client's paid history can sit on an older record.
  - Lists offline payments (check/transfer) from the agency database.
  - Shows a prepaid plan when Stripe has none.
  - Reads the renewal date from the subscription item.
  - Opens the portal in the same tab (Safari blocked the pop-up).
- **`TURSO_CONFIG`:** one JSON env var (`{"databaseUrl","authToken"}`) instead of separate vars.
- **Overview redesign and Monthly Reports page:** written up as the cross-project standard (`OVERVIEW-STANDARD.md`, kept outside the client repo).
- **Help page:** already in `pws-dashboard-template`. The RMWS adaptation follows the same `features` flags as the sidebar and router.
- **Sidebar badge:** the sidebar shows the client's favicon badge; the client name wraps to two lines.

---

## 5. Process lessons [pipeline]

### 5.1 Migration from a live site

- **Copy the live dataset to `staging` first.** Make all changes there, launch on staging, confirm, then refresh production from staging. RMWS did exactly this, and it meant the live site was never at risk.
- **Inventory hardcoded content early.** The old Gatsby markup held content the CMS never had: hero buttons, card summaries, social links, a compliance link, taglines and the footer credit. Each one was found late, as a visible gap. Add a "what's hardcoded in the old site" pass to the migration checklist.
- **Inventory old URLs.**
  - Gatsby's trailing-slash URLs (`/about/`) and old paths (`/privacypolicy`) needed 301s; RMWS uses an edge function for the slash form.
  - The old sitemap path needed a redirect too.
  - Check them all after launch.
- **Use the live site as the design reference, measured, not remembered.** The design pass worked from screenshots and computed styles pulled from the live site.

### 5.2 Verify in the built output and a real browser

Driving the built site in a real browser found three problems that reasoning had missed:

- the Sanity CORS failure;
- the 404ing og:image;
- wrong page titles in analytics.

Prerender bugs only showed in `dist/`. Make a headless-browser check of the built site a standard step before each promotion. Check:

- distinct pages per nav link;
- no console or CSP errors;
- `og:image` resolves;
- the forms post.

### 5.3 Branches, datasets and Netlify credits

- **Pairing:** `sandbox` ↔ `staging` dataset, `production` ↔ `production` dataset. `sandbox` is the default branch, and branch deploys stay **off**, so sandbox pushes are free.
- **Credits:** the client's Netlify plan is 300 credits, with **15 credits per production build** (about 20 builds in total). By launch day ~50% was used. Batch production promotions, and don't build for comment-only or env-only changes. Build Tools should record the credit budget per client and estimate builds per month.
- **Studio and frontend together:** the frontend and Studio switch datasets at their next builds. Promote them together, so editors and visitors see the same dataset.

### 5.4 Environment variable checklist per site [build-tools]

At launch, form submissions emailed fine but never reached the dashboard. The frontend's Netlify env was missing `TURSO_CONFIG` and `FORMS_CLIENT_ID`. Build Tools should generate a per-site env checklist (name, which site, which context, where the value comes from), and the launch checklist should tick it off in Netlify. RMWS needed:

- **Frontend:** Sanity project and dataset, Resend, `CONTACT_TO_EMAIL`, `TURSO_CONFIG`, `FORMS_CLIENT_ID` (must equal the dashboard's client ID), GA measurement ID.
- **Dashboard:** Auth0, `ALLOWED_EMAILS`, the GA/Search Console service account, `TURSO_CONFIG`, the Stripe key and customer IDs, the client ID, Resend.
- **Studio:** `SANITY_STUDIO_PROJECT_ID`, `SANITY_STUDIO_DATASET`.

### 5.5 Netlify site setup checks [pipeline]

- **Repo links:** confirm **each Netlify site is linked to the right repo**. The Studio site was linked to the dashboard repo, so studio.rmws.com served the dashboard (with an `https://undefined/authorize` error) until it was relinked.
- **Visitor access:** visitor access protection (password) stays on until launch, then comes off on all three sites.
- **Auth0 URLs:** add the dashboard's final domain to the Auth0 callback, logout and web-origin URLs before launch.

### 5.6 Accounts and secrets

- **Client-owned accounts:** the GitHub org, Netlify and Sanity are in the client's name, with a service email (`<client>@clients.ericphiferllc.com`) that forwards to the client.
- **Multiple GitHub accounts:** with several `gh` accounts, pushes fail as whichever account is active. Fixed per client folder with a git `includeIf "gitdir:<client folder>/"` file whose credential helper returns `gh auth token --user <client account>`. **Make this part of client setup:** one small file per client, and nobody signs in and out.
- **Env files:** never read `.env` files during AI-assisted work. Scripts that need one value (an uptime API key, the Turso config) extract only that line and don't print it.

### 5.7 House rules that came up [pipeline]

- **American English** in UI, code, comments and docs (inquiries, color, center).
- **Agency-internal docs stay out of client repos.** An overview standard was written into the client's dashboard repo and had to be removed.
- **Editor chrome per repo:** a `.vscode/settings.json` per repo, plus one in the parent folder. The red title bar groups the windows, and a distinct status-bar color per repo prevents running a command in the wrong one. Check its contrast too.

### 5.8 Developer network blocks analytics [pipeline]

GA4 wouldn't load ("address isn't valid" in Safari, "Unable to connect" in Firefox) because the local router intercepts all DNS, including requests to 1.1.1.1. It returns `0.0.0.0` for `analytics.google.com`. A separate "Missing permissions" error meant the signed-in Google account lacked access to the property. When GA won't open, check the network's DNS blocklist before assuming an account problem.

---

## 6. Launch playbook: moving between Netlify accounts with third-party DNS [pipeline]

The situation: the domain moved from Eric's Netlify account to the client's, while the client's IT provider (32Waves) managed DNS in Cloudflare. **Nameservers did not change**, unlike Eric's other launches. Most of the launch planning effort went here, so record it as a reusable playbook.

### 6.1 How it actually works

- **Routing:** Netlify routes by **Host header**. Whichever Netlify site has the domain attached serves it, so **the switch happens the moment the domain moves in Netlify**, not when DNS changes. This was tested before launch: requesting Host `rmws.com` through the new site's address served the old site.
- **Old site after DNS:** after the DNS records point at Netlify, the old site keeps serving with valid HTTPS, because it already holds a Let's Encrypt certificate. DNS changes can therefore happen **days ahead**, with no visible change.
- **DNS-only records:** all Netlify-pointing records should be **DNS only** (not proxied). This avoids a double CDN and rate-limited proxy IPs, and follows Netlify's guidance. Netlify renewed the certificate even while proxied, so certificates are not the reason.
- **Apex:** an A record to `75.2.60.5`, or a flattened CNAME to `apex-loadbalancer.netlify.com`. `www` can point at the new site's `*.netlify.app` early; the old site keeps working.
- **Old DNS zone:** an unused Netlify DNS zone for the domain in the old account (not authoritative, since NS was Cloudflare) blocked the new account from attaching the domain or any subdomain. It was deleted ahead of time, with no effect on the live site. The zone also doesn't protect against subdomain takeover; the absence of a wildcard record does.
- **Subdomain TXT check:** Netlify's `subdomain-owner-verification` TXT is **per project and only for subdomains**. A subdomain still can't attach while the apex is held by another account ("Another project is already using this domain"). The apex needed no TXT, only to be free in the old account. After the apex moved, studio and dashboard attached without another TXT.

### 6.2 Sequence that worked

1. **Days before:** send the DNS provider one complete table of every record, with type, name, value and proxy status. Don't send records piecemeal; partial messages were lost between people. Include the subdomains (studio, dashboard), and a TXT verification value if Netlify asks for one.
2. **Before the move:** confirm every record is DNS only and pointing at Netlify. Delete any old Netlify DNS zone in the old account.
3. **Move, at low traffic (4am):**
   - Remove the apex and `www` from the old site.
   - Add them to the new site and set the primary domain. The certificate issues within minutes.
   - Then attach the subdomains.
4. **Right after:**
   - One production build, since canonicals and noindex depend on the URL at build time.
   - Turn off visitor access.
   - Unpause uptime monitors.
   - Test both forms end to end (email + dashboard).
   - Spot-check old URLs and a made-up URL (it should show the branded 404 with a 404 status).
5. **Same day:**
   - Submit the sitemap in Search Console. When the client's DNS is third-party, verify through a URL-prefix property using GA.
   - Request indexing.
6. **Later:**
   - Keep the old site about a week as a rollback, then delete it.
   - **When retiring an old subdomain (`admin`), delete the DNS record first, then the Netlify site.** The reverse order leaves a dangling record anyone could claim.

### 6.3 Working with a third-party IT provider

- **No scheduled changes:** they don't do scheduled or instant changes. Plan so that no step depends on them acting at a set time. The Host-header model above makes that possible.
- **Facts only:** keep messages factual and complete, without arguing. Restate the full record table each time rather than referencing earlier messages.
- **Resend:** Resend's DNS records (and any Search Console TXT) go through the provider too. Leave room for them in the first request.

### 6.4 Sanity dataset swap after launch

- **No copy on Free:** the Free plan has **no `dataset copy`** ("advanced dataset management"). Refresh one dataset from another with export → create → import. Don't use `--replace` on a live dataset.
- **Old dataset:** RMWS's old production dataset was obsolete. It was backed up, deleted and recreated public from the staging export. The copy was verified with a document count, identical IDs and a content hash.
- **Free plan limits:** two datasets, public only. Quotas: 1M API CDN requests, 250k API requests and 100GB bandwidth per month. Exceeding a quota blocks the public API until reset (Studio keeps working). Email alerts arrive at 80% and 100%.

---

## 7. Open pipeline decision: how CMS publishes reach the live site [pipeline / build-script]

This should be decided once, at the template level, not per project.

On a prerendered site, a Studio publish without a rebuild behaves like this (tested in a browser on live rmws.com):

- **The first page a visitor opens shows the last build.** That includes arriving from Google, typing the URL, refreshing, and what crawlers and link previews read.
- **Pages reached by clicking within the site fetch live from Sanity's CDN**, so they show the publish.
- **Nav, footer and settings** come from the first page loaded, so they only change with a build.

Eric's other sites show CMS edits without a rebuild because they are client-rendered. Prerendering trades that away for SEO. Options:

1. **Rebuild on every publish** (Sanity webhook → build hook). Simple, but every publish costs 15 credits.
2. **A "Publish site" button** in the Studio (the `deploy-button` skill), which rebuilds once per batch of edits.
3. **Refetch after load** (stale-while-revalidate): render the baked content, then refetch from Sanity's CDN on mount and swap in anything newer. Visitors always see current content. Rebuilds are only needed for search engines and link previews, so they can be occasional or batched.

**Leaning:** option 3, as the template default, pending a check of Sanity usage against the free-tier quota. At about 2 CDN requests per page view, 1M requests covers about 500k views per month. On a failed refetch, keep the baked content. Pair it with option 2, or a scheduled weekly rebuild, so crawlers catch up.

**Also:** retire the old site's Sanity webhook at launch. RMWS still had a "Build to Netlify" webhook firing on every dataset at the old site's build hook.

---

## 8. RMWS only (not standard)

- **Multi-branch locations band:** a navy band under the hero, with each branch's address and contact person linked to their staff card, plus LocalBusiness data for every branch. Reusable only for multi-location businesses.
- **Different phone numbers:** the footer and contact page carry different numbers on purpose (they match the old site), so they were migrated separately rather than merged.
- **Compliance link:** the "MRFs for Transparency in Coverage Rule" link in the legal nav.
- **Employment form:** résumé upload, the light form tone and 13 fields in multi-column rows.
- **Hero treatment:** the solid red hero panel beside the truck photo. Accreditation ("Trusted By") logos on white plates in dark mode.
- **Billing records:** two Stripe customer records, plus a check payment recorded in the agency database. The multi-customer support itself is standard.
- **Launch order:** launch on the staging dataset, then copy to production. This came from the migration and doesn't need repeating for new builds.
- **The 32Waves/Cloudflare arrangement and the Netlify account move.** The playbook in section 6 is the reusable part.
- **Email addresses:** the client's `firstname.lastname@` pattern was applied across staff.

---

## 9. Still open on RMWS (for context)

- **Publishing:** the publishing approach (section 7), waiting on the Sanity usage check.
- **Dataset switch:** the frontend and Studio still read staging until their next builds.
- **Cleanup:** delete the old Sanity webhook, and the old Netlify sites after about a week. Reset the UptimeRobot key.
- **GA4:** property access for Eric's account. Then mark `generate_lead` as a key event.
- **Assets from the client:** final logo files, and higher-resolution images for the Safety and Equipment pages.
- **DNS cleanup:** ask 32Waves to remove the TXT verification record.
- **First maintenance check** (late Nov/early Dec 2026): review form spam and decide on Cloudflare Turnstile.

---

## Recommended changes (prioritized)

| # | Target | Change | Why |
|---|---|---|---|
| 1 | build-script | Fix the empty-array emit in `lib/frontend.js:333-338` (and the other nav arrays and `childLines`) | Scaffold doesn't build when a nav list is empty |
| 2 | build-script | Add `CLIENT_DOMAIN` to the frontend replacements, and fail on leftover `##...##` | Placeholder shipped in `index.html` and the contact email |
| 3 | build-script | Add a scaffold smoke test: `vue-tsc` + `vite build` on all three outputs | Would have caught 1, 2 and the seed typecheck failure |
| 4 | build-script | Switch templates to pnpm (`packageManager` pinned, no `package-lock.json`, `pnpm build` in `netlify.toml`) | Two lockfiles; Netlify may pick the wrong one |
| 5 | build-script | Verify Auth0 tokens in every dashboard function, plus `ALLOWED_EMAILS`. Add the missing support function. Run functions in dev | Template functions are callable by anyone; support form posts nowhere |
| 6 | build-script | Prerender with vite-ssg and the SSR gotchas in section 2.1 | SEO; the SPA shipped empty HTML |
| 7 | build-script / pipeline | Add the site's own origins to Sanity CORS during setup | Every client-side navigation fails without them |
| 8 | build-script | Define `.prose-body`; remove the opacity-0 reveal; ship real og/favicon assets or omit the tags | Unstyled CMS copy; hidden content; 404ing previews |
| 9 | build-script / build-tools | Map "System UI" to the system stack; self-host fonts | Invalid font family, wasted downloads |
| 10 | build-script | Add `NODE_OPTIONS=--max-old-space-size=4096` + `netlify.toml` to the studio template | First Studio build ran out of memory |
| 11 | build-tools | Generate a per-site env var checklist | Forms missing from the dashboard at launch |
| 12 | build-script / build-tools | Build the studio schema from selected generic sections, not agency types | Scaffolded Studio couldn't open real content |
| 13 | build-script | Dark-mode token split (`primary` / `primary-ink`), `light-dark()`, pre-paint script, on/off toggle | Derived dark palette failed contrast badly |
| 14 | build-script | Move in the contrast audit tool, and a headless check of the built site before promotion | Found issues that code review missed |
| 15 | build-script | Add the form guard, CSP, Turso + Resend dual delivery, server-side recipient lookup and uptime readiness GET | Spam protection and delivery tracking out of the box |
| 16 | build-script | Add the SEO baseline: generated sitemap, real 404, computed meta, title/description trimming, JSON-LD, netlify.app noindex | Each was a separate fix here |
| 17 | build-script | Port the dashboard features: Submissions inbox, monthly reports, Lighthouse through the service account, GA engaged sessions, Search Console, multi-customer billing, offline payments | Built for RMWS, needed by every client |
| 18 | pipeline | Add the launch playbook in section 6 for account moves and third-party DNS | Most launch-planning time went here |
| 19 | pipeline / build-script | Decide the CMS publish model once (section 7) | Affects every prerendered site and the credit budget |
| 20 | pipeline | Client setup: GitHub `includeIf` per client folder, client-owned accounts, service email, credit budget | Push failures and account confusion |
| 21 | pipeline | Migration checklist: staging-first, inventory hardcoded content, inventory old URLs, migration kit (section 3.4) | Late-found content gaps and redirects |
