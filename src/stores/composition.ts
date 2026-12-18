import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useRegistryStore } from './registry'
import { pageInBundle } from '../utils/bundlePages'
import type {
  ProjectComposition, PageConfig, SchemaRequirement, SchemaField,
  BusinessType, SitemapPage, LegalPageContent, ChecklistItem, ChecklistCategory, BundleType,
  AppScreen, DataEntity, SiteTheme
} from '../types/registry'
import type { DashboardConfig } from '../types/dashboard'
import { DEFAULT_CONTENT_KIT_SECTIONS, SUBMISSION_KIND_PRESETS } from '../types/dashboard'

const STORAGE_KEY = 'build-tools-composition'

export type Auth0WhitelistStrategy = 'role' | 'appMetadata'

export interface EnvConfig {
  sanityProjectId: string
  sanityDataset: string
  siteUrl: string
  auth0Domain: string
  auth0ClientId: string
  // Auth0 gated-page config (only relevant when headerAuthEnabled is true)
  auth0Audience: string
  auth0WhitelistStrategy: Auth0WhitelistStrategy
  auth0RoleName: string               // e.g. 'Resident', 'Member'
  auth0RolesClaim: string             // e.g. 'https://pws.app/roles'
  auth0WhitelistClaim: string         // e.g. 'https://pws.app/whitelisted'
  // ── Growth-tier (only relevant when bundle === 'growth') ────────────────
  resendApiKey: string                // form notification emails
  contactToEmail: string              // staff inbox for contact form submissions
  sanityWriteToken: string            // for sync-coffee-chat and other write functions
  // Turso (event registrations, Growth)
  tursoDatabaseUrl: string
  tursoAuthToken: string
  // AWeber
  aweberClientId: string
  aweberClientSecret: string
  aweberAccountId: string
  aweberListId: string
  // Donation section (any tier): the client's own Stripe account, and the receipt's legal name + EIN
  stripeSecretKey: string
  stripeWebhookSecret: string
  donationOrgName: string
  donationEin: string
  stripePortalLoginUrl: string
  // Nonprofit-only (only relevant when businessType === 'nonprofit')
  youtubeApiKey: string
  coffeeChatPlaylistId: string
}

export interface EnabledLegalPages {
  privacyPolicy: boolean
  termsAndConditions: boolean
  accessibilityStatement: boolean
  cookiePolicy: boolean
}

export interface SiteBuilderData {
  bundle: BundleType | null
  businessType: BusinessType | null
  sitemapPages: SitemapPage[]
  legalContent: Partial<LegalPageContent>
  enabledLegalPages: EnabledLegalPages
  checklist: Partial<Record<ChecklistCategory, ChecklistItem[]>>
  projectMode: boolean
  // App build path
  appScreens: AppScreen[]
  dataModel: DataEntity[]
  isPublic: boolean
  envConfig: EnvConfig
  // Integrations the builder chose to set up later, straight in Netlify ('resend', 'stripe', …)
  integrationsLater: string[]
  // Persisted checklist confirmations (survive navigation)
  checklistConfirmedWebsite: Record<string, boolean>
  checklistConfirmedApp: Record<string, boolean>
  // Dashboard builder configuration
  dashboardConfig: DashboardConfig
  // Replacing an existing site: its address, and old page addresses → new ones (301s)
  migration: MigrationConfig
}

export interface MigrationConfig {
  existingSiteUrl: string
  redirects: { from: string; to: string }[]
}

function createDefaultEnvConfig(): EnvConfig {
  return {
    sanityProjectId: '',
    sanityDataset: 'production',
    siteUrl: '',
    auth0Domain: '',
    auth0ClientId: '',
    auth0Audience: '',
    auth0WhitelistStrategy: 'role',
    auth0RoleName: 'Resident',
    auth0RolesClaim: 'https://pws.app/roles',
    auth0WhitelistClaim: 'https://pws.app/whitelisted',
    resendApiKey: '',
    contactToEmail: '',
    sanityWriteToken: '',
    tursoDatabaseUrl: '',
    tursoAuthToken: '',
    aweberClientId: '',
    aweberClientSecret: '',
    aweberAccountId: '',
    aweberListId: '',
    stripeSecretKey: '',
    stripeWebhookSecret: '',
    donationOrgName: '',
    donationEin: '',
    stripePortalLoginUrl: '',
    youtubeApiKey: '',
    coffeeChatPlaylistId: ''
  }
}

