import * as THREE from 'three/webgpu'
import {
  Fn, If, abs, attribute, cameraProjectionMatrix, cameraViewMatrix, clamp, float,
  max, positionLocal, select, smoothstep, texture, uniform, vec2, vec4,
} from 'three/tsl'
import { referenceRay } from './view.js'

// Positions are art-directed in the calibrated opening frame. All passes sample
// one world-space direction, including the mirrored camera and the shadow map.
const presets = {
  dawn: { direction: referenceRay(505, 315), key: 0xffdeb0, fog: 0x939ec1, radius: 0.033 },
  dusk: { direction: referenceRay(727, 311), key: 0xffbc85, fog: 0x977696, radius: 0.036 },
  night: { direction: referenceRay(880, 167), key: 0xbbdaff, fog: 0x394875, radius: 0.025 },
  day: { direction: referenceRay(646, 143), key: 0xfff6df, fog: 0xa3c8df, radius: 0.029 },
}
for (const preset of Object.values(presets)) {
  preset.direction.normalize()
  // The scene's hand-painted palette is expressed in display RGB.
  preset.key = new THREE.Color(preset.key).convertLinearToSRGB()
  preset.fog = new THREE.Color(preset.fog).convertLinearToSRGB()
}

// Horizon rise/set anchors so the sun and moon travel along separate sky arcs.
const dawnRise = referenceRay(440, 445).normalize()
const duskSet = referenceRay(750, 465).normalize()
const moonRise = referenceRay(1120, 455).normalize()
const moonSet = referenceRay(620, 455).normalize()

const sunTrack = [
  { h: 5.0, v: dawnRise },
  { h: 6.25, v: presets.dawn.direction },
  { h: 12.0, v: presets.day.direction },
  { h: 18.25, v: presets.dusk.direction },
  { h: 19.6, v: duskSet },
]

const smoothstepCPU = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function sampleSunPos(h, out) {
  if (h <= sunTrack[0].h) return out.copy(sunTrack[0].v)
  const last = sunTrack[sunTrack.length - 1]
  if (h >= last.h) return out.copy(last.v)
  let i = 0
  while (i < sunTrack.length - 2 && h > sunTrack[i + 1].h) i++
  const a = sunTrack[i]
  const b = sunTrack[i + 1]
  const t = (h - a.h) / (b.h - a.h)
  // Smooth cubic ease across dawn/noon/dusk waypoints while passing exactly through each anchor
  const s = t * t * (3 - 2 * t)
  const blend = i === 1 || i === 2 ? t * 0.55 + s * 0.45 : s
  return out.copy(a.v).lerp(b.v, blend).normalize()
}

function sampleMoonPos(nh, out) {
  // Quadratic Lagrange curve through (-5.2 -> moonRise), (0 -> presets.night), (+6.0 -> moonSet)
  const x = Math.max(-5.2, Math.min(6.0, nh))
  const x0 = -5.2
  const x1 = 0.0
  const x2 = 6.0
  const l0 = ((x - x1) * (x - x2)) / ((x0 - x1) * (x0 - x2))
  const l1 = ((x - x0) * (x - x2)) / ((x1 - x0) * (x1 - x2))
  const l2 = ((x - x0) * (x - x1)) / ((x2 - x0) * (x2 - x1))
  return out
    .set(0, 0, 0)
    .addScaledVector(moonRise, l0)
    .addScaledVector(presets.night.direction, l1)
    .addScaledVector(moonSet, l2)
    .normalize()
}

const hours = { dawn: 6.25, day: 12, dusk: 18.25, night: 0 }
const scalars = ['day', 'night', 'dawn', 'sunVis', 'moonVis', 'sunRadius']

