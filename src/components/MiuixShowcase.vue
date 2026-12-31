<template>
  <section id="miuix" class="section-block">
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
              <MiuixIcon :icon="ChevronForward" weight="medium" :size="14" />
            </a>
            <a
              class="action-link"
              href="https://github.com/compose-miuix-ui/miuix"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{{ copy.ctaRepo }}</span>
              <MiuixIcon :icon="ChevronForward" weight="medium" :size="14" />
            </a>
          </div>
        </article>

        <!-- 2. Dynamic Color Live Playground (powered by miuix-vue) -->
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
                  :style="{ '--swatch': swatch.hex }"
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
            <div class="live-control-col">
              <div class="live-slider-head">
                <span>{{ copy.dynamicColor.sliderLabel }}</span>
                <span class="tabular">{{ Math.round(demoSlider) }}%</span>
              </div>
              <div
                @pointerdown.capture="onTouchSliderDown('demo', $event)"
                @pointercancel.capture="onTouchSliderCancel('demo')"
              >
                <MiuixSlider
                  v-model="demoSlider"
                  :min="0"
                  :max="100"
                  :step="1"
                  :aria-label="copy.dynamicColor.sliderLabel"
                />
              </div>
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
                  :viewBox="`0 0 ${item.vw} ${item.vh}`"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    :d="item.d"
                    :transform="`matrix(1 0 0 -1 0 ${item.vh})`"
                    fill="currentColor"
                    fill-rule="nonzero"
                    clip-rule="nonzero"
                  />
                </svg>
              </div>
            </div>

            <div class="weight-control-box">
              <div
                @pointerdown.capture="onTouchSliderDown('weight', $event)"
                @pointercancel.capture="onTouchSliderCancel('weight')"
              >
                <MiuixSlider
                  v-model="weightValue"
                  :min="150"
                  :max="700"
                  :step="0"
                  :show-key-points="true"
                  :key-points="weightKeyPoints"
                  :magnet-threshold="0.02"
                  :aria-label="copy.symbols.weightLabel"
                />
              </div>
              <div class="weight-head">
                <span>{{ copy.symbols.weightLabel }}</span>
                <span class="weight-value">{{ weightDisplayLabel }}</span>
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
            class="action-link"
            href="https://github.com/YuKongA/awesome-miuix#applications"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="`${copy.ecosystem.more} · Awesome Miuix`"
          >
            {{ copy.ecosystem.more }}
            <MiuixIcon :icon="ChevronForward" weight="medium" :size="14" />
          </a>
        </div>
        <div class="ecosystem-grid">
          <a
            v-for="app in copy.ecosystem.apps"
            :key="app.href"
            :href="app.href"
            target="_blank"
            rel="noopener noreferrer"
            class="surface-card eco-card"
          >
            <img class="eco-icon" :src="`/apps/${app.name}.svg`" alt="" width="48" height="48" />
            <div class="eco-content">
              <span class="eco-name">{{ app.name }}</span>
              <span class="eco-author">@{{ app.author }}</span>
              <p class="eco-desc">{{ app.desc }}</p>
            </div>
            <svg class="eco-link" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3 13 13 3M4 3h9v9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </a>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { MiuixIcon, MiuixSlider } from 'miuix-vue'
import SpringSwitch from './SpringSwitch.vue'
import {
  ChevronForward,
  CloudFill,
  FolderFill,
  Messages,
  Music,
  NotesFill,
  Play,
  Search,
  Settings,
} from 'miuix-vue/icons'
import StarCount from './StarCount.vue'

defineProps({
  copy: { type: Object, required: true },
  accent: { type: String, required: true },
})

const emit = defineEmits(['update:accent'])

const accents = [
  { id: 'blue', name: 'Miuix Blue', hex: '#3482ff' },
  { id: 'amber', name: 'Lighthouse Amber', hex: '#e69138' },
  { id: 'violet', name: 'Twilight Violet', hex: '#7a63ff' },
  { id: 'emerald', name: 'Pine Emerald', hex: '#23a974' },
  { id: 'rose', name: 'Sunset Rose', hex: '#df5a78' },
]

const demoToggle = ref(true)
const demoSlider = ref(72)

