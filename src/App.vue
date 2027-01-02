<template>
  <div id="page" class="page-root">
    <TopNav
      ref="topNavRef"
      :scrolled="isScrolled"
      :layout="layout"
      :nav-items="navItems"
      :active-section="activeSection"
      :lang="lang"
      @toggle-lang="toggleLang"
      @settings-intent="hudReady = true"
      @settings-visibility="onSettingsVisibility"
      @reset-active="activeSection = ''"
    >
      <template #settings>
        <MiuixHudPanel
          v-if="hudReady"
          :brightness="lighthouseBrightness"
          :default-brightness="defaultBrightness"
          :hour="sceneHour"
          :cycling="isCycling"
          :is-live="isLiveTime"
          :atmosphere="atmosphere"
          :copy="copy.hero.hud"
          @update:brightness="setBrightness"
          @update:hour="onScrubHour"
          @toggle-cycle="toggleCycle"
          @reset-time="resetToCurrentTime"
          @reset-brightness="resetBrightness"
        />
      </template>
    </TopNav>
    <section
      id="top"
      class="hero-stage"
      :class="{ stacked, moving }"
      :style="[viewportStyle, skyStyle, layout]"
      ref="heroStage"
    >
      <LighthouseScene
        :brightness="lighthouseBrightness"
        :atmosphere="atmosphere"
        :hour="sceneHour"
        :pointer-x="pointerX"
        :pointer-y="pointerY"
        :layout-moving="moving"
        :heading="heroName"
        @visibility="onSceneVisibility"
        @settled="revealPage"
      />

      <div class="hero-identity">
        <div class="hero-plane">
          <h1 ref="heroName" class="hero-name">YuKongA</h1>
          <p class="hero-tagline">
            <template v-for="(phrase, index) in copy.hero.tagline" :key="phrase">
              <template v-if="index && lang === 'en'">{{ ' ' }}</template>
              <span>{{ phrase }}</span>
            </template>
          </p>
          <div class="hero-cta-row">
            <a
              href="https://github.com/YuKongA/"
              target="_blank"
              rel="noopener noreferrer"
              class="action-link hero-ext-link"
            >
              <span>{{ copy.hero.ctaGithub }}</span>
            </a>
            <a
              href="https://ifdian.net/a/YuKongA/"
              target="_blank"
              rel="noopener noreferrer"
              class="action-link hero-ext-link"
            >
              <span>{{ copy.hero.ctaSponsor }}</span>
            </a>
          </div>
        </div>
      </div>

      <a
        href="#miuix"
        v-show="layout['--cue'] > 0"
        class="scroll-cue"
        :class="{ 'scroll-cue--hidden': isScrolled }"
        :aria-label="copy.hero.scrollHint"
      >
        <AppIcon :icon="ChevronForward" :size="22" class="scroll-cue-icon" aria-hidden="true" />
      </a>
    </section>

    <!-- Main Content Sections -->
    <main class="main-body">
      <section id="miuix" ref="miuixSection" class="section-block section-deferred">
        <MiuixShowcase
          v-if="showcaseReady"
          :copy="copy.miuix"
          :accent="accentColor"
          @update:accent="setAccentColor"
        />
      </section>
      <section id="projects" class="section-block section-deferred">
        <ProjectsSection v-if="showcaseReady" :copy="copy.projects" />
      </section>
      <section id="contributions" class="section-block section-deferred">
        <ContributionsSection v-if="showcaseReady" :copy="copy.contributions" />
      </section>
    </main>

    <FooterSection :copy="copy.footer" />
  </div>
  <PageScrollbar :label="copy.nav.scrollbar" />
  <PageCursor v-if="desktopCursorReady" :layout-progress="progress" />
</template>

<script setup>
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { ChevronForward } from './data/uiIcons.js'
import { content } from './data/content'
import { useHeroLayout } from './heroLayout.js'
import { viewportStyle } from './heroViewport.js'
import { fetchLiveStats, mergeLiveStats } from './data/githubStats'
import { useDayCycle } from './composables/useDayCycle.js'
import AppIcon from './components/AppIcon.vue'
import TopNav from './components/TopNav.vue'
import LighthouseScene from './components/LighthouseScene.vue'
import FooterSection from './components/FooterSection.vue'
import PageScrollbar from './components/PageScrollbar.vue'

const lang = ref('zh')
const liveStats = ref(null)
const copy = computed(() => mergeLiveStats(content[lang.value], liveStats.value))

const navSectionIds = ['miuix', 'projects', 'contributions']
const navItems = computed(() =>
  navSectionIds.map((id) => ({ id, label: copy.value.nav[id] }))
)