export function createAtmosphere(initial) {
  const uniforms = {
    sun: uniform(new THREE.Vector3()),
    sunPos: uniform(new THREE.Vector3()),
    moonPos: uniform(new THREE.Vector3()),
    keyColor: uniform(new THREE.Color()),
    mist: uniform(new THREE.Color()),
    moonRadius: uniform(presets.night.radius),
    dusk: uniform(0),
    sunSlope: uniform(0),
    sunPosSlope: uniform(0),
    moonPosSlope: uniform(0),
  }
  for (const name of scalars) uniforms[name] = uniform(0)
  const target = {
    sun: new THREE.Vector3(), sunPos: new THREE.Vector3(), moonPos: new THREE.Vector3(),
    keyColor: new THREE.Color(), mist: new THREE.Color(),
  }
  let sampledHour, settled = false

  function sample(hour) {
    sampledHour = hour
    const h = hour >= 0 && hour < 24 ? hour : ((hour % 24) + 24) % 24
    const nh = h >= 12 ? h - 24 : h
    const day = smoothstepCPU(6.25, 8.5, h) * (1 - smoothstepCPU(16.25, 18.25, h))
    const night = 1 - smoothstepCPU(4.5, 6.25, h) + smoothstepCPU(18.75, 20.5, h)
    const twilight = h < 12 ? presets.dawn : presets.dusk
    target.day = day
    target.night = night
    target.dawn = h < 12 ? 1 - day - night : 0
    target.sunVis = smoothstepCPU(5.3, 6, h) * (1 - smoothstepCPU(18.75, 19.45, h))
    target.moonVis = smoothstepCPU(-5, -3.7, nh) * (1 - smoothstepCPU(4.5, 5.7, nh))
    target.sunRadius = twilight.radius + (presets.day.radius - twilight.radius) * day
    sampleSunPos(h, target.sunPos)
    sampleMoonPos(nh, target.moonPos)
    // Only terrain lighting shares a direction. The sky and bay use both bodies.
    target.sun.copy(target.sunPos).lerp(target.moonPos, smoothstepCPU(.35, .7, night)).normalize()
    target.keyColor.copy(twilight.key).lerp(presets.day.key, day).lerp(presets.night.key, night)
    target.mist.copy(twilight.fog).lerp(presets.day.fog, day).lerp(presets.night.fog, night)
    settled = false
  }

  function update(source, blend) {
    const hour = typeof source === 'number' ? source : hours[source] ?? hours.dusk
    if (hour !== sampledHour) sample(hour)
    if (settled) return
    const { sun, sunPos, moonPos, keyColor, mist } = uniforms
    let remaining = 0
    for (const name of scalars) {
      const delta = target[name] - uniforms[name].value
      uniforms[name].value += delta * blend
      remaining += Math.abs(delta)
    }
    sun.value.lerp(target.sun, blend).normalize()
    sunPos.value.lerp(target.sunPos, blend).normalize()
    moonPos.value.lerp(target.moonPos, blend).normalize()
    keyColor.value.lerp(target.keyColor, blend)
    mist.value.lerp(target.mist, blend)
    uniforms.dusk.value = 1 - uniforms.day.value - uniforms.night.value
    uniforms.sunSlope.value = sun.value.x / sun.value.z
    uniforms.sunPosSlope.value = sunPos.value.x / sunPos.value.z
    uniforms.moonPosSlope.value = moonPos.value.x / moonPos.value.z
    settled = blend === 1 || (remaining < .0001 && sunPos.value.distanceToSquared(target.sunPos) < 1e-9 &&
      moonPos.value.distanceToSquared(target.moonPos) < 1e-9 && sun.value.distanceToSquared(target.sun) < 1e-9)
  }
  update(initial, 1)
  return { uniforms, update }
}

// Map NDC to TSL's WebGPU texture convention (v=0 at top, z in [0, 1]).
// TextureNode flips Y automatically when running under the WebGL2 fallback.
const shadowBiasWebGPU = new THREE.Matrix4().set(
  0.5, 0, 0, 0.5,
  0, -0.5, 0, 0.5,
  0, 0, 1, 0,
  0, 0, 0, 1,
)
const shadowBiasWebGL = new THREE.Matrix4().set(
  0.5, 0, 0, 0.5,
  0, -0.5, 0, 0.5,
  0, 0, 0.5, 0.5,
  0, 0, 0, 1,
)

