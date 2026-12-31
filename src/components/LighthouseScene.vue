<template>
  <div ref="container" class="lighthouse-scene" aria-hidden="true">
    <div ref="viewport" class="bay-viewport">
      <div ref="opening" class="bay-opening"></div>
    </div>
    <div ref="surface" class="bay-surface">
      <canvas ref="canvas" class="lighthouse-canvas" :class="{ ready: painted && !fallback }"></canvas>
    </div>
    <div v-if="still && !painted" class="bay-still" :style="stillStyle">
      <Transition name="bay-change" mode="in-out" @after-enter="finishBlend">
        <div :key="still.key" class="bay-frame">
          <img :src="still.base" alt="" />
          <img v-if="still.lit" :src="still.lit" alt="" :style="{ opacity: brightness / 100 }" />
        </div>
      </Transition>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { frameBay, stillCrop } from './lighthouse/framing.js'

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
const fallback = ref(false)
const painted = ref(false)
const still = ref(null)
let blending = false, queuedStill = null

// Finish the current fade over an opaque frame. Rapid scrubs replace the
// queued destination instead of stacking partially transparent images.
function showStill(next) {
  if (still.value?.key === next.key) return
  if (blending) {
    queuedStill = next
    return
  }
  blending = !!still.value
  still.value = next
}

function finishBlend() {
  blending = false
  if (queuedStill) {
    showStill(queuedStill)
    queuedStill = null
  }
}

// Keep the previous pair intact until both layers of the new scene are ready.
watch([fallback, () => props.atmosphere, () => props.lit && props.brightness > 0],
  async ([active, mode, lit], _, onCleanup) => {
    queuedStill = null
    if (!active) {
      blending = false
      return
    }
    let stale = false
    onCleanup(() => { stale = true })
    const base = `./bay/${mode}.webp`
    const overlay = lit ? `./bay/${mode}-lit.webp` : null
    const decode = async src => {
      const img = new Image()
      img.src = src
      await img.decode()
    }
    try {
      await Promise.all([decode(base), overlay && decode(overlay)])
      if (!stale) showStill({ key: overlay || base, base, lit: overlay })
    } catch (error) {
      if (!stale) console.warn('Could not load the bay background', error)
    }
  })

let scene, motion, resizeObserver, visibilityObserver
let visible = false
let frame = 0
let previous = 0
let width = 0
const height = ref(0)
const framing = { viewportWidth: 0, viewportHeight: 0, safeTop: 0, bleed: 0, clearance: 0 }
let viewportDirty = false
const crop = shallowRef(null)
const stillStyle = computed(() => crop.value && stillCrop(width, height.value, crop.value))
let sizePending = false

function draw(now) {
  frame = 0
  // Window resize precedes animation callbacks; ResizeObserver follows them.
  // Consume the new size here so we never draw the previous size first.
  if (viewportDirty) measure()
  if (motion.matches || scene.budget.due(now, sizePending)) {
    if (sizePending) {
      canvas.value.style.height = `${height.value}px`
      scene.resize(width, height.value, crop.value)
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
  if (!scene || !width || fallback.value || !visible || document.hidden) {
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
  if (!reframe && height.value === h) return false
  width = w
  height.value = h
  if (reframe) {
    framing.viewportWidth = vw
    framing.viewportHeight = vh
    framing.safeTop = inset
    framing.bleed = sky
    framing.clearance = room
    crop.value = frameBay(w, framing)
  }
  sizePending = true
  return true
}

function resize() {
  if (!measure() || !scene || !visible || document.hidden || fallback.value) return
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

  const gl = canvas.value.getContext('webgl2', { antialias: true, alpha: false })
  if (!gl) {
    fallback.value = true
    return
  }
  // Don't fetch the renderer or its dependency graph on static-only clients.
  const module = await import('./lighthouse/scene.js').catch(error => {
    console.warn('Could not load the lighthouse renderer', error)
    fallback.value = true
  })
  if (!module || !canvas.value) return
  scene = module.createScene(canvas.value, props)
  canvas.value.addEventListener('webglcontextlost', onContextChange)
  canvas.value.addEventListener('webglcontextrestored', onContextChange)
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  motion.addEventListener('change', invalidate)
  invalidate()
})

function onContextChange(event) {
  fallback.value = event.type === 'webglcontextlost'
  painted.value = false
  invalidate()
}

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  canvas.value.removeEventListener('webglcontextlost', onContextChange)
  canvas.value.removeEventListener('webglcontextrestored', onContextChange)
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
.lighthouse-canvas,
.bay-still,
.bay-frame,
.bay-still img {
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

.bay-change-enter-active {
  transition: opacity 0.32s ease-out;
}

.bay-change-enter-from {
  opacity: 0;
}

.bay-still {
  mask-image: linear-gradient(transparent, black var(--fade-top), black calc(100% - var(--fade-bottom)), transparent);
}

.lighthouse-scene:has(.bay-still) {
  background: linear-gradient(var(--bay-sky) calc(80px + var(--scene-inset)), #152742 calc(80px + var(--scene-inset) + var(--bay-clearance)));
}
</style>