const heroStage = ref(null)
const heroName = ref(null)
const miuixSection = ref(null)
const topNavRef = ref(null)
const isScrolled = ref(false)
const activeSection = ref('')
const hudReady = ref(false)
const showcaseReady = ref(Boolean(window.location.hash && window.location.hash !== '#top'))

let sceneVisible = false
let settingsVisible = false
let clientX = 0
let clientY = 0
let hasPointer = false
let pointerRaf = 0
let scrollRaf = 0
let sectionEls = []
let showcaseObserver = null
let showcaseIdleId = 0
let loadShowcase = null

const pointerX = ref(0)
const pointerY = ref(0)

// Fixed navigation and the scrollbar cover the scene without belonging to it.
const updateHeroPointer = () => {
  pointerRaf = 0
  if (hasPointer && sceneVisible && heroStage.value) {
    const rect = heroStage.value.getBoundingClientRect()
    if (clientX >= rect.left && clientX < rect.right && clientY >= rect.top && clientY < rect.bottom) {
      pointerX.value = ((clientX - rect.left) / rect.width) * 2 - 1
      pointerY.value = Math.min(1, (clientY - rect.top) / window.innerHeight) * 2 - 1
      return
    }
  }
  pointerX.value = 0
  pointerY.value = 0
}

const schedulePointerUpdate = () => {
  if (!pointerRaf) pointerRaf = requestAnimationFrame(updateHeroPointer)
}

const {
  sceneHour,
  skyStyle,
  atmosphere,
  isCycling,
  isLiveTime,
  lighthouseBrightness,
  defaultBrightness,
  accentColor,
  iosWebKit,
  setCycleVisible,
  toggleCycle,
  onScrubHour,
  resetToCurrentTime,
  setBrightness,
  resetBrightness,
  setAccentColor,
} = useDayCycle()

let belowFoldPromise = null
const loadBelowFold = () => (belowFoldPromise ??= import('./components/belowFold.js'))
const MiuixShowcase = defineAsyncComponent(() => loadBelowFold().then((m) => m.MiuixShowcase))
const ProjectsSection = defineAsyncComponent(() => loadBelowFold().then((m) => m.ProjectsSection))
const ContributionsSection = defineAsyncComponent(() => loadBelowFold().then((m) => m.ContributionsSection))
const MiuixHudPanel = defineAsyncComponent(() => import('./components/MiuixHudPanel.vue'))
const PageCursor = defineAsyncComponent(() => import('./components/PageCursor.vue'))

const desktopCursorQuery = window.matchMedia(
  'screen and (hover: hover) and (pointer: fine) and (forced-colors: none) and (prefers-contrast: no-preference) and (prefers-reduced-motion: no-preference)'
)
const desktopCursorReady = ref(desktopCursorQuery.matches)
const onCursorQuery = (e) => { if (e.matches) desktopCursorReady.value = true }

// A stalled driver must not keep the rest of the page locked indefinitely.
const startupDeadline = window.setTimeout(revealPage, 15000)

function revealPage() {
  clearTimeout(startupDeadline)
  const app = document.getElementById('app')
  if (!app?.hasAttribute('inert')) return
  app.removeAttribute('inert')

  const loader = document.getElementById('startup-loading')
  if (!loader) return
  loader.inert = true
  loader.style.pointerEvents = 'none'
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const content = loader.querySelector('.startup-content')
  content.animate(
    reduced ? { opacity: [1, 0] } : { opacity: [1, 0], filter: ['blur(0px)', 'blur(4px)'] },
    { duration: reduced ? 80 : 150, easing: 'ease-out', fill: 'forwards' },
  )

  // Retract the sky and water from the same seam without moving their gradients.
  const backdrop = loader.querySelector('.startup-backdrop')
  const seam = getComputedStyle(loader).getPropertyValue('--waterline').trim()
  const opening = backdrop.animate(reduced ? { opacity: [1, 0] } : {
    opacity: [1, 0],
    clipPath: [
      `polygon(0 0, 100% 0, 100% ${seam}, 0 ${seam}, 0 ${seam}, 100% ${seam}, 100% 100%, 0 100%)`,
      'polygon(0 0, 100% 0, 100% 0, 0 0, 0 100%, 100% 100%, 100% 100%, 0 100%)',
    ],
  }, {
    delay: reduced ? 65 : 50,
    duration: reduced ? 140 : 360,
    easing: 'cubic-bezier(0.45, 0, 0.2, 1)',
    fill: 'forwards',
  })
  const removeLoader = () => loader.remove()
  opening.finished.then(removeLoader, removeLoader)
}

