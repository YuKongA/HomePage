import * as THREE from 'three/webgpu'
import { texture, vec2 } from 'three/tsl'
import { plantTree, speciesAt } from './vegetation.js'
import { buildReefs, emitGround, reefs } from './ground.js'
import { grain, plain } from './surfaceAtlas.js'
import { gallery, iron, metal, paneAngle, towerX, wallRadius, windows } from './tower.js'

// World units: sea level is 0, the tower stands at z=0, the pier points toward +z.
export const lantern = new THREE.Vector3(towerX, 6.155, 0)
export const signal = new THREE.Vector3(towerX, 8.375, 0)
// Keep the landing tucked inside the headland, with the tender on the channel side.
const pierX = towerX + 1.38
const pierStart = 2.88
const pierEnd = 5.18
export const deck = 0.69
export const pierLamp = new THREE.Vector3(pierX, deck + 0.72, pierEnd - 0.28)
export const lampOffset = 0.59

export function randomSequence(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

// Front, sun-facing side and top in display RGB, then optional surface grain.
const glass = [0x394055, 0x505b6c, 0x687080]
export const emitter = { lens: 1, guide: 2, signal: 3, lower: 8, upper: 9 }
export const tenderPivot = new THREE.Vector3(pierX + 1.29, 0.08, pierEnd - .77)
export const tenderCleatX = pierX + .685
const stepStone = [0x666273, 0x797486, 0xaba1a0, grain.step]
const gravel = [0x665454, 0x826b61, 0xad957e, grain.grit]

function buildLighthouse(box) {
  // Sink square joinery into the tapered front flat, including the upper sill.
  const block = (width, bottom, top, swatch, depth = width, x = 0, z = 0, kind = 0) =>
    box(towerX + x, bottom, z, width, top - bottom, depth, swatch, kind)

  const door = wallRadius(1.81)
  block(.49, 1.81, 2.72, iron, .09, 0, door - .025)
  block(.39, 1.81, 2.66, [0x493b45, 0x685058, 0x795b56, grain.bark], .04, 0, door + .026)
  block(.59, 2.72, 2.79, metal, .17, 0, door - .01)
  block(.055, 2.19, 2.25, [0xc48a4e, 0xf0b86a, 0xffd78b], .053, .127, door + .061)
  for (const [i, { y, z }] of windows.entries()) {
    const source = i === 0 ? emitter.lower : emitter.upper
    block(.222, y - .145, y + .145, glass, .026, 0, z, source)
    for (const sign of [-1, 1]) {
      block(.052, y - .145, y + .145, iron, .104, sign * .137, z + .011)
    }
    block(.326, y + .145, y + .196, iron, .104, 0, z + .011)
    block(.364, y - .2, y - .145, metal, .119, 0, z + .04)
  }

  // Independent optic inside the eight transparent panes.
  block(.48, 5.68, 5.79, metal)
  block(.63, 5.79, 5.85, iron)
  block(.55, lantern.y - .305, lantern.y + .305, glass, .55, 0, 0, emitter.lens)
  block(.63, 6.46, 6.52, iron)
  block(.12, 6.52, 6.63, metal)
  for (const [radius, width, base, top, offset] of [
    [gallery.panes, gallery.post, 5.68, 6.63, 0],
    [gallery.rail, gallery.railPost, gallery.floor, 5.79, paneAngle],
  ]) {
    const r = radius / Math.cos(paneAngle)
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4 + offset
      block(width, base, top, iron, width, r * Math.sin(angle), r * Math.cos(angle))
    }
  }
  block(0.15, 7.53, 8.3, iron)
  block(.21, signal.y - .075, signal.y + .075, glass, .21, 0, 0, emitter.signal)
}

function buildApproach(box) {
  // Bridge the collar and plinth, then descend four equal risers to the
  // worn landing. The final two gravel shelves turn towards the pier.
  const entrance = 1.81, landing = .97
  box(towerX, 1.56, 1.18, .78, entrance - 1.56, .36, stepStone, 6)
  box(towerX, .95, 1.27, .76, .61, .18, metal)
  for (let i = 1; i <= 3; i++) {
    const top = entrance - i * (entrance - landing) / 4
    const z = 1.36 + (i - .5) * .26
    const base = i === 1 ? .95 : .76
    box(towerX, base, z, .77, top - base, .26, stepStone, 6, 1 - i * .045)
  }
  const path = [
    [towerX + .2, 2.14, 2.42, 1.18, landing],
    [(towerX + pierX) / 2, 2.34, 2.69, 1.16, .825],
    [pierX - .2, 2.61, pierStart, 1.14, deck],
  ]
  const random = randomSequence(2891)
  for (const [x, start, end, width, top] of path) {
    box(x, .57, (start + end) / 2, width, top - .57, end - start, gravel, 6)
    // Foot traffic keeps the centre compacted; loose chips collect at the edges.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const dx = side * width * (.31 + random() * .13)
        const z = start + .05 + i * (end - start - .1) / 2
        box(x + dx, top, z, .04 + random() * .085, .012 + random() * .02, .061, stepStone, 6, .89 + random() * .36)
      }
    }
  }
}

