<template>
  <div
    ref="track"
    class="page-scrollbar"
    :class="{ scrolling, dragging: pointerId !== null }"
    :hidden="!range"
    role="scrollbar"
    tabindex="0"
    aria-orientation="vertical"
    aria-controls="page"
    :aria-label="label"
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow="0"
    @pointerdown="startDrag"
    @pointermove="drag"
    @lostpointercapture="endDrag"
    @keydown="onKey"
  >
    <div ref="thumb" class="page-scrollbar-thumb"></div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

defineProps({ label: { type: String, required: true } })

const desktop = window.matchMedia('screen and (hover: hover) and (pointer: fine) and (forced-colors: none) and (prefers-contrast: no-preference)')
const root = document.documentElement
const track = ref(null)
const thumb = ref(null)
const range = ref(0)
const scrolling = ref(false)
const pointerId = ref(null)
let travel = 0
let grabOffset = 0
let hideTimer = 0
let scrollRaf = 0
let lastPercent = -1
let observer

function syncPosition() {
  if (scrollRaf) {
    cancelAnimationFrame(scrollRaf)
    scrollRaf = 0
  }
  if (!range.value || !thumb.value || !track.value) return
  const ratio = Math.max(0, Math.min(1, window.scrollY / range.value))
  thumb.value.style.transform = `translate3d(0, ${(ratio * travel).toFixed(2)}px, 0)`
  const nextPercent = Math.round(ratio * 100)
  if (nextPercent !== lastPercent) {
    lastPercent = nextPercent
    track.value.setAttribute('aria-valuenow', String(nextPercent))
  }
}

function measure() {
  const height = root.clientHeight
  const total = root.scrollHeight
  range.value = Math.max(0, total - height)
  if (!range.value) {
    endDrag()
    return
  }
  const length = Math.max(0, height - 6) // Leave 3px at both ends.
  const size = Math.min(length, Math.max(40, (length * height) / total))
  travel = length - size
  thumb.value.style.height = `${size}px`
  syncPosition()
}

function onScroll() {
  if (!range.value) return
  if (!scrollRaf) scrollRaf = requestAnimationFrame(syncPosition)
  if (!scrolling.value) scrolling.value = true
  clearTimeout(hideTimer)
  hideTimer = window.setTimeout(() => { scrolling.value = false }, 1000)
}

function startDrag(event) {
  if (event.button !== 0 || !event.isPrimary || event.pointerType === 'touch') return
  event.preventDefault()
  const rect = thumb.value.getBoundingClientRect()
  const inside = event.clientY >= rect.top && event.clientY <= rect.bottom
  // Keep the grip point while dragging. A track click centres the thumb.
  grabOffset = 3 + (inside ? event.clientY - rect.top : rect.height / 2)
  pointerId.value = event.pointerId
  track.value.setPointerCapture(event.pointerId)
  if (!inside) drag(event)
}

function drag(event) {
  if (event.pointerId !== pointerId.value || !travel) return
  window.scrollTo({ top: ((event.clientY - grabOffset) * range.value) / travel, behavior: 'instant' })
}

function endDrag() {
  if (pointerId.value !== null && track.value?.hasPointerCapture(pointerId.value)) {
    track.value.releasePointerCapture(pointerId.value)
  }
  pointerId.value = null
}

function onKey(event) {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  let top = window.scrollY
  switch (event.key) {
    case 'Home': top = 0; break
    case 'End': top = range.value; break
    case 'ArrowUp': top -= 40; break
    case 'ArrowDown': top += 40; break
    case 'PageUp': top -= root.clientHeight; break
    case 'PageDown': top += root.clientHeight; break
    default: return
  }
  event.preventDefault()
  window.scrollTo({ top, behavior: 'instant' })
}

function disable() {
  endDrag()
  if (scrollRaf) {
    cancelAnimationFrame(scrollRaf)
    scrollRaf = 0
  }
  clearTimeout(hideTimer)
  scrolling.value = false
  range.value = 0
  observer?.disconnect()
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', measure)
  root.classList.remove('has-page-scrollbar')
}

function syncInput() {
  if (!desktop.matches) return disable()
  // Keep the window as the only scroller, including for anchors and history.
  root.classList.add('has-page-scrollbar')
  observer ??= new ResizeObserver(measure)
  observer.observe(document.body)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', measure, { passive: true })
  measure()
}

onMounted(() => {
  desktop.addEventListener('change', syncInput)
  syncInput()
})

onBeforeUnmount(() => {
  desktop.removeEventListener('change', syncInput)
  disable()
})
</script>

<style scoped>
.page-scrollbar {
  position: fixed;
  inset: 3px 0 3px auto;
  width: min(24px, var(--page-gutter));
  z-index: 60;
  user-select: none;
  touch-action: pan-y;
}

.page-scrollbar-thumb {
  position: absolute;
  top: 0;
  right: 3px;
  width: 5px;
  border-radius: var(--radius-pill);
  background: var(--text-primary);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--bg-page) 38%, transparent);
  opacity: 0;
  transition: opacity 0.24s ease-out, width 0.15s ease-out, background-color 0.26s ease-out;
}

.page-scrollbar.scrolling .page-scrollbar-thumb {
  opacity: 0.58;
  transition-duration: 0.1s, 0.15s, 0.26s;
}

.page-scrollbar:is(:hover, :focus-visible, .dragging) .page-scrollbar-thumb {
  width: 8px;
  opacity: 0.85;
}

.page-scrollbar.dragging .page-scrollbar-thumb {
  width: 10px;
  opacity: 0.95;
}

.page-scrollbar:focus-visible .page-scrollbar-thumb {
  outline: 2px solid var(--accent-fill);
  outline-offset: 1px;
}
</style>
