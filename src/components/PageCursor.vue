<template>
  <div ref="ring" class="cursor-ring" aria-hidden="true" hidden></div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { captureRing, measureTarget } from './cursor/geometry.js'

const props = defineProps({ layoutProgress: Number })
const ring = ref(null)
const desktop = window.matchMedia('screen and (hover: hover) and (pointer: fine) and (forced-colors: none) and (prefers-contrast: no-preference) and (prefers-reduced-motion: no-preference)')
const root = document.documentElement
const controls = 'a[href], button, [role="switch"]'
const tracks = '[role="slider"], [role="scrollbar"]'
const native = 'input, textarea, select, [contenteditable], :disabled, [aria-disabled="true"], [popover]'
const motion = { snap: 180, dwell: 75, gap: 150, slop: 10, maxGap: 10, sweepSpeed: 1 } // ms, px, px/ms
const size = { normal: 32, link: 40, rail: 16, maxWidth: 300, maxHeight: 64 }
const pointer = { x: 0, y: 0, time: 0, sweeping: false, target: null }
const hover = { target: null, x: 0, y: 0, timer: 0 }
const transitions = ['transitionrun', 'transitionend', 'transitioncancel']
let listeners, observer, parallaxObserver, pressedTrack, magnet, morph
let pressedId = null
let frame = 0

function cancelHover() {
  clearTimeout(hover.timer)
  hover.timer = 0
  hover.target = null
}

function wake() {
  hover.timer = 0
  schedule()
}

function accept(control) {
  cancelHover()
  hover.target = control
  return control
}

// Bridge only a narrow same-row gap. The real click target never changes.
function adjacentControl(hit, control) {
  const from = magnet?.control
  if (!from || pointer.sweeping || from === control || !from.matches(controls)) return control
  if ((control?.parentElement ?? hit) !== from.parentElement) return control
  const { x, y } = pointer
  const rect = from.getBoundingClientRect()
  if (y < rect.top || y > rect.bottom) return control
  const right = x >= rect.right
  const next = right ? from.nextElementSibling : from.previousElementSibling
  if (!next?.matches(controls) || next.matches(native) || (control && control !== next)) return control
  const to = next.getBoundingClientRect()
  const gap = right ? to.left - rect.right : rect.left - to.right
  if (gap > motion.maxGap || y < to.top || y > to.bottom) return control
  if (control) return accept(control)
  if (right ? x >= to.left : x > rect.left || x <= to.right) return null
  const remaining = motion.gap - (performance.now() - pointer.time)
  if (remaining <= 0) return null
  if (!hover.timer) hover.timer = window.setTimeout(wake, remaining)
  return from
}

function wantsHover(control) {
  if (magnet?.control === control) return true
  if (hover.target === control) return !hover.timer
  cancelHover()
  hover.target = control
  hover.x = pointer.x
  hover.y = pointer.y
  hover.timer = window.setTimeout(wake, motion.dwell)
  return false
}

function invalidate() {
  if (magnet) magnet.dirty = true
  refresh()
}

// Translation only changes screen coordinates. Coalesce it with pointer,
// transform and resize notifications rather than forcing layout in Vue's patch.
watch(() => props.layoutProgress, () => {
  if (magnet?.container) schedule()
}, { flush: 'post' })

function onTransform(event) {
  if (event.propertyName !== 'transform' || event.target !== event.currentTarget) return
  magnet.moving = event.type === 'transitionrun'
  schedule()
}

function setMagnet(control) {
  if ((magnet?.control ?? null) === control) return
  const el = ring.value
  // One snapshot drives position and size, including mid-animation reversals.
  morph = el.hidden ? null : captureRing(el)
  unwatch()
  el.classList.toggle('snapped', !!control)
  if (!control) return
  const moving = control.getAnimations().some(a => a.transitionProperty === 'transform' && a.playState === 'running')
  const container = control.closest('.hero-identity, .top-nav')
  magnet = { control, container, moving, dirty: true, measure: measureTarget(control) }
  observer.observe(control)
  if (container) observer.observe(container)
  // The title only moves on whole-pixel steps, not every scene frame.
  if (container?.classList.contains('hero-identity')) {
    parallaxObserver ??= new MutationObserver(schedule)
    parallaxObserver.observe(container, { attributeFilter: ['style'] })
  }
  for (const type of transitions) control.addEventListener(type, onTransform)
}

function unwatch() {
  if (!magnet) return
  for (const type of transitions) magnet.control.removeEventListener(type, onTransform)
  observer.disconnect()
  parallaxObserver?.disconnect()
  magnet = null
}

function hide() {
  cancelAnimationFrame(frame)
  cancelHover()
  unwatch()
  pointer.time = frame = 0
  pointer.sweeping = false
  pointer.target = null
  pressedId = pressedTrack = morph = null
  ring.value.hidden = true
  ring.value.classList.remove('snapped', 'morphing', 'rail', 'faded')
  root.classList.remove('dot-cursor')
}

function place(cx, cy, width, height, radius) {
  const el = ring.value
  if (morph) {
    const t = Math.min(1, (performance.now() - morph.start) / motion.snap)
    const remaining = (1 - t) ** 4
    cx += (morph.x - cx) * remaining
    cy += (morph.y - cy) * remaining
    width += (morph.width - width) * remaining
    height += (morph.height - height) * remaining
    radius += (morph.radius - radius) * remaining
    if (t < 1) schedule()
    else morph = null
  }
  el.classList.toggle('morphing', !!morph)
  el.style.translate = `calc(${cx}px - 50%) calc(${cy}px - 50%)`
  el.style.width = `${width}px`
  el.style.height = `${height}px`
  el.style.borderRadius = `${radius}px`
  if (el.hidden) {
    el.hidden = false
    root.classList.add('dot-cursor')
  }
}

