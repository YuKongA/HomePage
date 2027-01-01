import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFrameBudget, drawingScale } from './quality.js'

function display() {
  const budget = createFrameBudget()
  let now = 0
  budget.reset(now)
  budget.resize(3840, 2352)
  function run(seconds, hz, { moving = false, gpu = 0 } = {}) {
    let draws = 0
    for (let i = 0; i < seconds * hz; i++) {
      now += 1000 / hz
      if (!budget.due(now, false, moving)) continue
      draws++
      if (gpu && draws % 6 === 0) budget.recordGpu(now, gpu)
    }
    return draws
  }
  return { budget, run, resume() { now += 60000; budget.reset(now) } }
}

test('native 4K includes the bottom bleed; oversized and panoramic buffers are bounded', () => {
  for (const dpr of [1, 1.25, 1.5, 2]) {
    assert.equal(drawingScale(3840, 2160 + 96 * dpr, 1), 1)
  }
  for (const [w, h] of [[7680, 4320], [12000, 720], [720, 12000]]) {
    const scale = drawingScale(w, h, 1)
    assert.ok(Math.max(w, h) * scale <= 8192 && w * h * scale ** 2 <= 10_000_001)
  }
})

test('the top reflection tier refreshes on camera motion and keeps the idle cadence', () => {
  const { budget } = display()
  assert.equal(budget.reflectionDue(0, 0, 0, false), true)
  assert.equal(budget.reflectionDue(1000 / 60, .004, .003, false), false)
  assert.equal(budget.reflectionDue(1000 / 30, .004, .003, false), true)
  assert.equal(budget.reflectionDue(50, .024, .003, false), true)
  assert.equal(budget.reflectionDue(1000 / 15, .025, .003, false), false)
})

test('reduced reflection tiers cap fast pointer motion and do not bunch after a late draw', () => {
  const { budget, run } = display()
  for (const [seconds, hz, rate] of [[4, 30, 15], [2.5, 30, 15], [2.5, 30, 12], [4, 12, 10]]) {
    run(seconds, hz)
    assert.equal(budget.effects.mirrorFps, rate)
    budget.invalidateReflection()
    const interval = 1000 / rate
    assert.equal(budget.reflectionDue(0, 0, 0, false), true)
    for (let now = 1000 / 60; now < interval - .01; now += 1000 / 60) {
      assert.equal(budget.reflectionDue(now, .12, .018, false), false)
    }
    const late = interval + 20
    assert.equal(budget.reflectionDue(late, -.12, -.018, false), true)
    assert.equal(budget.reflectionDue(late + interval - 20, .12, .018, false), false)
    assert.equal(budget.reflectionDue(late + interval, .12, .018, false), true)
  }
})

test('still frames and invalidated reflection targets refresh immediately at low quality', () => {
  const { budget, run } = display()
  run(4, 12)
  assert.equal(budget.effects.mirrorFps, 10)
  assert.equal(budget.reflectionDue(100, 0, 0, false), true)
  assert.equal(budget.reflectionDue(110, 0, 0, true), true)
  assert.equal(budget.reflectionDue(120, .1, 0, false), false)
  budget.invalidateReflection()
  assert.equal(budget.reflectionDue(120, 0, 0, false), true)
})

test('fast displays do not exceed 60 draws/s or punish deliberate skips', () => {
  for (const hz of [60, 90, 120, 144, 165]) {
    const { budget, run } = display()
    const initial = budget.effects
    assert.ok(Math.abs(run(12, hz) - 720) <= 1, `${hz} Hz`)
    assert.equal(budget.effects, initial)
    assert.equal(budget.scale, 1)
  }
})

test('startup, animated resize, one slow window and a hidden tab do not lower quality', () => {
  const { budget, run, resume } = display()
  const initial = budget.effects
  run(1, 5)
  run(6, 12, { moving: true })
  run(3, 60)
  run(1, 15)
  resume()
  run(4, 60)
  assert.equal(budget.effects, initial)
  assert.equal(budget.scale, 1)
})

