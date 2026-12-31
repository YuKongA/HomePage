import { grain } from './surfaceAtlas.js'

// The top colour follows exposure; the vertical face shows the soil beneath it.
const granite = [0x484964, 0x545574, 0x70738a, grain.granite]
const wetRock = [0x33394f, 0x414964, 0x555f78, grain.wet]
const shingle = [0x514e5b, 0x6e6970, 0x918989, grain.granite]
const wetSand = [0x574f54, 0x72655f, 0x9b8879, grain.grit]
const coarseSand = [0x79645c, 0x967d6b, 0xc2ab8c, grain.grit]
const worn = [0x594746, 0x796055, 0x9c846d, grain.grit]
const soil = [0x55444a, 0x665055, 0x826965, grain.soil]
const litter = [0x413e4b, 0x4d4852, 0x46575b, grain.soil]
const moss = [0x49434e, 0x594f57, 0x58736e, grain.moss]
// Only the sod changes colour; all three shelves expose the same earth.
const shadeGrass = [0x51434c, 0x604f55, 0x406361, grain.grass]
const grass = [0x51434c, 0x604f55, 0x4f7170, grain.grass]
const meadow = [0x51434c, 0x604f55, 0x65836e, grain.grass]
const blades = [0x40565a, 0x4c6362, 0x617b72, grain.grass]
const rushes = [0x626548, 0x757951, 0x999664, grain.grass]
const scrub = [0x2e4d49, 0x3b5b53, 0x587564, grain.leaves]
const heather = [0x775063, 0x975c73, 0xbf8998]
const fern = [0x344d52, 0x405c5b, 0x527169, grain.leaves]
const bark = [0x483b43, 0x5f4948, 0x83685f, grain.bark]
const paleStone = [0x686377, 0x746f81, 0x96909a, grain.step]

function cover(cell, drop, noise, edge) {
  if (cell.path) return worn
  if (cell.verge && noise < .55) return soil
  if (cell.sediment) return cell.h === 1 ? wetSand : coarseSand
  if (cell.cove) return shingle
  const waterline = drop === cell.h
  if (cell.h === 1) return noise < .49 ? wetRock : shingle
  if (cell.h === 2) return !waterline && noise < .54 ? shingle : granite
  if (waterline) return noise < .82 ? granite : moss
  if (cell.wooded) return litter
  // Erosion exposes a continuous band of earth just above the low rock
  // shelf. Don't let the grass/moss variation erase the terrace itself.
  if (drop >= 3 && noise < .68) return granite
  if (drop >= 2 && (cell.h - drop === 2 || noise < .3)) return soil
  if (noise < .31) return moss
  // Keep a stable meadow pattern across sky presets. The stepped face
  // pointing into the bay (+z) is sheltered from the light over the ridge.
  if (cell.forestEdge) return shadeGrass
  const aspect = edge === -1 ? .08 : edge === 1 ? -.08 : 0
  const exposure = noise + aspect + Math.min(cell.h - 4, 2) * .045
  if (exposure < .4) return shadeGrass
  return exposure > .65 ? meadow : grass
}

function pebbles(box, random, x, y, z, tint) {
  const w = .085 + random() * .14
  const side = random() < .5 ? -1 : 1
  const offset = (random() - .5) * .22
  box(x - side * .085, y, z + offset, w, w * .41, w * .78, granite, 6, tint)
  if (random() < .74) box(x + side * .105, y, z - offset, .085, .032, .074, shingle, 6, tint)
  if (random() < .38) box(x + side * .11, y, z + .184, .064, .026, .057, paleStone, 6, tint)
}

function fernPatch(box, x, y, z) {
  box(x, y, z, .067, .16, .059, fern, 5)
  for (const sign of [-1, 1]) {
    box(x + sign * .067, y + .052, z, .11, .054, .075, fern, 5)
    box(x + sign * .134, y + .096, z, .092, .048, .055, fern, 5, 1.12)
    box(x, y + .034, z + sign * .071, .059, .052, .104, fern, 5, .91)
  }
}

function outcrop(box, x, y, z, width, side) {
  // Two fractured slabs sit on a shared shoulder sunk to the waterline.
  const h = width * .36
  box(x, 0, z, width, y + h, width * .71, granite, 6)
  box(x - side * width * .11, y + h, z - .04, width * .64, h * .4, width * .51, granite, 6, 1.12)
  box(x + side * width * .44, 0, z + width * .23, width * .46, y + h * .61, width * .44, shingle, 6)
}

function tussock(box, random, x, y, z, dry) {
  const leaf = dry ? rushes : blades
  const h = .09 + random() * .11
  for (let i = -1; i <= 1; i++) {
    box(x + i * .066, y, z + random() * .09, .048, i ? h * (.4 + random() * .5) : h,
      .053, leaf, 5, .92 + random() * .22)
  }
}

