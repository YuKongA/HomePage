// Keep the main view native through every effects tier. 4K plus the hero's
// bottom bleed fits even at 200% desktop scaling; bound oversized windows.
const maxPixels = 10_000_000
const maxEdge = 8192
const scales = [1, .85, .7]
const effects = [
  { mirrorFps: 30, mirror: .48, shadow: 1536 },
  { mirrorFps: 15, mirror: .48, shadow: 1536 },
  { mirrorFps: 15, mirror: .32, shadow: 1536 },
  { mirrorFps: 12, mirror: .32, shadow: 1024 },
  { mirrorFps: 10, mirror: .25, shadow: 768 },
]

export function drawingScale(width, height, scale) {
  return scale * Math.min(1, maxEdge / Math.max(width, height), Math.sqrt(maxPixels / (width * height)))
}

export function createFrameBudget() {
  let detail = 0, resolution = 0, fps = 60
  let pixels = 0, reducedBudget = 0
  let frameMs = 0, gpuMs = 0
  let probeMs = 0, probeAfter = 0
  let deadline = 0, previous = null, warmUntil = 0
  let draws = 0, ticks = 0, elapsed = 0, gpuTotal = 0, gpuSamples = 0
  let slow = 0, fast = 0, lastUpgrade = -Infinity, retryAt = 0
  let mirrorYaw = 0, mirrorPitch = 0, nextMirror = -Infinity

  function invalidateReflection() {
    nextMirror = -Infinity
  }

  function reflectionDue(now, yaw, pitch, still) {
    const interval = 1000 / effects[detail].mirrorFps
    // Only the highest tier can spend an extra pass on a large camera change.
    const moved = detail === 0 && Math.abs(yaw - mirrorYaw) + Math.abs(pitch - mirrorPitch) > 0.012
    const tolerance = detail === 0 ? 1 : .001
    if (!still && !moved && now + tolerance < nextMirror) return false
    mirrorYaw = yaw
    mirrorPitch = pitch
    // Preserve phase at full quality. Reduced tiers pace from the actual draw
    // so a late frame cannot cause two expensive passes to bunch together.
    nextMirror = detail === 0 && !still && !moved && Math.abs(now - nextMirror) < interval
      ? nextMirror + interval : now + interval
    return true
  }

  function clearWindow() {
    draws = ticks = elapsed = gpuTotal = gpuSamples = 0
  }

  function settle(now, duration) {
    clearWindow()
    slow = fast = 0
    previous = null
    warmUntil = now + duration
  }

  function restoreResolution() {
    resolution--
    reducedBudget = pixels * scales[resolution] ** 2
    probeMs = 0
  }

  // Discard startup, layout transitions and time spent off screen. Keep the
  // learned quality, but let the new viewport earn a fresh upgrade.
  function reset(now) {
    if (probeMs) restoreResolution()
    probeAfter = 0
    deadline = retryAt = 0
    lastUpgrade = -Infinity
    settle(now, 1200)
  }

  function resize(width, height) {
    // Reduced-motion resizes bypass due(), so cancel before changing the scale.
    if (probeMs) restoreResolution()
    pixels = width * height * drawingScale(width, height, 1) ** 2
    // Carry over the previous pixel budget, not a percentage of the old
    // display. This also works across a series of small resize events.
    while (resolution > 0 && pixels * scales[resolution - 1] ** 2 <= reducedBudget) resolution--
  }

  function recordGpu(start, ms) {
    if (start >= warmUntil && ms > 0 && Number.isFinite(ms)) {
      gpuTotal += Math.min(ms, 100)
      gpuSamples++
    }
  }

  function adapt(now) {
    const interval = 1000 / fps
    const average = elapsed / draws
    const gpu = gpuSamples >= 2 ? gpuTotal / gpuSamples : 0
    const refresh = ticks * 1000 / elapsed
    frameMs = average
    gpuMs = gpu
    clearWindow()

    // Presentation and compositing can be expensive even with short GPU
    // passes. Keep a speculative reduction only if it buys real throughput.
    if (probeMs) {
      if (average >= probeMs * .88) {
        restoreResolution()
        probeAfter = now + 60000
        settle(now, 500)
        return
      }
      probeMs = 0
    }

    // A busy GPU can keep presenting on time while its queue grows. In the
    // absence of timers the delivered cadence alone drives the controller.
    slow = average > interval * 1.16 || gpu > interval * 1.08 ? slow + 1 : 0
    fast = average < interval * 1.05 && gpu < interval * .78 && now >= retryAt ? fast + 1 : 0
    if (slow >= 2) {
      // A genuinely overloaded device shouldn't spend many seconds retrying
      // tiny effects reductions. Still try native at 30 Hz before downscaling.
      if (average > 50 && (fps > 30 || detail < effects.length - 1)) {
        detail = effects.length - 1
        fps = 30
      } else if (detail < 3) detail++
      else if (fps > 30) fps = 30
      else if (detail < effects.length - 1) detail++
      else if (resolution < scales.length - 1 && now >= probeAfter) {
        // Missing GPU timestamps don't prove that fewer pixels will help:
        // a capped display delivers the same cadence at every resolution.
        if (gpu < interval * .65) probeMs = average
        resolution++
        reducedBudget = pixels * scales[resolution] ** 2
      } else if (fps > 20 && resolution === scales.length - 1) fps = 20
      else return
      // Don't immediately repeat a failed probe on a marginal device.
      if (now - lastUpgrade < 5000) retryAt = now + 30000
    } else if (fast >= 5) {
      if (resolution > 0) restoreResolution()
      else if (fps === 20 && refresh >= 29 && gpu < 28) fps = 30
      else if (fps === 30 && refresh >= 54 && gpu < 14) fps = 60
      else if (detail > 0) detail--
      else return
      lastUpgrade = now
    } else return
    settle(now, 500)
  }

  function due(now, force, moving) {
    if (force) reset(now)
    else if (moving) settle(now, 1200)
    if (now >= warmUntil) ticks++
    if (now < deadline - .5) return false
    if (now >= warmUntil) {
      // Count actual draws, including deliberate pacing across 90/120/144 Hz
      // displays. Cap a single stall so one GC pause cannot force a downgrade.
      if (previous !== null) {
        elapsed += Math.min(now - previous, 250)
        draws++
        if (elapsed >= 1000) adapt(now)
      }
      if (now >= warmUntil) previous = now
    }
    const interval = 1000 / fps
    deadline = (!deadline || now - deadline >= interval ? now : deadline) + interval
    return true
  }

  return {
    due, reset, resize, recordGpu, reflectionDue, invalidateReflection,
    get frameMs() { return frameMs },
    get gpuMs() { return gpuMs },
    get sampling() { return previous !== null },
    get effects() { return effects[detail] },
    get scale() { return scales[resolution] },
    get fps() { return fps },
  }
}