onBeforeUnmount(() => clearTimeout(startupDeadline))

function onSceneVisibility(visible) {
  sceneVisible = visible
  updateHeroPointer()
  setCycleVisible(sceneVisible || settingsVisible)
}

function onSettingsVisibility(visible) {
  if (visible) hudReady.value = true
  settingsVisible = visible
  setCycleVisible(sceneVisible || settingsVisible)
}

const { progress, layout, stacked, moving } = useHeroLayout()

const toggleLang = () => {
  lang.value = lang.value === 'zh' ? 'en' : 'zh'
  document.documentElement.lang = lang.value === 'zh' ? 'zh-CN' : 'en'
}

const onPointerMove = (e) => {
  if (e.pointerType === 'touch') return
  clientX = e.clientX
  clientY = e.clientY
  hasPointer = true
  if (sceneVisible) schedulePointerUpdate()
}

const onPointerLeave = () => {
  hasPointer = false
  if (pointerRaf) {
    cancelAnimationFrame(pointerRaf)
    pointerRaf = 0
  }
  updateHeroPointer()
}

const updateScrollState = () => {
  scrollRaf = 0
  const y = window.scrollY
  if (hasPointer && sceneVisible) updateHeroPointer()
  isScrolled.value = y > 64

  // Use viewport-relative getBoundingClientRect().top so offsetParent (<main>) doesn't skew positions
  const docHeight = document.documentElement.scrollHeight
  if (y > 64 && y + window.innerHeight >= docHeight - 36) {
    activeSection.value = 'contributions'
    return
  }

  const threshold = window.innerHeight * 0.36
  let current = ''
  for (const { id, el } of sectionEls) {
    if (el && el.getBoundingClientRect().top <= threshold) {
      current = id
    }
  }
  activeSection.value = current
}

const onScroll = () => {
  if (!scrollRaf) scrollRaf = requestAnimationFrame(updateScrollState)
}

const onResize = () => {
  if (hasPointer && sceneVisible) schedulePointerUpdate()
  topNavRef.value?.updateNavPill(false)
  if (iosWebKit) {
    // Unlike innerHeight this does not change as the address bar retracts.
    document.documentElement.style.setProperty('--screen-height', `${screen.height}px`)
  }
}

onMounted(() => {
  sectionEls = navSectionIds.map((id) => ({ id, el: document.getElementById(id) }))
  onResize()
  document.documentElement.addEventListener('pointermove', onPointerMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', onPointerLeave)
  window.addEventListener('blur', onPointerLeave)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onResize, { passive: true })
  if (!desktopCursorReady.value) desktopCursorQuery.addEventListener('change', onCursorQuery)

  if (!showcaseReady.value) {
    loadShowcase = () => {
      if (showcaseReady.value) return
      showcaseReady.value = true
      showcaseObserver?.disconnect()
      showcaseObserver = null
      window.removeEventListener('hashchange', loadShowcase)
      if (showcaseIdleId) {
        if (typeof cancelIdleCallback === 'function') cancelIdleCallback(showcaseIdleId)
        else clearTimeout(showcaseIdleId)
        showcaseIdleId = 0
      }
    }
    window.addEventListener('hashchange', loadShowcase, { passive: true })
    if (miuixSection.value && typeof IntersectionObserver === 'function') {
      showcaseObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) loadShowcase()
        },
        { rootMargin: '600px 0px' }
      )
      showcaseObserver.observe(miuixSection.value)
    }
    showcaseIdleId =
      typeof requestIdleCallback === 'function'
        ? requestIdleCallback(loadShowcase, { timeout: 1500 })
        : window.setTimeout(loadShowcase, 1200)
  }

  updateScrollState()
  fetchLiveStats().then((data) => {
    if (data) liveStats.value = data
  })
})

onBeforeUnmount(() => {
  if (pointerRaf) cancelAnimationFrame(pointerRaf)
  if (scrollRaf) cancelAnimationFrame(scrollRaf)
  if (showcaseIdleId) {
    if (typeof cancelIdleCallback === 'function') cancelIdleCallback(showcaseIdleId)
    else clearTimeout(showcaseIdleId)
  }
  document.documentElement.removeEventListener('pointermove', onPointerMove)
  document.documentElement.removeEventListener('pointerleave', onPointerLeave)
  window.removeEventListener('blur', onPointerLeave)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onResize)
  desktopCursorQuery.removeEventListener('change', onCursorQuery)
  if (loadShowcase) window.removeEventListener('hashchange', loadShowcase)
  showcaseObserver?.disconnect()
})
</script>

