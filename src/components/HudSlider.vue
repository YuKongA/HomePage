<template>
  <div
    ref="trackRef"
    role="slider"
    tabindex="0"
    class="hud-slider"
    :class="{ 'hud-slider--active': pointerDown || thumbHover }"
    :style="{ '--p': normalized }"
    :aria-label="ariaLabel"
    :aria-valuemin="min"
    :aria-valuemax="max"
    :aria-valuenow="ariaValuenow ?? modelValue"
    :aria-valuetext="ariaValuetext"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @lostpointercapture="onPointerUp"
    @pointerleave="thumbHover = false"
    @keydown="onKeyDown"
  >
    <div class="hud-slider-fill" aria-hidden="true"></div>
    <div class="hud-slider-thumb" aria-hidden="true"></div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  modelValue: { type: Number, required: true },
  displayValue: { type: Number, default: null },
  min: { type: Number, default: 0 },
  max: { type: Number, default: 100 },
  keyStep: { type: Number, default: 2 },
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
const normalized = computed(() => {
  const val = props.displayValue ?? props.modelValue
  return Math.max(0, Math.min(1, (val - props.min) / span.value))
})

const setDragging = (next) => {
  if (dragging === next) return
  dragging = next
  emit('dragging', next)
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
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left - 14) / usable))
  emit('update:modelValue', props.min + ratio * span.value)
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
  const clamp = (v) => Math.max(props.min, Math.min(props.max, v))
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    e.preventDefault()
    emit('update:modelValue', clamp(props.modelValue + props.keyStep))
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    e.preventDefault()
    emit('update:modelValue', clamp(props.modelValue - props.keyStep))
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
</style>
