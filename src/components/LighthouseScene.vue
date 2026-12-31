<template>
  <div ref="container" class="lighthouse-scene" aria-hidden="true">
    <canvas ref="canvas" class="lighthouse-canvas"></canvas>
    <div v-if="fallback" class="bay-still">
      <img :src="`./bay/${atmosphere}.webp`" alt="" />
      <img v-if="lit && brightness > 0" :src="`./bay/${atmosphere}-lit.webp`" alt="" :style="{ opacity: brightness / 100 }" />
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
let scene, motion, resizeObserver, visibilityObserver
let visible = false
let frame = 0
let previous = 0
let width = 0, height = 0, clearance = 0

function draw(now) {
  frame = 0
  if (motion.matches || scene.budget.due(now)) {
    const dt = Math.max(0, Math.min((now - previous) / 1000, 0.1))
    previous = now
    scene.render(dt, motion.matches)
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
  const { clientWidth, clientHeight } = container.value
  if (!clientWidth || !clientHeight) return
  const clearHeight = parseFloat(getComputedStyle(container.value).paddingTop)
  if (clientWidth === width && clientHeight === height && clearHeight === clearance) return
  width = clientWidth
  height = clientHeight
  clearance = clearHeight
  scene.resize(width, height, clearance)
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
  resizeObserver.observe(container.value)
})

function onContextChange(event) {
  fallback.value = event.type === 'webglcontextlost'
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
  position: absolute;
  inset: 0;
  padding-top: var(--bay-clearance, 0px);
  overflow: hidden;
  background: linear-gradient(180deg, #394580, #db9cbb 32%, #f9b29d 42%, #394e79 56%, #142648);
}

.lighthouse-canvas,
.bay-still,
.bay-still img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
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
    top: calc(96px - var(--bay-clearance) * 0.098);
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
    background: linear-gradient(var(--bay-sky, #414580) 80px, #152742 calc(80px + var(--bay-clearance)));
  }
}
</style>
