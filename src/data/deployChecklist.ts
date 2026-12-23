// Deployment checklist shown on the Finalize step and counted on Portfolio cards.
// The list depends on the project (env vars, tier, migration, donations), so
// both places build it with buildDeployPhases from the same inputs.
import { buildEnvChecklist, configUsesDonations, envItemId, envItemLabel, type ChecklistConfig, type EnvVarItem } from '../utils/envChecklist'

export interface ChecklistItem { id: string; label: string }
export interface Phase { id: string; label: string; items: ChecklistItem[] }

const BASE_PHASES: Phase[] = [
  {
    id: 'p1',
    label: 'Local Setup & Testing',
    items: [
      { id: 'p1-1',  label: 'Run `pnpm install` in website project' },
      { id: 'p1-2',  label: 'Run `pnpm install` in Sanity studio project' },
      { id: 'p1-3',  label: 'Run `pnpm install` in dashboard project' },
      { id: 'p1-4',  label: 'Website runs locally (`pnpm dev`) — all pages load' },
      { id: 'p1-5',  label: 'Sanity studio runs locally (`pnpm dev`) — schemas load correctly' },
      { id: 'p1-6',  label: 'Verify Sanity project ID is set in studio `.env` (must match your Sanity project)' },
      { id: 'p1-7',  label: 'Run seed script on the new, empty dataset from the studio directory: `pnpm exec sanity exec seed.ts --with-user-token` (it refuses a dataset with content)' },
      { id: 'p1-8',  label: 'Dashboard runs locally (`pnpm dev`, or `netlify dev` to test functions) — all widgets render' },
      { id: 'p1-9',  label: 'All page routes verified in local website' },
      { id: 'p1-10', label: 'Header and footer display correctly' },
      { id: 'p1-11', label: 'Content blocks render correctly on each page' },
      { id: 'p1-12', label: 'Mobile responsiveness tested (Firefox Developer Edition)' },
      { id: 'p1-13', label: 'Sanity content appears in local website' },
      { id: 'p1-14', label: 'Auth0 flow tested locally (if enabled)' },
      { id: 'p1-15', label: 'Auth0: verify VITE_AUTH0_DOMAIN + CLIENT_ID match SPA app (if gated pages)' },
      { id: 'p1-16', label: 'Auth0: log in with test account — non-member redirected to /unauthorized (if gated pages)' },
      { id: 'p1-17', label: 'Auth0: assign role to test account — gated pages now accessible (if gated pages)' },
      { id: 'p1-18', label: '`pnpm build` succeeds — no type errors' },
      { id: 'p1-19', label: 'Lighthouse score checked — no critical issues' },
      { id: 'p1-20', label: 'Billing page loads — subscription card and portal button render' },
    ]
  },
  {
    id: 'p2',
    label: 'GitHub Setup',
    items: [
      { id: 'p2-1', label: 'GitHub repo created: [client-slug]-website' },
      { id: 'p2-2', label: 'GitHub repo created: [client-slug]-studio' },
      { id: 'p2-3', label: 'GitHub repo created: [client-slug]-dashboard' },
      { id: 'p2-4', label: 'All three repos pushed to GitHub (main branch)' },
      { id: 'p2-5', label: '`.env.example` added to each repo (keys only, no values)' },
      { id: 'p2-6', label: '`README.md` added to each repo with setup instructions' },
      { id: 'p2-7', label: 'Website and studio repos may live in the client\'s GitHub org; the dashboard repo stays in the agency org (it\'s the agency\'s tool, not transferred)' },
      { id: 'p2-8', label: 'Git push identity: a per-client `includeIf "gitdir:<client folder>/"` credential file, so pushes use the right account without signing in and out' },
    ]
  },
  {
    id: 'p3',
    label: 'Staging Environment',
    items: [
      { id: 'p3-1', label: 'Netlify site created for website — connected to GitHub repo' },
      { id: 'p3-2', label: 'Netlify site created for dashboard — connected to GitHub repo' },
      { id: 'p3-16', label: 'Each Netlify site linked to the right repo (a studio site linked to the dashboard repo served the dashboard at RMWS)' },
      { id: 'p3-17', label: 'Visitor access protection (password) on for all three sites until launch' },
      { id: 'p3-18', label: 'Pipeline client record: Netlify account/login per site, staging URLs, Sanity project ID, Auth0 tenant. No passwords or keys in notes' },
      { id: 'p3-5', label: 'Website staging deploy succeeds — no build errors' },
      { id: 'p3-6', label: 'Dashboard staging deploy succeeds — no build errors' },
      { id: 'p3-7', label: 'Sanity studio deployed (`pnpm deploy`)' },
      { id: 'p3-8', label: 'Sanity CORS: `pnpm cors` in the studio project, then `pnpm cors https://<site>.netlify.app` plus each staging URL (without them every page change after the first fails)' },
      { id: 'p3-9', label: 'Create build hook in Netlify: Site Settings → Build & Deploy → Build Hooks → Add build hook → Copy URL → paste into Client Dashboard → Managed Services → Netlify → Build Hook URL' },
      { id: 'p3-10', label: 'Smoke test: all three staging URLs load correctly' },
      { id: 'p3-12', label: 'Auth0: add staging callback/logout/web origins to Auth0 SPA app (if gated pages)' },
      { id: 'p3-13', label: 'Auth0: create role (e.g. "Resident") and install Post-Login Action for roles claim (if gated pages)' },
      { id: 'p3-19', label: 'Auth0: dashboard users created with their exact email addresses, and verified' },
    ]
  },
  {
    id: 'p4',
    label: 'Production Launch',
    items: [
      { id: 'p4-1',  label: 'Domain confirmed/purchased: [clientdomain.com]' },
      { id: 'p4-2',  label: 'Custom domain `[clientdomain.com]` added to Netlify website site' },
      { id: 'p4-3',  label: 'Custom domain `dashboard.[clientdomain.com]` added to Netlify' },
      { id: 'p4-4',  label: 'Sanity studio deployed at `studio.[clientdomain.com]`' },
      { id: 'p4-5',  label: 'SSL certificates active for all three production domains' },
      { id: 'p4-6',  label: 'VITE_SITE_URL updated to `https://[clientdomain.com]` in Netlify env vars' },
      { id: 'p4-7',  label: 'Sanity CORS: production domain, www and studio subdomain listed (`pnpm cors` adds any missing); click through several pages on the live site with the console open' },
      { id: 'p4-8',  label: 'Production website deployed — site live at `[clientdomain.com]`' },
      { id: 'p4-9',  label: 'Production dashboard deployed — live at `dashboard.[clientdomain.com]`' },
      { id: 'p4-10', label: 'All production page routes tested' },
      { id: 'p4-11', label: 'Sanity studio accessible at `studio.[clientdomain.com]`' },
      { id: 'p4-12', label: 'Simple Analytics connected and verified — Google Analytics added only if client requested' },
      { id: 'p4-13', label: 'Contact forms and interactive features tested in production' },
      { id: 'p4-14', label: 'Client access credentials and all links delivered' },
      { id: 'p4-15', label: 'Stripe Customer Portal settings reviewed (Settings → Customer Portal in Stripe Dashboard)' },
      { id: 'p4-16', label: 'Billing page tested — portal redirect works, subscription + payment data displays correctly' },
      { id: 'p4-17', label: 'Auth0: add production callback/logout/web origins to Auth0 SPA app (if gated pages)' },
      { id: 'p4-18', label: 'Auth0: seed initial members — assign role to authorized users (if gated pages)' },
      { id: 'p4-19', label: 'Auth0: test login flow on production domain — gated pages accessible to members only (if gated pages)' },
      { id: 'p4-20', label: 'Reports: first speed baseline — `pnpm lighthouse:check --write` in the dashboard project' },
      { id: 'p4-21', label: 'Reports: backfill history — `pnpm reports:generate --last 12 --write`, leaving out a partial first month' },
      { id: 'p4-22', label: 'Reports: `lighthouse-check` and `monthly-report` scheduled functions listed on the production deploy (they never run on staging)' },
      { id: 'p4-23', label: 'Other domains added as Netlify domain aliases; each one 301s to `[clientdomain.com]` (rules are in netlify.toml)' },
      { id: 'p4-24', label: 'SSL checked on any custom subdomain (e.g. a Simple Analytics `sa.` CNAME)' },
      { id: 'p4-25', label: 'Auth0: `https://dashboard.[clientdomain.com]` in the dashboard app\'s callback, logout and web-origin URLs' },
      { id: 'p4-26', label: 'PageSpeed on phone: first paint succeeds, layout shift under 0.1' },
      { id: 'p4-27', label: 'One real contact form message sent: emailed and in the dashboard\'s Submissions inbox. One real support request sent from the dashboard' },
      { id: 'p4-28', label: 'Visitor access protection removed from all three sites' },
      { id: 'p4-29', label: 'Transition in the Pipeline: maintenance start date, rate and dashboard link checked before sending' },
      { id: 'p4-30', label: 'No Content-Security-Policy errors in the browser console on every page of the site and dashboard (a blocked host is added in netlify.toml)' },
      { id: 'p4-31', label: 'Uptime monitor (keyword) on `https://[clientdomain.com]/api/send-message` looking for `"ready":true`' },
      { id: 'p4-32', label: 'Sentry (if used): VITE_SENTRY_DSN set on the site and dashboard; a test error shows up with a readable stack trace' },
    ]
  }
]

