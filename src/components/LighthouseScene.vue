<template>
  <div ref="container" class="lighthouse-scene" aria-hidden="true">
    <canvas ref="canvas" class="lighthouse-canvas" :class="{ ready: painted && !fallback }"></canvas>
    <div v-if="still && !painted" class="bay-still">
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
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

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
let width = 0, height = 0, clearance = 0, safeTop = 0
let sizePending = false

function draw(now) {
  frame = 0
  // Resizing clears WebGL's drawing buffer. Never present a resized canvas
  // before rendering it, even when the frame budget would skip this tick.
  if (sizePending || motion.matches || scene.budget.due(now)) {
    if (sizePending) {
      scene.resize(width, height, clearance, safeTop)
      sizePending = false
    }
    const dt = Math.max(0, Math.min((now - previous) / 1000, 0.1))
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

function resize() {
  const { clientWidth, clientHeight } = canvas.value
  if (!clientWidth || !clientHeight) return
  const style = getComputedStyle(container.value)
  const clearHeight = parseFloat(style.paddingTop)
  const inset = parseFloat(style.paddingBottom)
  if (clientWidth === width && clientHeight === height && clearHeight === clearance && inset === safeTop) return
  safeTop = inset
  width = clientWidth
  height = clientHeight
  clearance = clearHeight
  sizePending = true
  invalidate()
}

watch(() => [props.lit, props.brightness, props.atmosphere, props.hour], invalidate)

function syncVisibility() {
  emit('visibility', visible && !document.hidden)
  invalidate()
}

onMounted(async () => {
  document.addEventListener('visibilitychange', syncVisibility)
  visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    syncVisibility()
  })
  visibilityObserver.observe(container.value)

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
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas.value)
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
  resizeObserver?.disconnect()
  visibilityObserver?.disconnect()
  scene?.dispose()
})
</script>

<style scoped>
.lighthouse-scene {
  /* Keep the camera fixed to the viewport. Short screens also need space
     below the bay for the controls. Only the crop tracks the drawer. */
  --bay-height: calc(max(var(--scene-height), var(--bay-clearance, 0px) + 540px + var(--safe-top) + var(--safe-bottom)) + var(--hero-bleed) + var(--sky-bleed));
  position: absolute;
  inset: 0;
  max-height: var(--bay-height);
  /* Resolve both camera offsets to CSS pixels for resize(). */
  padding-block: var(--bay-clearance, 0px) var(--scene-inset);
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

.lighthouse-canvas,
.bay-still,
.bay-frame,
.bay-still img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.lighthouse-canvas {
  height: var(--bay-height);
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

.bay-still img {
  object-fit: cover;
  object-position: 25% top;
}

@media (min-width: 921px) and (max-width: 1400px) {
  .bay-still img {
    object-position: 47% top;
  }

  .bay-still {
    max-height: 85vw;
    mask-image: linear-gradient(black 93%, transparent);
  }

  .lighthouse-scene:has(.bay-still) {
    background: #152742;
  }
}

@media (max-width: 920px) {
  .bay-still {
    top: calc(96px + var(--scene-inset) - var(--bay-clearance) * 0.098);
    background: #152742;
    height: calc(1.2 * var(--bay-clearance));
    mask-image: linear-gradient(transparent, black 7%, black 91%, transparent);
  }

  .bay-still img {
    /* Match the 34% anchor and scale of the mobile camera. */
    left: min(34%, calc(var(--bay-clearance) * 0.533));
    width: auto;
    max-width: none;
    transform: translateX(-25%);
  }

  .lighthouse-scene:has(.bay-still) {
    background: linear-gradient(var(--bay-sky, #414580) calc(80px + var(--scene-inset)), #152742 calc(80px + var(--scene-inset) + var(--bay-clearance)));
  }
}
</style>
