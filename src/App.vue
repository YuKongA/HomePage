<template>
  <div id="page" class="page-root">
    <!-- Morphing Navigation Bar: open transparent header at top -> compact floating glass dock on scroll -->
    <header
      class="top-nav-wrap"
      :class="{ scrolled: isScrolled }"
    >
      <div class="top-nav">
        <a href="#top" class="nav-brand" @click="activeSection = ''">
          <img
            src="/YuKongA.webp"
            alt=""
            width="26"
            height="26"
            decoding="async"
            class="nav-avatar"
          />
          <span class="nav-brand-name">YuKongA</span>
        </a>

        <nav ref="navLinksRef" class="nav-links" aria-label="Primary navigation">
          <span
            class="nav-active-pill"
            :class="{ visible: navPillVisible, animated: navPillAnimated }"
            :style="navPillStyle"
            aria-hidden="true"
          ></span>
          <a
            v-for="item in navItems"
            :key="item.id"
            :ref="(el) => setNavLinkRef(el, item.id)"
            :href="`#${item.id}`"
            class="nav-link"
            :class="{ active: activeSection === item.id }"
          >
            {{ item.label }}
          </a>
        </nav>

        <div class="nav-right">
          <span class="nav-sep" aria-hidden="true"></span>
          <button
            type="button"
            class="nav-tool-btn nav-lang-btn"
            :aria-label="lang === 'zh' ? 'Switch to English' : '切换为中文'"
            @click="toggleLang"
          >
            {{ lang === 'zh' ? 'EN' : '中文' }}
          </button>
        </div>
      </div>
    </header>

    <!-- North Shore Lighthouse + floating glass HUD -->
    <section
      id="top"
      class="hero-stage"
      :class="`hero-stage--${atmosphere}`"
      :style="skyStyle"
      ref="heroStage"
    >
      <LighthouseScene
        :lit="lighthouseLit"
        :brightness="lighthouseBrightness"
        :atmosphere="atmosphere"
        :hour="sceneHour"
        :pointer-x="pointerX"
        :pointer-y="pointerY"
        @visibility="onSceneVisibility"
      />

      <div class="container hero-overlay">
        <!-- Keep the entire left half pure & unobstructed for the Lighthouse + Bridge + Sunset -->
        <div class="hero-stage-spacer" aria-hidden="true"></div>

        <!-- Keep glass directly above the canvas for backdrop sampling. -->
        <div class="hero-right-col">
          <div class="hero-hud-slot">
            <MiuixHudPanel
              v-model:lit="lighthouseLit"
              v-model:brightness="lighthouseBrightness"
              :default-brightness="DEFAULT_BRIGHTNESS"
              :hour="sceneHour"
              :cycling="isCycling"
              :is-live="isLiveTime"
              :atmosphere="atmosphere"
              :card-style="heroCardStyle"
              :copy="copy.hero.hud"
              @update:hour="onScrubHour"
              @toggle-cycle="toggleCycle"
              @reset-time="resetToCurrentTime"
              @reset-brightness="resetBrightness"
            />
          </div>

          <div class="hero-identity" :style="heroCardStyle">
            <h1 class="hero-name">YuKongA</h1>
            <p class="hero-tagline">{{ copy.hero.tagline }}</p>
            <div class="hero-cta-row">
              <a
                href="https://github.com/YuKongA/"
                target="_blank"
                rel="noopener noreferrer"
                class="action-link hero-ext-link"
                :class="atmosphere === 'day' ? 'action-link--on-light' : 'action-link--on-dark'"
              >
                <span>{{ copy.hero.ctaGithub }}</span>
                <MiuixIcon :icon="ChevronForward" weight="medium" :size="14" />
              </a>
              <a
                href="https://ifdian.net/a/YuKongA/"
                target="_blank"
                rel="noopener noreferrer"
                class="action-link hero-ext-link"
                :class="atmosphere === 'day' ? 'action-link--on-light' : 'action-link--on-dark'"
              >
                <span>{{ copy.hero.ctaSponsor }}</span>
                <MiuixIcon :icon="ChevronForward" weight="medium" :size="14" />
              </a>
            </div>
          </div>
        </div>
      </div>

      <a
        href="#miuix"
        class="scroll-cue"
        :class="{ 'scroll-cue--hidden': isScrolled }"
        :aria-label="copy.hero.scrollHint"
      >
        <MiuixIcon :icon="ChevronForward" weight="medium" :size="22" class="scroll-cue-icon" aria-hidden="true" />
      </a>
    </section>

    <!-- Main Content Sections -->
    <main class="main-body">
      <MiuixShowcase
        :copy="copy.miuix"
        :accent="accentColor"
        @update:accent="setAccentColor"
      />
      <ProjectsSection :copy="copy.projects" />
      <ContributionsSection :copy="copy.contributions" />
    </main>

    <FooterSection :copy="copy.footer" />
  </div>
  <PageScrollbar :label="copy.nav.scrollbar" />
  <PageCursor />
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { MiuixIcon, setThemeMode } from 'miuix-vue'
import { ChevronForward } from 'miuix-vue/icons'
import { content } from './data/content'
import { isLightHour, sampleDayTheme, sampleSkyStyle } from './data/dayTheme'
import { fetchLiveStats, mergeLiveStats } from './data/githubStats'
import LighthouseScene from './components/LighthouseScene.vue'
import MiuixHudPanel from './components/MiuixHudPanel.vue'
import MiuixShowcase from './components/MiuixShowcase.vue'
import ProjectsSection from './components/ProjectsSection.vue'
import ContributionsSection from './components/ContributionsSection.vue'
import FooterSection from './components/FooterSection.vue'
import PageScrollbar from './components/PageScrollbar.vue'
import PageCursor from './components/PageCursor.vue'

