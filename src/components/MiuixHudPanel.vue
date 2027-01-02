<template>
  <div class="hud-card" :class="{ 'hud-card--day': atmosphere === 'day' }">
    <!-- Beacon brightness group -->
    <div class="hud-control-group">
      <div class="hud-row-label">
        <span class="hud-label-group">
          <span class="hud-label">{{ copy.title }}</span>
          <button
            v-if="roundedBrightness !== defaultBrightness"
            type="button"
            class="hud-mini-btn"
            :aria-label="copy.resetBrightness"
            :title="copy.resetBrightness"
            @click="emit('reset-brightness')"
          >
            <AppIcon :icon="Reset" :size="12" />
          </button>
        </span>

        <TabularNumber
          class="hud-value"
          :class="{ 'hud-value--muted': roundedBrightness === 0 }"
          :value="formattedBrightness"
        />
      </div>

      <SpringSlider
        :model-value="brightness"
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
import { useSpring } from '../composables/useSpring.js'
import AppIcon from './AppIcon.vue'
import SpringSlider from './SpringSlider.vue'
import TabularNumber from './TabularNumber.vue'

// Panel-only glyphs kept inside the async HUD chunk instead of the entry bundle.
const Pause = { vw: 1156.6, vh: 1156.6, d: "M913.2 139.3 V1017.3 Q912.6 1040.1 903.4 1050.1 Q894.3 1060.2 873.2 1060.2 H844.4 Q823.3 1060.2 813.9 1049.9 Q804.4 1039.5 804.4 1017.3 V139.3 Q804.4 117.1 813.9 106.7 Q823.3 96.4 843.8 96.4 H872.6 Q894.9 96.4 904.0 106.7 Q913.2 117.1 913.2 139.3 Z M352.2 139.3 V1017.3 Q351.6 1040.7 342.4 1050.4 Q333.3 1060.2 312.2 1060.2 H283.4 Q261.7 1060.2 252.6 1049.9 Q243.4 1039.5 243.4 1017.3 V139.3 Q243.4 117.1 252.3 106.7 Q261.1 96.4 283.4 96.4 H312.2 Q334.4 96.4 343.3 106.7 Q352.2 117.1 352.2 139.3 Z" }
const Play = { vw: 1188.6, vh: 1188.6, d: "M433.9 164.8 L892.9 430.8 Q960.1 468.8 988.0 489.7 Q1015.8 510.6 1028.4 538.8 Q1039.4 565.5 1039.4 595.3 Q1039.4 625.0 1028.4 651.8 Q1015.8 679.6 988.0 700.4 Q960.1 721.2 892.9 758.8 L433.9 1024.8 Q371.3 1061.3 337.4 1075.4 Q303.5 1089.5 273.2 1086.5 Q244.4 1083.9 219.0 1069.5 Q193.5 1055.2 175.9 1031.0 Q157.7 1007.2 153.4 972.5 Q149.1 937.9 149.1 861.3 V330.3 Q149.1 251.7 153.2 217.5 Q157.3 183.3 174.9 157.6 Q193.1 134.4 218.8 119.5 Q244.4 104.6 272.8 102.6 Q303.5 99.0 336.9 113.1 Q370.3 127.2 433.9 164.8 Z M261.3 220.6 Q257.4 226.4 256.2 251.7 Q255.0 276.9 255.0 330.3 V861.3 Q255.0 913.8 256.2 937.9 Q257.4 961.9 260.8 967.8 Q264.1 973.6 270.4 977.4 Q276.7 981.2 284.0 981.6 Q289.8 982.0 313.0 970.2 Q336.1 958.3 380.3 933.8 L841.3 667.8 Q883.5 643.2 904.5 629.4 Q925.5 615.6 929.9 608.8 Q937.5 595.7 931.3 581.8 Q927.3 574.4 909.0 562.4 Q890.7 550.3 841.3 521.8 L380.3 255.8 Q334.7 229.3 313.3 218.4 Q291.8 207.5 284.5 207.9 Q268.5 208.8 261.3 220.6 Z" }
const Reset = { vw: 1358.8, vh: 1358.8, d: "M130.8 833.1 L406.8 557.1 Q419.1 544.1 435.1 544.1 Q451.1 544.1 464.6 557.1 L482.6 575.1 Q496.6 587.4 496.6 602.5 Q496.6 617.6 483.1 631.2 L294.1 820.1 H857.4 Q934.5 820.1 999.3 780.8 Q1064.2 741.5 1100.7 674.9 Q1137.2 608.4 1134.2 530.7 Q1131.8 456.6 1093.8 395.2 Q1055.8 333.8 992.6 297.9 Q929.5 262.1 855.4 262.1 H358.4 Q339.7 262.1 328.5 251.5 Q317.2 240.8 317.2 222.1 V196.1 Q317.2 177.4 328.5 166.8 Q339.7 156.1 358.4 156.1 H855.4 Q957.9 156.1 1045.0 205.3 Q1132.1 254.5 1184.8 339.3 Q1237.6 424.2 1241.6 526.1 Q1245.6 633.5 1194.9 725.3 Q1144.2 817.2 1054.6 871.6 Q964.9 926.1 857.4 926.1 H293.1 L483.1 1115.1 Q496.6 1128.6 496.6 1143.7 Q496.6 1158.8 482.6 1171.2 L464.1 1189.2 Q451.1 1202.1 435.7 1202.4 Q420.3 1202.7 406.8 1189.2 L130.8 914.2 Q113.2 897.2 113.2 873.9 Q113.2 850.6 130.8 833.1 Z" }

const props = defineProps({
  brightness: { type: Number, default: 82 },
  defaultBrightness: { type: Number, default: 82 },
  hour: { type: Number, default: 18 },
  cycling: { type: Boolean, default: false },
  isLive: { type: Boolean, default: true },
  atmosphere: { type: String, default: 'dusk' },
  copy: { type: Object, required: true },
})

const emit = defineEmits([
  'update:brightness',
  'update:hour',
  'toggle-cycle',
  'reset-time',
  'reset-brightness',
])

const lastHour = 23 + 59 / 60

const roundedBrightness = computed(() => Math.round(props.brightness))
const formattedBrightness = computed(() => `${roundedBrightness.value}%`)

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

const emitBrightness = (val) => {
  const clamped = Math.round(Math.max(0, Math.min(100, val)))
  if (clamped !== props.brightness) emit('update:brightness', clamped)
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
}

.hud-card--day {
  --m-color-slider-background: rgba(20, 36, 68, 0.11);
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
  min-height: 24px;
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

  .hud-value {
    margin-inline-start: auto;
  }
}
</style>
