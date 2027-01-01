<template>
  <div
    ref="trackRef"
    role="slider"
    tabindex="0"
    class="spring-slider"
    :class="{ 'spring-slider--dragging': isDragging }"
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
    <div class="spring-slider-thumb" :style="thumbStyle" aria-hidden="true"></div>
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
const isDragging = ref(false)

let pid = null
let pointerType = 'mouse'
let downX = 0
let downY = 0
let grabOffset = 0
let committed = false

const reducedMotion = typeof window !== 'undefined'
  ? window.matchMedia?.('(prefers-reduced-motion: reduce)')
  : null

const span = computed(() => Math.max(1e-6, props.max - props.min))

const internalDisplay = useSpring(() => (props.displayValue !== null ? 0 : props.modelValue), {
  stiffness: () => (isDragging.value ? 1755 : 322),
  dampingRatio: () => (isDragging.value ? 0.9 : 0.96),
  min: props.min,
  max: props.max,
  threshold: 0.03,
  velocityThreshold: 0.05,
})

const thumbScaleTarget = computed(() =>
  reducedMotion?.matches
    ? 1
    : pointerDown.value || isDragging.value || thumbHover.value
      ? 1.127
      : 1
)

const animatedThumbScale = useSpring(() => thumbScaleTarget.value, {
  stiffness: 987,
  dampingRatio: 0.6,
  threshold: 0.001,
  velocityThreshold: 0.005,
})

const thumbStyle = computed(() => ({
  transform: `translate3d(-50%, -50%, 0) scale(${animatedThumbScale.value.toFixed(4)})`,
}))

const normalized = computed(() => {
  const val = props.displayValue ?? internalDisplay.value
  return Math.max(0, Math.min(1, (val - props.min) / span.value))
})

const normalizedKeyPoints = computed(() =>
  props.keyPoints.map((pt) => Math.max(0, Math.min(1, (pt - props.min) / span.value)))
)

const setDragging = (next) => {
  if (isDragging.value === next) return
  isDragging.value = next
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

const getThumbHitOffset = (e) => {
  const el = trackRef.value
  if (!el) return null
  const rect = el.getBoundingClientRect()
  const thumbRadius = rect.height / 2
  const thumbCenterX = thumbRadius + Math.max(0, rect.width - 2 * thumbRadius) * normalized.value
  const offset = e.clientX - rect.left - thumbCenterX
  const hitRadius = thumbRadius * 0.72 + thumbRadius * 0.5
  return Math.abs(offset) <= hitRadius ? offset : null
}

const isPointerOnThumb = (e) => e.pointerType === 'mouse' && getThumbHitOffset(e) !== null

const updateFromPointer = (e, offset = 0) => {
  const el = trackRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const thumbRadius = rect.height / 2
  const usable = Math.max(1, rect.width - 2 * thumbRadius)
  const ratio = (e.clientX - rect.left - offset - thumbRadius) / usable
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
  const hitOffset = getThumbHitOffset(e)
  grabOffset = hitOffset ?? 0
  committed = e.pointerType !== 'touch'
  if (committed) {
    e.currentTarget.setPointerCapture(e.pointerId)
    if (hitOffset === null) updateFromPointer(e, 0)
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
      updateFromPointer(e, grabOffset)
    }
    return
  }
  if (!isDragging.value && dx > 3) setDragging(true)
  updateFromPointer(e, grabOffset)
}

const onPointerUp = (e) => {
  if (e.pointerId !== pid) return
  if (e.type === 'pointerup' && pointerType === 'touch' && !committed) {
    if (Math.abs(e.clientX - downX) <= 6 && Math.abs(e.clientY - downY) <= 6) {
      updateFromPointer(e, grabOffset)
    }
  }
  pointerDown.value = false
  setDragging(false)
  committed = false
  grabOffset = 0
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

.spring-slider::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: #000;
  opacity: 0;
  pointer-events: none;
  transition: opacity 150ms linear;
}

.spring-slider--dragging::before {
  opacity: 0.044;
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
  top: 50%;
  left: calc(var(--track-height) / 2 + (100% - var(--track-height)) * var(--p));
  width: calc(var(--track-height) * 0.72);
  height: calc(var(--track-height) * 0.72);
  border-radius: 50%;
  background: var(--m-color-on-primary, #fff);
  transform-origin: center;
  pointer-events: none;
}

@media (forced-colors: active) {
  .spring-slider-thumb {
    background: ButtonText;
    forced-color-adjust: none;
  }
}
</style>