const lang = ref('zh')
const liveStats = ref(null)
const copy = computed(() => mergeLiveStats(content[lang.value], liveStats.value, lang.value))

const navSectionIds = ['miuix', 'projects', 'contributions']
const navItems = computed(() =>
  navSectionIds.map((id) => ({ id, label: copy.value.nav[id] }))
)

const getBrowserHour = () => {
  const now = new Date()
  return now.getHours() + now.getMinutes() / 60
}

// Default to browser's real local time, with optional continuous 24h cycle
const DEFAULT_BRIGHTNESS = 82
const initialHour = getBrowserHour()
const sceneHour = ref(initialHour)
const skyStyle = computed(() => sampleSkyStyle(sceneHour.value))
const isCycling = ref(false)
const isLiveTime = ref(true)
let cycleRaf = 0
let cycleStart = 0
let sceneVisible = false
let clockTimer = 0

const atmosphere = computed(() => {
  const h = ((sceneHour.value % 24) + 24) % 24
  if (isLightHour(h)) return 'day'
  if (h < 5 || h >= 19.5) return 'night'
  return h < 7 ? 'dawn' : 'dusk'
})

// Lighthouse defaults to illuminated at dusk/night and off during bright daytime
const lighthouseLit = ref(!isLightHour(initialHour))
const lighthouseBrightness = ref(DEFAULT_BRIGHTNESS)
const accentColor = ref(sampleDayTheme(initialHour).accent)
let hasManualAccent = false

// Smooth pointer coordinates (-1..1) driving 3D camera parallax & shared hero plane tilt
const heroStage = ref(null)
let clientX = 0, clientY = 0, hasPointer = false
const pointerX = ref(0)
const pointerY = ref(0)
const isScrolled = ref(false)
const activeSection = ref('')

// Sliding scrollspy pill inside the nav bar
const navLinksRef = ref(null)
const navLinkEls = {}
const navPillLeft = ref(0)
const navPillWidth = ref(0)
const navPillVisible = ref(false)
const navPillAnimated = ref(false)
let navResizeObserver = null

const setNavLinkRef = (el, id) => {
  if (el) navLinkEls[id] = el
}

const navPillStyle = computed(() => ({
  transform: `translate3d(${navPillLeft.value}px, 0, 0)`,
  width: `${navPillWidth.value}px`,
}))

const updateNavPill = (animate = true) => {
  const id = activeSection.value
  const el = id ? navLinkEls[id] : null
  if (!el || el.offsetWidth <= 0) {
    navPillVisible.value = false
    navPillAnimated.value = false
    return
  }
  navPillAnimated.value = animate && navPillVisible.value
  navPillLeft.value = el.offsetLeft
  navPillWidth.value = el.offsetWidth
  navPillVisible.value = true
}