function dressCell(box, cell, y, material, random, patch) {
  const { x, z, wooded, forestEdge, verge, cove } = cell
  const roll = random()
  if (cell.sediment || cell.path || material === soil) {
    if (roll > (cell.sediment ? .28 : .14)) return false
    pebbles(box, random, x, y, z, 1.17)
    return true
  }
  if (material === shingle || material === granite || material === wetRock) {
    if (cove && cell.h >= 3) {
      tussock(box, random, x, y, z, true)
    } else if (!cove && roll < .1 && cell.h <= 3 && !verge) {
      outcrop(box, x, y, z, .34 + random() * .31, x < 0 ? -1 : 1)
    } else if (roll < .31) {
      pebbles(box, random, x, y, z, .84 + random() * .23)
    } else return false
    return true
  }
  if (wooded && roll < .06) {
    box(x, y, z, .235, .058, .225, bark, 0, .76)
    box(x, y + .058, z, .17, .14, .17, bark)
  } else if (wooded && roll < .16) {
    box(x, y, z, .46, .092, .11, bark)
    box(x + .065, y + .05, z + .083, .074, .066, .17, bark)
  } else if ((wooded && roll < .55) || (material === moss && roll > .74)) {
    fernPatch(box, x, y, z)
  } else if (material === moss && roll < .2) {
    box(x, y, z, .31, .105, .239, granite, 6)
    box(x - .032, y + .105, z + .017, .211, .036, .167, moss, 7)
  } else if (forestEdge && !verge && roll < .36) {
    box(x, y, z, .43, .19, .36, scrub, 5)
    box(x - .07, y + .19, z, .26, .13, .24, scrub, 5, 1.12)
    if (roll < .09) box(x - .1, y + .32, z, .115, .052, .086, heather, 5)
  } else if (!wooded && roll < (verge ? .55 : patch * patch * .83)) {
    tussock(box, random, x - .095, y, z - .09, patch > .73)
    if (patch > .58) tussock(box, random, x + .115, y, z + .05, false)
  } else return false
  return true
}

// Keep the inland half intact. Only water-worn rock gets a second cut.
function splitLip(box, cell, edge, step, bottom, cap, material, turf, shade, corners, random) {
  const { x, z } = cell
  const alongX = Math.abs(edge) === 256
  const sign = Math.sign(edge)
  const half = step / 2, outer = sign * half / 2
  function patch(u, v, length, depth) {
    box(x + (alongX ? u : v), bottom, z + (alongX ? v : u),
      alongX ? half : length, cap - depth, alongX ? length : half,
      material, turf ? 7 : 6, shade, corners)
  }
  patch(-outer, 0, step, 0)
  if (turf || material === soil) {
    patch(outer, 0, step, .048)
  } else {
    const side = random() < .5 ? 1 : -1
    const split = z > 5 && random() < .5 ? step / 4 : half
    patch(outer, side * (step - split) / 2, split, .094)
    patch(outer, -side * split / 2, step - split, .048)
  }
}

export function emitGround(box, cell, base, edge, rise, step, corners, seeds) {
  const { surface: random, accents, erosion } = seeds
  const { x, z, h, occlusion } = cell
  const relief = h - base
  const patch = .5 + .22 * Math.sin(x * 1.23 + z * .67) + .18 * Math.cos(z * 1.48 - x * .54)
  const material = cover(cell, relief, patch, edge)
  const shade = .955 + random() * .055
  const top = h * rise
  const turf = material[3] === grain.grass || material === moss
  // Rock columns stay merged. A full soil tier beneath each turf surface
  // gives the shader room for an irregular grass/earth boundary on the sides.
  // Extend down to the lowest possible cut in a neighbouring lip. This
  // avoids daylight below a taller column without adding a buried cube.
  const close = z > -4 && x < 0 && x > -11
  const overlap = base > 0 && z > -4 - step && x < step && x > -11 - step ? .094 : 0
  const depth = relief * rise + overlap
  const cap = material === granite || relief === 1 ? depth : rise
  const rock = depth - cap
  if (rock > 0) box(x, top - depth, z, step, rock, step, granite, 6, shade, corners)
  const free = !occlusion && !cell.shrub
  const occupied = free && z > -10 && dressCell(box, cell, top, material, accents, patch)
  const rockShore = base === 0 && !turf && !cell.sediment
  const ledge = z > 5 && relief >= 2 && (turf || material === soil)
  if (free && !occupied && close && edge && (rockShore || ledge) && erosion() < (rockShore ? .6 : .18)) {
    splitLip(box, cell, edge, step, top - cap, cap, material, turf, shade, corners, erosion)
  } else {
    box(x, top - cap, z, step, cap, step, material, turf ? 7 : 6, shade, corners)
  }
}

// Outcrops start at sea level and use the same reflection pass as the coast.
export const reefs = [
  [-8.94, 3.19, 1.16, .18], [-2.52, 2.05, .88, .14], [-4.96, 8.29, .96, .13],
  [-4.58, 8.07, .47, .12], [-4.12, 8.31, .27, .069],
  [-2.29, 2.72, .36, .087], [6.87, -1.73, .47, .13],
  [7.27, -1.66, .27, .07], [9.79, -.65, .58, .105], [10.26, -.53, .3, .057],
]

export function buildReefs(box) {
  for (const [x, z, width, height] of reefs) {
    if (width > .75) {
      outcrop(box, x, height, z, width, 1)
      continue
    }
    box(x, 0, z, width, height, width * .68, wetRock, 6)
    box(x - width * .08, height, z, width * .58, height * .32, width * .49, granite, 6, .82)
  }
}
