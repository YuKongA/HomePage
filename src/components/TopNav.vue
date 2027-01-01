<template>
  <!-- Morphing Navigation Bar: open transparent header at top -> compact floating glass dock on scroll -->
  <header
    class="top-nav-wrap"
    :class="{ scrolled }"
    :style="layout"
  >
    <div class="top-nav">
      <a href="#top" class="nav-brand" @click="emit('reset-active')">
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

      <nav v-show="layout['--links'] > 0" ref="navLinksRef" class="nav-links" aria-label="Primary navigation">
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
          class="nav-tool-btn nav-settings-btn"
          popovertarget="lighthouse-settings"
          :aria-label="settingsLabel"
          :title="settingsLabel"
          @pointerenter="emit('settings-intent')"
          @pointerdown="emit('settings-intent')"
          @focusin="emit('settings-intent')"
        >
          <AppIcon :icon="Tune" :size="22" />
        </button>
        <div
          id="lighthouse-settings"
          popover="auto"
          role="group"
          :aria-label="settingsLabel"
          @toggle="emit('settings-visibility', $event.newState === 'open')"
        >
          <slot name="settings" />
        </div>
        <button
          type="button"
          class="nav-tool-btn nav-lang-btn"
          :aria-label="languageLabel"
          :title="languageLabel"
          @click="emit('toggle-lang')"
        >
          <AppIcon :icon="Translate" :size="22" />
        </button>
      </div>
    </div>
  </header>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Translate, Tune } from '../data/uiIcons.js'
import AppIcon from './AppIcon.vue'

const props = defineProps({
  scrolled: { type: Boolean, default: false },
  layout: { type: Object, required: true },
  navItems: { type: Array, required: true },
  activeSection: { type: String, default: '' },
  lang: { type: String, required: true },
})

const emit = defineEmits(['toggle-lang', 'reset-active', 'settings-visibility', 'settings-intent'])

const settingsLabel = computed(() => props.lang === 'zh' ? '灯塔设置' : 'Lighthouse settings')
const languageLabel = computed(() => props.lang === 'zh' ? 'Switch to English' : '切换为中文')
const navLinksRef = ref(null)
const navLinkEls = {}
const navPillLeft = ref(0)
const navPillWidth = ref(0)
const navPillVisible = ref(false)
const navPillAnimated = ref(false)
let linksObserver = null

const setNavLinkRef = (el, id) => {
  if (el) navLinkEls[id] = el
}

const navPillStyle = computed(() => ({
  transform: `translate3d(${navPillLeft.value}px, 0, 0)`,
  width: `${navPillWidth.value}px`,
}))

const updateNavPill = (animate = true) => {
  const id = props.activeSection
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

watch(() => props.activeSection, () => {
  nextTick(() => updateNavPill(true))
})

watch(() => props.lang, () => {
  nextTick(() => updateNavPill(false))
})

onMounted(() => {
  linksObserver = new ResizeObserver(() => updateNavPill(false))
  if (navLinksRef.value) linksObserver.observe(navLinksRef.value)
})

onBeforeUnmount(() => {
  linksObserver?.disconnect()
})

defineExpose({ updateNavPill })
</script>

<style scoped>
.top-nav-wrap {
  --wide-gutter: clamp(var(--page-gutter), 13vw - 68px, 128px);
  --hero-gutter: calc(var(--wide-gutter) + (var(--page-gutter) - var(--wide-gutter)) * var(--stack));
  position: fixed;
  /* Keep the entire fixed box away from Safari's top-edge tint probe.
     Padding on a full-width box at top: 0 still covers that probe. */
  top: calc(var(--safe-top) + 12px);
  left: 0;
  right: 0;
  z-index: 50;
  --nav-gap: 16px;
  --nav-width: 1048px;
  --nav-gutter: var(--hero-gutter);
  padding: calc(var(--nav-gap) - 12px) max(var(--nav-gutter), var(--safe-right))
    var(--nav-gap) max(var(--nav-gutter), var(--safe-left));
  pointer-events: none;
  transition: padding-block 0.42s cubic-bezier(0.32, 0.72, 0, 1);
}

.top-nav-wrap.scrolled {
  --nav-gap: 12px;
  --nav-width: 580px;
  --nav-gutter: 16px;
}

.top-nav {
  position: relative;
  pointer-events: auto;
  width: 100%;
  max-width: var(--nav-width);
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
  opacity: var(--links);
  display: flex;
  align-items: center;
  gap: 2px;
}

.nav-links:has(:focus-visible) {
  opacity: 1;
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
  opacity: calc(0.16 * var(--links));
}

.nav-tool-btn {
  width: 36px;
  height: 30px;
  border: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  color: inherit;
  opacity: 0.96;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.18s ease, opacity 0.18s ease, transform 0.14s ease;
}

.nav-settings-btn:has(+ :popover-open) {
  background: rgba(255, 255, 255, 0.18);
}

.scrolled .nav-settings-btn:has(+ :popover-open) {
  background: var(--surface-subtle-hover);
}

#lighthouse-settings {
  --settings-top: calc(var(--safe-top) + var(--nav-gap) + 50px);
  position: fixed;
  inset: var(--settings-top) max(var(--safe-right), var(--nav-gutter), (100% - var(--nav-width)) / 2) auto auto;
  margin: 0;
  width: min(360px, 100% - max(var(--safe-left), var(--nav-gutter)) - max(var(--safe-right), var(--nav-gutter)));
  max-height: calc(100dvh - var(--settings-top) - var(--safe-bottom) - 12px);
  overflow: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--border-nav);
  border-radius: var(--radius-card);
  background: color-mix(in srgb, var(--surface-card) 85%, transparent);
  backdrop-filter: blur(24px) saturate(145%);
  box-shadow: 0 8px 32px rgba(8, 12, 28, 0.16);
  text-shadow: none;
}

@media (prefers-reduced-motion: no-preference) {
  #lighthouse-settings {
    --closed-transform: translateY(-8px) scale(0.97);
    transform-origin: calc(100% - 62px) top;
    transform: var(--closed-transform);
    opacity: 0;
    pointer-events: none;
    transition-property: opacity, transform, display, overlay;
    transition-duration: 150ms;
    transition-timing-function: ease-out;
    transition-behavior: allow-discrete;
  }

  #lighthouse-settings:popover-open {
    transform: none;
    opacity: 1;
    pointer-events: auto;
    transition-duration: 250ms;
    transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
  }

  @starting-style {
    #lighthouse-settings:popover-open {
      transform: var(--closed-transform);
      opacity: 0;
    }
  }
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

/* A single resize can land on a phone width before the links fade out. */
@media (max-width: 575px) {
  .nav-links {
    min-width: 0;
    overflow: hidden;
  }
}
</style>