const heroCardStyle = computed(() => {
  const rotY = -6.5 + pointerX.value * 7.5
  const rotX = 2.0 - pointerY.value * 5.0
  const tx = pointerX.value * 6
  const ty = pointerY.value * 4
  return {
    transform: `perspective(1100px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`,
  }
})

const toggleLang = () => {
  lang.value = lang.value === 'zh' ? 'en' : 'zh'
  document.documentElement.lang = lang.value === 'zh' ? 'zh-CN' : 'en'
}

let lastTheme

const applyAccentCss = (hex) => {
  if (accentColor.value === hex && document.documentElement.style.getPropertyValue('--accent') === hex) return
  accentColor.value = hex
  const root = document.documentElement.style
  root.setProperty('--accent', hex)
  root.setProperty('--m-color-primary', hex)
  root.setProperty('--m-color-primary-variant', hex)
  root.setProperty('--m-color-primary-container', hex)
}

const applyDynamicThemeForHour = (hour) => {
  const theme = sampleDayTheme(hour)
  const rootEl = document.documentElement
  const rootStyle = rootEl.style

  if (lastTheme?.isLight !== theme.isLight) {
    const crossedBoundary = !!lastTheme
    setThemeMode(theme.isLight ? 'light' : 'dark')
    rootEl.classList.toggle('m-theme-dark', !theme.isLight)
    if (crossedBoundary) {
      lighthouseLit.value = !theme.isLight
      if (!theme.isLight && lighthouseBrightness.value === 0) {
        lighthouseBrightness.value = DEFAULT_BRIGHTNESS
      }
    }
  }

  if (lastTheme?.bgPage !== theme.bgPage) rootStyle.setProperty('--bg-page', theme.bgPage)
  if (lastTheme?.surfaceCard !== theme.surfaceCard) rootStyle.setProperty('--surface-card', theme.surfaceCard)
  if (lastTheme?.surfaceNav !== theme.surfaceNav) rootStyle.setProperty('--surface-nav', theme.surfaceNav)
  if (!hasManualAccent && (!lastTheme || theme.accent !== accentColor.value)) applyAccentCss(theme.accent)
  lastTheme = theme
}

const stopCycle = () => {
  isCycling.value = false
  if (cycleRaf) {
    cancelAnimationFrame(cycleRaf)
    cycleRaf = 0
  }
}

// Anchor the 40 s tour to elapsed time, including time spent off screen.
const cycleDuration = 40000
const tickCycle = (now) => {
  sceneHour.value = Math.max(0, now - cycleStart) % cycleDuration * 24 / cycleDuration
  cycleRaf = requestAnimationFrame(tickCycle)
}

const onSceneVisibility = (visible) => {
  sceneVisible = visible
  updateHeroPointer()
  if (!visible) {
    cancelAnimationFrame(cycleRaf)
    cycleRaf = 0
  } else if (isCycling.value && !cycleRaf) {
    tickCycle(performance.now())
  }
}

const startCycle = () => {
  isLiveTime.value = false
  isCycling.value = true
  cycleStart = performance.now() - sceneHour.value * cycleDuration / 24
  if (sceneVisible) cycleRaf = requestAnimationFrame(tickCycle)
}

const toggleCycle = () => {
  if (isCycling.value) stopCycle()
  else startCycle()
}

const onScrubHour = (nextHour) => {
  isLiveTime.value = false
  if (isCycling.value) stopCycle()
  sceneHour.value = nextHour
}

const resetToCurrentTime = () => {
  stopCycle()
  isLiveTime.value = true
  hasManualAccent = false
  sceneHour.value = getBrowserHour()
  lighthouseLit.value = !isLightHour(sceneHour.value)
  if (lighthouseLit.value && lighthouseBrightness.value === 0) {
    lighthouseBrightness.value = DEFAULT_BRIGHTNESS
  }
  applyDynamicThemeForHour(sceneHour.value)
}

const resetBrightness = () => {
  lighthouseBrightness.value = DEFAULT_BRIGHTNESS
  if (!lighthouseLit.value) lighthouseLit.value = true
}

