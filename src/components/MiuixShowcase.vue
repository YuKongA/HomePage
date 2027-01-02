<template>
  <div class="container">
      <header class="section-head">
        <h2 class="section-title">{{ copy.title }}</h2>
      </header>

      <div class="miuix-bento">
        <!-- 1. Flagship Overview Card -->
        <article class="surface-card bento-card bento-hero">
          <div class="bento-hero-top">
            <img
              src="/miuix-icon.webp"
              alt="Miuix"
              width="48"
              height="48"
              loading="lazy"
              decoding="async"
              class="miuix-logo"
            />
            <StarCount :count="copy.stars" />
          </div>

          <div class="bento-hero-body">
            <h3>{{ copy.overviewTitle }}</h3>
            <p class="bento-hero-desc">{{ copy.overviewDesc }}</p>
            <p class="platform-line" :aria-label="copy.platformsLabel">
              {{ copy.platforms.join(' · ') }}
            </p>
          </div>

          <div class="bento-hero-actions">
            <a
              class="action-btn action-btn--primary"
              href="https://compose-miuix-ui.github.io/miuix/"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ copy.ctaDocs }}
            </a>
            <a
              class="action-link"
              href="https://compose-miuix-ui.github.io/miuix-wasmJs/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{{ copy.ctaDemo }}</span>
              <AppIcon :icon="ChevronForward" :size="14" />
            </a>
            <a
              class="action-link"
              href="https://github.com/compose-miuix-ui/miuix"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{{ copy.ctaRepo }}</span>
              <AppIcon :icon="ChevronForward" :size="14" />
            </a>
          </div>
        </article>

        <!-- 2. Dynamic Color Live Playground -->
        <article class="surface-card bento-card bento-dynamic">
          <div class="live-controls">
            <div class="live-control-row">
              <span>{{ copy.dynamicColor.accentLabel }}</span>
              <div class="swatch-row" role="radiogroup" :aria-label="copy.dynamicColor.accentLabel">
                <button
                  v-for="swatch in accents"
                  :key="swatch.id"
                  type="button"
                  role="radio"
                  :aria-checked="accent === swatch.hex"
                  :aria-label="swatch.name"
                  class="swatch-btn"
                  :class="{ active: accent === swatch.hex }"
                  :style="{ '--swatch': swatch.id === 'blue' ? 'var(--miuix-blue)' : swatch.hex }"
                  @click="emit('update:accent', swatch.hex)"
                >
                  <span class="swatch-inner"></span>
                </button>
              </div>
            </div>
            <div class="live-divider" aria-hidden="true"></div>
            <div class="live-control-row">
              <span>{{ copy.dynamicColor.toggleLabel }}</span>
              <SpringSwitch v-model="demoToggle" :aria-label="copy.dynamicColor.toggleLabel" />
            </div>
            <div class="live-divider" aria-hidden="true"></div>
            <div class="live-control-row">
              <span>{{ copy.dynamicColor.sliderLabel }}</span>
              <SpringSlider
                v-model="demoSlider"
                class="live-slider"
                :min="0"
                :max="100"
                :step="1"
                :aria-label="copy.dynamicColor.sliderLabel"
                :aria-valuetext="`${Math.round(demoSlider)}%`"
              />
            </div>
          </div>

          <div class="card-head">
            <h3>{{ copy.dynamicColor.title }}</h3>
            <p>{{ copy.dynamicColor.desc }}</p>
          </div>
        </article>

        <!-- 3. Continuous Corners Visual (Quarter of a G2 Smooth Rounded Rectangle) -->
        <article class="surface-card bento-card bento-corners">
          <div class="corners-stage" aria-hidden="true">
            <svg class="corners-svg" viewBox="0 0 320 128" fill="none">
              <path
                :d="quarterFillPath"
                fill="currentColor"
                fill-opacity="0.065"
              />
              <path
                v-for="layer in cornerLayers"
                :key="layer.r"
                :d="layer.d"
                stroke="currentColor"
                :stroke-opacity="layer.opacity"
                :stroke-width="layer.width"
              />
            </svg>
          </div>
          <div class="card-head">
            <h3>{{ copy.corners.title }}</h3>
            <p>{{ copy.corners.desc }}</p>
          </div>
        </article>

        <!-- 4. Variable Symbols Interactive Card (continuous variable optical weights) -->
        <article class="surface-card bento-card bento-symbols">
          <div class="symbols-stage">
            <div class="symbols-grid">
              <div v-for="item in renderedSymbols" :key="item.name" class="symbol-cell">
                <svg
                  class="variable-symbol-svg"
                  viewBox="0 0 1330 1330"
                  fill="none"
                  aria-hidden="true"
                >
                  <path :d="item.d" fill="currentColor" />
                </svg>
              </div>
            </div>

            <div class="weight-control-box">
              <SpringSlider
                v-model="weightValue"
                :min="SYMBOL_MIN_WEIGHT"
                :max="SYMBOL_MAX_WEIGHT"
                :key-step="10"
                :key-points="weightKeyPoints"
                :magnet-threshold="0.02"
                :aria-label="copy.symbols.weightLabel"
                :aria-valuetext="weightDisplayLabel"
              />
              <div class="weight-head">
                <span>{{ copy.symbols.weightLabel }}</span>
                <span class="weight-value">
                  <template v-if="weightStop">
                    <span>{{ weightStop.name }}</span>
                    <span class="weight-sep" aria-hidden="true">·</span>
                  </template>
                  <TabularNumber :value="weightNumber" />
                </span>
              </div>
            </div>
          </div>

          <div class="card-head">
            <h3>{{ copy.symbols.title }}</h3>
            <p>{{ copy.symbols.desc }}</p>
          </div>
        </article>
      </div>

      <!-- Community Apps -->
      <div class="ecosystem-block">
        <div class="ecosystem-head">
          <h3>{{ copy.ecosystem.title }}</h3>
          <a
            class="action-link more-link"
            href="https://github.com/YuKongA/awesome-miuix#applications"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="copy.ecosystem.moreLabel"
          >
            {{ copy.ecosystem.more }}
            <AppIcon :icon="ChevronForward" :size="14" />
          </a>
        </div>
        <div class="ecosystem-grid">
          <a
            v-for="app in copy.ecosystem.apps"
            :key="app.href"
            :href="app.href"
            target="_blank"
            rel="noopener noreferrer"
            class="surface-card surface-link eco-card"
          >
            <img class="app-icon" :src="`/apps/${app.name}.svg`" alt="" width="48" height="48" loading="lazy" decoding="async" />
            <div class="eco-content">
              <span class="eco-name">{{ app.name }}</span>
              <span class="eco-author">@{{ app.author }}</span>
              <p class="eco-desc">{{ app.desc }}</p>
            </div>
            <ExternalArrow />
          </a>
        </div>
      </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useSpring } from '../composables/useSpring.js'
