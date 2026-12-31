import * as THREE from 'three/webgpu'
import { grain, plain } from './surfaceAtlas.js'

export const towerX = -5.92
export const metal = [0x28283e, 0x323149, 0x42415b]
export const iron = [0x252439, 0x302d43, 0x3a394e]
const ivory = [0xd0bbae, 0xf8dece, 0xffede0, grain.plaster]
const vermilion = [0xac4f3e, 0xd56047, 0xe78057, grain.plaster]
export const gallery = { floor: 5.49, rail: 1.045, panes: .696, post: .064, railPost: .048 }
export const cornerRatio = Math.SQRT2 - 1
export const paneAngle = Math.PI / 8

// Distances to flats, not corners. This keeps the door, sills and plaster
// on the same plane as the front face of the taper.
export const wallRadius = y => .895 - (y - 1.81) * .065
export const windows = [3.56, 4.3].map(y => new THREE.Vector3(towerX, y, wallRadius(y) + .013))

// A static batch of flat-sided drums and hollow rings. Use the coast's
// centre/size convention so the depth pass uses the very same vertices.
export function createTower(material) {
  const positions = [], normals = [], centerKinds = [], sizeGrains = [], paletteBytes = [], indices = []
  const ring = [[-cornerRatio, 1], [cornerRatio, 1], [1, cornerRatio], [1, -cornerRatio],
    [cornerRatio, -1], [-cornerRatio, -1], [-1, -cornerRatio], [-1, cornerRatio]]

  function drum(y0, y1, lower, upper, palette, inner = 0, angle = 0) {
    const h = y1 - y0
    const cos = Math.cos(angle), sin = Math.sin(angle)
    const point = (i, r, y) => {
      const [x, z] = ring[i]
      return [(cos * x + sin * z) * r, y, (cos * z - sin * x) * r]
    }
    function face(a, b, c, d, nx, ny, nz) {
      const first = positions.length / 3
      const length = Math.hypot(nx, ny, nz)
      const mix = Math.max(0, nx / length)
      const cap = nx === 0 && nz === 0
      const triangle = !inner && cap
      for (const p of triangle ? [a, b, c] : [a, b, c, d]) {
        positions.push(...p)
        normals.push(nx / length, ny / length, nz / length)
        centerKinds.push(towerX, (y0 + y1) / 2, 0, 0)
        sizeGrains.push(1, h, 1, palette[3] ?? plain)
        for (let shift = 16; shift >= 0; shift -= 8) {
          const front = (palette[0] >> shift) & 255, side = (palette[1] >> shift) & 255
          paletteBytes.push(cap && ny > 0 ? (palette[2] >> shift) & 255 : front + (side - front) * mix)
        }
        paletteBytes.push(255, 255, 255, 255, 255)
      }
      indices.push(first, first + 1, first + 2)
      if (!triangle) indices.push(first, first + 2, first + 3)
    }
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      const a0 = i * Math.PI / 4 + angle
      const x = Math.sin(a0), z = Math.cos(a0)
      const a = point(i, lower, -.5), b = point(j, lower, -.5)
      const c = point(j, upper, .5), d = point(i, upper, .5)
      face(a, b, c, d, x, (lower - upper) / h, z)
      const ai = point(i, inner, -.5), bi = point(j, inner, -.5)
      const ci = point(j, inner, .5), di = point(i, inner, .5)
      if (inner) face(bi, ai, di, ci, -x, 0, -z)
      face(d, c, ci, di, 0, 1, 0)
      face(b, a, ai, bi, 0, -1, 0)
    }
  }
  drum(.94, 1.56, 1.26, 1.19, [0x303044, 0x3a394e, 0x4c4c64, grain.slate])
  drum(1.56, 1.81, 1.06, 1.0, [0xb9bbca, 0xd7d9e6, 0xe4e0df, grain.slate])
  for (const [bottom, top, color] of [[1.81, 3.11, ivory], [3.11, 3.8, vermilion],
    [3.8, 4.8, ivory], [4.8, 5.2, vermilion]]) {
    drum(bottom, top, wallRadius(bottom), wallRadius(top), color)
  }
  drum(5.2, 5.34, .74, .975, metal)
  drum(5.34, gallery.floor, 1.125, 1.125, iron)
  drum(gallery.floor, 5.62, .762, .762, vermilion)
  drum(5.62, 5.68, .744, .744, iron, 0, paneAngle)
  drum(5.79, 5.84, gallery.rail + .024, gallery.rail + .024, iron, gallery.rail - .024)
  drum(6.63, 6.69, .744, .744, iron, 0, paneAngle)
  drum(6.69, 6.82, .96, .96, metal)
  const tile = [0xc65c42, 0xe57752, 0xed8d67, grain.tile]
  // Each course leaves a narrow exposed step around the next one.
  const course = (7.53 - 6.82) / 6
  for (let i = 0; i < 6; i++) {
    const radius = .896 - i * .134
    drum(6.82 + i * course, 6.82 + (i + 1) * course, radius, radius - .085, tile)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normals), 3))
  geometry.setAttribute('centerKind', new THREE.BufferAttribute(new Float32Array(centerKinds), 4))
  geometry.setAttribute('sizeGrain', new THREE.BufferAttribute(new Float32Array(sizeGrains), 4))
  const paletteBuffer = new THREE.InterleavedBuffer(new Uint8Array(paletteBytes), 8)
  const color = new THREE.InterleavedBufferAttribute(paletteBuffer, 3, 0, true)
  for (const name of ['front', 'side', 'top']) geometry.setAttribute(name, color)
  geometry.setAttribute('ambient', new THREE.InterleavedBufferAttribute(paletteBuffer, 4, 4, true))
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  return mesh
}
