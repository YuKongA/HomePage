<template>
  <div ref="container" class="lighthouse-scene" aria-hidden="true">
    <canvas ref="canvas" class="lighthouse-canvas"></canvas>
    <div v-if="fallback" class="bay-still">
      <img :src="`./bay/${atmosphere}.webp`" alt="" />
      <img :src="`./bay/${atmosphere}-lit.webp`" alt="" :style="{ opacity: lit ? brightness / 100 : 0 }" />
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createScene } from './lighthouse/scene.js'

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

function draw(now) {
  frame = 0
  const dt = Math.min((now - previous) / 1000, 0.1)
  previous = now
  scene.render(dt, motion.matches)
  if (!motion.matches) frame = requestAnimationFrame(draw)
}

function invalidate() {
  if (!scene || fallback.value || !visible || document.hidden) {
    cancelAnimationFrame(frame)
    frame = 0
  } else if (!frame) {
    previous = performance.now()
    frame = requestAnimationFrame(draw)
  }
}

function resize() {
  const { clientWidth, clientHeight } = container.value
  if (!clientWidth || !clientHeight) return
  const clearHeight = parseFloat(getComputedStyle(container.value).paddingTop)
  scene.resize(clientWidth, clientHeight, clearHeight)
  if (visible && !fallback.value && !document.hidden) {
    previous = performance.now()
    scene.render(0, motion.matches)
  }
  invalidate()
}

watch(() => [props.lit, props.brightness, props.atmosphere, props.hour], invalidate)

onMounted(() => {
  if (!canvas.value.getContext('webgl2', { antialias: true, alpha: false })) {
    fallback.value = true
    return
  }
  scene = createScene(canvas.value, props)
  canvas.value.addEventListener('webglcontextlost', onContextChange)
  canvas.value.addEventListener('webglcontextrestored', onContextChange)
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  motion.addEventListener('change', invalidate)
  document.addEventListener('visibilitychange', invalidate)
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(container.value)
  visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    invalidate()
  })
  visibilityObserver.observe(container.value)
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
  document.removeEventListener('visibilitychange', invalidate)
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
    top: 42px;
    height: calc(70px + var(--bay-clearance));
    mask-image: linear-gradient(transparent, black 8%, black 92%, transparent);
  }

  .bay-still img {
    object-position: 16% center;
  }

  .lighthouse-scene:has(.bay-still) {
    background: linear-gradient(#354579, #152742 38%);
  }
}
</style>
