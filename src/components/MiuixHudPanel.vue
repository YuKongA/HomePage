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

          <div
            ref="brightTrackRef"
            role="slider"
            tabindex="0"
            class="hud-slider"
            :class="{ 'hud-slider--active': brightPointerDown || brightThumbHover }"
            :style="{ '--p': normalizedBrightness }"
            :aria-label="copy.brightness"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="Math.round(brightness)"
            @pointerdown="onBrightDown"
            @pointermove="onBrightMove"
            @pointerup="onBrightUp"
            @pointercancel="onBrightUp"
            @lostpointercapture="onBrightUp"
            @pointerleave="brightThumbHover = false"
            @keydown="onBrightKeyDown"
          >
            <div class="hud-slider-fill" aria-hidden="true"></div>
            <div class="hud-slider-thumb" aria-hidden="true"></div>
          </div>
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

          <div
            ref="timeTrackRef"
            role="slider"
            tabindex="0"
            class="hud-slider"
            :class="{ 'hud-slider--active': timePointerDown || timeThumbHover }"
            :style="{ '--p': normalizedHour }"
            :aria-label="copy.time"
            aria-valuemin="0"
            :aria-valuemax="lastHour"
            :aria-valuenow="Math.min(hour, lastHour)"
            :aria-valuetext="`${periodLabel} ${formattedClock}`"
            @pointerdown="onTimeDown"
            @pointermove="onTimeMove"
            @pointerup="onTimeUp"
            @pointercancel="onTimeUp"
            @lostpointercapture="onTimeUp"
            @pointerleave="timeThumbHover = false"
            @keydown="onTimeKeyDown"
          >
            <div class="hud-slider-fill" aria-hidden="true"></div>
            <div class="hud-slider-thumb" aria-hidden="true"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { MiuixIcon } from 'miuix-vue'
import { ChevronForward, Pause, Play, Reset } from 'miuix-vue/icons'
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

function onDrawerMotion(event) {
  if (event.propertyName === 'grid-template-rows') emit('drawer-motion', event.type === 'transitionrun')
}

// ---- Reusable 3D-safe damped spring for brightness slider ----
const displayBrightness = ref(props.brightness)
let brightVel = 0
let brightRaf = 0
let brightLastTime = 0
let brightDragging = false

const startBrightSpring = () => {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduced) {
    displayBrightness.value = props.brightness
    brightVel = 0
    return
  }
  if (brightRaf) return
  brightLastTime = performance.now()

  const tick = (now) => {
    const rawDt = Math.min((now - brightLastTime) / 1000, 0.032)
    brightLastTime = now
    const target = props.brightness
    const stiffness = brightDragging ? 1755 : 322
    const dampingRatio = brightDragging ? 0.9 : 0.96
    const damping = 2 * dampingRatio * Math.sqrt(stiffness)

    let x = displayBrightness.value
    let v = brightVel
    const steps = Math.max(1, Math.ceil(rawDt / 0.008))
    const dt = rawDt / steps
    for (let i = 0; i < steps; i++) {
      const accel = stiffness * (target - x) - damping * v
      v += accel * dt
      x += v * dt
    }

    if (Math.abs(target - x) < 0.03 && Math.abs(v) < 0.05) {
      displayBrightness.value = target
      brightVel = 0
      brightRaf = 0
      return
    }
    displayBrightness.value = Math.max(0, Math.min(100, x))
    brightVel = v
    brightRaf = requestAnimationFrame(tick)
  }

  brightRaf = requestAnimationFrame(tick)
}

watch(() => props.brightness, () => startBrightSpring())

// ---- Damped spring for manual 24h slider taps (direct follow during 24h cycle) ----
const displayHour = ref(props.hour)
let hourVel = 0
let hourRaf = 0
let hourLastTime = 0
let timeDragging = false