// Growth sites are prerendered; Studio "Publish site" batches edits into one build
const GROWTH_PUBLISH_ITEMS: ChecklistItem[] = [
  { id: 'p3-growth-publish-1', label: 'Netlify build hook "Studio publish" on the production branch (and one on staging if used); URLs in the website env' },
  { id: 'p3-growth-publish-2', label: 'Sanity webhook: URL `https://[clientdomain.com]/.netlify/functions/trigger-deploy`, trigger on Create, filter `_type == "sitePublish"`, projection `{_id, target}`, secret = DEPLOY_WEBHOOK_SECRET' },
  { id: 'p3-growth-publish-3', label: 'No other build-on-publish webhook or Netlify–Sanity integration left on (one build per Publish click)' },
  { id: 'p3-growth-publish-4', label: 'Netlify plan build credits raised for this client (1,500–3,000; part of Growth maintenance)' },
  { id: 'p3-growth-publish-5', label: 'Built HTML checked: view-source on a page shows its content; an unknown URL returns a real 404' },
]
const GROWTH_LAUNCH_ITEMS: ChecklistItem[] = [
  { id: 'p4-growth-publish-1', label: 'Studio → Publish site on production: status reaches "Building" and the change shows on the live site' },
]

// Donation block on any page: Stripe on the client's own account
const DONATION_STAGING_ITEMS: ChecklistItem[] = [
  { id: 'p3-donation-1', label: "Client's own Stripe account (their legal name and bank account, never ours); restricted key and webhook set (env checklist)" },
  { id: 'p3-donation-2', label: 'Stripe customer portal turned on, its login link in STRIPE_PORTAL_LOGIN_URL (monthly donors cancel there)' },
  { id: 'p3-donation-3', label: 'Test mode: a one-time and a monthly gift go through; receipt arrives (EIN line correct), client is emailed, gift shows in the dashboard inbox' },
]
const DONATION_LAUNCH_ITEMS: ChecklistItem[] = [
  { id: 'p4-donation-1', label: 'Live Stripe keys and live webhook secret in place of the test ones; a real $5 gift receipted, then refunded' },
]

