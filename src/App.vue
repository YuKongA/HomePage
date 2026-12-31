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
      @reset-active="activeSection = ''"
    />

    <!-- North Shore Lighthouse + floating glass HUD -->
    <section
      id="top"
      class="hero-stage"
      :class="[`hero-stage--${atmosphere}`, { stacked, moving, 'drawer-moving': drawerMoving }]"
      :style="[viewportStyle, skyStyle, layout]"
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

      <div ref="heroOverlay" class="hero-overlay">
        <div class="hero-right-col">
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
            @drawer-motion="drawerMoving = $event"
          />

          <div class="hero-identity" :style="heroCardStyle">
            <h1 class="hero-name">YuKongA</h1>
            <p class="hero-tagline"><span v-for="phrase in copy.hero.tagline" :key="phrase">{{ phrase }}</span></p>
            <div class="hero-cta-row">
              <a
                href="https://github.com/YuKongA/"
                target="_blank"
                rel="noopener noreferrer"
                class="action-link hero-ext-link"
                :class="atmosphere === 'day' ? 'action-link--on-light' : 'action-link--on-dark'"
              >
                <span>{{ copy.hero.ctaGithub }}</span>
                <AppIcon :icon="ChevronForward" weight="medium" :size="14" />
              </a>
              <a
                href="https://ifdian.net/a/YuKongA/"
                target="_blank"
                rel="noopener noreferrer"
                class="action-link hero-ext-link"
                :class="atmosphere === 'day' ? 'action-link--on-light' : 'action-link--on-dark'"
              >
                <span>{{ copy.hero.ctaSponsor }}</span>
                <AppIcon :icon="ChevronForward" weight="medium" :size="14" />
              </a>
            </div>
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
        <AppIcon :icon="ChevronForward" weight="medium" :size="22" class="scroll-cue-icon" aria-hidden="true" />
      </a>
    </section>

    <!-- Main Content Sections -->
    <main class="main-body">
      <section id="miuix" ref="miuixSection" class="section-block section-deferred">
        <MiuixShowcase
          v-if="showcaseReady"
          :copy="copy.miuix"
          :accent="accentColor"
          :is-dark="isDark"
          @update:accent="setAccentColor"
        />
      </section>
      <ProjectsSection :copy="copy.projects" />
      <ContributionsSection :copy="copy.contributions" />
    </main>

    <FooterSection :copy="copy.footer" />
  </div>
  <PageScrollbar :label="copy.nav.scrollbar" />
  <PageCursor :layout-progress="progress" />
</template>

<script setup>
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { ChevronForward } from './data/uiIcons.js'
import { content } from './data/content'
import { useHeroLayout } from './heroLayout.js'
import { viewportStyle } from './heroViewport.js'
import { fetchLiveStats, mergeLiveStats } from './data/githubStats'
import { DEFAULT_BRIGHTNESS, useDayCycle } from './composables/useDayCycle.js'
import AppIcon from './components/AppIcon.vue'
import TopNav from './components/TopNav.vue'
import LighthouseScene from './components/LighthouseScene.vue'
import MiuixHudPanel from './components/MiuixHudPanel.vue'
import ProjectsSection from './components/ProjectsSection.vue'
import ContributionsSection from './components/ContributionsSection.vue'
import FooterSection from './components/FooterSection.vue'
import PageScrollbar from './components/PageScrollbar.vue'
import PageCursor from './components/PageCursor.vue'

const lang = ref('zh')
const liveStats = ref(null)
const copy = computed(() => mergeLiveStats(content[lang.value], liveStats.value))

const navSectionIds = ['miuix', 'projects', 'contributions']
const navItems = computed(() =>
  navSectionIds.map((id) => ({ id, label: copy.value.nav[id] }))
)

const heroStage = ref(null)
const heroOverlay = ref(null)
const miuixSection = ref(null)
const topNavRef = ref(null)
const drawerMoving = ref(false)
const isScrolled = ref(false)
const activeSection = ref('')
const showcaseReady = ref(Boolean(window.location.hash && window.location.hash !== '#top'))

let sceneVisible = false
let clientX = 0
let clientY = 0
let hasPointer = false
let pointerRaf = 0
let scrollRaf = 0
let sectionEls = []
let overlayObserver = null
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
  isDark,
  isCycling,
  isLiveTime,
  lighthouseLit,
  lighthouseBrightness,
  accentColor,
  iosWebKit,
  setSceneVisible,
  toggleCycle,
  onScrubHour,
  resetToCurrentTime,
  resetBrightness,
  setAccentColor,
} = useDayCycle((visible) => {
  sceneVisible = visible
  updateHeroPointer()
})

// Load below-the-fold MiuixShowcase (MiuixSlider + motion-v + 8 variable icons) off the critical path.
// Restore m-theme-dark synchronously after module evaluation in case miuix-vue's top-level system-theme watcher ran.
const MiuixShowcase = defineAsyncComponent(async () => {
  const mod = await import('./components/MiuixShowcase.vue')
  document.documentElement.classList.toggle('m-theme-dark', isDark.value)
  return mod
})

const onSceneVisibility = (visible) => setSceneVisible(visible)