// The sky interpolates continuously; page colours need only minute precision.
watch(() => Math.floor(sceneHour.value * 60), minute => applyDynamicThemeForHour(minute / 60))

const setAccentColor = (hex) => {
  hasManualAccent = true
  applyAccentCss(hex)
}

// Fixed navigation and the scrollbar cover the scene without belonging to it.
const updateHeroPointer = () => {
  if (hasPointer && sceneVisible) {
    const rect = heroStage.value.getBoundingClientRect()
    if (clientX >= rect.left && clientX < rect.right && clientY >= rect.top && clientY < rect.bottom) {
      pointerX.value = ((clientX - rect.left) / rect.width) * 2 - 1
      pointerY.value = ((clientY - rect.top) / rect.height) * 2 - 1
      return
    }
  }
  pointerX.value = 0
  pointerY.value = 0
}

const onPointerMove = (e) => {
  if (e.pointerType === 'touch') return
  clientX = e.clientX
  clientY = e.clientY
  hasPointer = true
  if (sceneVisible) updateHeroPointer()
}

const onPointerLeave = () => {
  hasPointer = false
  updateHeroPointer()
}

const onScroll = () => {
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
  for (const id of navSectionIds) {
    const el = document.getElementById(id)
    if (el && el.getBoundingClientRect().top <= threshold) {
      current = id
    }
  }
  activeSection.value = current
}

watch(activeSection, () => {
  nextTick(() => updateNavPill(true))
})

watch(lang, () => {
  nextTick(() => updateNavPill(false))
})

// At zero scroll Safari may extend only the document background. This is
// the page backing, not a layer over the scene or the scrolling content.
const iosWebKit = CSS.supports('-webkit-touch-callout', 'none')
if (iosWebKit) {
  const root = document.documentElement.style
  watch(() => skyStyle.value['--bay-sky'], color => root.setProperty('--bay-sky', color), { immediate: true })
  watch(() => skyStyle.value['--nav-shade'], shade => root.setProperty('--nav-shade', shade), { immediate: true })
}

const onResize = () => {
  if (hasPointer && sceneVisible) updateHeroPointer()
  updateNavPill(false)
  if (iosWebKit) {
    // Unlike innerHeight this does not change as the address bar retracts.
    document.documentElement.style.setProperty('--screen-height', `${screen.height}px`)
  }
}

onMounted(() => {
  applyDynamicThemeForHour(sceneHour.value)
  onResize()
  document.documentElement.addEventListener('pointermove', onPointerMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', onPointerLeave)
  window.addEventListener('blur', onPointerLeave)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onResize, { passive: true })
  if (navLinksRef.value && typeof ResizeObserver !== 'undefined') {
    navResizeObserver = new ResizeObserver(onResize)
    navResizeObserver.observe(navLinksRef.value)
  }
  clockTimer = window.setInterval(() => {
    if (isLiveTime.value && !isCycling.value) {
      sceneHour.value = getBrowserHour()
    }
  }, 30000)
  onScroll()
  fetchLiveStats().then((data) => {
    if (data) liveStats.value = data
  })
})

onBeforeUnmount(() => {
  stopCycle()
  if (clockTimer) clearInterval(clockTimer)
  document.documentElement.removeEventListener('pointermove', onPointerMove)
  document.documentElement.removeEventListener('pointerleave', onPointerLeave)
  window.removeEventListener('blur', onPointerLeave)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onResize)
  navResizeObserver?.disconnect()
  navResizeObserver = null
})
</script>

<style scoped>
.page-root {
  min-height: 100svh;
  background: var(--bg-page);
  display: flex;
  flex-direction: column;
}

/* ---- Morphing Navigation Bar ---- */
.top-nav-wrap {
  position: fixed;
  /* Keep the entire fixed box away from Safari's top-edge tint probe.
     Padding on a full-width box at top: 0 still covers that probe. */
  top: calc(var(--safe-top) + 12px);
  left: 0;
  right: 0;
  z-index: 50;
  --nav-gap: 16px;
  --nav-gutter: var(--page-gutter);
  padding: calc(var(--nav-gap) - 12px) max(var(--nav-gutter), var(--safe-right))
    var(--nav-gap) max(var(--nav-gutter), var(--safe-left));
  pointer-events: none;
  transition: padding 0.42s cubic-bezier(0.32, 0.72, 0, 1);
}

