import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { stackedQuery } from './heroViewport.js'

function smoothStep(start, end, progress) {
  const t = Math.min(1, Math.max(0, (progress - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

export function useHeroLayout() {
  const media = window.matchMedia(stackedQuery)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const stacked = ref(media.matches)
  const progress = ref(Number(stacked.value))
  const moving = computed(() => progress.value !== Number(stacked.value))
  const duration = 400
  let frame = 0

  // Only a change of layout starts motion. Reverse along the same timeline
  // from the last presented position, even if the window is still resizing.
  function switchLayout() {
    cancelAnimationFrame(frame)
    stacked.value = media.matches
    const target = Number(stacked.value)
    const from = progress.value
    if (reduced.matches || target === from) {
      progress.value = target
      return
    }
    const start = performance.now()
    function tick(now) {
      const distance = Math.max(0, now - start) / duration
      progress.value = target ? Math.min(1, from + distance) : Math.max(0, from - distance)
      if (progress.value !== target) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  onMounted(() => {
    media.addEventListener('change', switchLayout)
    reduced.addEventListener('change', switchLayout)
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    media.removeEventListener('change', switchLayout)
    reduced.removeEventListener('change', switchLayout)
  })

  // Interpolate both edges and the vertical position on the same clock.
  const layout = computed(() => ({
    '--stack': smoothStep(0, 1, progress.value),
    '--links': 1 - smoothStep(0, 0.55, progress.value),
    '--cue': 1 - smoothStep(0, 0.25, progress.value),
  }))
  return { progress, layout, stacked, moving }
}