function buildPier(box) {
  const timber = [0x80565a, 0x936164, 0xbd8074, grain.timber]
  const length = pierEnd - pierStart
  const boards = 11
  const plank = length / boards
  const middle = (pierEnd + pierStart) / 2
  for (let i = 0; i < boards; i++) {
    box(pierX, deck - 0.13, pierStart + (i + 0.5) * plank, 1.46, 0.13, plank - 0.004, timber, 0, 1 - (i % 3) * 0.024)
  }
  for (const dx of [-lampOffset, lampOffset]) {
    const x = pierX + dx
    box(x, deck - 0.24, middle, 0.105, 0.11, length, iron)
    for (const z of [pierStart + 0.15, middle]) {
      box(x, 0, z, 0.155, deck + 0.2, 0.155, metal)
    }
    const { y, z } = pierLamp
    // A load-bearing pile below the deck and a slimmer lantern post above.
    box(x, 0, z, .175, deck - .13, .175, metal)
    box(x, deck, z, .176, .062, .176, iron)
    box(x, deck + .062, z, .092, y - .207 - deck, .092, metal)
    box(x, y - .145, z, .15, .042, .15, metal)
    box(x, y - .103, z, .216, .027, .216, iron)
    box(x, y - .076, z, .078, .152, .078, glass, emitter.guide)
    for (const a of [-.089, .089]) {
      for (const b of [-.089, .089]) box(x + a, y - .076, z + b, .016, .152, .016, iron)
    }
    box(x, y + .076, z, .246, .034, .246, iron)
    box(x, y + .11, z, .158, .027, .158, metal)
  }
}

// One low, unlit tender moored alongside the eastern stringer. The bow
// narrows towards open water; the gap to the deck keeps both posts visible.
function buildTender(box) {
  const x = tenderPivot.x, z = tenderPivot.z
  const hull = [0x433744, 0x65484a, 0x825b52, grain.timber]
  const trim = [0x75564f, 0x896457, 0xb78b6e, grain.timber]
  const well = [0x30323d, 0x453d42, 0x513e43, grain.timber]
  box(x, 0, z, .62, .113, 1.27, well, 10)
  for (const side of [-1, 1]) {
    box(x + side * .315, .082, z, .076, .16, 1.27, hull, 10)
    box(x + side * .315, .242, z, .086, .031, 1.27, trim, 10)
    box(x, .183, z + side * .31, .56, .045, .138, trim, 10)
    box(x, 0, z + side * .714, .51, .247, .158, hull, 10)
    box(x, .247, z + side * .714, .51, .035, .158, trim, 10)
  }
  box(x, .012, z + .867, .337, .247, .148, hull, 10)
  box(x, .259, z + .867, .337, .033, .148, trim, 10)
  box(x, .052, z + .998, .153, .258, .114, hull, 10)
  box(x, .31, z + .998, .153, .025, .114, trim, 10)
  // A line tied to the aft cleat and running down to the gunwale.
  const rope = [0x655962, 0x77696a, 0x99816e]
  box(tenderCleatX, deck, z - .48, .082, .068, .082, iron)
  for (let i = 0; i < 6; i++) {
    box(pierX + .72 + i * .05, .65 - i * .076, z - .48, .054, .091, .031, rope, 11)
  }
}

const step = .52

