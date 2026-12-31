const profiles = [
  { fps: 60, pixels: 2600000, shadow: 1536, mirror: 0.48, mirrorFps: 30 },
  { fps: 45, pixels: 1800000, shadow: 1024, mirror: 0.38, mirrorFps: 20 },
  { fps: 30, pixels: 1100000, shadow: 768, mirror: 0.30, mirrorFps: 12 },
]

// Only step down upfront on genuinely constrained hardware; let real measured
// frame intervals decide for flagship phones and laptops.
function detectInitialTier() {
  if (typeof navigator === 'undefined') return 0
  const mem = navigator.deviceMemory ?? 8
  const cores = navigator.hardwareConcurrency ?? 8
  if (mem <= 2 || cores <= 2) return 2
  if (mem <= 4 && cores <= 4) return 1
  return 0
}

// Sample the first display interval after a draw, not the deliberately
// skipped frames. Require sustained headroom before increasing quality.
export function createFrameBudget() {
  let tier = detectInitialTier(), samples = 0, elapsed = 0, goodWindows = 0
  let lastDraw = null, deadline = 0

  function reset() {
    samples = elapsed = goodWindows = deadline = 0
    lastDraw = null
  }

  function due(now, force) {
    if (lastDraw !== null) {
      elapsed += Math.min(now - lastDraw, 100)
      samples++
      lastDraw = null
      if (samples === 30) {
        const average = elapsed / samples
        samples = elapsed = 0
        if (tier < profiles.length - 1 && average > 1250 / profiles[tier].fps) {
          tier++
          reset()
        } else if (tier > 0 && average < 1050 / profiles[tier - 1].fps) {
          if (++goodWindows >= 5) {
            tier--
            reset()
          }
        } else goodWindows = 0
      }
    }
    if (!force && now < deadline - 1) return false
    const interval = 1000 / profiles[tier].fps
    deadline = (force || !deadline || now - deadline >= interval ? now : deadline) + interval
    lastDraw = now
    return true
  }

  return { due, reset, get profile() { return profiles[tier] } }
}