// Replacing an existing site (RMWS 3.4): migrate on staging, keep its addresses working
const MIGRATION_STAGING_ITEMS: ChecklistItem[] = [
  { id: 'p3-migrate-1', label: 'Old site inventoried: every page address (crawl, its sitemap, Search Console → Pages) and content that was hardcoded in its markup (buttons, taglines, card text, social and compliance links)' },
  { id: 'p3-migrate-2', label: 'Content migrated into the staging dataset only (migration scripts refuse production); run twice to confirm a rerun changes nothing' },
  { id: 'p3-migrate-3', label: 'Images without alt text from the old site listed and given alt text (or marked decorative on purpose)' },
  { id: 'p3-migrate-4', label: 'Every changed address has a redirect in the Sitemap step; each old address checked on staging lands on the right page (301)' },
]
const MIGRATION_LAUNCH_ITEMS: ChecklistItem[] = [
  { id: 'p4-migrate-1', label: 'Staging dataset reviewed, then exported and imported to production (not re-run against production)' },
  { id: 'p4-migrate-2', label: 'After the domain moves: old addresses spot-checked on the live domain, sitemap resubmitted in Search Console, its Pages report watched for 404s for two weeks' },
]

// The dashboard's Billing page (left out for a side project without a Stripe customer)
const BILLING_ITEM_IDS = new Set(['p1-20', 'p4-15', 'p4-16'])
// Analytics and monthly reports: paid for by ongoing maintenance, not on a Day Rate (basic) dashboard
const REPORT_ITEM_IDS = new Set(['p4-12', 'p4-20', 'p4-21', 'p4-22'])
// Day Rate has no Submissions inbox, so its launch test checks email and Support only
const BASIC_FORM_TEST: ChecklistItem = {
  id: 'p4-27-basic',
  label: 'One real contact form message sent and emailed. One real support request sent from the dashboard',
}
// Handing a site over to a client: nothing to hand over on a side project
const CLIENT_HANDOFF_ITEM_IDS = new Set(['p2-7', 'p4-14', 'p4-29'])