function buildCoast(box, random, inlandBox) {
  const rise = 0.19
  const cells = new Map()
  const key = (x, z) => x * 256 + z
  // Union overlapping shelves before meshing so the seams have no buried cubes.
  function shelf(cx, cz, rx, rz, height) {
    for (let i = Math.ceil((cx - rx) / step); i <= (cx + rx) / step; i++) {
      for (let j = Math.ceil((cz - rz) / step); j <= (cz + rz) / step; j++) {
        const x = i * step, z = j * step
        const r = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2
        const relief = Math.sin(i * 0.76 + j) * 0.08 + Math.cos(j * 1.4 - i * 0.59) * 0.11
        const edge = 1 - r + relief + (random() - 0.5) * 0.22
        if (edge <= 0) continue
        const h = Math.max(1, Math.round(height * Math.sqrt(edge) + random() * 1.7 - 0.65))
        const id = key(i, j)
        if (h > (cells.get(id)?.h ?? 0)) cells.set(id, { x, z, h, id })
      }
    }
  }
  shelf(-6.8, 0, 4.55, 3.91, 5)
  shelf(-4.32, 0.35, 2.24, 2.84, 4)
  // A low bank on the left frames the harbour without closing the boat's way out.
  shelf(-7.16, 9.58, 2.68, 2.14, 5)
  shelf(-5.08, 9.35, 1.12, 1.17, 3)
  shelf(-6.8, 11.59, 2.64, 1.96, 5)
  shelf(-4.92, 10.64, .86, 1.18, 2)
  shelf(-13.4, -6.8, 6, 6.5, 6)
  shelf(-20, -17, 11, 9, 7)
  shelf(-26, -27, 14, 7, 6)
  // Two headlands and a recessed hillside leave a channel behind the islet.
  shelf(13.8, -21, 8.2, 6.2, 7)
  shelf(7.4, -17.4, 4.4, 3.1, 4)
  shelf(17.4, -12.2, 6.7, 9.6, 9)
  shelf(13.6, -6.5, 5.6, 4.3, 6)
  shelf(10.2, -5.1, 3.8, 2.42, 4)
  shelf(16.3, -2.6, 4.9, 3.1, 5)
  shelf(24, -22.6, 12, 11, 7)
  shelf(18, -37, 12, 4, 5)
  shelf(-21, -39, 10, 4, 5)
  shelf(-0.25, -24.3, 2.22, 2.14, 5)
  shelf(-1.42, -23.5, 1.3, 1.12, 3)
  for (const [x, z, r] of [[-2.9,-22.2,.54],[2.25,-23,.67],[4,-13.6,.9],
    [5.7,-7.1,.7],[7.8,-2.1,1.05],[9.3,-1.3,.62],[12.1,.41,.85]]) {
    shelf(x, z, r, r * .76, r > .8 ? 2 : 1)
  }
  shelf(-8, -45.6, 3.4, 1.2, 2)
  shelf(2.4, -50, 2.5, 1.6, 2)
  for (const [x, z, radius] of [[-15, -41, 5.8], [-11.5, -40.5, 3.1],
    [8.2, -41.6, 6.2], [5.6, -39.4, 3.8], [1.7, -40.8, 1.85]]) {
    shelf(x, z, radius, radius * .69, 3)
  }

  // All cells touched by a footprint must support it, including a trunk
  // straddling a step. The pier ends over open water, with piles at sea level.
  function level(x, z, halfWidth, halfDepth, tiers, occlusion) {
    const minX = Math.round((x - halfWidth) / step), maxX = Math.round((x + halfWidth) / step)
    const minZ = Math.round((z - halfDepth) / step), maxZ = Math.round((z + halfDepth) / step)
    for (let i = minX; i <= maxX; i++) {
      for (let j = minZ; j <= maxZ; j++) {
        const id = key(i, j)
        const cell = cells.get(id) ?? { x: i * step, z: j * step, id }
        cell.h = tiers
        cell.occlusion = occlusion
        cells.set(id, cell)
      }
    }
  }
  level(towerX, 0, 1.295, 1.295, 5, 0.32)
  for (const cell of cells.values()) {
    if (Math.abs(cell.x - pierX) > 1 || cell.z < pierStart - step) continue
    if (cell.z > pierStart + step && cell.z < pierEnd + step) cells.delete(cell.id)
    else if (cell.z <= pierStart + step) cell.h = 3
  }
  level(pierX, pierStart, 0.73, 0.22, 3, 0.29)
  // A sheltered pocket of sediment between the western rocks and the landing.
  // The outermost row stays just above water, even where the cliff recedes.
  for (let i = -17; i <= -12; i++) {
    const x = i * step
    const back = 1.94 + .44 * (x + 7.4) ** 2
    for (let j = 5; j <= 8; j++) {
      const z = j * step
      if (z <= back || z > 4.24 - .32 * (x + 7.4) ** 2) continue
      const id = key(i, j)
      const h = Math.max(1, 4 - Math.ceil((z - back) / step))
      cells.set(id, { x, z, h, id, cove: true })
    }
  }
  // Follow the stair footprint, widening toward the deck at the landing.
  const stairLeft = Math.round((towerX - .39) / step)
  for (let j = 3; j <= 5; j++) {
    const right = Math.round((j === 3 ? towerX + .39 : pierX) / step)
    for (let i = stairLeft; i <= right; i++) {
      const cell = cells.get(key(i, j))
      cell.h = 8 - j
      cell.path = true
      cell.occlusion = .07
    }
  }

  const forest = []
  const branches = randomSequence(44183)
  const speciesRoll = randomSequence(9137)
  function plant(species, x, z, height, tint = 1, girth = 1) {
    const ix = Math.round(x / step), iz = Math.round(z / step)
    const tiers = Math.max(3, cells.get(key(ix, iz)).h)
    const trunk = height * (species === 'birch' ? .056 : .078)
    const half = trunk * (z > 5 && species !== 'sapling' ? .95 : .5)
    level(x, z, half, half, tiers, .42)
    const radius = height * .33
    forest.push({ x, z, radius })
    plantTree(box, branches, species, x, tiers * rise, z, height, trunk, tint, girth)

    // Mark the ground under the crown once, rather than searching the entire
    // forest for each patch of moss, litter or fern.
    const spread = Math.ceil(radius / step) + 1
    for (let i = ix - spread; i <= ix + spread; i++) {
      for (let j = iz - spread; j <= iz + spread; j++) {
        const cell = cells.get(key(i, j))
        if (!cell) continue
        const distance = (cell.x - x) ** 2 + (cell.z - z) ** 2
        if (distance < radius ** 2) cell.wooded = true
        else if (distance < (radius + step) ** 2) cell.forestEdge = true
      }
    }
  }
  // Keep the near crowns clear of the lamps, path and tower silhouette.
  plant('spruce', -5.44, 8.69, 3.08, 1.06, .79)
  plant('sapling', -4.6, 9.32, 1.17, .97, .95)
  plant('fir', -3.02, -.46, 3.14, 1.02, .97)
  plant('sapling', -3.66, .35, 1.42, 1.08)
  plant('pine', -9.61, -.9, 3.12, .95, .87)
  plant('birch', -8.85, -.28, 2.1, .92, .72)
  plant('spruce', -1.04, -24.12, 3.16, 1, .91)
  plant('windswept', 9.49, -4.26, 2.54, 1, .9)

  // Sample the undisturbed terrain first. Levelling one tree's footprint
  // must not affect the suitability of adjacent sites.
  const sites = []
  const growth = randomSequence(3197)
  const neighbors = [-256, 256, -1, 1]
  for (const { x, z, h, id } of cells.values()) {
    if (h < 3 || z > -2 || z <= -38 || (x > -10 && x < 3)) continue
    let slope = 0, shore = false
    for (const offset of neighbors) {
      const next = cells.get(id + offset)?.h ?? 0
      slope = Math.max(slope, Math.abs(next - h))
      if (next < 3 || !cells.has(id + offset * 2)) shore = true
    }
    if (slope > 2) continue
    // Leave broad clearings between stands, with younger trees at their margins.
    const density = .5 + .31 * Math.sin(x * .68 + z * .31) + .24 * Math.cos(z * .85 - x * .33)
    if (density < .39 || growth() > density * density * .51) continue
    const besideTower = x < 0 && z > -11 && x > -15
    const mature = !besideTower && !shore && h >= 5 && slope <= 1 && density > .6
    const height = mature ? 2.35 + (density - .6) * 2.3 + growth() * 1.24 : .68 + density * .83 + growth() * .94
    sites.push({ x, z, height, shore, slope })
  }
  // Reserve the taller crowns first, then fill the margins with saplings.
  sites.sort((a, b) => b.height - a.height)
  for (const { x, z, height, shore, slope } of sites) {
    const radius = height * .32
    if (forest.some(tree => (x - tree.x) ** 2 + (z - tree.z) ** 2 < (radius + tree.radius) ** 2)) continue
    if (height < 1.4) {
      const foliage = [0x294755, 0x345564, 0x50756e, grain.leaves]
      const cell = cells.get(key(Math.round(x / step), Math.round(z / step)))
      cell.shrub = true
      const ground = cell.h * rise
      box(x, ground, z, .48, .24, .43, foliage, 5)
      box(x + .05, ground + .24, z, .27, .12, .26, foliage, 5)
      forest.push({ x, z, radius: .32 })
    } else {
      const species = speciesAt(height, shore, slope, speciesRoll())
      plant(species, x, z, height, .92 + growth() * .16, .8 + growth() * .24)
    }
  }

  // A separate seed keeps the distant forest independent of the near stands.
  const foothill = randomSequence(5419)
  for (const { x, z, h, occlusion } of cells.values()) {
    if (z > -38 || z < -44 || h < 3 || occlusion || (x > -10 && x < 1.5)) continue
    if (foothill() > .12 + .08 * Math.sin(x * 1.52)) continue
    const height = .85 + foothill() * 1.34
    if (forest.some(tree => (x - tree.x) ** 2 + (z - tree.z) ** 2 < (tree.radius + height * .26) ** 2)) continue
    // Short trees at the foot of the mountains are mostly mature silhouettes.
    const roll = speciesRoll()
    const species = height < 1.08 ? 'sapling' : roll < .17 ? 'pine' : roll < .46 ? 'fir' : 'spruce'
    plant(species, x, z, height, .84, .78)
  }

  // Bake the neighbouring steps and contact footprints into the four top corners.
  function obstruction(id, h) {
    const neighbor = cells.get(id)
    if (!neighbor || neighbor.h < h) return 0
    return neighbor.occlusion ?? Math.min(0.36, (neighbor.h - h) * 0.14)
  }
  const corners = [1, 1, 1, 1]
  const groundSeeds = {
    surface: randomSequence(1777), accents: randomSequence(63011), erosion: randomSequence(4271),
  }
  for (const cell of cells.values()) {
    const { x, z, h, id, occlusion = 0 } = cell
    // A worn apron follows the octagonal plinth, not its square foundation.
    const dx = Math.abs(x - towerX), dz = Math.abs(z)
    if (dx < 1.9 && dz < 1.9) {
      const radius = Math.max(dx, dz, (dx + dz) * Math.SQRT1_2)
      if (radius < 1.48 + .16 * Math.sin(x * 7 + z * 4)) cell.path = true
      else if (radius < 1.88) cell.verge = true
    }
    let base = h, edge = 0, uphill = 0, openSides = 0
    for (const offset of neighbors) {
      const next = cells.get(id + offset)?.h ?? 0
      if (cell.cove) {
        if (!next) openSides++
        uphill = Math.max(uphill, next - h)
      }
      if (next < base) {
        base = next
        edge = offset
      }
    }
    if (cell.cove) cell.sediment = h <= 2 && uphill <= 1 && openSides <= 1
    for (let i = 0; i < 4; i++) {
      const dx = i & 1 ? 256 : -256, dz = i & 2 ? 1 : -1
      const sides = obstruction(id + dx, h) + obstruction(id + dz, h)
      corners[i] = 1 - Math.min(0.56, occlusion + 0.51 * sides + 0.24 * obstruction(id + dx + dz, h))
    }
    // The reflected eye is below sea level. A cap surrounded by equally
    // high or higher cells cannot be seen through the outer cliff.
    emitGround(edge ? box : inlandBox, cell, Math.min(base, h - 1), edge, rise, step, corners, groundSeeds)
  }
  return cells
}