const startHourSpring = () => {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  // The local clock wraps at midnight. Don't animate backwards through the day.
  if (reduced || props.cycling || (props.isLive && Math.abs(props.hour - displayHour.value) > 12)) {
    if (hourRaf) {
      cancelAnimationFrame(hourRaf)
      hourRaf = 0
    }
    displayHour.value = props.hour
    hourVel = 0
    return
  }
  if (hourRaf) return
  hourLastTime = performance.now()

  const tick = (now) => {
    if (props.cycling) {
      displayHour.value = props.hour
      hourVel = 0
      hourRaf = 0
      return
    }
    const rawDt = Math.min((now - hourLastTime) / 1000, 0.032)
    hourLastTime = now
    const target = props.hour
    const stiffness = timeDragging ? 1755 : 322
    const dampingRatio = timeDragging ? 0.9 : 0.96
    const damping = 2 * dampingRatio * Math.sqrt(stiffness)

    let x = displayHour.value
    let v = hourVel
    const steps = Math.max(1, Math.ceil(rawDt / 0.008))
    const dt = rawDt / steps
    for (let i = 0; i < steps; i++) {
      const accel = stiffness * (target - x) - damping * v
      v += accel * dt
      x += v * dt
    }

    if (Math.abs(target - x) < 0.008 && Math.abs(v) < 0.02) {
      displayHour.value = target
      hourVel = 0
      hourRaf = 0
      return
    }
    displayHour.value = Math.max(0, Math.min(24, x))
    hourVel = v
    hourRaf = requestAnimationFrame(tick)
  }

  hourRaf = requestAnimationFrame(tick)
}

watch(() => props.hour, () => startHourSpring())

onBeforeUnmount(() => {
  if (brightRaf) cancelAnimationFrame(brightRaf)
  if (hourRaf) cancelAnimationFrame(hourRaf)
})

const isLit = computed(() => props.lit && props.brightness > 0)
const effectiveLevel = computed(() => (props.lit ? props.brightness / 100 : 0))
const normalizedBrightness = computed(() =>
  Math.max(0, Math.min(100, displayBrightness.value)) / 100
)
const normalizedHour = computed(() =>
  Math.max(0, Math.min(24, displayHour.value)) / 24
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

// Match official MiuixSlider thumb hit-test: only scale thumb when mouse hovers the thumb itself (or while pressed)
const isPointerOnThumb = (el, e, norm) => {
  if (!el || e.pointerType !== 'mouse') return false
  const rect = el.getBoundingClientRect()
  const thumbCenterX = 14 + Math.max(0, rect.width - 28) * norm
  return Math.abs(e.clientX - rect.left - thumbCenterX) <= 14
}

// ---- Brightness pointer & keyboard handlers (pan-y touch safe) ----
const brightTrackRef = ref(null)
const brightPointerDown = ref(false)
const brightThumbHover = ref(false)
let bPid = null
let bType = 'mouse'
let bDownX = 0
let bDownY = 0
let bCommitted = false

const emitBrightness = (val) => {
  const clamped = Math.round(Math.max(0, Math.min(100, val)))
  if (clamped !== props.brightness) emit('update:brightness', clamped)
  if ((clamped > 0) !== props.lit) emit('update:lit', clamped > 0)
}

const updateBrightFromPointer = (e) => {
  const el = brightTrackRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const usable = Math.max(1, rect.width - 28)
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left - 14) / usable))
  emitBrightness(ratio * 100)
}

const onBrightDown = (e) => {
  brightPointerDown.value = true
  brightDragging = false
  bDownX = e.clientX
  bDownY = e.clientY
  bPid = e.pointerId
  bType = e.pointerType
  bCommitted = e.pointerType !== 'touch'
  if (bCommitted) {
    e.currentTarget.setPointerCapture(e.pointerId)
    updateBrightFromPointer(e)
  }
}

const onBrightMove = (e) => {
  if (!brightPointerDown.value || e.pointerId !== bPid) {
    brightThumbHover.value = isPointerOnThumb(brightTrackRef.value, e, normalizedBrightness.value)
    return
  }
  const dx = Math.abs(e.clientX - bDownX)
  const dy = Math.abs(e.clientY - bDownY)
  if (!bCommitted) {
    if (dx > 6 && dx > dy) {
      bCommitted = true
      brightDragging = true
      e.currentTarget.setPointerCapture(e.pointerId)
      updateBrightFromPointer(e)
    }
    return
  }
  if (!brightDragging && dx > 3) brightDragging = true
  updateBrightFromPointer(e)
}

