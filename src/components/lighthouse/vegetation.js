import { grain } from './surfaceAtlas.js'

// Keep even the lightest birches cooler and darker than the plaster on the tower.
const bark = [0x493740, 0x624549, 0x795950, grain.bark]
const pineBark = [0x503c43, 0x694b4b, 0x7a6057, grain.bark]
const paleBark = [0x938582, 0xb2a49a, 0xbdb3a1, grain.birch]
const needles = {
  spruce: [0x1b3a48, 0x234955, 0x385c64, grain.needles],
  fir: [0x1d374b, 0x244258, 0x345269, grain.needles],
  pine: [0x25434d, 0x30505a, 0x426369, grain.needles],
  birch: [0x395355, 0x48625d, 0x638073, grain.leaves],
  windswept: [0x22414b, 0x2c5057, 0x406269, grain.needles],
  sapling: [0x25434f, 0x30525b, 0x466b68, grain.needles],
}

export function speciesAt(height, shore, slope, roll) {
  if (height < 1.46) return 'sapling'
  if (shore && roll < .47) return 'windswept'
  if (!shore && slope <= 1 && roll < .12) return 'birch'
  if (roll < .27) return 'pine'
  return roll < .57 ? 'fir' : 'spruce'
}

export function plantTree(box, random, species, x, ground, z, height, trunk, tint, girth) {
  // Stable bands, not camera-dependent mesh swaps. The orbit never brings
  // the trees behind the inlet close enough to need twigs or root flares.
  const lod = z > 5 ? 0 : z > -10 ? 1 : z > -32 ? 2 : 3
  const broad = species === 'birch'
  const windy = species === 'windswept'
  const open = windy || broad || species === 'pine'
  const young = species === 'sapling'
  const width = height * girth * (species === 'fir' ? .44 : young ? .49 : .59)
  const wood = broad ? paleBark : open ? pineBark : bark
  const leaves = needles[species]
  const crownBase = height * (open ? .4 : young ? .19 : lod === 0 ? .145 : .18)
  const bend = windy ? -width * .25 : 0
  const stem = open ? height * .9 : lod >= 2 ? crownBase + .05 : height * .84
  const knot = height * .29
  box(x, ground - .06, z, trunk, (windy ? knot : stem) + .06, trunk, wood, 4)
  if (windy) {
    box(x + bend / 2, ground + knot, z, trunk - bend, trunk, trunk, wood)
    box(x + bend, ground + knot + trunk, z, trunk, stem - knot - trunk, trunk, wood)
  }
  if (lod < 2 && broad) {
    for (let i = 1; i <= 3; i++) {
      box(x + trunk * .14 * (i % 2 ? 1 : -1), ground + height * .095 * i,
        z + trunk * .5, trunk * .58, trunk * .18, .012, bark)
    }
  }
  if (lod === 0 && !young) {
    // Separate low, offset roots, not a collar around the entire trunk.
    // Sink the feet into the soil and match the shaded base of the stem.
    box(x + trunk * .72, ground - .02, z - trunk * .17,
      trunk * .46, trunk * .28 + .02, trunk * .36, bark, 0, .67)
    box(x - trunk * .22, ground - .02, z + trunk * .64,
      trunk * .31, trunk * .17 + .02, trunk * .31, bark, 0, .7)
  }

  // Offset clumps on short lateral branches distinguish high, open pine
  // crowns from the continuous conical silhouettes of the evergreen stands.
  if (open) {
    const count = lod === 3 ? 2 : broad ? 3 : 4
    const spacing = (height - crownBase) / count
    const side = random() < .5 ? 1 : -1
    for (let i = 0; i < count; i++) {
      const last = i === count - 1
      const sign = i % 2 ? side : -side
      const offset = width * (last ? 0 : (windy ? -.17 + sign * .1 : sign * .19))
      const y = ground + crownBase + i * spacing
      const w = width * (last ? .54 : broad ? .68 : .74) * (.9 + random() * .18)
      if (lod < 2 && !last) {
        box(x + bend + offset / 2, y - trunk * .29, z, Math.abs(offset) + trunk * .65,
          trunk * .39, trunk * .55, wood)
      }
      const cx = x + bend + offset
      const thick = last ? spacing : spacing * (broad ? 1.32 : .91)
      const shade = tint * (.95 + i * .032)
      if (lod >= 2) {
        box(cx, y, z, w, thick, w * .78, leaves, 5, shade)
      } else {
        box(cx, y, z, w, thick * .66, w * .74, leaves, 5, shade)
        box(cx - sign * w * .06, y + thick * .66, z, w * .69, thick * .34, w * .57, leaves, 5, shade * 1.025)
      }
    }
    return
  }

  const layers = lod === 3 ? 3 : young ? 4 : lod === 2 ? 5 : species === 'fir' ? 7 : 6
  const spacing = (height - crownBase) / layers
  const lean = (random() - .5) * width * .19
  let top = ground + crownBase
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1)
    const w = width * (1 - .81 * t) * (.89 + random() * .16)
    const cx = x + lean * t + (random() - .5) * w * .13
    // Share each boundary so uneven branches never leave a gap at the trunk.
    const y = top
    top = ground + crownBase + spacing * (i + 1 + (i === layers - 1 ? 0 : (random() - .5) * .3))
    const tier = top - y
    const shade = tint * (.93 + t * .12)
    if (lod >= 2 || i >= layers - 2) {
      box(cx, y, z, w, tier, w, leaves, 5, shade)
      continue
    }
    const drop = tier * ((lod === 0 && i === 0 ? .15 : .08) + random() * .1)
    const skirt = tier * ((species === 'fir' ? .66 : .54) + random() * .17)
    const cut = w * (.19 + random() * .06)
    const core = w * (young ? .48 : .42)
    box(cx, y, z, w, skirt, w - cut * 2, leaves, 5, shade)
    box(cx, y + skirt, z, core, tier - skirt, core, leaves, 5, shade * .92)
    for (const side of [-1, 1]) {
      const edge = z + side * (w - cut) / 2
      const shift = (random() - .5) * .24 * w
      // Reserve a real notch for a few low, camera-facing spruce boughs.
      if (side > 0 && species === 'spruce' && (i === 0 || (lod === 0 && i === 2))) {
        for (const sign of [-1, 1]) {
          const length = cut * (1 + sign * .13)
          box(cx + shift + sign * w * .19, y - drop, edge + side * (length - cut) / 2,
            w * .31, skirt, length, leaves, 5, shade)
        }
      } else {
        box(cx + shift, y - drop, edge, w * .65, skirt, cut, leaves, 5, shade)
      }
    }
  }
}