// The coast is static. Rebuild its light-space depth only when the sky changes,
// never for camera motion, water ripples, brightness or reflections.
export function createShadows() {
  const resolution = 1536
  const depthTexture = new THREE.DepthTexture(resolution, resolution, THREE.UnsignedIntType)
  // Filter visibility, not depth, so sub-texel motion changes edge coverage.
  depthTexture.compareFunction = THREE.LessEqualCompare
  depthTexture.minFilter = depthTexture.magFilter = THREE.LinearFilter
  const target = new THREE.RenderTarget(resolution, resolution, {
    depthTexture,
    count: 0,
  })
  const light = new THREE.OrthographicCamera(-24, 24, 13, -13, 1, 85)
  light.layers.set(2)
  const focus = new THREE.Vector3(-1, 2, -4)

  const depth = new THREE.NodeMaterial()
  depth.colorWrite = false
  depth.blending = THREE.NoBlending
  depth.fog = false
  const centerKindAttr = attribute('centerKind', 'vec4')
  const sizeGrainAttr = attribute('sizeGrain', 'vec4')
  depth.vertexNode = Fn(() => {
    const clip = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(centerKindAttr.xyz.add(positionLocal.mul(sizeGrainAttr.xyz)), 1.0))
    return select(centerKindAttr.w.greaterThanEqual(10.0), vec4(2.0, 2.0, 2.0, 1.0), clip)
  })()
  depth.fragmentNode = vec4(0.0)

  const matrix = new THREE.Matrix4()
  const projScreen = new THREE.Matrix4()
  const uniforms = {
    shadowDepth: depthTexture,
    lightMatrix: uniform(matrix),
    shadowTexel: uniform(new THREE.Vector2(1 / resolution, 1 / resolution)),
  }
  const renderedDirection = new THREE.Vector3()
  let dirty = true
  function render(renderer, scene, direction) {
    // Sub-pixel angular deadband (~0.11°) keeps 24h-cycle shadows silky smooth while skipping float jitter.
    if (!dirty && renderedDirection.dot(direction) > 0.999998) return
    light.position.copy(focus).addScaledVector(direction, 43)
    light.lookAt(focus)
    scene.overrideMaterial = depth
    renderer.setRenderTarget(target)
    renderer.render(scene, light)
    scene.overrideMaterial = null
    projScreen.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
    const bias = light.coordinateSystem === THREE.WebGPUCoordinateSystem ? shadowBiasWebGPU : shadowBiasWebGL
    matrix.multiplyMatrices(bias, projScreen)
    renderedDirection.copy(direction)
    dirty = false
  }
  return {
    uniforms, render,
    resize(size) {
      if (target.width === size) return
      target.setSize(size, size)
      uniforms.shadowTexel.value.set(1 / size, 1 / size)
      dirty = true
    },
    invalidate() { dirty = true },
    dispose() { depth.dispose(); target.dispose() },
  }
}

export function createShadowAt(shadowDepth, lightMatrix, shadowTexel) {
  return Fn(([pos, normal]) => {
    const q = lightMatrix.mul(vec4(pos.add(normal.mul(0.026)), 1.0)).xyz
    const edge = abs(q.xy.sub(0.5))
    const fade = float(1.0).sub(smoothstep(0.45, 0.49, max(edge.x, edge.y)))
    const inRange = fade.greaterThan(0.0).and(q.z.greaterThan(0.0)).and(q.z.lessThan(1.0))
    const compareZ = clamp(q.z.sub(0.00052), 0.0, 1.0)
    // Branch only on a uniform: the comparison sampler needs uniform control
    // flow. Smaller maps already have a wider hardware-filtered footprint.
    const visibility = float(0).toVar()
    If(shadowTexel.x.greaterThanEqual(1 / 1024), () => {
      visibility.assign(texture(shadowDepth, clamp(q.xy, 0.0, 1.0)).compare(compareZ))
    }).Else(() => {
      const tap = (x, y) => texture(shadowDepth, clamp(q.xy.add(vec2(x, y).mul(shadowTexel)), 0.0, 1.0)).compare(compareZ)
      visibility.assign(tap(-.82, -.34).add(tap(.34, -.82)).add(tap(.82, .34)).add(tap(-.34, .82)).mul(.25))
    })
    return select(inRange, float(1.0).sub(visibility).mul(fade), float(0.0))
  })
}
