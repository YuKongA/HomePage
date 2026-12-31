import { onBeforeUnmount, ref, watch } from 'vue'

/**
 * Sub-stepped semi-implicit Euler damped spring that tracks a reactive source.
 * Respects `prefers-reduced-motion: reduce` and cleans up on unmount.
 */
export function useSpring(source, options = {}) {
  const {
    stiffness: getStiffness = 360,
    dampingRatio: getDampingRatio = 0.96,
    min = -Infinity,
    max = Infinity,
    threshold = 0.03,
    velocityThreshold = 0.05,
    shouldSnap = null,
  } = options

  const value = ref(source())
  let velocity = 0
  let raf = 0
  let lastTime = 0

  const reducedQuery = typeof window !== 'undefined'
    ? window.matchMedia?.('(prefers-reduced-motion: reduce)')
    : null

  const stop = () => {
    if (raf) {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }

  const start = () => {
    const target = source()
    if (reducedQuery?.matches || shouldSnap?.(target, value.value)) {
      stop()
      value.value = target
      velocity = 0
      return
    }
    if (raf) return
    lastTime = performance.now()

    const tick = (now) => {
      const nextTarget = source()
      if (shouldSnap?.(nextTarget, value.value)) {
        value.value = nextTarget
        velocity = 0
        raf = 0
        return
      }

      const rawDt = Math.min((now - lastTime) / 1000, 0.032)
      lastTime = now
      const stiffness = typeof getStiffness === 'function' ? getStiffness() : getStiffness
      const dampingRatio = typeof getDampingRatio === 'function' ? getDampingRatio() : getDampingRatio
      const damping = 2 * dampingRatio * Math.sqrt(stiffness)

      let x = value.value
      let v = velocity
      const steps = Math.max(1, Math.ceil(rawDt / 0.008))
      const dt = rawDt / steps

      for (let i = 0; i < steps; i++) {
        const accel = stiffness * (nextTarget - x) - damping * v
        v += accel * dt
        x += v * dt
      }

      if (Math.abs(nextTarget - x) < threshold && Math.abs(v) < velocityThreshold) {
        value.value = nextTarget
        velocity = 0
        raf = 0
        return
      }

      value.value = Math.max(min, Math.min(max, x))
      velocity = v
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
  }

  watch(source, start)
  onBeforeUnmount(stop)

  return value
}
