<template>
  <div
    ref="trackRef"
    role="switch"
    tabindex="0"
    class="m-switch"
    :class="{
      'm-switch--checked': modelValue,
      'm-switch--disabled': disabled,
    }"
    :aria-checked="modelValue"
    :aria-disabled="disabled"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerCancel"
    @lostpointercapture="onPointerCancel"
    @pointerleave="onPointerLeave"
    @keydown.space.prevent="toggle"
    @keydown.enter.prevent="toggle"
  >
    <div class="m-switch__thumb" :style="thumbStyle" />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useSpring } from '../composables/useSpring.js'

const TRAVEL = 21
const HALF_TRAVEL = 10.5
const HOVER_SCALE = 1.127
const THUMB_HIT_RADIUS = 12

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'change'])

const trackRef = ref(null)
const isPressed = ref(false)
const isThumbHovered = ref(false)
const dragOffset = ref(0)

let pointerId = null
let downX = 0
let rawDelta = 0
let hasDragged = false

const reducedMotion = typeof window !== 'undefined'
  ? window.matchMedia?.('(prefers-reduced-motion: reduce)')
  : null

const thumbX = computed(() => (props.modelValue ? TRAVEL : 0) + dragOffset.value)
const thumbScale = computed(() =>
  props.disabled || reducedMotion?.matches
    ? 1
    : isPressed.value || isThumbHovered.value || dragOffset.value !== 0
      ? HOVER_SCALE
      : 1
)

const animatedX = useSpring(() => thumbX.value, {
  stiffness: 987,
  dampingRatio: 0.7,
  threshold: 0.02,
  velocityThreshold: 0.05,
})

const animatedScale = useSpring(() => thumbScale.value, {
  stiffness: 987,
  dampingRatio: 0.6,
  threshold: 0.001,
  velocityThreshold: 0.005,
})

const thumbStyle = computed(() => ({
  transform: `translate3d(${animatedX.value.toFixed(2)}px, 0, 0) scale(${animatedScale.value.toFixed(4)})`,
}))

const isPointerOnThumb = (e, checked = props.modelValue) => {
  const el = trackRef.value
  if (props.disabled || !el || e.pointerType !== 'mouse') return false
  const rect = el.getBoundingClientRect()
  const scaleX = rect.width > 0 ? rect.width / 49 : 1
  const centerX = (14 + (checked ? TRAVEL : 0) + dragOffset.value) * scaleX
  return Math.abs(e.clientX - rect.left - centerX) <= THUMB_HIT_RADIUS * scaleX
}

const toggle = () => {
  if (props.disabled) return
  const next = !props.modelValue
  emit('update:modelValue', next)
  emit('change', next)
}

const onPointerDown = (e) => {
  if (props.disabled) return
  isPressed.value = true
  hasDragged = false
  downX = e.clientX
  rawDelta = 0
  dragOffset.value = 0
  pointerId = e.pointerId
  e.currentTarget.setPointerCapture(e.pointerId)
}

const onPointerMove = (e) => {
  if (pointerId === e.pointerId) {
    if (Math.abs(e.clientX - downX) > 3) hasDragged = true
    rawDelta += e.movementX / 2
    dragOffset.value = props.modelValue
      ? Math.max(-TRAVEL, Math.min(0, rawDelta))
      : Math.max(0, Math.min(TRAVEL, rawDelta))
    return
  }
  isThumbHovered.value = isPointerOnThumb(e)
}

const onPointerUp = (e) => {
  if (pointerId !== e.pointerId) return
  const dragged = hasDragged
  const crossed = Math.abs(dragOffset.value) > HALF_TRAVEL
  const willToggle = !dragged || crossed
  const nextChecked = willToggle ? !props.modelValue : props.modelValue
  isPressed.value = false
  dragOffset.value = 0
  rawDelta = 0
  pointerId = null
  if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
    e.currentTarget.releasePointerCapture(e.pointerId)
  }
  if (willToggle) toggle()
  isThumbHovered.value = isPointerOnThumb(e, nextChecked)
}

const onPointerCancel = (e) => {
  if (pointerId !== e.pointerId) return
  isPressed.value = false
  isThumbHovered.value = false
  dragOffset.value = 0
  rawDelta = 0
  pointerId = null
}

const onPointerLeave = () => {
  isThumbHovered.value = false
}
</script>