// Restore slider value if the browser cancels a touch gesture to scroll vertically
const touchSnapshots = { demo: null, weight: null }
const onTouchSliderDown = (key, e) => {
  if (e.pointerType !== 'touch') {
    touchSnapshots[key] = null
    return
  }
  touchSnapshots[key] = key === 'demo' ? demoSlider.value : weightValue.value
}
const onTouchSliderCancel = (key) => {
  const prev = touchSnapshots[key]
  if (prev == null) return
  touchSnapshots[key] = null
  if (key === 'demo') demoSlider.value = prev
  else weightValue.value = prev
}

const weightMin = 150
const weightMax = 700
const weightStops = [
  { w: 250, key: 'light', name: 'Light' },
  { w: 305, key: 'normal', name: 'Normal' },
  { w: 330, key: 'regular', name: 'Regular' },
  { w: 430, key: 'medium', name: 'Medium' },
  { w: 500, key: 'demibold', name: 'Demibold' },
]

const weightKeyPoints = [weightMin, ...weightStops.map((s) => s.w), weightMax]
const weightValue = ref(330)
const animatedWeight = ref(330)

let weightVel = 0
let weightRaf = 0
let weightLastTime = 0

const startWeightSpring = () => {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduced) {
    animatedWeight.value = weightValue.value
    weightVel = 0
    return
  }
  if (weightRaf) return
  weightLastTime = performance.now()

  const tick = (now) => {
    const rawDt = Math.min((now - weightLastTime) / 1000, 0.032)
    weightLastTime = now
    const target = weightValue.value
    const stiffness = 360
    const damping = 2 * 0.96 * Math.sqrt(stiffness)

    let x = animatedWeight.value
    let v = weightVel
    const steps = Math.max(1, Math.ceil(rawDt / 0.008))
    const dt = rawDt / steps

    for (let i = 0; i < steps; i++) {
      const accel = stiffness * (target - x) - damping * v
      v += accel * dt
      x += v * dt
    }

    if (Math.abs(target - x) < 0.08 && Math.abs(v) < 0.15) {
      animatedWeight.value = target
      weightVel = 0
      weightRaf = 0
      return
    }

    animatedWeight.value = Math.max(weightMin, Math.min(weightMax, x))
    weightVel = v
    weightRaf = requestAnimationFrame(tick)
  }

  weightRaf = requestAnimationFrame(tick)
}

watch(weightValue, () => startWeightSpring())

onBeforeUnmount(() => {
  if (weightRaf) {
    cancelAnimationFrame(weightRaf)
    weightRaf = 0
  }
})

const weightDisplayLabel = computed(() => {
  const rounded = Math.round(weightValue.value)
  const exact = weightStops.find((s) => Math.abs(s.w - rounded) <= 2)
  return exact ? `${exact.name} · ${exact.w}` : String(rounded)
})

const normalizeIconPath = (d) => {
  const tokens = d.match(/[MLHVQZ]|[-+]?\d*\.?\d+/g) || []
  const cmds = []
  const nums = []
  let cx = 0
  let cy = 0
  let i = 0
  while (i < tokens.length) {
    const cmd = tokens[i++]
    if (cmd === 'M' || cmd === 'L') {
      cx = +tokens[i++]
      cy = +tokens[i++]
      cmds.push(cmd)
      nums.push(cx, cy)
    } else if (cmd === 'H') {
      cx = +tokens[i++]
      cmds.push('L')
      nums.push(cx, cy)
    } else if (cmd === 'V') {
      cy = +tokens[i++]
      cmds.push('L')
      nums.push(cx, cy)
    } else if (cmd === 'Q') {
      const x1 = +tokens[i++]
      const y1 = +tokens[i++]
      cx = +tokens[i++]
      cy = +tokens[i++]
      cmds.push('Q')
      nums.push(x1, y1, cx, cy)
    } else if (cmd === 'Z') {
      cmds.push('Z')
    }
  }
  return { cmds, nums }
}

