import * as THREE from 'three/webgpu'
import {
  Fn, abs, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix,
  cos, float, max, mix, normalize, positionLocal, select, sin, smoothstep, step,
  varying, varyingProperty, vec2, vec3, vec4,
} from 'three/tsl'
import { randomSequence } from './landscape.js'

// Authentic Minecraft/voxel living-world accents (zero non-voxel shapes):
// 1. Distant closed-box voxel gulls with per-face directional shading.
// 2. Crisp pixel-square dusk/night fireflies safely anchored near coastal tree groves.

export function createVoxelBirds(uniforms) {
  const { time, day, night, keyColor, mist } = uniforms
  const count = 8
  const random = randomSequence(71933)

  // Watertight 6-face voxel gull: slender body + articulated inner/outer wings with face shade.
  const positions = []
  const shades = [] // 1.0 top, 0.84 side/front/back, 0.65 bottom
  function addBox(x0, x1, y0, y1, z0, z1) {
    const pushQuad = (a, b, c, d, shade) => {
      positions.push(...a, ...b, ...c, ...a, ...c, ...d)
      for (let i = 0; i < 6; i++) shades.push(shade)
    }
    pushQuad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], 1.00) // +Y top
    pushQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0.65) // -Y bottom
    pushQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0.86) // +Z front
    pushQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0.80) // -Z back
    pushQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 0.84) // +X right
    pushQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], 0.84) // -X left
  }
  addBox(-0.04, 0.04, -0.025, 0.025, -0.14, 0.14) // slender voxel body
  addBox(-0.24, -0.04, -0.015, 0.015, -0.06, 0.06) // left inner wing
  addBox(-0.44, -0.24, -0.012, 0.012, -0.04, 0.08) // left outer wing
  addBox(0.04, 0.24, -0.015, 0.015, -0.06, 0.06) // right inner wing
  addBox(0.24, 0.44, -0.012, 0.012, -0.04, 0.08) // right outer wing

  const orbitData = new Float32Array(count * 4)
  const motionData = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    const far = i >= 3
    // Keep every orbit strictly over the open bay in front of the nearest mountain range (band 3 starts at z = -30.2).
    const cx = far ? 1.5 + (random() - 0.35) * 16 : -1.0 + (random() - 0.4) * 11
    const cy = far ? 8.4 + random() * 5.2 : 5.8 + random() * 3.8
    const radius = (far ? 5.2 : 4.2) + random() * 3.8
    const maxCz = far ? -16.0 : -8.5
    const minCz = Math.max(-28.4 + radius * 0.56, far ? -23.5 : -16.5)
    const cz = minCz + random() * Math.max(1.0, maxCz - minCz)
    orbitData.set([cx, cy, cz, radius], i * 4)
    motionData.set([
      (0.095 + random() * 0.07) * (random() < 0.5 ? 1 : -1),
      random() * Math.PI * 2,
      (far ? 0.56 : 0.44) + random() * 0.20,
      4.6 + random() * 2.0,
    ], i * 4)
  }

  const geometry = new THREE.InstancedBufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('faceShade', new THREE.Float32BufferAttribute(shades, 1))
  geometry.setAttribute('orbit', new THREE.InstancedBufferAttribute(orbitData, 4))
  geometry.setAttribute('motion', new THREE.InstancedBufferAttribute(motionData, 4))
  geometry.instanceCount = count

  const shadeAttr = attribute('faceShade', 'float')
  const orbitAttr = attribute('orbit', 'vec4')
  const motionAttr = attribute('motion', 'vec4')
  const vWorld = varyingProperty('vec3', 'vVBirdWorld')
  const vMeta = varyingProperty('vec3', 'vVBirdMeta') // tip, faceShade, roostThreshold

  const material = new THREE.NodeMaterial()
  material.transparent = true
  material.depthWrite = false
  material.fog = false
  material.vertexNode = Fn(() => {
    const angle = motionAttr.y.add(time.mul(motionAttr.x))
    const rx = orbitAttr.w
    const rz = orbitAttr.w.mul(0.56)
    const cx = orbitAttr.x.add(cos(angle).mul(rx))
    const cz = orbitAttr.z.add(sin(angle).mul(rz))
    const cy = orbitAttr.y.add(sin(angle.mul(2.0).add(motionAttr.y)).mul(0.32))

    const fwd = normalize(vec3(sin(angle).negate().mul(rx).mul(motionAttr.x), float(0.0), cos(angle).mul(rz).mul(motionAttr.x)))
    // Right-handed basis: right × up = +fwd so FrontSide winding stays outward.
    const right = vec3(fwd.z, float(0.0), fwd.x.negate())

    const glideCycle = smoothstep(0.25, 0.85, sin(time.mul(0.48).add(motionAttr.y.mul(3.0))))
    const span = abs(positionLocal.x)
    const flap = sin(time.mul(motionAttr.w).add(motionAttr.y.mul(5.0)).sub(span.mul(2.2)))
      .mul(span.mul(0.48))
      .mul(float(0.14).add(glideCycle.mul(0.86)))
    const dihedral = span.mul(0.16).mul(float(1.0).sub(glideCycle))

    const lx = positionLocal.x.mul(motionAttr.z)
    const ly = positionLocal.y.add(flap).add(dihedral).add(positionLocal.x.mul(motionAttr.x.mul(1.5))).mul(motionAttr.z)
    const lz = positionLocal.z.mul(motionAttr.z)

    const world = vec3(cx, cy, cz).add(right.mul(lx)).add(vec3(0.0, ly, 0.0)).add(fwd.mul(lz))
    vWorld.assign(world)
    // Stagger twilight roosting per gull using its phase seed so gulls thin out naturally before nightfall.
    const roostStart = float(0.22).add(motionAttr.y.div(6.2831853).mul(0.32))
    vMeta.assign(vec3(step(0.24, span), shadeAttr, roostStart))
    const clip = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(world, 1.0))
    return select(night.greaterThan(roostStart.add(0.36)), vec4(2.0, 2.0, 2.0, 1.0), clip)
  })()

  material.fragmentNode = Fn(() => {
    const depth = max(cameraPosition.z.sub(vWorld.z), 0.1)
    const body = mix(vec3(0.86, 0.89, 0.94), vec3(0.30, 0.34, 0.44), vMeta.x).mul(vMeta.y)
    const lit = mix(
      mix(body.mul(vec3(0.90, 0.82, 0.88)), body.mul(vec3(0.36, 0.46, 0.68)), night),
      body.mul(0.96).add(keyColor.mul(0.08)),
      day,
    )
    const fog = smoothstep(16.0, 66.0, depth).mul(0.76)
    const active = float(1.0).sub(smoothstep(vMeta.z, vMeta.z.add(0.36), night))
    return vec4(mix(lit, mist, fog), active)
  })()

  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  return mesh
}

