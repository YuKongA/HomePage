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

const emit = defineEmits(['visibility', 'settled'])

const props = defineProps({
  lit: { type: Boolean, default: true },
  brightness: { type: Number, default: 78 },
  atmosphere: { type: String, default: 'dusk' },
  hour: { type: Number, default: null },
  pointerX: { type: Number, default: 0 },
  pointerY: { type: Number, default: 0 },
  layoutMoving: Boolean,
  heading: HTMLElement,
})

const container = ref(null)
const viewport = ref(null)
const opening = ref(null)
const surface = ref(null)
const canvas = ref(null)
const painted = ref(false)
let settled = false

function settle() {
  if (settled) return
  settled = true
  emit('settled')
}

let scene, motion, resizeObserver, visibilityObserver, resolutionQuery
let disposed = false
let contextLost = false
let visible = false
let frame = 0
let resolutionTimer = 0
let previous = 0
let width = 0
let height = 0
let pixelWidth = 0, pixelHeight = 0, dpr = 0
const framing = { viewportWidth: 0, viewportHeight: 0, safeTop: 0, bleed: 0, clearance: 0 }
let viewportDirty = false
let crop = null
let sizePending = false
let headingDirty = true

function draw(now) {
  frame = 0
  // Window resize precedes animation callbacks; ResizeObserver follows them.
  // Consume the new size here so we never draw the previous size first.
  if (viewportDirty || window.devicePixelRatio !== dpr) measure()
  if (motion.matches || scene.budget.due(now, sizePending, props.layoutMoving)) {
    if (sizePending) scene.resize(width, height, crop, pixelWidth, pixelHeight)
    if (headingDirty || props.layoutMoving) {
      // Measure the layout outside the projected plane so the last frame's
      // perspective never feeds back into the next fit.
      const layout = props.heading.parentElement.parentElement.getBoundingClientRect()
      const bounds = surface.value.getBoundingClientRect()
      const size = getComputedStyle(props.heading)
      scene.fitHeading(layout.x - bounds.x, layout.y - bounds.y, parseFloat(size.width), parseFloat(size.height))
      headingDirty = false
    }
    if (sizePending) {
      canvas.value.style.height = `${height}px`
      sizePending = false
    }
    const dt = previous ? Math.max(0, Math.min((now - previous) / 1000, 0.1)) : 0
    previous = now
    try {
      scene.render(now, dt, motion.matches)
    } catch (error) {
      contextLost = true
      painted.value = false
      settle()
      console.warn('Could not render the lighthouse scene', error)
      return
    }
    painted.value = true
    settle()
  }
  if (!motion.matches && visible) frame = requestAnimationFrame(draw)
}

function invalidate() {
  if (!scene || !width || contextLost || (settled && !visible) || document.hidden) {
    cancelAnimationFrame(frame)
    frame = 0
  } else if (!frame) {
    previous = performance.now()
    scene.budget.reset(previous)
    frame = requestAnimationFrame(draw)
  }
}

function markViewportDirty() {
  viewportDirty = true
  invalidate()
}

// A monitor switch can change DPR without changing any CSS dimensions.
function watchResolution(ratio) {
  resolutionQuery?.removeEventListener('change', markViewportDirty)
  resolutionQuery = window.matchMedia(`(resolution: ${ratio}dppx)`)
  resolutionQuery.addEventListener('change', markViewportDirty)
}

function measure(deviceBox) {
  viewportDirty = false
  const { clientWidth: w, clientHeight: h } = surface.value
  if (!w || !h) return false
  const { clientWidth: vw, clientHeight: vh, offsetTop: sky } = viewport.value
  const inset = opening.value.offsetTop
  const room = opening.value.getBoundingClientRect().height
  const reframe = width !== w || framing.viewportWidth !== vw || framing.viewportHeight !== vh ||
    framing.safeTop !== inset || framing.bleed !== sky || framing.clearance !== room
  const ratio = window.devicePixelRatio
  const changed = w !== width || h !== height || ratio !== dpr
  if (ratio !== dpr) {
    watchResolution(ratio)
    dpr = ratio
  }
  // Some compositors report the host display's scale after a DPR switch.
  // Prefer their exact snapped edges only when consistent with the page.
  const exact = deviceBox && Math.abs(deviceBox.inlineSize - w * ratio) <= 2 &&
    Math.abs(deviceBox.blockSize - h * ratio) <= 2
  const pw = exact ? deviceBox.inlineSize : changed ? Math.round(w * ratio) : pixelWidth
  const ph = exact ? deviceBox.blockSize : changed ? Math.round(h * ratio) : pixelHeight
  if (!reframe && height === h && pw === pixelWidth && ph === pixelHeight) return false
  width = w
  height = h
  pixelWidth = pw
  pixelHeight = ph
  if (reframe) {
    framing.viewportWidth = vw
    framing.viewportHeight = vh
    framing.safeTop = inset
    framing.bleed = sky
    framing.clearance = room
    crop = frameBay(w, framing)
  }
  sizePending = true
  headingDirty = true
  return true
}