const buildInterpolatedPath = (cmds, a, b, t) => {
  const out = []
  let n = 0
  for (let i = 0; i < cmds.length; i++) {
    const cmd = cmds[i]
    if (cmd === 'Z') {
      out.push('Z')
    } else if (cmd === 'Q') {
      const x1 = (a[n] + (b[n] - a[n]) * t).toFixed(1)
      const y1 = (a[n + 1] + (b[n + 1] - a[n + 1]) * t).toFixed(1)
      const x2 = (a[n + 2] + (b[n + 2] - a[n + 2]) * t).toFixed(1)
      const y2 = (a[n + 3] + (b[n + 3] - a[n + 3]) * t).toFixed(1)
      out.push(`Q${x1} ${y1} ${x2} ${y2}`)
      n += 4
    } else {
      const x = (a[n] + (b[n] - a[n]) * t).toFixed(1)
      const y = (a[n + 1] + (b[n + 1] - a[n + 1]) * t).toFixed(1)
      out.push(`${cmd}${x} ${y}`)
      n += 2
    }
  }
  return out.join('')
}

const smoothQuarterPath = (x, y, r, right = 320, bottom = 128) => {
  const f = (v) => v.toFixed(2)
  // Exact tangent-continuous top-left G2 smooth corner (cornerSmoothing = 0.6)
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

const rawSymbols = [
  { name: 'Play', icon: Play },
  { name: 'Settings', icon: Settings },
  { name: 'Search', icon: Search },
  { name: 'Music', icon: Music },
  { name: 'CloudFill', icon: CloudFill },
  { name: 'Messages', icon: Messages },
  { name: 'FolderFill', icon: FolderFill },
  { name: 'NotesFill', icon: NotesFill },
]

const parsedSymbols = rawSymbols.map(({ name, icon }) => {
  const masters = weightStops.map((s) => {
    const g = icon[s.key]
    return { vw: g.vw, vh: g.vh, ...normalizeIconPath(g.d) }
  })
  return { name, cmds: masters[0].cmds, masters }
})

const renderedSymbols = computed(() => {
  const w = animatedWeight.value
  let seg = 0
  while (seg < weightStops.length - 2 && w > weightStops[seg + 1].w) {
    seg++
  }
  const s0 = weightStops[seg].w
  const s1 = weightStops[seg + 1].w
  // Exact interpolation between [250..500] masters; softened extrapolation for 150..250 and 500..700
  let t = (w - s0) / (s1 - s0)
  if (t < 0) t *= 0.48
  else if (t > 1) t = 1 + (t - 1) * 0.72

  return parsedSymbols.map((sym) => {
    const m0 = sym.masters[seg]
    const m1 = sym.masters[seg + 1]
    return {
      name: sym.name,
      vw: +(m0.vw + (m1.vw - m0.vw) * t).toFixed(1),
      vh: +(m0.vh + (m1.vh - m0.vh) * t).toFixed(1),
      d: buildInterpolatedPath(sym.cmds, m0.nums, m1.nums, t),
    }
  })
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

.live-control-row,
.live-slider-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--fs-meta);
  color: var(--text-primary);
}

.live-control-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tabular {
  font-variant-numeric: tabular-nums;
  color: var(--text-secondary);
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
  font-variant-numeric: tabular-nums;
  color: var(--text-secondary);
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
  margin: -9px -6px 7px 4px;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.4;
  color: var(--text-secondary);
}

.ecosystem-head h3 {
  font: inherit;
}

.ecosystem-head .action-link {
  min-height: 32px;
  font-size: inherit;
}

@media (hover: hover) and (pointer: fine) {
  .ecosystem-head .action-link:hover {
    color: var(--accent);
    background: none;
  }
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

.eco-icon {
  border-radius: 25%;
  outline: 1px solid var(--border-subtle);
  outline-offset: -1px;
}

.eco-content {
  grid-column: 1 / -1;
  overflow-wrap: anywhere;
}

.eco-name {
  display: block;
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.4;
}

.eco-author {
  font-size: var(--fs-meta);
  color: var(--text-secondary);
}

.eco-desc {
  margin-top: 8px;
  font-size: 0.875rem;
  color: var(--text-secondary);
  line-height: 1.5;
}

.eco-link {
  grid-area: 1 / 2;
  color: var(--text-secondary);
  transition: transform 0.18s ease-out;
}

@media (hover: hover) {
  .eco-card:hover {
    background-color: color-mix(in srgb, var(--surface-card) 95%, var(--text-primary));
  }

  .eco-card:hover .eco-link {
    transform: translate(2px, -2px);
  }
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

  .eco-content, .eco-link {
    grid-area: auto;
  }

  .eco-desc {
    margin-top: 4px;
  }
}
</style>