// Crisp voxel-pixel fireflies confined to safe coastal grove zones (never clipping into the tower
// or drifting out over open water), visible only at dusk & night.
export function createVoxelFireflies(uniforms) {
  const { time, day, night, light } = uniforms
  const zones = [
    // Foreground left spruce grove
    { cx: -4.8, cy: 1.60, cz: 8.6, rx: 1.4, ry: 0.68, rz: 1.1, n: 8 },
    // Eastern headland fir & birch margin (well east of towerX = -6.7, clear above turf)
    { cx: -3.6, cy: 1.98, cz: 0.4, rx: 0.9, ry: 0.64, rz: 1.1, n: 6 },
    // Western pine margin (well west of towerX = -6.7, clear above turf)
    { cx: -9.4, cy: 2.12, cz: -0.4, rx: 0.9, ry: 0.62, rz: 1.1, n: 4 },
  ]
  const count = zones.reduce((s, z) => s + z.n, 0)
  const random = randomSequence(92817)

  const plane = new THREE.PlaneGeometry(2, 2)
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.index = plane.index
  geometry.setAttribute('position', plane.attributes.position)

  const origins = new Float32Array(count * 4) // x, y, z, size
  const seeds = new Float32Array(count * 4)   // phase, speed, drift, warmth
  let idx = 0
  for (const z of zones) {
    for (let i = 0; i < z.n; i++) {
      const x = z.cx + (random() - 0.5) * 2 * z.rx
      const y = z.cy + (random() - 0.5) * 2 * z.ry
      const pz = z.cz + (random() - 0.5) * 2 * z.rz
      const sz = 0.020 + random() * 0.012
      origins.set([x, y, pz, sz], idx * 4)
      seeds.set([random() * 6.283, 0.35 + random() * 0.42, random(), random()], idx * 4)
      idx++
    }
  }
  geometry.setAttribute('flyOrigin', new THREE.InstancedBufferAttribute(origins, 4))
  geometry.setAttribute('flySeed', new THREE.InstancedBufferAttribute(seeds, 4))
  geometry.instanceCount = count

  const originAttr = attribute('flyOrigin', 'vec4')
  const seedAttr = attribute('flySeed', 'vec4')
  const vUV = varying(positionLocal.xy, 'vFlyUV')
  const vMeta = varyingProperty('vec2', 'vFlyMeta') // pulse, warmth

  const material = new THREE.NodeMaterial()
  material.transparent = true
  material.depthWrite = false
  material.blending = THREE.AdditiveBlending
  material.fog = false
  material.vertexNode = Fn(() => {
    const t = time.mul(seedAttr.y).add(seedAttr.x)
    const world = originAttr.xyz.add(vec3(
      sin(t.mul(0.65)).mul(0.36).add(cos(t.mul(0.32)).mul(0.18)),
      sin(t.mul(1.1).add(seedAttr.z.mul(6.28))).mul(0.24),
      cos(t.mul(0.55)).mul(0.28),
    ))
    const pulse = sin(time.mul(float(1.35).add(seedAttr.w.mul(1.4))).add(seedAttr.x.mul(3.0))).mul(0.5).add(0.5)
    const viewPos = cameraViewMatrix.mul(vec4(world, 1.0)).toVar()
    viewPos.xy.addAssign(positionLocal.xy.mul(originAttr.w))
    vMeta.assign(vec2(pulse, seedAttr.w))
    return cameraProjectionMatrix.mul(viewPos)
  })()

  material.fragmentNode = Fn(() => {
    const boxD = max(abs(vUV.x), abs(vUV.y))
    const core = float(1.0).sub(smoothstep(0.42, 0.70, boxD))
    const halo = float(1.0).sub(smoothstep(0.42, 1.0, boxD)).mul(0.30)
    const twilight = float(1.0).sub(day)
    const vis = twilight.mul(float(0.32).add(night.mul(0.68))).mul(float(0.55).add(light.mul(0.45)))
    const col = mix(vec3(1.0, 0.72, 0.24), vec3(1.0, 0.90, 0.46), vMeta.y)
    return vec4(col.mul(core.add(halo)).mul(float(0.22).add(vMeta.x.mul(0.78))).mul(vis), 1.0)
  })()

  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return mesh
}
