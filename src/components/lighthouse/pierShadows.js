import * as THREE from 'three/webgpu'
import { texture } from 'three/tsl'
import { deck, lampOffset, pierLamp } from './landscape.js'

// Static receivers need no point-light cubemaps. RG stores the visibility of
// each guide from the water; BA covers the same lights at plank height.
const resolution = 192
const waterSpan = 12
const deckSpan = 4.5
export function createPierVisibilitySamplers(pierVisibility) {
  const waterLights = (offset) => texture(pierVisibility, offset.div(waterSpan).add(0.5)).level(0).rg
  const deckLights = (offset) => texture(pierVisibility, offset.div(deckSpan).add(0.5)).level(0).ba
  return { waterLights, deckLights }
}

export function createPierVisibility(geometry) {
  const { centerKind, sizeGrain } = geometry.attributes
  const data = new Uint8Array(resolution * resolution * 4).fill(255)
  const pixel = v => Math.max(0, Math.min(resolution, Math.ceil(v + resolution / 2 - .5)))

  // Pre-filter only nearby static occluders once instead of scanning all instances × 4 channels.
  const maxHalfSpan = waterSpan / 2
  const occluders = []
  for (let i = 0; i < geometry.instanceCount; i++) {
    if (centerKind.getW(i) >= 10) continue // The moving hull casts its own water contact.
    const x = centerKind.getX(i) - pierLamp.x, z = centerKind.getZ(i) - pierLamp.z
    const w = sizeGrain.getX(i) / 2, d = sizeGrain.getZ(i) / 2
    if (Math.max(Math.abs(x) - w, Math.abs(z) - d) > maxHalfSpan) continue
    const cy = centerKind.getY(i), hy = sizeGrain.getY(i) / 2
    const bottomRaw = cy - hy, top = cy + hy
    if (top <= 0.001 || bottomRaw >= pierLamp.y - 0.001) continue
    occluders.push(x, z, w, d, bottomRaw, top)
  }

  for (let channel = 0; channel < 4; channel++) {
    const plane = channel < 2 ? 0 : deck
    const span = channel < 2 ? waterSpan : deckSpan
    const halfSpan = span / 2
    const scale = resolution / span
    const dx = (channel % 2 ? 1 : -1) * lampOffset
    const lightHeight = pierLamp.y - plane
    for (let idx = 0; idx < occluders.length; idx += 6) {
      const x = occluders[idx], z = occluders[idx + 1]
      const w = occluders[idx + 2], d = occluders[idx + 3]
      if (Math.max(Math.abs(x) - w, Math.abs(z) - d) > halfSpan) continue
      const bottom = Math.max(plane, occluders[idx + 4])
      const top = occluders[idx + 5]
      // The emitting housing isn't an obstacle. Keep the slender posts,
      // their bases, all other piles and the shore in the mask.
      if (top <= plane + .001 || bottom >= pierLamp.y - .001) continue
      if (Math.abs(x - dx) < .15 && Math.abs(z) < .15 && top > pierLamp.y - .146) continue
      const near = lightHeight / (pierLamp.y - bottom)
      const far = lightHeight / Math.max(.001, pierLamp.y - top)
      const minZ = z - d, maxZ = z + d
      const start = pixel(Math.min(minZ * near, minZ * far) * scale)
      const end = pixel(Math.max(maxZ * near, maxZ * far) * scale)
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
        const rowOffset = j * resolution * 4 + channel
        for (let k = first; k < last; k++) data[rowOffset + k * 4] = 0
      }
    }
  }
  // Small separable tent filter for a penumbra, applied once at creation.
  const row = resolution * 4
  const scratch = new Uint8Array(data.length)
  for (let i = 0; i < data.length; i++) {
    const x = i % row
    scratch[i] = x < 4 || x >= row - 4 ? data[i] : (data[i - 4] + 2 * data[i] + data[i + 4]) >> 2
  }
  for (let i = row; i < data.length - row; i++) {
    data[i] = (scratch[i - row] + 2 * scratch[i] + scratch[i + row]) >> 2
  }
  const map = new THREE.DataTexture(data, resolution, resolution)
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}