test('pressure reduces reflection cadence before size, then shadows and frame rate', () => {
  const { budget, run } = display()
  const initial = budget.effects
  run(4, 30)
  assert.ok(budget.effects.mirrorFps < initial.mirrorFps)
  assert.equal(budget.effects.mirror, initial.mirror)
  run(2.5, 30)
  assert.ok(budget.effects.mirror < initial.mirror)
  assert.equal(budget.effects.shadow, initial.shadow)
  run(2.5, 30)
  assert.ok(budget.effects.shadow < initial.shadow)
  assert.equal(budget.fps, 60)
  run(3, 30)
  assert.equal(budget.fps, 30)
  run(30, 30)
  assert.equal(budget.scale, 1)
  assert.equal(budget.fps, 30)
})

test('severe overload tries native 30 first; recovery restores pixels first and backs off a failed upgrade', () => {
  const { budget, run } = display()
  run(4, 12, { gpu: 75 })
  assert.equal(budget.fps, 30)
  assert.equal(budget.scale, 1)
  const cheap = budget.effects
  run(3, 12, { gpu: 75 })
  const reduced = budget.scale
  assert.ok(reduced < 1)
  run(7, 120)
  assert.equal(budget.scale, 1)
  assert.equal(budget.effects, cheap)
  assert.equal(budget.fps, 30)
  run(4, 12, { gpu: 75 })
  run(15, 120)
  assert.equal(budget.scale, reduced)
  run(70, 120)
  assert.equal(budget.scale, 1)
  assert.equal(budget.fps, 60)
  assert.ok(budget.effects.mirror > cheap.mirror)
})

test('a smaller window recovers native size immediately, even over gradual resize', () => {
  const { budget, run } = display()
  run(11, 12, { gpu: 75 })
  assert.equal(budget.scale, .7)
  for (let w = 3840; w >= 1920; w -= 10) budget.resize(w, Math.round(w * .6))
  assert.equal(budget.scale, 1)
})

test('without GPU timing a capped display recovers native pixels and avoids repeated probes', () => {
  const { budget, run } = display()
  run(30, 24)
  assert.equal(budget.scale, 1)
  for (let i = 0; i < 30; i++) {
    run(1, 24)
    assert.equal(budget.scale, 1)
  }
})

test('resizing during an untimed probe and resuming cannot double-restore resolution', () => {
  const { budget, run, resume } = display()
  run(6.5, 15)
  assert.ok(budget.scale < 1)
  budget.resize(960, 540)
  resume()
  assert.equal(budget.scale, 1)
})

test('a slow compositor with spare GPU time does not blur the canvas', () => {
  const { budget, run } = display()
  run(30, 24, { gpu: 6 })
  assert.equal(budget.scale, 1)
  assert.equal(budget.fps, 30)
  assert.equal(budget.gpuMs, 6)
  assert.ok(budget.frameMs > 40)
})

test('keep a presentation-cost reduction only if delivered cadence improves', () => {
  const { budget, run } = display()
  run(6.5, 15, { gpu: 4 })
  assert.ok(budget.scale < 1)
  run(3, 30, { gpu: 4 })
  assert.ok(budget.scale < 1)
  run(7, 60, { gpu: 4 })
  assert.equal(budget.scale, 1)
})

test('interrupting a probe with a tab switch discards the tentative scale', () => {
  const { budget, run, resume } = display()
  run(6.5, 15, { gpu: 4 })
  assert.ok(budget.scale < 1)
  resume()
  assert.equal(budget.scale, 1)
  run(2, 60)
  assert.equal(budget.scale, 1)
})

test('late GPU results from a prior visibility period are ignored; sustained GPU pressure counts', () => {
  const { budget, run, resume } = display()
  const initial = budget.effects
  resume()
  for (let i = 0; i < 5; i++) {
    for (let n = 0; n < 5; n++) budget.recordGpu(n, 90)
    run(1, 60)
  }
  assert.equal(budget.effects, initial)
  run(4, 60, { gpu: 23 })
  assert.ok(budget.effects.mirrorFps < initial.mirrorFps)
  assert.equal(budget.scale, 1)
})