.top-nav-wrap.scrolled {
  --nav-gap: 12px;
  --nav-gutter: 16px;
}

.top-nav {
  position: relative;
  pointer-events: auto;
  width: 100%;
  max-width: 1048px;
  margin: 0 auto;
  padding: 6px 0;
  border-radius: var(--radius-pill);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  color: #f4f7ff;
  text-shadow: 0 1px 12px rgba(8, 12, 28, 0.42);
  transition:
    max-width 0.46s cubic-bezier(0.32, 0.72, 0, 1),
    padding 0.46s cubic-bezier(0.32, 0.72, 0, 1),
    color 0.32s ease;
}

.top-nav::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: inherit;
  background: var(--surface-nav);
  backdrop-filter: blur(28px) saturate(155%);
  border: 1px solid var(--border-nav);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.32s ease;
}

.top-nav > * {
  position: relative;
  z-index: 1;
}

.top-nav-wrap.scrolled .top-nav {
  max-width: 536px;
  padding: 6px 8px;
  color: var(--text-primary);
  text-shadow: none;
}

.top-nav-wrap.scrolled .top-nav::before {
  opacity: 1;
}

.nav-brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding-right: 4px;
  border-radius: var(--radius-pill);
  font-weight: 650;
  font-size: var(--fs-body);
  letter-spacing: -0.01em;
  flex-shrink: 0;
}

.nav-avatar {
  width: 26px;
  height: 26px;
  aspect-ratio: 1;
  flex-shrink: 0;
  border-radius: 50%;
  object-fit: cover;
  background: var(--surface-subtle);
}

.nav-links {
  position: relative;
  display: flex;
  align-items: center;
  gap: 2px;
}

.nav-active-pill {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  z-index: 0;
  border-radius: var(--radius-pill);
  background: var(--surface-subtle-hover);
  opacity: 0;
  pointer-events: none;
  will-change: transform, width, opacity;
  transition: opacity 0.2s ease;
}

.nav-active-pill.visible {
  opacity: 1;
}

.nav-active-pill.animated {
  transition:
    transform 0.36s cubic-bezier(0.32, 0.72, 0, 1),
    width 0.36s cubic-bezier(0.32, 0.72, 0, 1),
    opacity 0.2s ease;
}

.nav-link {
  position: relative;
  z-index: 1;
  height: 30px;
  padding: 0 11px;
  border-radius: var(--radius-pill);
  font-size: var(--fs-meta);
  font-weight: 500;
  opacity: 0.94;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  transition: opacity 0.18s ease, background-color 0.18s ease;
}

@media (hover: hover) and (pointer: fine) {
  .nav-link:hover {
    opacity: 1;
  }

  .top-nav-wrap:not(.scrolled) .nav-link:hover {
    background: rgba(255, 255, 255, 0.14);
  }
}

.nav-link.active {
  opacity: 1;
}

.nav-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.nav-sep {
  width: 1px;
  height: 14px;
  background: currentColor;
  opacity: 0;
  transition: opacity 0.3s ease;
}

.top-nav-wrap.scrolled .nav-sep {
  opacity: 0.16;
}

.nav-tool-btn {
  height: 30px;
  border: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  color: inherit;
  font-size: var(--fs-meta);
  font-weight: 550;
  opacity: 0.96;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.18s ease, opacity 0.18s ease, transform 0.14s ease;
}

.nav-lang-btn {
  width: 44px;
}

@media (hover: hover) and (pointer: fine) {
  .nav-tool-btn:hover {
    opacity: 1;
    background: rgba(255, 255, 255, 0.16);
  }

  .top-nav-wrap.scrolled .nav-tool-btn:hover {
    background: var(--surface-subtle);
  }
}

.nav-tool-btn:active {
  transform: scale(0.95);
}

