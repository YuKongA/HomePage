<template>
  <div ref="container" class="lighthouse-scene" aria-hidden="true">
    <div ref="viewport" class="bay-viewport">
      <div ref="opening" class="bay-opening"></div>
    </div>
    <div ref="surface" class="bay-surface">
      <canvas ref="canvas" class="lighthouse-canvas" :class="{ ready: painted }"></canvas>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { frameBay } from './lighthouse/framing.js'

const emit = defineEmits(['visibility'])

const props = defineProps({
  lit: { type: Boolean, default: true },
  brightness: { type: Number, default: 78 },
  atmosphere: { type: String, default: 'dusk' },
  hour: { type: Number, default: null },
  pointerX: { type: Number, default: 0 },
  pointerY: { type: Number, default: 0 },
})

const container = ref(null)
const viewport = ref(null)
const opening = ref(null)
const surface = ref(null)
const canvas = ref(null)
const painted = ref(false)

let scene, motion, resizeObserver, visibilityObserver
let disposed = false
let contextLost = false
let visible = false
let frame = 0
let previous = 0
let width = 0
let height = 0
const framing = { viewportWidth: 0, viewportHeight: 0, safeTop: 0, bleed: 0, clearance: 0 }
let viewportDirty = false
let crop = null
let sizePending = false

function draw(now) {
  frame = 0
  // Window resize precedes animation callbacks; ResizeObserver follows them.
  // Consume the new size here so we never draw the previous size first.
  if (viewportDirty) measure()
  if (motion.matches || scene.budget.due(now, sizePending)) {
    if (sizePending) {
      canvas.value.style.height = `${height}px`
      scene.resize(width, height, crop)
      sizePending = false
    }
    const dt = previous ? Math.max(0, Math.min((now - previous) / 1000, 0.1)) : 0
    previous = now
    scene.render(dt, motion.matches)
    painted.value = true
  }
  if (!motion.matches) frame = requestAnimationFrame(draw)
}

function invalidate() {
  if (!scene || !width || contextLost || !visible || document.hidden) {
    cancelAnimationFrame(frame)
    frame = 0
  } else if (!frame) {
    scene.budget.reset()
    previous = performance.now()
    frame = requestAnimationFrame(draw)
  }
}

function markViewportDirty() {
  viewportDirty = true
  invalidate()
}

function measure() {
  viewportDirty = false
  const { clientWidth: w, clientHeight: h } = surface.value
  if (!w || !h) return false
  const { clientWidth: vw, clientHeight: vh, offsetTop: sky } = viewport.value
  const inset = opening.value.offsetTop
  const room = opening.value.getBoundingClientRect().height
  const reframe = width !== w || framing.viewportWidth !== vw || framing.viewportHeight !== vh ||
    framing.safeTop !== inset || framing.bleed !== sky || framing.clearance !== room
  if (!reframe && height === h) return false
  width = w
  height = h
  if (reframe) {
    framing.viewportWidth = vw
    framing.viewportHeight = vh
    framing.safeTop = inset
    framing.bleed = sky
    framing.clearance = room
    crop = frameBay(w, framing)
  }
  sizePending = true
  return true
}

function resize() {
  if (!measure() || !scene || !visible || document.hidden || contextLost) return
  // A transition can finish after this frame's draw. The canvas keeps its
  // last rendered height until the next draw; clip it rather than stretch it.
  const now = document.timeline.currentTime ?? performance.now()
  if (previous === now && frame) return
  cancelAnimationFrame(frame)
  draw(now)
}

watch([() => props.lit, () => props.brightness, () => props.atmosphere, () => props.hour], invalidate)

function syncVisibility() {
  emit('visibility', visible && !document.hidden)
  invalidate()
}

onMounted(async () => {
  document.addEventListener('visibilitychange', syncVisibility)
  window.addEventListener('resize', markViewportDirty, { passive: true })
  visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    syncVisibility()
  })
  visibilityObserver.observe(container.value)
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(surface.value)
  resizeObserver.observe(viewport.value)
  resizeObserver.observe(opening.value)

  // Avoid fetching the renderer graph on clients with neither WebGPU nor WebGL 2,
  // without touching the target canvas or creating a throwaway WebGL context.
  if (!navigator.gpu && !window.WebGL2RenderingContext) return
  try {
    const module = await import('./lighthouse/scene.js')
    if (disposed || !canvas.value) return
    const created = await module.createScene(canvas.value, props, () => {
      contextLost = true
      painted.value = false
      invalidate()
    })
    if (disposed || !canvas.value) {
      created.dispose()
      return
    }
    scene = created
  } catch (error) {
    console.warn('Could not initialize the lighthouse renderer', error)
    return
  }
  canvas.value.addEventListener('webglcontextlost', onContextChange)
  canvas.value.addEventListener('webglcontextrestored', onContextChange)
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  motion.addEventListener('change', invalidate)
  invalidate()
})

function onContextChange(event) {
  if (event.type === 'webglcontextlost') event.preventDefault()
  contextLost = event.type === 'webglcontextlost'
  painted.value = false
  invalidate()
}

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(frame)
  canvas.value?.removeEventListener('webglcontextlost', onContextChange)
  canvas.value?.removeEventListener('webglcontextrestored', onContextChange)
  motion?.removeEventListener('change', invalidate)
  document.removeEventListener('visibilitychange', syncVisibility)
  window.removeEventListener('resize', markViewportDirty)
  resizeObserver?.disconnect()
  visibilityObserver?.disconnect()
  scene?.dispose()
})
</script>

<style scoped>
.lighthouse-scene {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: linear-gradient(var(--bay-sky), #152742 55%);
}

.lighthouse-scene::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: var(--hero-bleed);
  pointer-events: none;
  background: linear-gradient(transparent, color-mix(in srgb, var(--bg-page) 46%, transparent) 55%, var(--bg-page));
}

/* Measure the viewport and the unobstructed bay in CSS pixels, independent
   of the canvas buffer, native scrollbar and animated card position. */
.bay-viewport {
  position: absolute;
  top: var(--sky-bleed);
  width: 100vw;
  height: 100svh;
  visibility: hidden;
}

.bay-opening {
  position: absolute;
  top: var(--safe-top);
  height: var(--bay-clearance);
}

.bay-surface,
.lighthouse-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.bay-surface {
  min-height: var(--bay-reserve, 0px);
}

.lighthouse-canvas {
  visibility: hidden;
}

.lighthouse-canvas.ready {
  visibility: visible;
}
</style>