const { progress, layout, stacked, moving } = useHeroLayout()
const tiltStrength = ref(1)
const heroCardStyle = computed(() => {
  const strength = tiltStrength.value * (1 - layout.value['--stack'])
  if (!strength) return { transform: 'none', '--tilt-duration': '0s' }
  const rotY = (-6.5 + pointerX.value * 7.5) * strength
  const rotX = (2 - pointerY.value * 5) * strength
  const tx = pointerX.value * 6 * strength
  const ty = pointerY.value * 4 * strength
  return {
    '--tilt-duration': progress.value === 0 ? '0.16s' : '0s',
    transform: `perspective(1100px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`,
  }
})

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
  tiltStrength.value = Math.min(1, window.innerWidth / 1440)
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

  let cardsHeight = 0
  overlayObserver = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      if (cardsHeight !== contentRect.height) {
        cardsHeight = contentRect.height
        target.style.setProperty('--cards-height', `${cardsHeight}px`)
      }
    }
  })
  overlayObserver.observe(heroOverlay.value)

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
  if (loadShowcase) window.removeEventListener('hashchange', loadShowcase)
  overlayObserver?.disconnect()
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
  --wide-gutter: clamp(var(--page-gutter), 13vw - 68px, 128px);
  --hero-gutter: calc(var(--wide-gutter) + (var(--page-gutter) - var(--wide-gutter)) * var(--stack));
  --bay-clearance: clamp(280px, 76vw, clamp(480px, 64svh, 800px));
  --stack-room: max(var(--split-width) - 100vw, var(--split-ratio) * 100svh - 100vw);
  --hero-bleed: clamp(84px, 96px - var(--stack-room) * 0.1, 96px);
  --scene-height: 100svh;
  --sky-bleed: 0px;
  --scene-inset: calc(var(--safe-top) + var(--sky-bleed));
  --side: calc(1 - var(--stack));
  --panel-padding: calc(16px + clamp(0px, 0.4vw - 4px, 2px) * var(--side))
    calc(18px + clamp(0px, 0.8vw - 8px, 4px) * var(--side));
  --panel-radius: calc(22px + clamp(0px, 0.8vw - 8px, 4px) * var(--side));
  --panel-gap: calc(16px - clamp(0px, 7px - 0.5vw, 2px) * var(--side));
  --badge-size: calc(44px - clamp(0px, 12px - 0.8vw, 4px) * var(--side));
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
  --stack-bottom: 28px;
  padding-top: var(--scene-inset);
  --panel-bottom: calc(var(--wide-bottom) * var(--side) + var(--stack-bottom) * var(--stack));
  padding-bottom: calc(var(--panel-bottom) + var(--safe-bottom) + var(--hero-bleed));
}

/* Keep one drawing buffer through a height transition. At rest the scene
   only renders the actual hero, including its fade into the next section. */
.hero-stage:is(.moving, .drawer-moving) {
  --reserve-space: calc(var(--wide-top) + var(--wide-bottom));
  --bay-reserve: calc(var(--reserve-space) + 480px + var(--scene-inset) + var(--safe-bottom) + var(--hero-bleed));
}

.hero-stage.moving,
.hero-stage.stacked.drawer-moving {
  --reserve-space: calc(var(--bay-clearance) + var(--stack-top) + var(--stack-bottom));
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
  width: 100%;
  display: flex;
  justify-content: flex-end;
  --left: max(var(--page-gutter), var(--safe-left));
  --right: max(var(--page-gutter), var(--safe-right));
  --available: calc(100% - var(--left) - var(--right));
  /* Resolve constraints at the endpoints. Clamping the moving box would
     make one axis stop while the other is still travelling. */
  --wide-width: min(var(--available), 440px);
  --stack-width: min(var(--available), clamp(520px, 72vw, 640px));
  --wide-inset: min(max(var(--wide-gutter), 50vw - 624px, var(--right)), 100% - var(--left) - var(--wide-width));
  --stack-inset: calc(var(--right) + (var(--available) - var(--stack-width)) / 2);
  --free: calc(100svh - var(--safe-top) - var(--safe-bottom) - var(--cards-height, 100svh));
  --wide-y: max(var(--wide-top), (var(--free) + var(--wide-top) - var(--wide-bottom)) / 2);
  --stack-y: max(var(--stack-top) + var(--bay-clearance), var(--free) - var(--stack-bottom));
  --inset: calc(var(--wide-inset) * var(--side) + var(--stack-inset) * var(--stack));
  --y: calc(var(--wide-y) * var(--side) + var(--stack-y) * var(--stack));
  /* At either endpoint the stage min-height already covers spare space.
     Keep drawer growth independent of the previous frame's card height. */
  transform: translate3d(calc(-1 * var(--inset)), var(--y), 0);
  margin-bottom: var(--wide-top);
}

.stacked .hero-overlay {
  margin-bottom: calc(var(--stack-top) + var(--bay-clearance));
}

.moving .hero-overlay {
  margin-bottom: var(--y);
}

.hero-right-col {
  flex: none;
  width: calc(var(--wide-width) * var(--side) + var(--stack-width) * var(--stack));
  display: flex;
  flex-direction: column;
  gap: var(--panel-gap);
}

.hero-identity {
  padding: var(--panel-padding);
  border-radius: var(--panel-radius);
  background: rgba(18, 26, 46, 0.56);
  backdrop-filter: blur(28px) saturate(155%);
  border: 1px solid rgba(255, 255, 255, 0.07);
  color: #f6f8ff;
  transform-origin: 50% calc(var(--panel-gap) / -2);
  will-change: transform;
  transition:
    transform var(--tilt-duration) cubic-bezier(0.22, 1, 0.36, 1),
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
  text-wrap: balance;
  font-size: var(--fs-body);
  line-height: 1.55;
  opacity: 0.88;
}

/* Keep the English introduction on two balanced lines as the cards widen. */
.hero-tagline:lang(en) {
  max-width: 400px;
}

.hero-tagline:lang(zh) span {
  display: inline-block;
  max-width: 100%;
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

#miuix:empty {
  min-height: 720px;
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

@media (prefers-reduced-motion: reduce) {
  .hero-identity {
    transform: none !important;
  }
}
</style>