function createDefaultDashboardConfig(): DashboardConfig {
  return {
    profile: 'standard',
    reports: { reviewCadence: null },
    submissionKinds: [{ ...SUBMISSION_KIND_PRESETS[0]! }],
    enabledWidgets: ['links', 'analytics', 'tutorials'],
    simpleAnalyticsId: '',
    simpleAnalyticsScriptDomain: '',
    useGoogleAnalytics: false,
    analyticsId: '',
    analyticsInternalRoutes: [],
    analyticsConversionPage: '/contact',
    contactWebhookUrl: '',
    auth0Domain: '',
    auth0ClientId: '',
    links: [],
    tutorialVideos: [],
    contentEditors: [],
    billing: {
      stripeCustomerId: '',
      showPendingCharges: true,
      showOfflineInvoices: true
    },
    contentKit: {
      enabled: true,
      sections: DEFAULT_CONTENT_KIT_SECTIONS.map(s => ({ ...s })),
      maxPersonalityPicks: 4,
      welcomeMessage: '',
      completionEmailNotify: true
    }
  }
}

function createDefaultSiteBuilder(): SiteBuilderData {
  return {
    bundle: null,
    businessType: null,
    sitemapPages: [],
    legalContent: {},
    enabledLegalPages: {
      privacyPolicy: true,
      termsAndConditions: true,
      accessibilityStatement: true,
      cookiePolicy: false
    },
    checklist: {},
    projectMode: false,
    appScreens: [],
    dataModel: [],
    isPublic: false,
    envConfig: createDefaultEnvConfig(),
    integrationsLater: [],
    checklistConfirmedWebsite: {},
    checklistConfirmedApp: {},
    dashboardConfig: createDefaultDashboardConfig(),
    migration: { existingSiteUrl: '', redirects: [] }
  }
}

function createDefaultComposition(): ProjectComposition {
  return {
    name: '',
    formatId: 'vue3',
    header: null,
    headerAuthEnabled: false,
    siteTheme: 'light',
    footer: null,
    defaultTemplate: null,
    selectedBlocks: [],
    pages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
}

const SITE_BUILDER_KEY = 'build-tools-site-builder'

function loadFromStorage(): ProjectComposition {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      // Saved before the site theme setting: the dark mode switch on = light + dark
      if (!parsed.siteTheme) parsed.siteTheme = parsed.headerDarkModeEnabled ? 'both' : 'light'
      delete parsed.headerDarkModeEnabled
      return { ...createDefaultComposition(), ...parsed }
    }
  } catch {
    // Ignore parse errors
  }
  return createDefaultComposition()
}

function loadSiteBuilderFromStorage(): SiteBuilderData {
  try {
    const stored = localStorage.getItem(SITE_BUILDER_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      const defaults = createDefaultSiteBuilder()
      const sitemapPages = (parsed.sitemapPages ?? []).map((p: SitemapPage) =>
        p.isLegal && !p.blocks?.length ? { ...p, blocks: ['block-text'] } : p
      )
      return {
        ...defaults,
        ...parsed,
        sitemapPages,
        envConfig: { ...defaults.envConfig, ...(parsed.envConfig ?? {}) },
        checklistConfirmedWebsite: { ...(parsed.checklistConfirmedWebsite ?? {}) },
        checklistConfirmedApp: { ...(parsed.checklistConfirmedApp ?? {}) },
        dashboardConfig: { ...createDefaultDashboardConfig(), ...(parsed.dashboardConfig ?? {}) }
      }
    }
  } catch {
    // Ignore parse errors
  }
  return createDefaultSiteBuilder()
}