// One texel per ground cell. Include a border beyond the last headland so
// clamped samples in the open sea return zero, not a streak of shallow water.
const coastSize = 176
const coastCenterZ = -24
export function createShoreWeight(coastMap) {
  return (p) => {
    const uv = p.div(step).add(vec2(0.5, 0.5 - coastCenterZ)).div(coastSize).add(0.5)
    return texture(coastMap, uv).level(0).r
  }
}

function bakeShallows(cells) {
  const data = new Uint8Array(coastSize * coastSize)
  const radius = 6
  const brush = []
  for (let z = -radius; z <= radius; z++) for (let x = -radius; x <= radius; x++) {
    const t = Math.max(0, 1 - Math.hypot(x, z) / radius)
    if (t) brush.push([z * coastSize + x, Math.round(255 * t * t * (3 - 2 * t))])
  }
  for (const { x, z, id } of cells.values()) {
    if (cells.has(id - 1) && cells.has(id + 1) && cells.has(id - 256) && cells.has(id + 256)) continue
    const center = (Math.round(z / step) - coastCenterZ + coastSize / 2) * coastSize + Math.round(x / step) + coastSize / 2
    for (const [delta, weight] of brush) {
      const i = center + delta
      if (data[i] < weight) data[i] = weight
    }
  }
  // Stamp emergent sea-level reefs with a compact waterline ring so each outcrop
  // gets matching shallow tint & breathing shoreline foam without creating a wide bar.
  for (const [rx, rz, width] of reefs) {
    const gx = rx / step + coastSize / 2
    const gz = rz / step - coastCenterZ + coastSize / 2
    const rCells = 1.9 + width / step * 0.9
    const bound = Math.ceil(rCells)
    const ix0 = Math.round(gx), iz0 = Math.round(gz)
    for (let dz = -bound; dz <= bound; dz++) {
      for (let dx = -bound; dx <= bound; dx++) {
        const ix = ix0 + dx, iz = iz0 + dz
        if (ix < 0 || ix >= coastSize || iz < 0 || iz >= coastSize) continue
        const t = Math.max(0, 1 - Math.hypot(ix - gx, iz - gz) / rCells)
        if (!t) continue
        const weight = Math.round(255 * Math.min(1, t * t * (3 - 2 * t) * 1.15))
        const i = iz * coastSize + ix
        if (data[i] < weight) data[i] = weight
      }
    }
  }
  const map = new THREE.DataTexture(data, coastSize, coastSize, THREE.RedFormat)
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

export function buildLandscape(material) {
  const random = randomSequence(59123)
  const centerKinds = [], sizeGrains = [], paletteBytes = []
  function box(x, base, z, w, h, d, palette, kind = 0, shade = 1, corners) {
    centerKinds.push(x, base + h / 2, z, kind)
    sizeGrains.push(w, h, d, palette[3] ?? plain)
    for (let i = 0; i < 3; i++) {
      const c = palette[i]
      paletteBytes.push((c >> 16) * shade, ((c >> 8) & 255) * shade, (c & 255) * shade, 255)
    }
    if (corners) {
      for (const corner of corners) paletteBytes.push(Math.round(255 * corner))
    } else paletteBytes.push(255, 255, 255, 255)
  }
  buildLighthouse(box)
  buildApproach(box)
  buildPier(box)
  buildReefs(box)
  buildTender(box)
  const inland = []
  function inlandBox(x, base, z, w, h, d, palette, kind, shade, corners) {
    inland.push(centerKinds.length / 4)
    box(x, base, z, w, h, d, palette, kind, shade, corners)
  }
  const cells = buildCoast(box, random, inlandBox)

  const count = centerKinds.length / 4
  const mirrorCount = count - inland.length
  const centerKindArray = new Float32Array(centerKinds)
  const sizeGrainArray = new Float32Array(sizeGrains)
  const paletteArray = new Uint8Array(paletteBytes)

  // Partition all instance buffers identically, once. Both passes then draw
  // from the same GPU buffers, with a shorter instance range for the mirror.
  for (const [array, stride] of [[centerKindArray, 4], [sizeGrainArray, 4], [paletteArray, 16]]) {
    let end = count, tail = inland.length - 1
    for (const i of inland) {
      if (i >= mirrorCount) break
      while (inland[tail] === end - 1) { end--; tail-- }
      end--
      for (let k = 0; k < stride; k++) {
        const a = i * stride + k, b = end * stride + k
        const temp = array[a]
        array[a] = array[b]
        array[b] = temp
      }
    }
  }

  const cube = new THREE.BoxGeometry()
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.index = cube.index
  geometry.setAttribute('position', cube.attributes.position)
  geometry.setAttribute('normal', cube.attributes.normal)
  geometry.instanceCount = count
  geometry.setAttribute('centerKind', new THREE.InstancedBufferAttribute(centerKindArray, 4))
  geometry.setAttribute('sizeGrain', new THREE.InstancedBufferAttribute(sizeGrainArray, 4))
  // Pack 4 normalized uint8x4 attributes into one 16-byte interleaved buffer
  // so total vertex buffers stay at 5 (WebGPU maxVertexBuffers default is 8).
  const paletteBuffer = new THREE.InstancedInterleavedBuffer(paletteArray, 16)
  geometry.setAttribute('front', new THREE.InterleavedBufferAttribute(paletteBuffer, 3, 0, true))
  geometry.setAttribute('side', new THREE.InterleavedBufferAttribute(paletteBuffer, 3, 4, true))
  geometry.setAttribute('top', new THREE.InterleavedBufferAttribute(paletteBuffer, 3, 8, true))
  geometry.setAttribute('ambient', new THREE.InterleavedBufferAttribute(paletteBuffer, 4, 12, true))
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false // The instance offsets extend beyond the unit box bounds.
  return { mesh, mirrorCount, coastMap: bakeShallows(cells) }
}
