<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, Check, FlaskConical } from 'lucide-vue-next'
import { useCompositionStore } from '../stores/composition'
import { useWorkflowStore } from '../stores/workflow'
import type { BundleType } from '../types/registry'

const router = useRouter()
const composition = useCompositionStore()
const workflow = useWorkflowStore()

// A side project is built under the client chosen in Client Setup (its owner), with that
// step's name, domain and brand kit; it only changes what the later steps require
const sideProject = ref(composition.siteBuilder.projectMode)

function toggleSideProject() {
  sideProject.value = !sideProject.value
  composition.setProjectMode(sideProject.value)
}

function selectBundle(bundle: BundleType) {
  composition.setProjectMode(sideProject.value)
  composition.setBundle(bundle)
  router.push('/site/type')
}

const selectStarter    = () => selectBundle('starter')
const selectFoundation = () => selectBundle('foundation')
const selectEnrich     = () => selectBundle('enrich')
const selectGrowth     = () => selectBundle('growth')
</script>

<template>
  <div class="p-6 lg:p-8 max-w-3xl">
    <!-- Back -->
    <button
      @click="router.push('/site')"
      class="flex items-center gap-1.5 text-sm mb-6 transition-colors"
      :style="{ color: 'var(--theme-text-secondary)' }"
    >
      <ArrowLeft class="w-4 h-4" />
      Back to Site Builder
    </button>

    <div class="mb-8">
      <p class="text-xs font-semibold uppercase tracking-widest mb-1" :style="{ color: 'var(--theme-primary)' }">Step 2a</p>
      <h1 class="text-2xl font-bold" :style="{ color: 'var(--theme-text-primary)' }">Select Bundle</h1>
      <p class="mt-1" :style="{ color: 'var(--theme-text-secondary)' }">
        Choose the service tier for this project.
      </p>
    </div>

    <!-- Side project (Project Mode) -->
    <button
      type="button"
      role="switch"
      :aria-checked="sideProject"
      @click="toggleSideProject"
      class="w-full p-4 rounded-xl border-2 mb-6 flex items-start gap-3 text-left transition-colors"
      :style="sideProject
        ? { borderColor: 'var(--theme-warning)', backgroundColor: 'var(--theme-warning-light)' }
        : { borderColor: 'var(--theme-border)', backgroundColor: 'var(--theme-bg-card)' }"
    >
      <FlaskConical class="w-5 h-5 shrink-0 mt-0.5" :style="{ color: sideProject ? 'var(--theme-warning)' : 'var(--theme-text-muted)' }" />
      <span class="flex-1">
        <span class="block font-semibold" :style="{ color: 'var(--theme-text-primary)' }">Side project (Project Mode)</span>
        <span class="block text-sm mt-0.5" :style="{ color: 'var(--theme-text-secondary)' }">
          One of your own projects, built under
          <strong :style="{ color: 'var(--theme-text-primary)' }">{{ workflow.clientInfo?.name ?? 'the client from Client Setup' }}</strong>
          with that step's name, domain and brand kit. A Stripe customer and the Content Kit become optional,
          and client hand-off steps are skipped. Then choose a tier below.
        </span>
      </span>
      <span
        class="w-10 h-6 rounded-full shrink-0 mt-0.5 p-0.5 transition-colors"
        :style="{ backgroundColor: sideProject ? 'var(--theme-warning)' : 'var(--theme-bg-tertiary)' }"
      >
        <span
          class="block w-5 h-5 rounded-full bg-white shadow transition-transform"
          :class="sideProject ? 'translate-x-4' : ''"
        />
      </span>
    </button>

    <div class="space-y-4 mb-8">
      <!-- Foundation -->
      <div
        class="p-5 rounded-xl border-2 cursor-pointer transition-all hover:shadow-sm"
        :style="{ borderColor: 'var(--theme-primary)', backgroundColor: 'var(--theme-primary-light)' }"
        @click="selectFoundation"
      >
        <div class="flex items-start justify-between">
          <div class="flex-1">
            <div class="flex items-center gap-2 mb-1">
              <span class="font-bold text-lg" :style="{ color: 'var(--theme-text-primary)' }">Foundation</span>
              <span
                class="text-xs font-semibold px-2 py-0.5 rounded-full"
                :style="{ backgroundColor: 'var(--theme-primary)', color: 'var(--theme-text-inverse)' }"
              >Active</span>
            </div>
            <p class="text-sm" :style="{ color: 'var(--theme-text-secondary)' }">
              The core web presence package. Sitemap, legal pages, SEO baseline, schema markup, and build checklist.
            </p>
            <ul class="mt-3 space-y-1">
              <li
                v-for="item in [
                  'Structured sitemap with business-type defaults',
                  'Privacy Policy, Terms & Conditions, Accessibility Statement',
                  'Schema.org JSON-LD block',
                  'Page meta tags per page',
                  'Google Business Profile walkthrough'
                ]"
                :key="item"
                class="flex items-center gap-2 text-sm"
                :style="{ color: 'var(--theme-text-secondary)' }"
              >
                <Check class="w-3.5 h-3.5 shrink-0" :style="{ color: 'var(--theme-primary)' }" />
                {{ item }}
              </li>
            </ul>
          </div>
          <div
            class="w-6 h-6 rounded-full flex items-center justify-center shrink-0 ml-4"
            :style="{ backgroundColor: 'var(--theme-primary)', color: 'var(--theme-text-inverse)' }"
          >
            <Check class="w-4 h-4" />
          </div>
        </div>
      </div>

      <!-- Starter -->
      <div
        class="p-5 rounded-xl border-2 cursor-pointer transition-all hover:shadow-sm"
        :style="{ borderColor: 'var(--theme-border)', backgroundColor: 'var(--theme-bg-card)' }"
        @click="selectStarter"
      >
        <div class="flex items-start justify-between">
          <div class="flex-1">
            <div class="flex items-center gap-2 mb-1">
              <span class="font-bold text-lg" :style="{ color: 'var(--theme-text-primary)' }">Starter</span>
              <span
                class="text-xs font-semibold px-2 py-0.5 rounded-full"
                :style="{ backgroundColor: 'var(--theme-bg-tertiary)', color: 'var(--theme-text-secondary)' }"
              >12-month bridge</span>
            </div>
            <p class="text-sm" :style="{ color: 'var(--theme-text-secondary)' }">
              Minimal launch package for mission-fit clients under $2k. Contract commits the client to upgrading to Foundation or higher within 12 months.
            </p>
            <ul class="mt-3 space-y-1">
              <li
                v-for="item in [
                  '3 content pages: Home + 2 inner pages (legal pages not counted)',
                  'Privacy Policy, Terms & Conditions, Accessibility Statement',
                  'Schema.org JSON-LD block and page meta tags',
                  'Same dashboard as Foundation, with annual reports'
                ]"
                :key="item"
                class="flex items-center gap-2 text-sm"
                :style="{ color: 'var(--theme-text-secondary)' }"
              >
                <Check class="w-3.5 h-3.5 shrink-0" :style="{ color: 'var(--theme-text-muted)' }" />
                {{ item }}
              </li>
            </ul>
          </div>
          <ArrowRight class="w-5 h-5 shrink-0 ml-4 mt-1" :style="{ color: 'var(--theme-text-muted)' }" />
        </div>
      </div>

      <!-- Enrich -->
      <div
        class="p-5 rounded-xl border-2 cursor-pointer transition-all hover:shadow-sm"
        :style="{ borderColor: 'var(--theme-secondary)', backgroundColor: 'var(--theme-bg-card)' }"
        @click="selectEnrich"
      >
        <div class="flex items-start justify-between">
          <div class="flex-1">
            <div class="flex items-center gap-2 mb-1">
              <span class="font-bold text-lg" :style="{ color: 'var(--theme-text-primary)' }">Enrich</span>
              <span
                class="text-xs font-semibold px-2 py-0.5 rounded-full"
                :style="{ backgroundColor: 'var(--theme-secondary)', color: 'var(--theme-text-inverse)' }"
              >Active</span>
            </div>
            <p class="text-sm" :style="{ color: 'var(--theme-text-secondary)' }">
              Foundation plus dynamic content — staff/board pages, testimonies, events, blog architecture, and a client-facing dashboard.
            </p>
            <ul class="mt-3 space-y-1">
              <li
                v-for="item in [
                  'Everything in Foundation',
                  'Staff, testimonies, and events pages',
                  'Volunteer + referral form scaffolds',
                  'Client dashboard with content editors'
                ]"
                :key="item"
                class="flex items-center gap-2 text-sm"
                :style="{ color: 'var(--theme-text-secondary)' }"
              >
                <Check class="w-3.5 h-3.5 shrink-0" :style="{ color: 'var(--theme-secondary)' }" />
                {{ item }}
              </li>
            </ul>
          </div>
          <ArrowRight class="w-5 h-5 shrink-0 ml-4 mt-1" :style="{ color: 'var(--theme-secondary)' }" />
        </div>
      </div>

      <!-- Growth -->
      <div
        class="p-5 rounded-xl border-2 cursor-pointer transition-all hover:shadow-sm"
        :style="{ borderColor: 'var(--theme-accent, var(--theme-primary))', backgroundColor: 'var(--theme-bg-card)' }"
        @click="selectGrowth"
      >
        <div class="flex items-start justify-between">
          <div class="flex-1">
            <div class="flex items-center gap-2 mb-1">
              <span class="font-bold text-lg" :style="{ color: 'var(--theme-text-primary)' }">Growth</span>
              <span
                class="text-xs font-semibold px-2 py-0.5 rounded-full"
                :style="{ backgroundColor: 'var(--theme-accent, var(--theme-primary))', color: 'var(--theme-text-inverse)' }"
              >Active</span>
            </div>
            <p class="text-sm" :style="{ color: 'var(--theme-text-secondary)' }">
              Full digital presence: prerendered pages with a Studio "Publish site" button, event registration on the client's own Turso DB, newsletter signups added to their AWeber list, and scheduled YouTube sync (nonprofit).
            </p>
            <ul class="mt-3 space-y-1">
              <li
                v-for="item in [
                  'Everything in Enrich',
                  'Event registration with capacity limits (client\'s own Turso DB)',
                  'Newsletter signups added to the client\'s AWeber list',
                  'Nonprofit add-on: Coffee Chat YouTube sync + transparency / 990 reports',
                  'Integrations sub-step in Site Builder for credentials'
                ]"
                :key="item"
                class="flex items-center gap-2 text-sm"
                :style="{ color: 'var(--theme-text-secondary)' }"
              >
                <Check class="w-3.5 h-3.5 shrink-0" :style="{ color: 'var(--theme-accent, var(--theme-primary))' }" />
                {{ item }}
              </li>
            </ul>
          </div>
          <ArrowRight class="w-5 h-5 shrink-0 ml-4 mt-1" :style="{ color: 'var(--theme-accent, var(--theme-primary))' }" />
        </div>
      </div>
    </div>

    <!-- Continue -->
    <div class="flex justify-end">
      <button
        @click="selectFoundation"
        class="flex items-center gap-2 px-6 py-3 rounded-lg font-medium text-sm transition-colors"
        :style="{ backgroundColor: 'var(--theme-primary)', color: 'var(--theme-text-inverse)' }"
      >
        Continue with Foundation
        <ArrowRight class="w-4 h-4" />
      </button>
    </div>
  </div>
</template>
