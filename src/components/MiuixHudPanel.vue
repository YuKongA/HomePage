<template>
  <div class="hud-card" :class="{ 'hud-card--day': atmosphere === 'day' }">
    <!-- Beacon power & brightness group -->
    <div class="hud-control-group">
      <div class="hud-row-label">
        <span class="hud-label-group">
          <span class="hud-label">{{ copy.title }}</span>
          <button
            v-if="Math.round(brightness) !== defaultBrightness"
            type="button"
            class="hud-mini-btn"
            :aria-label="copy.resetBrightness"
            :title="copy.resetBrightness"
            @click="emit('reset-brightness')"
          >
            <AppIcon :icon="Reset" :size="12" />
          </button>
        </span>

        <span class="hud-beacon-right">
          <TabularNumber
            class="hud-value"
            :class="{ 'hud-value--muted': !isLit }"
            :value="formattedBrightness"
          />
          <SpringSwitch
            :model-value="lit"
            :aria-label="copy.title"
            @update:model-value="handleToggle"
          />
        </span>
      </div>

      <SpringSlider
        :model-value="effectiveBrightness"
        :display-value="displayBrightness"
        :min="0"
        :max="100"
        :key-step="2"
        :aria-label="copy.brightness"
        :aria-valuetext="formattedBrightness"
        @update:model-value="emitBrightness"
        @dragging="brightDragging = $event"
      />
    </div>

    <div class="hud-divider" aria-hidden="true"></div>

    <!-- 24-Hour Time & Cycle group -->
    <div class="hud-control-group">
      <div class="hud-row-label">
        <span class="hud-label-group">
          <span class="hud-label">{{ copy.time }}</span>
          <button
            type="button"
            class="hud-mini-btn"
            :class="{ active: cycling }"
            :aria-pressed="cycling"
            :aria-label="cycling ? copy.cycleStop : copy.cycleStart"
            :title="cycling ? copy.cycleStop : copy.cycleStart"
            @click="emit('toggle-cycle')"
          >
            <AppIcon :icon="cycling ? Pause : Play" :size="12" />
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
            <AppIcon :icon="Reset" :size="12" />
          </button>
        </span>
        <span class="hud-value hud-time-value">
          <span>{{ periodLabel }}</span>
          <span class="hud-sep" aria-hidden="true">·</span>
          <TabularNumber :value="formattedClock" />
        </span>
      </div>

      <SpringSlider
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
</template>

<script setup>
import { computed } from 'vue'
import { Pause, Play, Reset } from '../data/uiIcons.js'
import { useSpring } from '../composables/useSpring.js'
import AppIcon from './AppIcon.vue'
import SpringSlider from './SpringSlider.vue'
import SpringSwitch from './SpringSwitch.vue'
import TabularNumber from './TabularNumber.vue'

const props = defineProps({
  lit: { type: Boolean, default: true },
  brightness: { type: Number, default: 82 },
  defaultBrightness: { type: Number, default: 82 },
  hour: { type: Number, default: 18 },
  cycling: { type: Boolean, default: false },
  isLive: { type: Boolean, default: true },
  atmosphere: { type: String, default: 'dusk' },
  copy: { type: Object, required: true },
})

const emit = defineEmits([
  'update:lit',
  'update:brightness',
  'update:hour',
  'toggle-cycle',
  'reset-time',
  'reset-brightness',
])

const lastHour = 23 + 59 / 60

const isLit = computed(() => props.lit && props.brightness > 0)
const effectiveBrightness = computed(() => (props.lit ? props.brightness : 0))
const formattedBrightness = computed(() => `${Math.round(effectiveBrightness.value)}%`)

// ---- Reusable 3D-safe damped springs ----
let brightDragging = false
const displayBrightness = useSpring(() => effectiveBrightness.value, {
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
  padding: 16px 18px 18px;
  color: var(--text-primary);
  --m-color-slider-background: rgba(255, 255, 255, 0.16);
  --m-color-secondary: var(--m-color-slider-background);
}

.hud-card--day {
  --m-color-slider-background: rgba(20, 36, 68, 0.11);
  --m-color-secondary: var(--m-color-slider-background);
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
  min-height: 28px;
  margin-bottom: 10px;
  font-size: var(--fs-body);
  font-weight: 550;
}

.hud-label-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.hud-label {
  line-height: 1.3;
  letter-spacing: -0.01em;
}

.hud-beacon-right {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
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
  transition: opacity 0.24s ease;
}

.hud-value--muted {
  opacity: 0.45;
}

.hud-time-value {
  display: inline-flex;
  align-items: baseline;
}

.hud-sep {
  margin: 0 0.35em;
}

@media (max-width: 380px) {
  .hud-cycle-text {
    display: none;
  }

  .hud-row-label {
    flex-wrap: wrap;
    gap: 4px 8px;
  }

  .hud-beacon-right {
    gap: 8px;
    margin-inline-start: auto;
  }

  .hud-row-label > .hud-value {
    margin-inline-start: auto;
  }
}
</style>