import { ChevronForward } from '../data/uiIcons.js'
import { showcaseSymbols } from '../data/showcaseSymbols.js'
import {
  SYMBOL_MAX_WEIGHT,
  SYMBOL_MIN_WEIGHT,
  SYMBOL_REGULAR_WEIGHT,
  buildSymbolPath,
  decodeSymbolOutline,
} from '../utils/variableSymbols.js'
import AppIcon from './AppIcon.vue'
import SpringSlider from './SpringSlider.vue'
import SpringSwitch from './SpringSwitch.vue'
import ExternalArrow from './ExternalArrow.vue'
import StarCount from './StarCount.vue'
import TabularNumber from './TabularNumber.vue'

defineProps({
  copy: { type: Object, required: true },
  accent: { type: String, required: true },
})

const emit = defineEmits(['update:accent'])

const accents = [
  { id: 'rose', name: 'Sunset Rose', hex: '#df5a78' },
  { id: 'amber', name: 'Lighthouse Amber', hex: '#e69138' },
  { id: 'emerald', name: 'Pine Emerald', hex: '#23a974' },
  { id: 'teal', name: 'Harbor Teal', hex: '#1698b0' },
  { id: 'blue', name: 'Miuix Blue', hex: '#3482ff' },
  { id: 'violet', name: 'Twilight Violet', hex: '#7a63ff' },
]

