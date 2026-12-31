import * as THREE from 'three/webgpu'
import { randomSequence } from './landscape.js'
import { referenceRay } from './view.js'

// Three pixel-art coastal cloud strips and one star catalogue share a 384 × 384 atlas.
// Balanced ~8×6 px blocks (112 × 148 mapping) with flat bottoms, billowing multi-dome tops,
// continuous internal volume shading (G=top, B=base, A=thickness), and clean sparse framing.
const width = 384, rows = 96
const scaleX = 112, scaleY = 148

const clouds = [
  // Layer 0: airy high-altitude cirrus bands (gentle framing near upper sky, plus room for tall viewports)
  [
    [130, 82, 240, 2], [470, 56, 260, 2], [860, 96, 210, 2],
    [1180, 62, 310, 3], [1485, 88, 230, 2],
  ],
  // Layer 1: hero flat-bottomed coastal cumulus in the scenic upper-mid sky (below TopNav, above mountains)
  [
    [115, 165, 290, 5], [415, 128, 225, 4], [760, 142, 190, 3],
    [1095, 118, 330, 6], [1395, 168, 255, 5], [1575, 126, 215, 4],
  ],
  // Layer 2: distant low horizon cloudlets hovering serenely above the mountain ridges
  [
    [195, 228, 215, 2], [535, 212, 195, 2], [885, 236, 175, 2],
    [1220, 215, 235, 3], [1515, 226, 200, 2],
  ],
]

function cloudStrip(data, layer) {
  const random = randomSequence(971 + layer * 3097)
  const base = layer * rows * width * 4
  const direction = new THREE.Vector3()
  const opacityGrid = new Float32Array(width * rows)
  const topGrid = new Float32Array(width * rows)
  const botGrid = new Float32Array(width * rows)
  const thickGrid = new Float32Array(width * rows)

  function stampBank(cx, cy, span, maxHeight, densityScale = 1) {
    const half = Math.floor(span / 2)
    // Primary cumulus dome + secondary flanking shoulder for natural anime/pixel cloud silhouette
    const p1 = 0.36 + random() * 0.28
    const p2 = p1 < 0.5 ? p1 + 0.24 + random() * 0.14 : p1 - 0.24 - random() * 0.14
    const h2 = 0.52 + random() * 0.26
    const peakOpacity = (0.64 + random() * 0.28) * densityScale

    for (let i = 0; i < span; i++) {
      const t = (i + 0.5) / span
      const edgeTaper = Math.sin(Math.PI * t)
      const d1 = Math.max(0, 1 - Math.abs(t - p1) / (0.34 + 0.18 * (1 - Math.abs(p1 - 0.5))))
      const d2 = Math.max(0, 1 - Math.abs(t - p2) / 0.28) * h2
      const dome = Math.max(d1 * d1 * (3 - 2 * d1), d2 * d2 * (3 - 2 * d2))
      // Crisp flat base on cumulus layers, subtle 1-block taper only at very tips
      const tipLift = (t < 0.12 || t > 0.88) && maxHeight >= 3 ? 1 : 0
      const colH = Math.max(1, Math.round(maxHeight * (0.20 + 0.82 * dome * Math.pow(edgeTaper, 0.35))))
      const colOp = peakOpacity * Math.pow(edgeTaper, 0.42) * (0.65 + 0.35 * dome)
      const wx = ((cx - half + i) % width + width) % width

      for (let k = 0; k < colH; k++) {
        const y = cy + tipLift + k
        if (y < 1 || y >= rows - 1) continue
        const idx = y * width + wx
        const v = colH > 1 ? k / (colH - 1) : 0.65
        // Slightly fuller opacity at cloud core, airy soft wisp at top/tail edges
        const cellOp = Math.min(1, colOp * (0.86 + 0.14 * (1 - Math.abs(v - 0.45))))
        if (cellOp > opacityGrid[idx]) {
          opacityGrid[idx] = cellOp
          topGrid[idx] = Math.pow(v, 1.25)
          botGrid[idx] = Math.pow(1 - v, 1.35)
          thickGrid[idx] = Math.min(1, (colH / Math.max(1, maxHeight)) * (0.55 + 0.45 * Math.sin(Math.PI * v)))
        }
      }
    }
  }

  // Place hero art-directed cloud banks in the calibrated opening view
  for (const [x, y, spanPx, height] of clouds[layer]) {
    referenceRay(x, y, direction)
    const cx = Math.round(width / 2 + direction.x * scaleX)
    const cy = Math.round(direction.y * scaleY)
    const span = Math.max(4, Math.round(spanPx * (scaleX / 910)))
    stampBank(cx, cy, span, height, 1.0)
  }

  // Populate seamless off-screen wrap region with matching well-formed clouds (balanced density!)
  const wrapCount = [8, 7, 6][layer]
  const yRanges = [[45, 62], [32, 48], [22, 33]][layer]
  const spanRanges = [[15, 26], [18, 32], [13, 22]][layer]
  const heightRanges = [[2, 3], [4, 6], [2, 3]][layer]
  for (let i = 0; i < wrapCount; i++) {
    // Distribute evenly across the off-screen wrap band (x > 282 or x < 74)
    const slot = (i + 0.2 + random() * 0.6) / wrapCount
    const x = Math.round((282 + slot * 176) % width)
    const y = Math.round(yRanges[0] + random() * (yRanges[1] - yRanges[0]))
    const span = Math.round(spanRanges[0] + random() * (spanRanges[1] - spanRanges[0]))
    const height = Math.round(heightRanges[0] + random() * (heightRanges[1] - heightRanges[0]))
    stampBank(x, y, span, height, 0.92)
  }
  // Gentle high-altitude clouds above screen y=0 for tall portrait / mobile viewports
  if (layer === 0) {
    for (let i = 0; i < 6; i++) {
      const x = Math.round((i + 0.5) * (width / 6) + (random() - 0.5) * 28)
      const y = Math.round(66 + random() * 16)
      stampBank(x, y, 16 + Math.floor(random() * 14), 2 + Math.floor(random() * 2), 0.85)
    }
  }

  // Encode RGBA: R=opacity, G=continuous sunlit crown + top-edge highlight, B=soft underbelly, A=core thickness.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x
      const op = opacityGrid[idx]
      if (op <= 0.004) continue
      const above = opacityGrid[idx + width]
      const below = opacityGrid[idx - width]
      const topRim = Math.min(1, topGrid[idx] * 0.65 + (above <= 0.004 ? 0.42 : 0))
      const botRim = Math.min(1, botGrid[idx] * 0.65 + (below <= 0.004 ? 0.38 : 0))
      const core = Math.min(1, thickGrid[idx] * 0.72 + (above > 0 && below > 0 ? 0.28 : 0))
      const n = base + idx * 4
      data[n] = Math.round(op * 255)
      data[n + 1] = Math.round(topRim * 255)
      data[n + 2] = Math.round(botRim * 255)
      data[n + 3] = Math.round(core * 255)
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
