import * as THREE from 'three'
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

const hours = { dawn: 6.25, day: 12, dusk: 18.25, night: 0 }
const scalars = ['day', 'night', 'dawn', 'sunVis', 'moonVis', 'sunRadius']

export function createAtmosphere(initial) {
  const uniforms = {
    sun: { value: new THREE.Vector3() },
    sunPos: { value: new THREE.Vector3() },
    moonPos: { value: new THREE.Vector3() },
    keyColor: { value: new THREE.Color() },
    mist: { value: new THREE.Color() },
    moonRadius: { value: presets.night.radius },
  }
  for (const name of scalars) uniforms[name] = { value: 0 }
  const target = {
    sun: new THREE.Vector3(), sunPos: new THREE.Vector3(), moonPos: new THREE.Vector3(),
    keyColor: new THREE.Color(), mist: new THREE.Color(),
  }
  let sampledHour, settled = false

  function sample(hour) {
    sampledHour = hour
    const h = hour >= 0 && hour < 24 ? hour : ((hour % 24) + 24) % 24
    const nh = h >= 12 ? h - 24 : h
    const day = smoothstep(6.25, 8.5, h) * (1 - smoothstep(16.25, 18.25, h))
    const night = 1 - smoothstep(4.5, 6.25, h) + smoothstep(18.75, 20.5, h)
    const twilight = h < 12 ? presets.dawn : presets.dusk
    target.day = day
    target.night = night
    target.dawn = h < 12 ? 1 - day - night : 0
    target.sunVis = smoothstep(5.3, 6, h) * (1 - smoothstep(18.75, 19.45, h))
    target.moonVis = smoothstep(-5, -3.7, nh) * (1 - smoothstep(4.5, 5.7, nh))
    target.sunRadius = twilight.radius + (presets.day.radius - twilight.radius) * day
    sampleSunPos(h, target.sunPos)
    sampleMoonPos(nh, target.moonPos)
    // Only terrain lighting shares a direction. The sky and bay use both bodies.
    target.sun.copy(target.sunPos).lerp(target.moonPos, smoothstep(.35, .7, night)).normalize()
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
    settled = blend === 1 || (remaining < .0001 && sunPos.value.distanceToSquared(target.sunPos) < 1e-9 &&
      moonPos.value.distanceToSquared(target.moonPos) < 1e-9 && sun.value.distanceToSquared(target.sun) < 1e-9)
  }
  update(initial, 1)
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
  // Filter visibility, not depth, so sub-texel motion changes edge coverage.
  target.depthTexture.compareFunction = THREE.LessEqualCompare
  target.depthTexture.minFilter = target.depthTexture.magFilter = THREE.LinearFilter
  const light = new THREE.OrthographicCamera(-24, 24, 13, -13, 1, 85)
  light.layers.set(2)
  const focus = new THREE.Vector3(-1, 2, -4)
  const depth = new THREE.ShaderMaterial({
    colorWrite: false,
    vertexShader: `
      attribute vec3 center, size;
      attribute float kind;
      void main() {
        if (kind >= 10.) { gl_Position = vec4(2.,2.,2.,1.); return; }
        gl_Position = projectionMatrix * viewMatrix * vec4(center + position * size, 1.);
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(0.); }',
  })
  const matrix = new THREE.Matrix4()
  const uniforms = { shadowDepth: { value: target.depthTexture }, lightMatrix: { value: matrix } }
  const renderedDirection = new THREE.Vector3()
  function render(renderer, scene, direction) {
    // Even a small angular step moves a long shadow by several pixels.
    if (renderedDirection.equals(direction)) return
    light.position.copy(focus).addScaledVector(direction, 43)
    light.lookAt(focus)
    scene.overrideMaterial = depth
    renderer.setRenderTarget(target)
    renderer.render(scene, light)
    scene.overrideMaterial = null
    matrix.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
    renderedDirection.copy(direction)
  }
  return {
    uniforms, render,
    resize(size) {
      if (target.width === size) return
      target.setSize(size, size)
      renderedDirection.set(0, 0, 0)
    },
    invalidate() { renderedDirection.set(0, 0, 0) },
    dispose() { depth.dispose(); target.dispose() },
  }
}

export const shadowGLSL = `
  uniform highp sampler2DShadow shadowDepth;
  uniform mat4 lightMatrix;
  float shadowAt(vec3 position, vec3 normal) {
    vec3 q = (lightMatrix * vec4(position + normal*.026, 1.)).xyz * .5 + .5;
    vec2 edge = abs(q.xy - .5);
    float fade = 1. - smoothstep(.45,.49,max(edge.x,edge.y));
    if (fade <= 0. || q.z <= 0. || q.z >= 1.) return 0.;
    vec2 texel = 1. / vec2(textureSize(shadowDepth, 0));
    float visibility = 0.;
    for (int i=0; i<4; ++i) {
      vec2 delta = vec2(i%2, i/2) * 1.3 - .65;
      visibility += texture(shadowDepth,vec3(q.xy+delta*texel, q.z-.00052));
    }
    return (1.-visibility*.25)*fade;
  }
`