function follow(diameter = size.normal) {
  setMagnet(null)
  place(pointer.x, pointer.y, diameter, diameter, diameter / 2)
}

function draw() {
  frame = 0
  // Reuse the pointer event's target on live mouse motion; fall back to
  // elementFromPoint after scroll/resize when the DOM moves under a still cursor.
  const hit = pressedTrack || (pointer.target?.isConnected ? pointer.target : document.elementFromPoint(pointer.x, pointer.y))
  if (!hit?.isConnected || hit.closest(native)) return hide()
  const track = hit.closest(tracks)
  const rail = !!track?.matches('[role="scrollbar"]')
  const control = track || adjacentControl(hit, hit.closest(controls))
  const el = ring.value
  el.classList.toggle('rail', rail)
  el.classList.toggle('faded', rail && (!!pressedTrack || !!hit.closest('.page-scrollbar-thumb')))
  if (rail || !control) {
    cancelHover()
    return follow(rail ? size.rail : size.normal)
  }
  if (!wantsHover(control)) return follow()
  if (control.matches('.surface-link')) return follow(size.link)

  const rect = control.getBoundingClientRect()
  if (!track && (rect.width > size.maxWidth || rect.height > size.maxHeight)) return follow(size.link)
  setMagnet(control)
  const box = magnet.measure(rect, magnet.dirty)
  magnet.dirty = false
  place(box.x, box.y, box.width, box.height, box.radius)
  if (magnet.moving) schedule()
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(draw)
}

function move(event) {
  if (event.pointerType !== 'mouse') return hide()
  if (event.type === 'pointerdown' && event.button === 0) {
    pressedId = event.pointerId
    pressedTrack = event.target.closest(tracks)
    accept(pressedTrack || event.target.closest(controls))
  }
  if (!event.buttons) pressedId = pressedTrack = null
  const { clientX: x, clientY: y, timeStamp } = event
  pointer.target = event.target instanceof Element ? event.target : null
  if (!pointer.time || x !== pointer.x || y !== pointer.y) {
    const elapsed = timeStamp - pointer.time
    pointer.sweeping = pointer.time > 0 && elapsed > 0 &&
      Math.hypot(x - pointer.x, y - pointer.y) > elapsed * motion.sweepSpeed
    pointer.time = timeStamp
    pointer.x = x
    pointer.y = y
    if (hover.timer && Math.hypot(x - hover.x, y - hover.y) > motion.slop) cancelHover()
  }
  schedule()
}

function refresh() {
  pointer.target = null
  if (!ring.value.hidden) schedule()
}

function disable() {
  listeners?.abort()
  hide()
}

function sync() {
  if (!desktop.matches) return disable()
  listeners = new AbortController()
  observer ??= new ResizeObserver(invalidate)
  const options = { signal: listeners.signal, passive: true, capture: true }
  for (const type of ['pointermove', 'pointerover', 'pointerup', 'pointerdown']) window.addEventListener(type, move, options)
  for (const type of ['pointercancel', 'dragstart', 'keydown']) window.addEventListener(type, hide, options)
  window.addEventListener('blur', hide, { signal: listeners.signal })
  window.addEventListener('pointerout', event => {
    if (!event.relatedTarget) hide()
  }, options)
  window.addEventListener('lostpointercapture', event => {
    // Normal pointerup already cleared the grip. Only reset an interrupted drag.
    if (event.pointerId === pressedId) hide()
  }, options)
  window.addEventListener('scroll', () => {
    if (!pressedTrack && hover.timer) cancelHover()
    refresh()
  }, options)
  window.addEventListener('resize', invalidate, options)
}

onMounted(() => {
  ring.value.style.setProperty('--snap-duration', `${motion.snap}ms`)
  desktop.addEventListener('change', sync)
  sync()
})
onBeforeUnmount(() => {
  desktop.removeEventListener('change', sync)
  disable()
})
</script>

<style>
/* The browser owns the hotspot even when the scene drops frames. */
html.dot-cursor,
html.dot-cursor #page :is(a[href], button, [role="switch"], [role="slider"]) {
  cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='15' height='15'%3E%3Ccircle cx='7.5' cy='7.5' r='3.5' fill='white' stroke='%23121a28' stroke-width='1.5'/%3E%3C/svg%3E") 7 7, auto;
}

.cursor-ring {
  position: fixed;
  top: 0;
  left: 0;
  pointer-events: none;
  z-index: 1000;
  contain: layout style;
  transition-property: translate, width, height, border-radius, opacity;
  transition-duration: 90ms, var(--snap-duration), var(--snap-duration), var(--snap-duration), 120ms;
  transition-timing-function: cubic-bezier(0.2, 0, 0, 1);
  box-sizing: border-box;
  border: 1.5px solid rgb(255 255 255 / 85%);
  box-shadow: 0 0 0 1px rgb(12 22 40 / 42%), inset 0 0 0 1px rgb(12 22 40 / 22%);
}

.cursor-ring:is(.snapped, .morphing) {
  transition-property: opacity;
  transition-duration: 120ms;
}

.cursor-ring.rail {
  opacity: 0.25;
}

.cursor-ring.faded {
  opacity: 0;
}
</style>
