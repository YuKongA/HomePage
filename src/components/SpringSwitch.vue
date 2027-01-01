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
    @pointerenter="onPointerEnter"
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
// Matches upstream Switch.kt folmeSpring(damping = 0.6f, response = 0.346f)
const POSITION_STIFFNESS = (2 * Math.PI / 0.346) ** 2

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'change'])

const trackRef = ref(null)
const isPressed = ref(false)
const isHovered = ref(false)
const dragOffset = ref(0)

let pointerId = null
let downX = 0
let hasDragged = false

const reducedMotion = typeof window !== 'undefined'
  ? window.matchMedia?.('(prefers-reduced-motion: reduce)')
  : null

const thumbX = computed(() => (props.modelValue ? TRAVEL : 0) + dragOffset.value)
const thumbScale = computed(() =>
  props.disabled || reducedMotion?.matches
    ? 1
    : isPressed.value || isHovered.value || dragOffset.value !== 0
      ? HOVER_SCALE
      : 1
)

const animatedX = useSpring(() => thumbX.value, {
  stiffness: POSITION_STIFFNESS,
  dampingRatio: 0.6,
  threshold: 0.02,
  velocityThreshold: 0.05,
  shouldSnap: () => hasDragged && pointerId !== null,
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

const toggle = () => {
  if (props.disabled) return
  const next = !props.modelValue
  emit('update:modelValue', next)
  emit('change', next)
}

const onPointerEnter = (e) => {
  if (!props.disabled && e.pointerType === 'mouse') isHovered.value = true
}

const onPointerDown = (e) => {
  if (props.disabled) return
  isPressed.value = true
  hasDragged = false
  downX = e.clientX
  dragOffset.value = 0
  pointerId = e.pointerId
  e.currentTarget.setPointerCapture(e.pointerId)
}

const onPointerMove = (e) => {
  if (pointerId !== e.pointerId) return
  const delta = e.clientX - downX
  if (Math.abs(delta) > 3) hasDragged = true
  dragOffset.value = props.modelValue
    ? Math.max(-TRAVEL, Math.min(0, delta))
    : Math.max(0, Math.min(TRAVEL, delta))
}

const onPointerUp = (e) => {
  if (pointerId !== e.pointerId) return
  const dragged = hasDragged
  const crossed = Math.abs(dragOffset.value) > HALF_TRAVEL
  const willToggle = !dragged || crossed
  isPressed.value = false
  dragOffset.value = 0
  pointerId = null
  if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
    e.currentTarget.releasePointerCapture(e.pointerId)
  }
  if (e.pointerType === 'mouse') {
    const rect = trackRef.value?.getBoundingClientRect()
    isHovered.value = Boolean(
      rect && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom
    )
  }
  if (willToggle) toggle()
}

const onPointerCancel = (e) => {
  if (pointerId !== e.pointerId) return
  isPressed.value = false
  isHovered.value = false
  dragOffset.value = 0
  pointerId = null
}

const onPointerLeave = () => {
  isHovered.value = false
}
</script>