const demoToggle = ref(true)
const demoSlider = ref(72)

const weightStops = [
  { w: 250, name: 'Light' },
  { w: 305, name: 'Normal' },
  { w: SYMBOL_REGULAR_WEIGHT, name: 'Regular' },
  { w: 430, name: 'Medium' },
  { w: 500, name: 'Demibold' },
]

const weightKeyPoints = [SYMBOL_MIN_WEIGHT, ...weightStops.map((s) => s.w), SYMBOL_MAX_WEIGHT]
const weightValue = ref(SYMBOL_REGULAR_WEIGHT)
const animatedWeight = useSpring(() => weightValue.value, {
  stiffness: 360,
  dampingRatio: 0.96,
  min: SYMBOL_MIN_WEIGHT,
  max: SYMBOL_MAX_WEIGHT,
  threshold: 0.08,
  velocityThreshold: 0.15,
})

const weightStop = computed(() => {
  const rounded = Math.round(weightValue.value)
  return weightStops.find((s) => Math.abs(s.w - rounded) <= 2) ?? null
})

const weightNumber = computed(() =>
  String(weightStop.value ? weightStop.value.w : Math.round(weightValue.value))
)

const weightDisplayLabel = computed(() =>
  weightStop.value ? `${weightStop.value.name} · ${weightStop.value.w}` : weightNumber.value
)

const smoothQuarterPath = (x, y, r, right = 320, bottom = 128) => {
  const f = (v) => v.toFixed(2)
  // Tangent-continuous top-left G2 smooth corner (cornerSmoothing = 0.6)
  return [
    `M ${f(x)} ${f(bottom)}`,
    `L ${f(x)} ${f(y + 1.1777 * r)}`,
    `C ${f(x)} ${f(y + 0.9409 * r)} ${f(x)} ${f(y + 0.7599 * r)} ${f(x + 0.109 * r)} ${f(y + 0.546 * r)}`,
    `C ${f(x + 0.2049 * r)} ${f(y + 0.3578 * r)} ${f(x + 0.3578 * r)} ${f(y + 0.2049 * r)} ${f(x + 0.546 * r)} ${f(y + 0.109 * r)}`,
    `C ${f(x + 0.7599 * r)} ${f(y)} ${f(x + 0.9409 * r)} ${f(y)} ${f(x + 1.1777 * r)} ${f(y)}`,
    `L ${f(right)} ${f(y)}`,
  ].join(' ')
}

const cornerLayers = [
  { r: 82, d: smoothQuarterPath(18, 10, 82), opacity: 0.92, width: 1.75 },
  { r: 66, d: smoothQuarterPath(34, 26, 66), opacity: 0.46, width: 1.35 },
  { r: 50, d: smoothQuarterPath(50, 42, 50), opacity: 0.26, width: 1.25 },
  { r: 34, d: smoothQuarterPath(66, 58, 34), opacity: 0.14, width: 1.15 },
]

const quarterFillPath = `${cornerLayers[0].d} L 320 128 Z`

const decodedSymbols = showcaseSymbols.map(({ name, data }) => ({
  name,
  outline: decodeSymbolOutline(data),
}))

const renderedSymbols = computed(() => {
  const weight = animatedWeight.value
  return decodedSymbols.map(({ name, outline }) => ({
    name,
    d: buildSymbolPath(outline, weight),
  }))
})
</script>

<style scoped>
.miuix-bento {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 16px;
}

.bento-card {
  padding: 24px 26px 21px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 20px;
}

.card-head h3,
.bento-hero-body h3 {
  font-size: var(--fs-title);
  font-weight: 650;
  line-height: 1.3;
  color: var(--text-primary);
}

.card-head p,
.bento-hero-desc {
  margin-top: 6px;
  font-size: var(--fs-body);
  color: var(--text-secondary);
  line-height: 1.6;
}

/* 1. Flagship Overview */
.bento-hero {
  grid-column: span 7;
  padding: 26px;
  justify-content: flex-start;
  gap: 0;
}