const onBrightUp = (e) => {
  if (e.pointerId !== bPid) return
  if (e.type === 'pointerup' && bType === 'touch' && !bCommitted) {
    if (Math.abs(e.clientX - bDownX) <= 6 && Math.abs(e.clientY - bDownY) <= 6) {
      updateBrightFromPointer(e)
    }
  }
  brightPointerDown.value = false
  brightDragging = false
  bCommitted = false
  bPid = null
  if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
    e.currentTarget.releasePointerCapture(e.pointerId)
  }
  brightThumbHover.value = e.type === 'pointerup' && isPointerOnThumb(brightTrackRef.value, e, normalizedBrightness.value)
}

const onBrightKeyDown = (e) => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    e.preventDefault()
    emitBrightness(props.brightness + 2)
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    e.preventDefault()
    emitBrightness(props.brightness - 2)
  } else if (e.key === 'Home') {
    e.preventDefault()
    emitBrightness(0)
  } else if (e.key === 'End') {
    e.preventDefault()
    emitBrightness(100)
  }
}

// ---- 24h Time pointer & keyboard handlers (pan-y touch safe) ----
const timeTrackRef = ref(null)
const timePointerDown = ref(false)
const timeThumbHover = ref(false)
let tPid = null
let tType = 'mouse'
let tDownX = 0
let tDownY = 0
let tCommitted = false

const lastHour = 23 + 59 / 60
const emitHour = (val) => {
  emit('update:hour', Math.max(0, Math.min(lastHour, val)))
}

const updateTimeFromPointer = (e) => {
  const el = timeTrackRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const usable = Math.max(1, rect.width - 28)
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left - 14) / usable))
  emitHour(Math.round(ratio * 1440) / 60)
}

const onTimeDown = (e) => {
  timePointerDown.value = true
  timeDragging = false
  tDownX = e.clientX
  tDownY = e.clientY
  tPid = e.pointerId
  tType = e.pointerType
  tCommitted = e.pointerType !== 'touch'
  if (tCommitted) {
    e.currentTarget.setPointerCapture(e.pointerId)
    updateTimeFromPointer(e)
  }
}

const onTimeMove = (e) => {
  if (!timePointerDown.value || e.pointerId !== tPid) {
    timeThumbHover.value = isPointerOnThumb(timeTrackRef.value, e, normalizedHour.value)
    return
  }
  const dx = Math.abs(e.clientX - tDownX)
  const dy = Math.abs(e.clientY - tDownY)
  if (!tCommitted) {
    if (dx > 6 && dx > dy) {
      tCommitted = true
      timeDragging = true
      e.currentTarget.setPointerCapture(e.pointerId)
      updateTimeFromPointer(e)
    }
    return
  }
  if (!timeDragging && dx > 3) timeDragging = true
  updateTimeFromPointer(e)
}

const onTimeUp = (e) => {
  if (e.pointerId !== tPid) return
  if (e.type === 'pointerup' && tType === 'touch' && !tCommitted) {
    if (Math.abs(e.clientX - tDownX) <= 6 && Math.abs(e.clientY - tDownY) <= 6) {
      updateTimeFromPointer(e)
    }
  }
  timePointerDown.value = false
  timeDragging = false
  tCommitted = false
  tPid = null
  if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
    e.currentTarget.releasePointerCapture(e.pointerId)
  }
  timeThumbHover.value = e.type === 'pointerup' && isPointerOnThumb(timeTrackRef.value, e, normalizedHour.value)
}

const onTimeKeyDown = (e) => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    e.preventDefault()
    emitHour(props.hour + 0.5)
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    e.preventDefault()
    emitHour(props.hour - 0.5)
  } else if (e.key === 'Home') {
    e.preventDefault()
    emitHour(0)
  } else if (e.key === 'End') {
    e.preventDefault()
    emitHour(lastHour)
  }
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

.hud-slider {
  position: relative;
  width: 100%;
  border-radius: 9999px;
  background: var(--m-color-slider-background);
  overflow: hidden;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.45s cubic-bezier(0.32, 0.72, 0, 1);
}

.hud-slider-fill {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: calc(var(--track-height) + (100% - var(--track-height)) * var(--p));
  border-radius: 9999px;
  background: var(--m-color-primary, var(--accent));
  pointer-events: none;
}

.hud-slider-thumb {
  position: absolute;
  top: 0;
  left: calc((100% - var(--track-height)) * var(--p));
  width: var(--track-height);
  height: 100%;
  pointer-events: none;
  transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.hud-slider--active .hud-slider-thumb {
  transform: scale(1.127);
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
