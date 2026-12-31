<template>
  <div
    ref="trackRef"
    role="slider"
    tabindex="0"
    class="spring-slider"
    :class="{ 'spring-slider--active': pointerDown || thumbHover }"
    :style="{ '--p': normalized }"
    :aria-label="ariaLabel"
    :aria-valuemin="min"
    :aria-valuemax="max"
    :aria-valuenow="ariaValuenow ?? (step > 0 ? Math.round(modelValue) : Math.min(max, Math.round(modelValue * 100) / 100))"
    :aria-valuetext="ariaValuetext"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @lostpointercapture="onPointerUp"
    @pointerleave="thumbHover = false"
    @keydown="onKeyDown"
  >
    <div class="spring-slider-fill" aria-hidden="true"></div>
    <span
      v-for="(kp, i) in normalizedKeyPoints"
      :key="i"
      class="spring-slider-keypoint"
      :class="{ 'spring-slider-keypoint--selected': kp <= normalized }"
      :style="{ '--kp': kp }"
      aria-hidden="true"
    ></span>
    <div class="spring-slider-thumb" aria-hidden="true"></div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useSpring } from '../composables/useSpring.js'

const props = defineProps({
  modelValue: { type: Number, required: true },
  displayValue: { type: Number, default: null },
  min: { type: Number, default: 0 },
  max: { type: Number, default: 100 },
  step: { type: Number, default: 0 },
  keyStep: { type: Number, default: null },
  keyPoints: { type: Array, default: () => [] },
  magnetThreshold: { type: Number, default: 0.02 },
  ariaLabel: { type: String, required: true },
  ariaValuenow: { type: Number, default: null },
  ariaValuetext: { type: String, default: undefined },
})

const emit = defineEmits(['update:modelValue', 'dragging'])

const trackRef = ref(null)
const pointerDown = ref(false)
const thumbHover = ref(false)

let pid = null
let pointerType = 'mouse'
let downX = 0
let downY = 0
let committed = false
let dragging = false

const span = computed(() => Math.max(1e-6, props.max - props.min))

const internalDisplay = useSpring(() => (props.displayValue !== null ? 0 : props.modelValue), {
  stiffness: () => (dragging ? 1755 : 322),
  dampingRatio: () => (dragging ? 0.9 : 0.96),
  min: props.min,
  max: props.max,
  threshold: 0.03,
  velocityThreshold: 0.05,
})

const normalized = computed(() => {
  const val = props.displayValue ?? internalDisplay.value
  return Math.max(0, Math.min(1, (val - props.min) / span.value))
})

const normalizedKeyPoints = computed(() =>
  props.keyPoints.map((pt) => Math.max(0, Math.min(1, (pt - props.min) / span.value)))
)

const setDragging = (next) => {
  if (dragging === next) return
  dragging = next
  emit('dragging', next)
}

const resolveValue = (ratio) => {
  const clamped = Math.max(0, Math.min(1, ratio))
  const raw = props.min + clamped * span.value
  if (props.step > 0) {
    const snapped = props.min + Math.round((raw - props.min) / props.step) * props.step
    return Math.max(props.min, Math.min(props.max, snapped))
  }
  const kps = normalizedKeyPoints.value
  if (kps.length > 0 && props.magnetThreshold > 0) {
    let bestIdx = 0
    let bestDist = Math.abs(kps[0] - clamped)
    for (let i = 1; i < kps.length; i++) {
      const dist = Math.abs(kps[i] - clamped)
      if (dist < bestDist) {
        bestDist = dist
        bestIdx = i
      }
    }
    if (bestDist < props.magnetThreshold) return props.keyPoints[bestIdx]
  }
  return raw
}

const isPointerOnThumb = (e) => {
  const el = trackRef.value
  if (!el || e.pointerType !== 'mouse') return false
  const rect = el.getBoundingClientRect()
  const thumbCenterX = 14 + Math.max(0, rect.width - 28) * normalized.value
  return Math.abs(e.clientX - rect.left - thumbCenterX) <= 14
}

const updateFromPointer = (e) => {
  const el = trackRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const usable = Math.max(1, rect.width - 28)
  const ratio = (e.clientX - rect.left - 14) / usable
  const next = resolveValue(ratio)
  if (next !== props.modelValue) emit('update:modelValue', next)
}