/* ---- HERO STAGE ---- */
.hero-stage {
  --hero-bleed: 96px;
  --scene-height: 100svh;
  --sky-bleed: 0px;
  --scene-inset: calc(var(--safe-top) + var(--sky-bleed));
  position: relative;
  margin-top: calc(-1 * var(--sky-bleed));
  min-height: calc(var(--scene-height) + var(--hero-bleed) + var(--sky-bleed));
  width: 100%;
  display: flex;
  align-items: flex-start;
  overflow: hidden;
  padding: calc(96px + var(--safe-top)) 0 calc(64px + var(--safe-bottom) + var(--hero-bleed));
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

.hero-overlay {
  position: relative;
  z-index: 3;
  min-height: calc(100svh - 170px);
  display: grid;
  /* Keep the moon and the centre of its reflection outside the drawer. */
  max-width: 1320px;
  grid-template-columns: minmax(0, 1fr) clamp(340px, 32vw, 440px);
  align-items: center;
  gap: clamp(24px, 4vw, 56px);
}

.hero-right-col {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 16px;
}

.hero-hud-slot {
  width: 100%;
  max-width: 460px;
}

.hero-identity {
  width: 100%;
  max-width: 460px;
  padding: 18px 22px;
  border-radius: 26px;
  background: rgba(18, 26, 46, 0.56);
  backdrop-filter: blur(28px) saturate(155%);
  border: 1px solid rgba(255, 255, 255, 0.07);
  color: #f6f8ff;
  transform-origin: 50% -8px;
  will-change: transform;
  transition:
    transform 0.16s cubic-bezier(0.22, 1, 0.36, 1),
    background-color 0.45s cubic-bezier(0.32, 0.72, 0, 1),
    border-color 0.45s cubic-bezier(0.32, 0.72, 0, 1),
    color 0.45s cubic-bezier(0.32, 0.72, 0, 1);
}

.hero-stage--day .hero-identity {
  background: rgba(255, 255, 255, 0.66);
  border-color: rgba(255, 255, 255, 0.32);
  color: #142038;
}

.hero-name {
  font-size: var(--fs-hero);
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.025em;
}

.hero-tagline {
  margin-top: 8px;
  font-size: var(--fs-body);
  line-height: 1.55;
  opacity: 0.88;
}

.hero-cta-row {
  margin-top: 12px;
  margin-left: -10px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.hero-ext-link {
  min-height: 34px;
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
  opacity: 0.85;
  transition: opacity 0.2s ease-out;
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
    opacity: 1;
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

@media (max-width: 920px) {
  .nav-links,
  .nav-sep {
    display: none;
  }

  .top-nav-wrap.scrolled .top-nav {
    max-width: 100%;
  }

  .hero-stage {
    --hero-bleed: 84px;
    --bay-clearance: clamp(280px, 76vw, 480px);
    padding: calc(80px + var(--scene-inset)) 0 calc(28px + var(--safe-bottom) + var(--hero-bleed));
  }

  .hero-stage-spacer {
    display: none;
  }

  .hero-overlay {
    grid-template-columns: 1fr;
    /* Reserve the bay first. On short screens grow the page, not over the tower. */
    padding-top: var(--bay-clearance);
    min-height: calc(100svh - 108px - var(--safe-top) - var(--safe-bottom));
    align-content: end;
    gap: 16px;
  }

  .hero-right-col {
    align-items: stretch;
  }

  .hero-hud-slot {
    max-width: 100%;
  }

  .hero-identity {
    max-width: 100%;
    border-radius: 22px;
    transform: none !important;
  }

  .scroll-cue {
    display: none;
  }
}

/* In portrait Safari the translucent toolbar can cover document content
   beyond even 100lvh while reporting zero insets. Extend only the scenery,
   keeping controls in the small viewport and the camera stable on scroll. */
@supports (-webkit-touch-callout: none) {
  @media (max-width: 920px) and (orientation: portrait) and (display-mode: browser) {
    .hero-stage {
      /* Render extra sky above the scroll origin without moving the tower,
         controls or the following section. Never double a reported inset. */
      --sky-bleed: clamp(0px, var(--screen-height, 100svh) - 100svh, 72px - var(--safe-top));
      /* Bound the extra water in a split-screen or floating iPad window. */
      --scene-height: clamp(100lvh, var(--screen-height, 100lvh), 100svh + 224px);
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-identity {
    transform: none !important;
  }
}
</style>
