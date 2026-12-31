<template>
  <div
    class="hud-card"
    :class="{
      'hud-card--lit': isLit,
      'hud-card--day': atmosphere === 'day',
      'hud-card--expanded': expanded,
    }"
    :style="cardStyle"
  >
    <!-- Header row: Clickable toggle area (Icon + Title/Status + Chevron) + MiuixSwitch -->
    <div class="hud-header">
      <button
        type="button"
        class="hud-header-toggle"
        :aria-expanded="expanded"
        aria-controls="hud-settings-drawer"
        @click="expanded = !expanded"
      >
        <span class="hud-icon-badge" :style="badgeStyle" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            class="hud-sun-icon"
            :style="sunIconStyle"
            fill="none"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <circle cx="12" cy="12" r="4.2" />
            <g class="hud-sun-rays" :class="{ 'hud-sun-rays--off': !isLit }">
              <line x1="12" y1="4.7" x2="12" y2="2.5" pathLength="1" />
              <line x1="12" y1="19.3" x2="12" y2="21.5" pathLength="1" />
              <line x1="4.7" y1="12" x2="2.5" y2="12" pathLength="1" />
              <line x1="19.3" y1="12" x2="21.5" y2="12" pathLength="1" />
              <line x1="6.84" y1="6.84" x2="5.28" y2="5.28" pathLength="1" />
              <line x1="17.16" y1="17.16" x2="18.72" y2="18.72" pathLength="1" />
              <line x1="17.16" y1="6.84" x2="18.72" y2="5.28" pathLength="1" />
              <line x1="6.84" y1="17.16" x2="5.28" y2="18.72" pathLength="1" />
            </g>
          </svg>
        </span>
        <span class="hud-titles">
          <span class="hud-title-line">
            <span class="hud-title">{{ copy.title }}</span>
            <MiuixIcon
              :icon="ChevronForward"
              weight="medium"
              :size="13"
              class="hud-chevron"
              :class="{ rotated: expanded }"
            />
          </span>
          <span class="hud-status">
            {{ statusText }}
          </span>
        </span>
      </button>

      <div class="hud-switch-wrap">
        <SpringSwitch
          :model-value="lit"
          :aria-label="copy.title"
          @update:model-value="handleToggle"
        />
      </div>
    </div>

    <!-- Collapsible Settings Drawer (collapsed by default) -->
    <div
      id="hud-settings-drawer"
      class="hud-drawer"
      :class="{ open: expanded }"
      :aria-hidden="!expanded"
      :inert="!expanded"
      @transitionrun.self="onDrawerMotion"
      @transitionend.self="onDrawerMotion"
      @transitioncancel.self="onDrawerMotion"
    >
      <div class="hud-drawer-inner">
        <div class="hud-divider" aria-hidden="true"></div>

        <!-- Brightness row -->
        <div class="hud-control-group">
          <div class="hud-row-label">
            <span class="hud-label-group">
              <span>{{ copy.brightness }}</span>
              <button
                v-if="Math.round(brightness) !== defaultBrightness"
                type="button"
                class="hud-mini-btn"
                :aria-label="copy.resetBrightness"
                :title="copy.resetBrightness"
                @click="emit('reset-brightness')"
              >
                <MiuixIcon :icon="Reset" weight="medium" :size="12" />
              </button>
            </span>
            <span class="hud-value">{{ Math.round(brightness) }}%</span>
          </div>

          <HudSlider
            :model-value="brightness"
            :display-value="displayBrightness"
            :min="0"
            :max="100"
            :key-step="2"
            :aria-label="copy.brightness"
            :aria-valuetext="`${Math.round(brightness)}%`"
            @update:model-value="emitBrightness"
            @dragging="brightDragging = $event"
          />
        </div>

        <div class="hud-divider" aria-hidden="true"></div>

        <!-- 24-Hour Time & Cycle row -->
        <div class="hud-control-group">
          <div class="hud-row-label">
            <span class="hud-label-group">
              <span>{{ copy.time }}</span>
              <button
                type="button"
                class="hud-mini-btn"
                :class="{ active: cycling }"
                :aria-pressed="cycling"
                :aria-label="cycling ? copy.cycleStop : copy.cycleStart"
                :title="cycling ? copy.cycleStop : copy.cycleStart"
                @click="emit('toggle-cycle')"
              >
                <MiuixIcon :icon="cycling ? Pause : Play" weight="medium" :size="12" />
                <span v-if="cycling" class="hud-cycle-text">{{ copy.cycleBadge }}</span>
              </button>
              <button
                v-if="!isLive"
                type="button"
                class="hud-mini-btn"
                :aria-label="copy.resetTime"
                :title="copy.resetTime"
                @click="emit('reset-time')"
              >
                <MiuixIcon :icon="Reset" weight="medium" :size="12" />
              </button>
            </span>
            <span class="hud-value">{{ periodLabel }} · {{ formattedClock }}</span>
          </div>

          <HudSlider
            :model-value="Math.min(hour, lastHour)"
            :display-value="displayHour"
            :min="0"
            :max="lastHour"
            :key-step="0.5"
            :aria-label="copy.time"
            :aria-valuetext="`${periodLabel} ${formattedClock}`"
            @update:model-value="onTimeInput"
            @dragging="timeDragging = $event"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { MiuixIcon } from 'miuix-vue'