const onPointerDown = (e) => {
  pointerDown.value = true
  setDragging(false)
  downX = e.clientX
  downY = e.clientY
  pid = e.pointerId
  pointerType = e.pointerType
  committed = e.pointerType !== 'touch'
  if (committed) {
    e.currentTarget.setPointerCapture(e.pointerId)
    updateFromPointer(e)
  }
}

const onPointerMove = (e) => {
  if (!pointerDown.value || e.pointerId !== pid) {
    thumbHover.value = isPointerOnThumb(e)
    return
  }
  const dx = Math.abs(e.clientX - downX)
  const dy = Math.abs(e.clientY - downY)
  if (!committed) {
    if (dx > 6 && dx > dy) {
      committed = true
      setDragging(true)
      e.currentTarget.setPointerCapture(e.pointerId)
      updateFromPointer(e)
    }
    return
  }
  if (!dragging && dx > 3) setDragging(true)
  updateFromPointer(e)
}

const onPointerUp = (e) => {
  if (e.pointerId !== pid) return
  if (e.type === 'pointerup' && pointerType === 'touch' && !committed) {
    if (Math.abs(e.clientX - downX) <= 6 && Math.abs(e.clientY - downY) <= 6) {
      updateFromPointer(e)
    }
  }
  pointerDown.value = false
  setDragging(false)
  committed = false
  pid = null
  if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
    e.currentTarget.releasePointerCapture(e.pointerId)
  }
  thumbHover.value = e.type === 'pointerup' && isPointerOnThumb(e)
}

const onKeyDown = (e) => {
  const delta = props.keyStep ?? (props.step > 0 ? props.step : Math.max(1, Math.round(span.value / 50)))
  const clamp = (v) => Math.max(props.min, Math.min(props.max, v))
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    e.preventDefault()
    emit('update:modelValue', clamp(props.modelValue + delta))
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    e.preventDefault()
    emit('update:modelValue', clamp(props.modelValue - delta))
  } else if (e.key === 'Home') {
    e.preventDefault()
    emit('update:modelValue', props.min)
  } else if (e.key === 'End') {
    e.preventDefault()
    emit('update:modelValue', props.max)
  }
}
</script>

<style scoped>
.spring-slider {
  --track-height: 28px;
  --thumb-inset: 0.14;
  position: relative;
  width: 100%;
  height: var(--track-height);
  border-radius: 9999px;
  background: var(--m-color-slider-background);
  overflow: hidden;
  cursor: pointer;
  user-select: none;
  touch-action: pan-y;
  transition: background-color 0.45s cubic-bezier(0.32, 0.72, 0, 1);
}

.spring-slider-fill {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: calc(var(--track-height) + (100% - var(--track-height)) * var(--p));
  border-radius: 9999px;
  background: var(--m-color-primary, var(--accent));
  pointer-events: none;
}

.spring-slider-keypoint {
  position: absolute;
  top: 50%;
  left: calc(var(--track-height) / 2 + (100% - var(--track-height)) * var(--kp));
  width: calc(var(--track-height) * 2 / 7.5);
  height: calc(var(--track-height) * 2 / 7.5);
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: var(--m-color-slider-key-point);
  pointer-events: none;
}

.spring-slider-keypoint--selected {
  background: var(--m-color-slider-key-point-foreground);
}

.spring-slider-thumb {
  position: absolute;
  top: 0;
  left: calc((100% - var(--track-height)) * var(--p));
  width: var(--track-height);
  height: 100%;
  background: radial-gradient(
    circle closest-side,
    var(--m-color-on-primary, #fff) calc(100% - 200% * var(--thumb-inset) - 0.5px),
    transparent calc(100% - 200% * var(--thumb-inset) + 0.5px)
  );
  transform-origin: center;
  pointer-events: none;
  transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.spring-slider--active .spring-slider-thumb {
  transform: scale(1.127);
}

@media (forced-colors: active) {
  .spring-slider-thumb::before {
    content: '';
    position: absolute;
    inset: calc(100% * var(--thumb-inset));
    border-radius: 50%;
    background: ButtonText;
    forced-color-adjust: none;
  }
}
</style>
