import * as THREE from 'three/webgpu'
import { randomSequence } from './landscape.js'
import { referenceRay } from './view.js'

// Three cloud strips and one star catalogue share a single 384 × 384 texture.
// Banks are placed in the opening view; each texel is one block of cloud.
const width = 384, rows = 96
const clouds = [
  // x, y, width in the reference frame, maximum thickness in blocks
  [[38, 58, 180, 1], [334, 46, 233, 2], [582, 19, 177, 2], [789, 85, 134, 1],
    [995, 47, 366, 2], [1270, 89, 208, 1], [1532, 57, 226, 2]],
  [[46, 146, 285, 4], [305, 78, 204, 3], [539, 53, 133, 2], [891, 115, 186, 3],
    [1092, 65, 298, 5], [1216, 154, 182, 3], [1543, 97, 232, 4]],
  [[163, 213, 203, 2], [280, 146, 154, 1], [539, 182, 206, 2], [589, 236, 133, 1],
    [856, 204, 127, 1], [1022, 175, 217, 3], [1541, 202, 190, 2]],
]

function cloudStrip(data, layer) {
  const random = randomSequence(971 + layer * 3097)
  const base = layer * rows * width * 4
  const direction = new THREE.Vector3()
  const index = (x, y) => base + (y * width + (x + width) % width) * 4
  function bank(cx, cy, span, height) {
    const tilt = (random() - .38) * .21
    const shoulder = .32 + random() * .38
    const density = .48 + random() * .44
    // Flat, broken shelves with off-centre crests. The overhanging wisps
    // are thinner than the middle, rather than additional opaque rectangles.
    for (let x = 0; x < span;) {
      const run = Math.min(span - x, 2 + Math.floor(random() * 4))
      const t = (x + run * .5) / span
      const profile = Math.min(t / shoulder, (1 - t) / (1 - shoulder))
      const bottom = Math.round(cy + (t - .5) * span * tilt + random() * .65)
      const thickness = Math.max(1, Math.round(height * (.33 + .74 * profile) + random() * .55 - .25))
      const opacity = Math.round(255 * density * (.5 + .5 * profile))
      for (let y = bottom; y < bottom + thickness && y < rows - 1; y++) {
        if (y < 1) continue
        for (let i = x; i < x + run; i++) {
          const n = index(cx - Math.floor(span / 2) + i, y)
          data[n] = Math.max(data[n], opacity)
        }
      }
      x += run
    }
  }
  for (const [x, y, span, height] of clouds[layer]) {
    referenceRay(x, y, direction)
    bank(Math.round(width / 2 + direction.x * 84), Math.round(direction.y * 148), Math.round(span / 11), height)
  }
  // Fill beyond the opening view so drifting banks never expose a seam.
  for (let i = 0; i < 62; i++) {
    const x = Math.floor(random() * width)
    const outside = Math.abs(x - width / 2) > 91
    const y = Math.round([49, 35, 19][layer] + random() * [39, 30, 24][layer])
    const span = 3 + Math.floor(random() * (outside ? 18 : 6))
    bank(x, y, span, outside && layer === 1 ? 4 : 1)
  }
  // G/B mark exposed upper/lower edges; A measures local vertical thickness.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 0; x < width; x++) {
      const n = index(x, y)
      if (!data[n]) continue
      const above = data[n + width * 4], below = data[n - width * 4]
      data[n + 1] = above ? 0 : 255
      data[n + 2] = below ? 0 : 255
      data[n + 3] = above && below ? 255 : above || below ? 160 : 52
    }
  }
}

function starStrip(data) {
  const random = randomSequence(135711)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < width; x++) {
      const patch = .5 + .24 * Math.sin(.12 * x + .17 * y) + .26 * Math.cos(.054 * x - .15 * y)
      if (random() > .042 + .19 * patch * patch) continue
      const n = ((3 * rows + y) * width + x) * 4
      // Subcell position, magnitude percentile, independent pulse phase.
      data[n] = 55 + random() * 145
      data[n + 1] = 55 + random() * 145
      data[n + 2] = 1 + random() * 254
      data[n + 3] = random() * 255
    }
  }
}

export function createSkyAtlas() {
  const data = new Uint8Array(width * rows * 4 * 4)
  for (let layer = 0; layer < clouds.length; layer++) cloudStrip(data, layer)
  starStrip(data)
  const atlas = new THREE.DataTexture(data, width, rows * 4)
  atlas.wrapS = THREE.RepeatWrapping
  atlas.magFilter = atlas.minFilter = THREE.LinearFilter
  atlas.needsUpdate = true
  return atlas
}