<style scoped>
.page-root {
  min-height: 100svh;
  background: var(--bg-page);
  display: flex;
  flex-direction: column;
}

.hero-stage {
  --bay-clearance: clamp(280px, 76vw, clamp(480px, 64svh, 800px));
  --stack-room: max(var(--split-width) - 100vw, var(--split-ratio) * 100svh - 100vw);
  --hero-bleed: clamp(84px, 96px - var(--stack-room) * 0.1, 96px);
  --scene-height: 100svh;
  /* Match the canvas's stable viewport. Retracting browser controls can
     change the live inset without resizing the heading or the canvas. */
  --safe-bottom: env(safe-area-max-inset-bottom, env(safe-area-inset-bottom, 0px));
  --sky-bleed: 0px;
  --scene-inset: calc(var(--safe-top) + var(--sky-bleed));
  --side: calc(1 - var(--stack));
  position: relative;
  margin-top: calc(-1 * var(--sky-bleed));
  min-height: calc(var(--scene-height) + var(--hero-bleed) + var(--sky-bleed));
  width: 100%;
  display: flex;
  align-items: flex-start;
  overflow: hidden;
  --wide-top: clamp(76px, 13svh, 96px);
  --wide-bottom: clamp(20px, 10svh - 28px, 64px);
  --stack-top: 80px;
  --stack-bottom: clamp(28px, 20svh - 84px, 156px);
  padding-top: var(--scene-inset);
  padding-bottom: calc(var(--wide-bottom) * var(--side) + var(--stack-bottom) * var(--stack) + var(--safe-bottom) + var(--hero-bleed));
}

/* Keep a stable drawing buffer while the introduction moves below the bay. */
.hero-stage.moving {
  --bay-reserve: calc(var(--bay-clearance) + var(--stack-top) + var(--stack-bottom) + 230px + var(--scene-inset) + var(--safe-bottom) + var(--hero-bleed));
}

/* Protect the navigation without tinting the sun, ridges or water. */
.hero-stage::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: calc(130px + var(--scene-inset));
  z-index: 1;
  pointer-events: none;
  background: linear-gradient(color-mix(in srgb, var(--nav-ink) var(--nav-strength), transparent) var(--sky-bleed),
    #09163185 calc(var(--sky-bleed) + 0.38 * (130px + var(--safe-top))),
    #09163138 calc(var(--sky-bleed) + 0.69 * (130px + var(--safe-top))), transparent);
  opacity: var(--nav-shade);
  transition: opacity 0.26s ease-out;
}

.hero-identity {
  position: relative;
  z-index: 3;
  flex: none;
  color: #fff;
  font-family: 'Ark Pixel', system-ui, sans-serif;
  text-shadow: 0 2px 0 rgb(9 27 51 / 65%), 0 2px 6px rgb(6 19 43 / 48%);
  --left: max(var(--page-gutter), var(--safe-left));
  --right: max(var(--page-gutter), var(--safe-right));
  --available: calc(100% - var(--left) - var(--right));
  --wide-width: min(42%, 36rem, var(--available));
  --stack-width: min(var(--available) - 16px, 30rem);
  --wide-inset: max(var(--right), 50% - var(--page-gutter) - var(--wide-width));
  --stack-inset: calc(var(--right) + (var(--available) - var(--stack-width)) / 2);
  width: calc(var(--wide-width) * var(--side) + var(--stack-width) * var(--stack));
  margin-left: auto;
  margin-right: calc(var(--wide-inset) * var(--side) + var(--stack-inset) * var(--stack));

  /* In translateY, 100% is the actual text height, including translated lines. */
  --free: calc(100svh - var(--safe-top) - var(--safe-bottom) - 100%);
  --wide-y: max(var(--wide-top), var(--free) / 2 - 1svh);
  --stack-y: max(var(--stack-top) + var(--bay-clearance), var(--free) - var(--stack-bottom));
  transform: translateY(calc(var(--wide-y) * var(--side) + var(--stack-y) * var(--stack)));
  margin-bottom: calc(var(--wide-top) * var(--side) + (var(--stack-top) + var(--bay-clearance)) * var(--stack));
}