function resize(entries) {
  const box = entries.find(entry => entry.target === surface.value)?.devicePixelContentBoxSize?.[0]
  const resized = measure(box)
  if (entries.some(entry => entry.target === props.heading || entry.target === props.heading.parentElement)) headingDirty = true
  if ((!resized && !headingDirty) || !scene || !width || (settled && !visible) || document.hidden || contextLost) return
  // A transition can finish after this frame's draw. The canvas keeps its
  // last rendered height until the next draw; clip it rather than stretch it.
  const now = document.timeline.currentTime ?? performance.now()
  if (previous === now && frame) return
  cancelAnimationFrame(frame)
  draw(now)
}

watch([() => props.lit, () => props.brightness, () => props.atmosphere, () => props.hour], invalidate)
watch(() => props.layoutMoving, () => {
  headingDirty = true
  invalidate()
})

// Some displays change scale without firing either resize or a media query
// event. Animated frames check DPR already; a visible still has no next frame.
function checkResolution() {
  if (window.devicePixelRatio !== dpr) markViewportDirty()
}

function syncDrawing() {
  const monitor = visible && !document.hidden && !contextLost && motion?.matches
  if (monitor && !resolutionTimer) resolutionTimer = window.setInterval(checkResolution, 1000)
  if (!monitor && resolutionTimer) {
    clearInterval(resolutionTimer)
    resolutionTimer = 0
  }
  invalidate()
}

function syncVisibility() {
  emit('visibility', visible && !document.hidden)
  syncDrawing()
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
  if ('devicePixelContentBoxSize' in ResizeObserverEntry.prototype) {
    resizeObserver.observe(surface.value, { box: 'device-pixel-content-box' })
  } else {
    resizeObserver.observe(surface.value)
  }
  resizeObserver.observe(viewport.value)
  resizeObserver.observe(opening.value)

  // Avoid fetching the renderer graph on clients with neither WebGPU nor WebGL 2,
  // without touching the target canvas or creating a throwaway WebGL context.
  if (!navigator.gpu && !window.WebGL2RenderingContext) {
    settle()
    return
  }
  try {
    const module = await import('./lighthouse/scene.js')
    if (disposed || !canvas.value) return
    const created = await module.createScene(canvas.value, props, () => {
      contextLost = true
      painted.value = false
      settle()
      syncDrawing()
    })
    if (disposed || !canvas.value) {
      created.dispose()
      return
    }
    scene = created
    resizeObserver.observe(props.heading)
    resizeObserver.observe(props.heading.parentElement)
  } catch (error) {
    console.warn('Could not initialize the lighthouse renderer', error)
    settle()
    return
  }
  canvas.value.addEventListener('webglcontextlost', onContextChange)
  canvas.value.addEventListener('webglcontextrestored', onContextChange)
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  motion.addEventListener('change', syncDrawing)
  syncDrawing()
})

function onContextChange(event) {
  if (event.type === 'webglcontextlost') event.preventDefault()
  contextLost = event.type === 'webglcontextlost'
  if (contextLost) settle()
  painted.value = false
  syncDrawing()
}

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(frame)
  canvas.value?.removeEventListener('webglcontextlost', onContextChange)
  canvas.value?.removeEventListener('webglcontextrestored', onContextChange)
  clearInterval(resolutionTimer)
  motion?.removeEventListener('change', syncDrawing)
  resolutionQuery?.removeEventListener('change', markViewportDirty)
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
   of the canvas buffer, native scrollbar and intro position. */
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
