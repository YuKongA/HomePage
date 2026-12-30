import * as THREE from 'three'
import { referenceRay } from './view.js'

// Positions are art-directed in the calibrated opening frame. All passes sample
// one world-space direction, including the mirrored camera and the shadow map.
const presets = {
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
const dawnGlow = referenceRay(505, 315).normalize()
const duskSet = referenceRay(750, 465).normalize()
const moonRise = referenceRay(1120, 455).normalize()
const moonSet = referenceRay(620, 455).normalize()

const sunTrack = [
  { h: 5.0, v: dawnRise },
  { h: 6.25, v: dawnGlow },
  { h: 12.0, v: presets.day.direction },
  { h: 18.25, v: presets.dusk.direction },
  { h: 19.6, v: duskSet },
]

const smoothstep = (a, b, x) => {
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

function sampleHour(hour) {
  const h = ((hour % 24) + 24) % 24
  const nh = h >= 12 ? h - 24 : h
  const day = smoothstep(6.25, 8.5, h) * (1 - smoothstep(16.25, 18.25, h))
  const night = Math.min(1, (1 - smoothstep(4.5, 6.25, h)) + smoothstep(18.75, 20.5, h))
  const dusk = Math.max(0, 1 - day - night)
  const sunVis = smoothstep(5.3, 6.0, h) * (1 - smoothstep(18.75, 19.45, h))
  const moonVis = smoothstep(-5.0, -3.7, nh) * (1 - smoothstep(4.5, 5.7, nh))
  return { h, nh, day, dusk, night, sunVis, moonVis }
}

const _dir = new THREE.Vector3()
const _sunPos = new THREE.Vector3()
const _moonPos = new THREE.Vector3()
const _key = new THREE.Color()
const _fog = new THREE.Color()

export function createAtmosphere(initial) {
  const uniforms = {
    day: { value: 0 },
    night: { value: 0 },
    sun: { value: new THREE.Vector3() },
    sunPos: { value: new THREE.Vector3() },
    moonPos: { value: new THREE.Vector3() },
    sunVis: { value: 0 },
    moonVis: { value: 0 },
    sunRadius: { value: presets.dusk.radius },
    moonRadius: { value: presets.night.radius },
    keyColor: { value: new THREE.Color() },
    mist: { value: new THREE.Color() },
    radius: { value: 0 },
  }
  const { day, night, sun, sunPos, moonPos, sunVis, moonVis, sunRadius, moonRadius, keyColor, mist, radius } = uniforms
  const lastShadowDir = new THREE.Vector3()

  function evaluate(source) {
    if (typeof source === 'number') {
      const w = sampleHour(source)
      sampleSunPos(w.h, _sunPos)
      sampleMoonPos(w.nh, _moonPos)
      // Directional light follows the sun while it's up and transitions to the moon at night
      const moonWeight = smoothstep(0.35, 0.7, w.night)
      _dir.copy(_sunPos).lerp(_moonPos, moonWeight).normalize()
      _key.setRGB(
        presets.day.key.r * w.day + presets.dusk.key.r * w.dusk + presets.night.key.r * w.night,
        presets.day.key.g * w.day + presets.dusk.key.g * w.dusk + presets.night.key.g * w.night,
        presets.day.key.b * w.day + presets.dusk.key.b * w.dusk + presets.night.key.b * w.night
      )
      _fog.setRGB(
        presets.day.fog.r * w.day + presets.dusk.fog.r * w.dusk + presets.night.fog.r * w.night,
        presets.day.fog.g * w.day + presets.dusk.fog.g * w.dusk + presets.night.fog.g * w.night,
        presets.day.fog.b * w.day + presets.dusk.fog.b * w.dusk + presets.night.fog.b * w.night
      )
      const sRad = presets.dusk.radius + (presets.day.radius - presets.dusk.radius) * w.day
      return {
        day: w.day,
        night: w.night,
        sunVis: w.sunVis,
        moonVis: w.moonVis,
        sunRadius: sRad,
        moonRadius: presets.night.radius,
        radius: sRad * (1 - moonWeight) + presets.night.radius * moonWeight,
      }
    }
    const preset = presets[source] ?? presets.dusk
    const isNight = source === 'night'
    const isDay = source === 'day'
    _dir.copy(preset.direction)
    _sunPos.copy(isNight ? duskSet : preset.direction)
    _moonPos.copy(isNight ? presets.night.direction : moonRise)
    _key.copy(preset.key)
    _fog.copy(preset.fog)
    return {
      day: Number(isDay),
      night: Number(isNight),
      sunVis: isNight ? 0 : 1,
      moonVis: isNight ? 1 : 0,
      sunRadius: isDay ? presets.day.radius : presets.dusk.radius,
      moonRadius: presets.night.radius,
      radius: preset.radius,
    }
  }

  function applyImmediate(source) {
    const target = evaluate(source)
    day.value = target.day
    night.value = target.night
    sun.value.copy(_dir)
    sunPos.value.copy(_sunPos)
    moonPos.value.copy(_moonPos)
    sunVis.value = target.sunVis
    moonVis.value = target.moonVis
    sunRadius.value = target.sunRadius
    moonRadius.value = target.moonRadius
    keyColor.value.copy(_key)
    mist.value.copy(_fog)
    radius.value = target.radius
    lastShadowDir.copy(sun.value)
  }

  applyImmediate(initial)

  function update(source, blend) {
    const target = evaluate(source)
    const diff =
      Math.abs(target.day - day.value) +
      Math.abs(target.night - night.value) +
      Math.abs(target.sunVis - sunVis.value) +
      Math.abs(target.moonVis - moonVis.value) +
      sunPos.value.distanceTo(_sunPos) +
      moonPos.value.distanceTo(_moonPos)
    if (diff < 0.0008) {
      day.value = target.day
      night.value = target.night
      sun.value.copy(_dir)
      sunPos.value.copy(_sunPos)
      moonPos.value.copy(_moonPos)
      sunVis.value = target.sunVis
      moonVis.value = target.moonVis
      sunRadius.value = target.sunRadius
      moonRadius.value = target.moonRadius
      keyColor.value.copy(_key)
      mist.value.copy(_fog)
      radius.value = target.radius
    } else {
      day.value += (target.day - day.value) * blend
      night.value += (target.night - night.value) * blend
      sun.value.lerp(_dir, blend).normalize()
      sunPos.value.lerp(_sunPos, blend).normalize()
      moonPos.value.lerp(_moonPos, blend).normalize()
      sunVis.value += (target.sunVis - sunVis.value) * blend
      moonVis.value += (target.moonVis - moonVis.value) * blend
      sunRadius.value += (target.sunRadius - sunRadius.value) * blend
      moonRadius.value += (target.moonRadius - moonRadius.value) * blend
      keyColor.value.lerp(_key, blend)
      mist.value.lerp(_fog, blend)
      radius.value += (target.radius - radius.value) * blend
    }
    if (sun.value.distanceTo(lastShadowDir) > 0.006) {
      lastShadowDir.copy(sun.value)
      return true
    }
    return false
  }
  return { uniforms, update }
}

// The coast is static. Rebuild its light-space depth only when the sky changes,
// never for camera motion, water ripples, brightness or reflections.
export function createShadows() {
  const resolution = 1536
  const target = new THREE.WebGLRenderTarget(resolution, resolution, {
    depthTexture: new THREE.DepthTexture(resolution, resolution, THREE.UnsignedIntType),
    format: THREE.RedFormat,
  })
  const light = new THREE.OrthographicCamera(-24, 24, 13, -13, 1, 85)
  light.layers.set(2)
  const focus = new THREE.Vector3(-1, 2, -4)
  const depth = new THREE.ShaderMaterial({
    colorWrite: false,
    vertexShader: `
      attribute vec3 center, size;
      void main() {
        gl_Position = projectionMatrix * viewMatrix * vec4(center + position * size, 1.);
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(0.); }',
  })
  const matrix = new THREE.Matrix4()
  const uniforms = { shadowDepth: { value: target.depthTexture }, lightMatrix: { value: matrix } }
  let valid = false
  function render(renderer, scene, direction, changed) {
    if (valid && !changed) return
    light.position.copy(focus).addScaledVector(direction, 43)
    light.lookAt(focus)
    scene.overrideMaterial = depth
    renderer.setRenderTarget(target)
    renderer.render(scene, light)
    scene.overrideMaterial = null
    matrix.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
    valid = true
  }
  return {
    uniforms, render,
    invalidate() { valid = false },
    dispose() { depth.dispose(); target.dispose() },
  }
}

export const shadowGLSL = `
  uniform sampler2D shadowDepth;
  uniform mat4 lightMatrix;
  float shadowAt(vec3 position, vec3 normal) {
    vec3 q = (lightMatrix * vec4(position + normal*.026, 1.)).xyz * .5 + .5;
    vec2 edge = abs(q.xy - .5);
    float fade = 1. - smoothstep(.45,.49,max(edge.x,edge.y));
    if (fade <= 0. || q.z <= 0. || q.z >= 1.) return 0.;
    vec2 texel = 1. / vec2(textureSize(shadowDepth, 0));
    float occluded = 0.;
    for (int i=0; i<4; ++i) {
      vec2 delta = vec2(i%2, i/2) * 1.3 - .65;
      occluded += step(texture2D(shadowDepth,q.xy+delta*texel).r, q.z-.00052);
    }
    return occluded*.25*fade;
  }
`