/* Feather the daylight over the water without blurring the scenery. */
.hero-identity::before {
  content: '';
  position: absolute;
  inset: 14% -32% -44% -42%;
  z-index: -1;
  pointer-events: none;
  background: radial-gradient(ellipse, #081d3894 0%, #081d3866 36%, transparent 71%);
  opacity: var(--nav-shade);
}

@media (prefers-reduced-motion: no-preference) {
  .hero-stage:has(.lighthouse-canvas.ready) .hero-plane {
    transform: var(--hero-projection, none);
  }
}

.hero-name {
  width: min(100%, 5em);
  aspect-ratio: 37.75 / 9.75;
  color: var(--hero-ink, #fff1d9);
  font-size: var(--fs-hero);
  font-weight: 400;
  line-height: 1;
  overflow-wrap: anywhere;
  -webkit-user-select: text;
  user-select: text;
}

/* Only replace the visible ink once a scene frame exists. Keep the real h1
   for selection, assistive technology, context loss and non-GPU browsers. */
@media (forced-colors: none) {
  .hero-stage:has(.lighthouse-canvas.ready) .hero-name {
    color: transparent;
    text-shadow: none;
  }
}

.hero-tagline,
.hero-ext-link {
  -webkit-text-stroke-width: calc(0.1em / 12);
}

.hero-tagline {
  margin-top: clamp(12px, 1.1vw, 18px);
  color: var(--hero-tagline, #fff);
  text-wrap: pretty;
  font-size: clamp(1.125rem, 1.7vw, 1.5rem);
  line-height: 1.42;
  transition: color 0.26s ease-out;
  -webkit-user-select: text;
  user-select: text;
}

.hero-tagline span {
  display: inline-block;
  max-width: 100%;
  vertical-align: top;
}

.hero-cta-row {
  margin-top: clamp(10px, 1.1vw, 18px);
  display: flex;
  margin-inline-start: -10px;
  flex-wrap: wrap;
  gap: 12px;
}

.hero-ext-link {
  min-height: 44px;
  color: var(--hero-link, #fff0c8);
  font-size: clamp(1.125rem, 1.55vw, 1.5rem);
  font-weight: 400;
  gap: 10px;
}

.hero-ext-link::after {
  content: '';
  width: 10px;
  height: 10px;
  background: currentColor;
  clip-path: polygon(0 0, 100% 0, 100% 100%, 80% 100%, 80% 40%, 60% 40%, 60% 60%, 40% 60%, 40% 80%, 20% 80%, 20% 100%, 0 100%, 0 80%, 20% 80%, 20% 60%, 40% 60%, 40% 40%, 60% 40%, 60% 20%, 0 20%);
}

@media (hover: hover) and (pointer: fine) {
  .hero-ext-link:hover {
    color: #fff;
    background: rgb(255 255 255 / 14%);
  }
}

/* Scroll cue */
.scroll-cue {
  position: absolute;
  bottom: calc(24px + var(--safe-bottom) + var(--hero-bleed));
  left: 50%;
  transform: translateX(-50%);
  z-index: 4;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  color: #f4f7ff;
  opacity: calc(0.85 * var(--cue));
}

.scroll-cue:focus-visible {
  opacity: 1;
}

.scroll-cue--hidden:not(:focus-visible) {
  opacity: 0;
  pointer-events: none;
}

.scroll-cue-icon {
  transform: rotate(90deg);
  filter: drop-shadow(0 1px 2px #080e1e);
}

@media (prefers-reduced-motion: no-preference) {
  .scroll-cue:not(.scroll-cue--hidden) .scroll-cue-icon {
    animation: scroll-cue-nudge 3.6s ease-in-out infinite;
  }
}

@keyframes scroll-cue-nudge {
  0%, 65%, 100% { transform: rotate(90deg); }
  82.5% { transform: translateY(3px) rotate(90deg); }
}

@media (hover: hover) and (pointer: fine) {
  .scroll-cue:hover {
    opacity: var(--cue);
  }
}

.main-body {
  position: relative;
  z-index: 5;
  background: var(--bg-page);
}

.main-body > :first-child {
  padding-top: clamp(52px, 6vw, 72px);
  scroll-margin-top: 16px;
}

#miuix:empty,
#projects:empty {
  min-height: 720px;
}

#contributions:empty {
  min-height: 260px;
}

@media (max-height: 655px) {
  .scroll-cue {
    display: none;
  }
}

/* Extend the scenery under Safari's translucent toolbars without moving
   the controls. Limit the extra water in a split-screen iPad window. */
@supports (-webkit-touch-callout: none) {
  @media (orientation: portrait) and (display-mode: browser) {
    .hero-stage.stacked {
      --sky-bleed: clamp(0px, var(--screen-height, 100svh) - 100svh, 72px - var(--safe-top));
      --scene-height: clamp(100lvh, var(--screen-height, 100lvh), 100svh + 224px);
    }
  }
}
</style>