export const useCompositionStore = defineStore('composition', () => {
  const composition = ref<ProjectComposition>(loadFromStorage())
  const siteBuilder = ref<SiteBuilderData>(loadSiteBuilderFromStorage())

  // Persist on every change
  function save() {
    composition.value.updatedAt = new Date().toISOString()
    localStorage.setItem(STORAGE_KEY, JSON.stringify(composition.value))
  }

  function saveSiteBuilder() {
    localStorage.setItem(SITE_BUILDER_KEY, JSON.stringify(siteBuilder.value))
  }

  // === Resolved variant objects ===
  const selectedHeaderVariant = computed(() => {
    if (!composition.value.header) return null
    const registry = useRegistryStore()
    return registry.getVariantById(composition.value.header) ?? null
  })

  const selectedFooterVariant = computed(() => {
    if (!composition.value.footer) return null
    const registry = useRegistryStore()
    return registry.getVariantById(composition.value.footer) ?? null
  })

  const selectedTemplate = computed(() => {
    if (!composition.value.defaultTemplate) return null
    const registry = useRegistryStore()
    return registry.getTemplateById(composition.value.defaultTemplate) ?? null
  })

  // === Schema merging ===
  const mergedSchemaRequirements = computed(() => {
    const registry = useRegistryStore()
    const allRequirements: SchemaRequirement[] = []

    // Collect from header
    if (selectedHeaderVariant.value?.schemaRequirements) {
      allRequirements.push(...selectedHeaderVariant.value.schemaRequirements)
    }

    // Collect from footer
    if (selectedFooterVariant.value?.schemaRequirements) {
      allRequirements.push(...selectedFooterVariant.value.schemaRequirements)
    }

    // Collect from default template
    if (selectedTemplate.value?.schemaRequirements) {
      allRequirements.push(...selectedTemplate.value.schemaRequirements)
    }

    // Collect from selected blocks (project-level block pool)
    for (const blockId of composition.value.selectedBlocks) {
      const block = registry.getBlockById(blockId)
      if (block?.schemaRequirements) {
        allRequirements.push(...block.schemaRequirements)
      }
    }

    // Collect from page-assigned blocks (content slot + all named slots)
    for (const page of siteBuilder.value.sitemapPages) {
      const allPageBlockIds = [
        ...(page.blocks ?? []),
        ...Object.values(page.slotBlocks ?? {}).flatMap(v => v ?? [])
      ]
      for (const blockId of [...new Set(allPageBlockIds)]) {
        const block = registry.getBlockById(blockId)
        if (block?.schemaRequirements) {
          allRequirements.push(...block.schemaRequirements)
        }
      }
    }

    // Merge by documentType, deduplicate fields by name
    const merged = new Map<string, SchemaRequirement>()
    for (const req of allRequirements) {
      const existing = merged.get(req.documentType)
      if (existing) {
        // Merge fields, deduplicate by name
        for (const field of req.fields) {
          if (!existing.fields.some((f: SchemaField) => f.name === field.name)) {
            existing.fields.push(field)
          }
        }
        // Merge defaultValues
        if (req.defaultValues) {
          existing.defaultValues = { ...(existing.defaultValues ?? {}), ...req.defaultValues }
        }
      } else {
        merged.set(req.documentType, {
          documentType: req.documentType,
          title: req.title,
          fields: [...req.fields],
          ...(req.defaultValues ? { defaultValues: { ...req.defaultValues } } : {})
        })
      }
    }

    return Array.from(merged.values())
  })

  const isComplete = computed(() => {
    return !!(
      composition.value.header &&
      composition.value.footer &&
      siteBuilder.value.sitemapPages.length > 0
    )
  })

  // === Actions ===
  function setProjectName(name: string) {
    composition.value.name = name
    save()
  }

  function setHeader(id: string | null) {
    composition.value.header = id
    save()
  }

  function setHeaderAuthEnabled(value: boolean) {
    composition.value.headerAuthEnabled = value
    save()
  }

  function setSiteTheme(value: SiteTheme) {
    composition.value.siteTheme = value
    save()
  }

  function setFooter(id: string | null) {
    composition.value.footer = id
    save()
  }

  function setDefaultTemplate(id: string | null) {
    composition.value.defaultTemplate = id
    save()
  }

  function toggleBlock(id: string) {
    const idx = composition.value.selectedBlocks.indexOf(id)
    if (idx >= 0) {
      composition.value.selectedBlocks.splice(idx, 1)
    } else {
      composition.value.selectedBlocks.push(id)
    }
    save()
  }

  function isBlockSelected(id: string): boolean {
    return composition.value.selectedBlocks.includes(id)
  }

  function addPage(page: Omit<PageConfig, 'id'>) {
    composition.value.pages.push({
      ...page,
      id: crypto.randomUUID()
    })
    save()
  }

  function removePage(id: string) {
    composition.value.pages = composition.value.pages.filter(p => p.id !== id)
    save()
  }

  function updatePage(id: string, partial: Partial<Omit<PageConfig, 'id'>>) {
    const page = composition.value.pages.find(p => p.id === id)
    if (page) {
      Object.assign(page, partial)
      save()
    }
  }

  function addBlockToPage(pageId: string, blockId: string) {
    const page = composition.value.pages.find(p => p.id === pageId)
    if (page) {
      page.blocks.push(blockId)
      save()
    }
  }

  function removeBlockFromPage(pageId: string, blockIndex: number) {
    const page = composition.value.pages.find(p => p.id === pageId)
    if (page && blockIndex >= 0 && blockIndex < page.blocks.length) {
      page.blocks.splice(blockIndex, 1)
      save()
    }
  }

  function reorderBlocks(pageId: string, fromIndex: number, toIndex: number) {
    const page = composition.value.pages.find(p => p.id === pageId)
    if (page && fromIndex >= 0 && fromIndex < page.blocks.length && toIndex >= 0 && toIndex < page.blocks.length) {
      const removed = page.blocks.splice(fromIndex, 1)
      page.blocks.splice(toIndex, 0, removed[0]!)
      save()
    }
  }

  // === Site Builder Actions ===
  /** The dashboard's Billing page: every client site; a side project only with a Stripe customer */
  const billingEnabled = computed(() =>
    !siteBuilder.value.projectMode || !!siteBuilder.value.dashboardConfig.billing?.stripeCustomerId?.trim())

  function setProjectMode(enabled: boolean) {
    siteBuilder.value.projectMode = enabled
    saveSiteBuilder()
  }

  function setBundle(bundle: BundleType | null) {
    siteBuilder.value.bundle = bundle
    saveSiteBuilder()
  }

  function setBusinessType(type: BusinessType | null) {
    siteBuilder.value.businessType = type
    saveSiteBuilder()
  }

  /** The pages this bundle builds: Enrich-/Growth-only pages above the bundle stay in the Sitemap only */
  const buildPages = computed(() =>
    siteBuilder.value.sitemapPages.filter((p) => pageInBundle(p, siteBuilder.value.bundle)))

  /** A page uses the Donation block (Stripe donations on the client's own account, any tier). */
  const usesDonations = computed(() =>
    buildPages.value.some((p) =>
      [...(p.blocks ?? []), ...Object.values(p.slotBlocks ?? {}).flatMap((v) => v ?? [])].includes('block-donation')))

  function setSitemapPages(pages: SitemapPage[]) {
    siteBuilder.value.sitemapPages = pages
    saveSiteBuilder()
  }

  function updateSitemapPage(id: string, partial: Partial<SitemapPage>) {
    const page = siteBuilder.value.sitemapPages.find(p => p.id === id)
    if (page) {
      Object.assign(page, partial)
      saveSiteBuilder()
    }
  }

  function addSitemapPage(page: SitemapPage) {
    siteBuilder.value.sitemapPages.push(page)
    saveSiteBuilder()
  }

  function removeSitemapPage(id: string) {
    siteBuilder.value.sitemapPages = siteBuilder.value.sitemapPages.filter(p => p.id !== id)
    saveSiteBuilder()
  }

  function setLegalContent(partial: Partial<LegalPageContent>) {
    siteBuilder.value.legalContent = { ...siteBuilder.value.legalContent, ...partial }
    saveSiteBuilder()
  }

  function setEnabledLegalPages(partial: Partial<EnabledLegalPages>) {
    siteBuilder.value.enabledLegalPages = { ...siteBuilder.value.enabledLegalPages, ...partial }
    saveSiteBuilder()
  }

  function setChecklist(category: ChecklistCategory, items: ChecklistItem[]) {
    siteBuilder.value.checklist[category] = items
    saveSiteBuilder()
  }

  function updateChecklistItem(category: ChecklistCategory, itemId: string, partial: Partial<ChecklistItem>) {
    const items = siteBuilder.value.checklist[category]
    if (items) {
      const item = items.find(i => i.id === itemId)
      if (item) {
        Object.assign(item, partial)
        saveSiteBuilder()
      }
    }
  }

  // === App Build Actions ===
  function setAppScreens(screens: AppScreen[]) {
    siteBuilder.value.appScreens = screens
    saveSiteBuilder()
  }

  function updateAppScreen(id: string, partial: Partial<AppScreen>) {
    const screen = siteBuilder.value.appScreens.find(s => s.id === id)
    if (screen) {
      Object.assign(screen, partial)
      saveSiteBuilder()
    }
  }

  function setDataModel(entities: DataEntity[]) {
    siteBuilder.value.dataModel = entities
    saveSiteBuilder()
  }

  function setIsPublic(value: boolean) {
    siteBuilder.value.isPublic = value
    saveSiteBuilder()
  }

  function setMigration(partial: Partial<MigrationConfig>) {
    siteBuilder.value.migration = { ...siteBuilder.value.migration, ...partial }
    saveSiteBuilder()
  }

  function setEnvConfig(partial: Partial<EnvConfig>) {
    siteBuilder.value.envConfig = { ...createDefaultEnvConfig(), ...siteBuilder.value.envConfig, ...partial }
    saveSiteBuilder()
  }

  function setIntegrationLater(id: string, later: boolean) {
    const rest = (siteBuilder.value.integrationsLater ?? []).filter(x => x !== id)
    siteBuilder.value.integrationsLater = later ? [...rest, id] : rest
    saveSiteBuilder()
  }

  function setDashboardConfig(partial: Partial<DashboardConfig>) {
    siteBuilder.value.dashboardConfig = {
      ...createDefaultDashboardConfig(),
      ...siteBuilder.value.dashboardConfig,
      ...partial
    }
    saveSiteBuilder()
  }

  // === Extend / Re-open: restore full state from a parsed build config ===
  // Returns the IDs of restored pages (used as the extend mode snapshot).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function loadFromBuildConfig(config: any): string[] {
    // --- Composition (header/footer/template) ---
    composition.value.header          = config.site?.header?.id ?? null
    composition.value.footer          = config.site?.footer?.id ?? null
    composition.value.defaultTemplate = config.site?.defaultTemplate?.id ?? null
    composition.value.headerAuthEnabled     = config.site?.header?.authEnabled ?? false
    composition.value.siteTheme = ['light', 'both', 'dark'].includes(config.site?.theme)
      ? config.site.theme
      : (config.site?.darkModeEnabled ?? config.site?.header?.darkModeEnabled) ? 'both' : 'light'
    composition.value.name = config.project?.name ?? config.client?.name ?? ''
    save()

    // --- SitemapPages: convert slots back to blocks / slotBlocks arrays ---
    const pages: SitemapPage[] = (config.site?.pages ?? []).map((p: any) => {
      const slotBlocks: Record<string, string[]> = {}
      for (const [slot, arr] of Object.entries(p.slots ?? {})) {
        if (slot !== 'content') {
          slotBlocks[slot] = (arr as any[]).map((b: any) => b.id)
        }
      }
      return {
        id:           p.id,
        name:         p.name,
        slug:         p.slug,
        nav:          p.nav ?? 'none',
        isCore:       p.isCore ?? false,
        isLegal:      p.isLegal ?? false,
        isEnrichOnly: p.isEnrichOnly ?? false,
        notes:        p.notes ?? undefined,
        metaDescription: p.metaDescription ?? undefined,
        template:     p.template?.id ?? undefined,
        blocks:       ((p.slots?.content ?? []) as any[]).map((b: any) => b.id),
        slotBlocks:   Object.keys(slotBlocks).length ? slotBlocks : undefined
      } as SitemapPage
    })

    // --- Other siteBuilder fields ---
    siteBuilder.value.bundle        = config.project?.bundle ?? null
    siteBuilder.value.businessType  = config.project?.businessType ?? null
    siteBuilder.value.isPublic      = config.project?.isPublic ?? false
    siteBuilder.value.projectMode   = config.project?.projectMode ?? false
    // Submenu parents arrive as addresses; back to page ids
    const rawPages: any[] = config.site?.pages ?? []
    for (const page of pages) {
      const parentSlug = rawPages.find((p: any) => p.id === page.id)?.navParent
      const parent = parentSlug ? pages.find(p => p.slug === parentSlug) : undefined
      if (parent) page.navParent = parent.id
    }
    siteBuilder.value.sitemapPages  = pages

    siteBuilder.value.dashboardConfig = {
      ...createDefaultDashboardConfig(),
      ...(config.dashboard ?? {})
    }

    siteBuilder.value.migration = {
      existingSiteUrl: config.migration?.existingSiteUrl ?? '',
      redirects: Array.isArray(config.migration?.redirects) ? config.migration.redirects : []
    }

    const env = config.env ?? {}
    const auth = config.auth ?? {}
    siteBuilder.value.envConfig = {
      sanityProjectId:        env['VITE_SANITY_PROJECT_ID'] ?? '',
      sanityDataset:          env['VITE_SANITY_DATASET']    ?? 'production',
      siteUrl:                env['VITE_SITE_URL']           ?? '',
      auth0Domain:            env['VITE_AUTH0_DOMAIN']       ?? '',
      auth0ClientId:          env['VITE_AUTH0_CLIENT_ID']    ?? '',
      auth0Audience:          auth.audience          ?? '',
      auth0WhitelistStrategy: auth.strategy          ?? 'role',
      auth0RoleName:          auth.roleName          ?? 'Resident',
      auth0RolesClaim:        auth.rolesClaim        ?? 'https://pws.app/roles',
      auth0WhitelistClaim:    auth.whitelistClaim    ?? 'https://pws.app/whitelisted',
      resendApiKey:           env['RESEND_API_KEY']         ?? '',
      contactToEmail:         env['CONTACT_TO_EMAIL']       ?? '',
      sanityWriteToken:       env['SANITY_WRITE_TOKEN']     ?? '',
      tursoDatabaseUrl:       env['TURSO_DATABASE_URL']     ?? '',
      tursoAuthToken:         env['TURSO_AUTH_TOKEN']       ?? '',
      aweberClientId:         env['AWEBER_CLIENT_ID']       ?? '',
      aweberClientSecret:     env['AWEBER_CLIENT_SECRET']   ?? '',
      aweberAccountId:        env['AWEBER_ACCOUNT_ID']      ?? '',
      aweberListId:           env['AWEBER_LIST_ID']         ?? '',
      stripeSecretKey:        env['STRIPE_SECRET_KEY']      ?? '',
      stripeWebhookSecret:    env['STRIPE_WEBHOOK_SECRET']  ?? '',
      donationOrgName:        env['DONATION_ORG_NAME']      ?? '',
      donationEin:            env['DONATION_EIN']           ?? '',
      stripePortalLoginUrl:   env['STRIPE_PORTAL_LOGIN_URL'] ?? '',
      youtubeApiKey:          env['YOUTUBE_API_KEY']        ?? '',
      coffeeChatPlaylistId:   env['COFFEE_CHAT_PLAYLIST_ID'] ?? ''
    }

    if (config.legal) {
      siteBuilder.value.legalContent = {
        privacyPolicy:          config.legal.privacyPolicy          ?? '',
        termsAndConditions:     config.legal.termsAndConditions ?? config.legal.termsConditions ?? '',
        accessibilityStatement: config.legal.accessibilityStatement ?? '',
        cookiePolicy:           config.legal.cookiePolicy           ?? ''
      }
    }

    saveSiteBuilder()
    return pages.map(p => p.id)
  }

  function toggleChecklistConfirmed(mode: 'website' | 'app', key: string) {
    const target = mode === 'website'
      ? siteBuilder.value.checklistConfirmedWebsite
      : siteBuilder.value.checklistConfirmedApp
    target[key] = !target[key]
    saveSiteBuilder()
  }

  function reset() {
    composition.value = createDefaultComposition()
    siteBuilder.value = createDefaultSiteBuilder()
    save()
    saveSiteBuilder()
  }

  return {
    composition,
    siteBuilder,
    selectedHeaderVariant,
    selectedFooterVariant,
    selectedTemplate,
    mergedSchemaRequirements,
    isComplete,
    buildPages,
    usesDonations,
    billingEnabled,
    setMigration,
    setProjectName,
    setHeader,
    setHeaderAuthEnabled,
    setSiteTheme,
    setFooter,
    setDefaultTemplate,
    toggleBlock,
    isBlockSelected,
    addPage,
    removePage,
    updatePage,
    addBlockToPage,
    removeBlockFromPage,
    reorderBlocks,
    setProjectMode,
    setBundle,
    setBusinessType,
    setSitemapPages,
    updateSitemapPage,
    addSitemapPage,
    removeSitemapPage,
    setLegalContent,
    setEnabledLegalPages,
    setChecklist,
    updateChecklistItem,
    setAppScreens,
    updateAppScreen,
    setDataModel,
    setIsPublic,
    setEnvConfig,
    setIntegrationLater,
    setDashboardConfig,
    loadFromBuildConfig,
    toggleChecklistConfirmed,
    reset
  }
})
