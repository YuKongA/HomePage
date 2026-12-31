import * as THREE from 'three'
import { deck, lampOffset, pierLamp } from './landscape.js'

// Static receivers need no point-light cubemaps. RG stores the visibility of
// each guide from the water; BA covers the same lights at plank height.
const resolution = 192
const waterSpan = 12
const deckSpan = 4.5
export const pierShadowGLSL = `
  uniform sampler2D pierVisibility;
  vec2 waterLights(vec2 offset) {
    return texture2D(pierVisibility, .5 + offset / ${waterSpan.toFixed(1)}).rg;
  }
  vec2 deckLights(vec2 offset) {
    return texture2D(pierVisibility, .5 + offset / ${deckSpan}).ba;
  }
`

export function createPierVisibility(geometry) {
  const { center, size, kind } = geometry.attributes
  const data = new Uint8Array(resolution * resolution * 4).fill(255)
  const pixel = v => Math.max(0, Math.min(resolution, Math.ceil(v + resolution / 2 - .5)))
  for (let channel = 0; channel < 4; channel++) {
    const plane = channel < 2 ? 0 : deck
    const scale = resolution / (channel < 2 ? waterSpan : deckSpan)
    const dx = (channel % 2 ? 1 : -1) * lampOffset
    const lightHeight = pierLamp.y - plane
    for (let i = 0; i < geometry.instanceCount; i++) {
      if (kind.getX(i) >= 10) continue // The moving hull casts its own water contact.
      const x = center.getX(i) - pierLamp.x, z = center.getZ(i) - pierLamp.z
      const w = size.getX(i) / 2, d = size.getZ(i) / 2
      if (Math.max(Math.abs(x) - w, Math.abs(z) - d) * scale > resolution / 2) continue
      const bottom = Math.max(plane, center.getY(i) - size.getY(i) / 2)
      const top = center.getY(i) + size.getY(i) / 2
      // The emitting housing isn't an obstacle. Keep the slender posts,
      // their bases, all other piles and the shore in the mask.
      if (top <= plane + .001 || bottom >= pierLamp.y - .001) continue
      if (Math.abs(x - dx) < .15 && Math.abs(z) < .15 && top > pierLamp.y - .146) continue
      const near = lightHeight / (pierLamp.y - bottom)
      const far = lightHeight / Math.max(.001, pierLamp.y - top)
      const minZ = z - d, maxZ = z + d
      const start = pixel(Math.min(minZ * near, minZ * far) * scale)
      const end = pixel(Math.max(maxZ * near, maxZ * far) * scale)
      // At each receiver row, intersect the projected box with that row's
      // range of perspective scales. Fill the union of blocked intervals.
      for (let j = start; j < end; j++) {
        const row = (j + .5 - resolution / 2) / scale
        let a = near, b = far
        if (minZ > 0) b = Math.min(b, row / minZ)
        if (minZ < 0) a = Math.max(a, row / minZ)
        if (maxZ > 0) a = Math.max(a, row / maxZ)
        if (maxZ < 0) b = Math.min(b, row / maxZ)
        if (b < a) continue
        const left = x - dx - w, right = x - dx + w
        const first = pixel((dx + Math.min(left * a, left * b)) * scale)
        const last = pixel((dx + Math.max(right * a, right * b)) * scale)
        for (let k = first; k < last; k++) data[(j * resolution + k) * 4 + channel] = 0
      }
    }
  }
  // Small separable tent filter for a penumbra, applied once at creation.
  const row = resolution * 4
  const scratch = new Uint8Array(data.length)
  for (let i = 0; i < data.length; i++) {
    const x = i % row
    scratch[i] = x < 4 || x >= row - 4 ? data[i] : (data[i - 4] + 2 * data[i] + data[i + 4]) / 4
  }
  for (let i = row; i < data.length - row; i++) {
    data[i] = (scratch[i - row] + 2 * scratch[i] + scratch[i + row]) / 4
  }
  const map = new THREE.DataTexture(data, resolution, resolution)
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}
