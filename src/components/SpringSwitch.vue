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
    <div v-if="reduced" class="m-switch__thumb" :style="{ transform: `translateX(${thumbX}px)` }" />
    <Motion
      v-else
      class="m-switch__thumb"
      :initial="false"
      :animate="{ x: thumbX, scale: thumbScale }"
      :transition="{ x: xSpring, scale: scaleSpring }"
    />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { Motion } from 'motion-v'

const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
const reduced = ref(preference.matches)
const syncMotion = () => { reduced.value = preference.matches }
preference.addEventListener('change', syncMotion)
onBeforeUnmount(() => preference.removeEventListener('change', syncMotion))

const TRAVEL = 21
const HALF_TRAVEL = 10.5
const HOVER_SCALE = 1.127
const THUMB_HIT_RADIUS = 12

const makeSpring = (dampingRatio, stiffness) => ({
  type: 'spring',
  stiffness,
  damping: 2 * dampingRatio * Math.sqrt(stiffness),
  mass: 1,
})

const xSpring = makeSpring(0.7, 987)
const scaleSpring = makeSpring(0.6, 987)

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

const thumbX = computed(() => (props.modelValue ? TRAVEL : 0) + dragOffset.value)
const thumbScale = computed(() =>
  props.disabled ? 1 : isPressed.value || isThumbHovered.value || dragOffset.value !== 0 ? HOVER_SCALE : 1
)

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