export interface DeployPhaseOptions {
  envItems: EnvVarItem[]
  isGrowth: boolean
  hasMigration: boolean
  usesDonations: boolean
  billing: boolean
  sideProject: boolean
  /** Day Rate dashboard (profile 'basic') */
  basicDashboard: boolean
}

export function buildDeployPhases(opts: DeployPhaseOptions): Phase[] {
  const phases = BASE_PHASES.map(p => ({
    ...p,
    items: p.items
      .filter(item =>
        (opts.billing || !BILLING_ITEM_IDS.has(item.id)) &&
        (!opts.sideProject || !CLIENT_HANDOFF_ITEM_IDS.has(item.id)) &&
        (!opts.basicDashboard || !REPORT_ITEM_IDS.has(item.id)))
      .map(item => (opts.basicDashboard && item.id === 'p4-27' ? BASIC_FORM_TEST : item))
  }))
  const envPhase: Phase = {
    id: 'p-env',
    label: 'Environment Variables',
    items: [
      { id: 'p-env-account', label: 'Working in the right Netlify account and site for each variable (client sites live under the client\'s login)' },
      ...opts.envItems.map(item => ({ id: envItemId(item), label: envItemLabel(item) })),
      { id: 'p-env-redeploy', label: 'Each site redeployed after its variables were set (functions only see env changes after a new deploy)' },
    ]
  }
  const githubIndex = phases.findIndex(p => p.id === 'p2')
  phases.splice(githubIndex + 1, 0, envPhase)
  if (opts.isGrowth) {
    phases.find(p => p.id === 'p3')?.items.push(...GROWTH_PUBLISH_ITEMS)
    phases.find(p => p.id === 'p4')?.items.push(...GROWTH_LAUNCH_ITEMS)
  }
  if (opts.hasMigration) {
    phases.find(p => p.id === 'p3')?.items.push(...MIGRATION_STAGING_ITEMS)
    phases.find(p => p.id === 'p4')?.items.push(...MIGRATION_LAUNCH_ITEMS)
  }
  if (opts.usesDonations) {
    phases.find(p => p.id === 'p3')?.items.push(...DONATION_STAGING_ITEMS)
    phases.find(p => p.id === 'p4')?.items.push(...DONATION_LAUNCH_ITEMS)
  }
  return phases
}

type SavedBuildConfig = ChecklistConfig & {
  envChecklist?: { items?: EnvVarItem[] }
  migration?: unknown
}

/** The checklist for a saved project, from its stored build config JSON. */
export function deployPhasesFromBuildConfig(buildConfigJson: string | undefined | null): Phase[] {
  let config: SavedBuildConfig = {}
  try {
    config = JSON.parse(buildConfigJson ?? '{}') ?? {}
  } catch {
    config = {}
  }
  return buildDeployPhases({
    envItems: config.envChecklist?.items ?? buildEnvChecklist(config),
    isGrowth: config.project?.bundle === 'growth',
    hasMigration: !!config.migration,
    usesDonations: configUsesDonations(config),
    billing: config.dashboard?.billing?.enabled !== false,
    sideProject: !!config.project?.projectMode,
    basicDashboard: config.dashboard?.profile === 'basic',
  })
}

/** Checked and total items, counting only ids on this list (older ids may linger in saved progress). */
export function deployProgress(phases: Phase[], checked: Record<string, boolean>): { done: number; total: number } {
  const items = phases.flatMap(p => p.items)
  return { done: items.filter(i => checked[i.id]).length, total: items.length }
}