.bento-hero-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.bento-hero-body {
  margin-top: 20px;
}

.miuix-logo {
  width: 48px;
  height: 48px;
  aspect-ratio: 1;
  flex-shrink: 0;
  object-fit: contain;
}

.platform-line {
  margin-top: 12px;
  font-size: var(--fs-meta);
  font-weight: 500;
  color: var(--text-muted);
}

.bento-hero-actions {
  margin-top: auto;
  padding-top: 24px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.bento-hero-actions .action-btn--primary {
  margin-right: 6px;
}

/* 2. Dynamic Color Live Playground */
.bento-dynamic {
  grid-column: span 5;
  gap: 18px;
  --m-color-secondary: var(--m-color-slider-background);
}

.symbols-stage {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 18px;
  padding: 4px 0 2px;
}

.swatch-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.swatch-btn {
  width: 26px;
  height: 26px;
  padding: 3px;
  border-radius: 50%;
  border: 2px solid transparent;
  background: transparent;
  cursor: pointer;
  transition: transform 0.16s ease, border-color 0.18s ease;
}

.swatch-btn:hover {
  transform: scale(1.08);
}

.swatch-btn.active {
  border-color: var(--swatch);
}

.swatch-inner {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: var(--swatch);
}

.live-controls {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.live-divider {
  height: 1px;
  background: var(--border-subtle);
}

.live-control-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 28px;
  font-size: var(--fs-meta);
  color: var(--text-primary);
}

.live-control-row > span {
  flex-shrink: 0;
}

.live-control-row .live-slider {
  width: 196px;
  flex: 0 1 196px;
}

/* 3. Continuous Corners */
.bento-corners {
  grid-column: span 5;
}

.corners-stage {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
}

.corners-svg {
  width: 100%;
  height: auto;
  display: block;
}

/* 4. Variable Symbols */
.bento-symbols {
  grid-column: span 7;
}

.symbols-grid {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 10px;
}

.symbol-cell {
  aspect-ratio: 1;
  border-radius: var(--radius-inner);
  background: var(--surface-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-primary);
}

.variable-symbol-svg {
  width: 24px;
  height: 24px;
  display: block;
}

.weight-control-box {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.weight-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  font-size: var(--fs-meta);
  color: var(--text-primary);
}

.weight-value {
  display: inline-flex;
  align-items: baseline;
  font-variant-numeric: tabular-nums;
  color: var(--text-secondary);
}

.weight-sep {
  margin: 0 0.35em;
}

/* Community Apps Block */
.ecosystem-block {
  margin-top: 24px;
}

.ecosystem-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: -9px 0 7px 4px;
  font-size: var(--fs-meta);
  font-weight: 500;
  line-height: 1.4;
  color: var(--text-secondary);
}

.ecosystem-head h3 {
  font: inherit;
}

.ecosystem-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.eco-card {
  display: grid;
  grid-template-columns: 1fr auto;
  grid-template-rows: auto 1fr;
  align-items: start;
  gap: 16px;
  padding: 20px;
}

.eco-content {
  grid-column: 1 / -1;
  overflow-wrap: anywhere;
}

.eco-name {
  display: block;
  font-size: var(--fs-title);
  font-weight: 650;
  line-height: 1.3;
}

.eco-author {
  font-size: var(--fs-meta);
  color: var(--text-secondary);
}

.eco-desc {
  margin-top: 8px;
  font-size: var(--fs-body);
  color: var(--text-secondary);
}

.eco-card .external-arrow {
  grid-area: 1 / 2;
}

@media (max-width: 960px) {
  .ecosystem-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .bento-hero,
  .bento-dynamic,
  .bento-corners,
  .bento-symbols {
    grid-column: span 12;
  }

  .symbols-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .ecosystem-grid {
    grid-template-columns: 1fr;
  }

  .eco-card {
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-rows: auto;
    gap: 12px;
    padding: 16px;
  }

  .eco-content, .eco-card .external-arrow {
    grid-area: auto;
  }

  .eco-desc {
    margin-top: 4px;
  }
}
</style>