import { ChevronForward, Pause, Play, Reset } from 'miuix-vue/icons'
import { useSpring } from '../composables/useSpring.js'
import HudSlider from './HudSlider.vue'
import SpringSwitch from './SpringSwitch.vue'

const props = defineProps({
  lit: { type: Boolean, default: true },
  brightness: { type: Number, default: 82 },
  defaultBrightness: { type: Number, default: 82 },
  hour: { type: Number, default: 18 },
  cycling: { type: Boolean, default: false },
  isLive: { type: Boolean, default: true },
  atmosphere: { type: String, default: 'dusk' },
  cardStyle: { type: Object, default: () => ({}) },
  copy: { type: Object, required: true },
})

const emit = defineEmits([
  'update:lit',
  'update:brightness',
  'update:hour',
  'toggle-cycle',
  'reset-time',
  'reset-brightness',
  'drawer-motion',
])

const expanded = ref(false)
const lastHour = 23 + 59 / 60

function onDrawerMotion(event) {
  if (event.propertyName === 'grid-template-rows') emit('drawer-motion', event.type === 'transitionrun')
}

// ---- Reusable 3D-safe damped springs ----
let brightDragging = false
const displayBrightness = useSpring(() => props.brightness, {
  stiffness: () => (brightDragging ? 1755 : 322),
  dampingRatio: () => (brightDragging ? 0.9 : 0.96),
  min: 0,
  max: 100,
  threshold: 0.03,
  velocityThreshold: 0.05,
})

let timeDragging = false
const displayHour = useSpring(() => props.hour, {
  stiffness: () => (timeDragging ? 1755 : 322),
  dampingRatio: () => (timeDragging ? 0.9 : 0.96),
  min: 0,
  max: 24,
  threshold: 0.008,
  velocityThreshold: 0.02,
  // The local clock wraps at midnight. Don't animate backwards through the day.
  shouldSnap: (target, current) => props.cycling || (props.isLive && Math.abs(target - current) > 12),
})

const isLit = computed(() => props.lit && props.brightness > 0)
const effectiveLevel = computed(() => (props.lit ? props.brightness / 100 : 0))
const normalizedBrightness = computed(() =>
  Math.max(0, Math.min(100, displayBrightness.value)) / 100
)

const formattedClock = computed(() => {
  const totalMins = Math.min(1439, Math.floor(props.hour * 60 + 1e-8))
  const hh = String(Math.floor(totalMins / 60)).padStart(2, '0')
  const mm = String(totalMins % 60).padStart(2, '0')
  return `${hh}:${mm}`
})

const periodLabel = computed(() => {
  const h = ((props.hour % 24) + 24) % 24
  if (h >= 5.0 && h < 7.0) return props.copy.periods.dawn
  if (h >= 7.0 && h < 17.35) return props.copy.periods.day
  if (h >= 17.35 && h < 19.5) return props.copy.periods.dusk
  return props.copy.periods.night
})

const statusText = computed(() => {
  if (!isLit.value) return props.copy.statusOff
  if (expanded.value) return props.copy.statusOn
  return `${props.copy.statusOn} · ${Math.round(props.brightness)}%`
})

const badgeStyle = computed(() => {
  const lvl = effectiveLevel.value
  if (lvl <= 0.01) return {}
  if (props.atmosphere === 'day') {
    return {
      backgroundColor: `rgba(217, 130, 24, ${(0.12 + lvl * 0.1).toFixed(3)})`,
      color: '#b8680a',
    }
  }
  return {
    backgroundColor: `rgba(245, 174, 66, ${(0.14 + lvl * 0.14).toFixed(3)})`,
    color: `rgb(255, ${Math.round(212 - lvl * 22)}, ${Math.round(132 - lvl * 36)})`,
  }
})

const sunIconStyle = computed(() => {
  const p = normalizedBrightness.value
  const deg = p * 180
  const scale = 0.92 + p * 0.14
  return {
    transform: `rotate(${deg.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
  }
})

const handleToggle = (val) => {
  emit('update:lit', val)
  if (val && props.brightness <= 0) {
    emit('update:brightness', 65)
  }
}

const emitBrightness = (val) => {
  const clamped = Math.round(Math.max(0, Math.min(100, val)))
  if (clamped !== props.brightness) emit('update:brightness', clamped)
  if ((clamped > 0) !== props.lit) emit('update:lit', clamped > 0)
}

const onTimeInput = (val) => {
  const snapped = Math.round(val * 60) / 60
  emit('update:hour', Math.max(0, Math.min(lastHour, snapped)))
}
</script>

<style scoped>
.hud-card {
  position: relative;
  overflow: hidden;
  border-radius: var(--panel-radius);
  padding: var(--panel-padding);
  background: rgba(18, 26, 46, 0.56);
  backdrop-filter: blur(28px) saturate(155%);
  border: 1px solid rgba(255, 255, 255, 0.07);
  color: #f6f8ff;
  transform-origin: 50% calc(100% + var(--panel-gap) / 2);
  will-change: transform;
  transition:
    transform var(--tilt-duration) cubic-bezier(0.22, 1, 0.36, 1),
    background-color 0.45s cubic-bezier(0.32, 0.72, 0, 1),
    border-color 0.45s cubic-bezier(0.32, 0.72, 0, 1),
    color 0.45s cubic-bezier(0.32, 0.72, 0, 1);

  --m-color-slider-background: rgba(255, 255, 255, 0.16);
  --m-color-secondary: var(--m-color-slider-background);
}

.hud-card--day {
  background: rgba(255, 255, 255, 0.66);
  border-color: rgba(255, 255, 255, 0.32);
  color: #141c2e;

  --m-color-slider-background: rgba(20, 36, 68, 0.11);
  --m-color-secondary: var(--m-color-slider-background);
}

.hud-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.hud-header-toggle {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  border-radius: 14px;
}

.hud-icon-badge {
  width: var(--badge-size);
  height: var(--badge-size);
  flex-shrink: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.11);
  color: rgba(255, 255, 255, 0.76);
  transition: background-color 0.3s ease, color 0.3s ease;
}

.hud-card--day .hud-icon-badge {
  background: rgba(20, 36, 68, 0.07);
  color: rgba(20, 36, 68, 0.68);
}

.hud-sun-icon {
  width: 22px;
  height: 22px;
  will-change: transform;
}

.hud-sun-rays line {
  stroke-dasharray: 1 2;
  stroke-dashoffset: 0;
  transition: stroke-dashoffset 0.35s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.3s ease;
}

.hud-sun-rays--off line {
  stroke-dashoffset: 0.65;
  opacity: 0.72;
}

.hud-titles {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.hud-title-line {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.hud-title {
  font-size: var(--fs-title);
  font-weight: 650;
  line-height: 1.3;
  letter-spacing: -0.01em;
}

.hud-chevron {
  opacity: 0.6;
  transform: rotate(90deg);
  transition: transform 0.26s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.18s ease;
}

@media (hover: hover) {
  .hud-header-toggle:hover .hud-chevron {
    opacity: 0.95;
  }
}

.hud-chevron.rotated {
  transform: rotate(-90deg);
}

.hud-status {
  margin-top: 2px;
  font-size: var(--fs-meta);
  font-variant-numeric: tabular-nums;
  opacity: 0.92;
}

.hud-switch-wrap {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

/* Smooth collapsible drawer */
.hud-drawer {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows 0.3s cubic-bezier(0.32, 0.72, 0, 1),
    opacity 0.22s ease;
}

.hud-drawer.open {
  grid-template-rows: 1fr;
  opacity: 1;
}

.hud-drawer-inner {
  overflow: hidden;
  min-height: 0;
}

.hud-divider {
  height: 1px;
  margin: 16px 0;
  background: rgba(255, 255, 255, 0.12);
}

.hud-card--day .hud-divider {
  background: rgba(20, 36, 68, 0.09);
}

.hud-row-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
  font-size: var(--fs-body);
  font-weight: 500;
}

.hud-label-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.hud-mini-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 24px;
  min-width: 24px;
  padding: 0 7px;
  border: 0;
  border-radius: var(--radius-pill);
  background: rgba(255, 255, 255, 0.12);
  color: inherit;
  font-size: 0.75rem;
  font-weight: 550;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease, transform 0.14s ease;
}

.hud-card--day .hud-mini-btn {
  background: rgba(20, 36, 68, 0.08);
}

.hud-mini-btn.active {
  background: var(--accent-fill);
  color: #ffffff;
}

.hud-mini-btn:active {
  transform: scale(0.95);
}

.hud-cycle-text {
  line-height: 1;
}

.hud-value {
  font-size: var(--fs-meta);
  font-variant-numeric: tabular-nums;
  font-weight: 550;
  opacity: 0.85;
  white-space: nowrap;
}

@media (max-width: 380px) {
  .hud-cycle-text {
    display: none;
  }

  .hud-header,
  .hud-header-toggle {
    gap: 8px;
  }

  .hud-row-label {
    flex-wrap: wrap;
    gap: 4px 8px;
  }

  .hud-value {
    margin-inline-start: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hud-card {
    transform: none !important;
  }
}
</style>
