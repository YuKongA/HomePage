import * as THREE from 'three/webgpu'

// Layer indices double as per-instance ids. Metal and glass use the plain sentinel.
export const grain = {
  timber: 0, step: 1, soil: 2, grass: 3, moss: 4, granite: 5, wet: 6,
  bark: 7, birch: 8, rings: 9, needles: 10, leaves: 11,
  plaster: 12, slate: 13, tile: 14, grit: 15,
}
export const grainLayers = Object.keys(grain).length
export const plain = 255
const size = 32

export function createSurfaceAtlas(random) {
  const data = new Uint8Array(size * size * grainLayers).fill(128)
  const pick = n => Math.floor(random() * n)
  for (let layer = 0; layer < grainLayers; layer++) {
    const start = layer * size * size
    // Signed luminance only. Bake contrast here instead of branching per pixel.
    function dot(x, y, tone) {
      const index = (y & (size - 1)) * size + (x & (size - 1))
      data[start + index] = 128 + Math.round(tone)
    }
    // A short step in each patch breaks up the outline without isolated specks.
    function patches(count, width, height, strength) {
      for (let i = 0; i < count; i++) {
        const x = pick(size), y = pick(size)
        const w = width + pick(3), h = height + pick(2)
        const tone = strength * (.55 + .45 * random()) * (i % 2 ? 1 : -1)
        for (let row = 0; row < h; row++) {
          const shift = row * 2 < h ? 0 : 1
          for (let col = 0; col < w; col++) dot(x + col + shift, y + row, tone)
        }
      }
    }
    switch (layer) {
      case grain.timber:
        patches(20, 6, 1, 36 * .5)
        break
      case grain.step:
        patches(19, 2, 1, 31 * .3)
        break
      case grain.soil:
        patches(28, 3, 2, 63 * .45)
        break
      case grain.grit:
        patches(16, 4, 1, 26)
        for (let i = 0; i < 68; i++) {
          const x = pick(size), y = pick(size)
          dot(x, y, -54)
          dot(x + 1, y + 1, 39)
        }
        break
      case grain.grass:
      case grain.moss:
        patches(15, 4, 2, layer === grain.grass ? 31 : 38)
        break
      case grain.granite:
      case grain.wet:
        patches(24, 3, 2, 52 * (layer === grain.granite ? .45 : .35))
        break
      case grain.bark:
      case grain.birch: {
        const birch = layer === grain.birch
        patches(24, 1, 5, (birch ? 23 : 60) * .65)
        for (let i = 0; i < 6; i++) {
          const x = pick(size), y = pick(size)
          for (let j = 0; j < (birch ? 4 : 2); j++) dot(x + j, y, -81 * .65)
        }
        break
      }
      case grain.rings:
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const r = Math.max(Math.abs(x - 16), Math.abs(y - 15))
            dot(x, y, (r > 13 || r % 5 === 2 ? -57 : 17) * .6)
          }
        }
        break
      case grain.plaster:
      case grain.slate:
      case grain.tile: {
        // Broken joints on painted brick, deeper reveals on the plinth and eaves.
        const painted = layer === grain.plaster
        const tile = layer === grain.tile
        const width = tile ? 4 : 8
        const height = layer === grain.slate ? 8 : 4
        for (let y = 0; y < size; y += height) {
          const offset = (y / height) % 2 * width / 2
          for (let x = offset; x < size; x += width) {
            const tone = (pick(5) - 2) * (painted ? 13 : 21)
            const joint = painted ? pick(width - 1) : width
            for (let row = 0; row < height; row++) {
              for (let col = 0; col < width; col++) {
                const seam = (row === 0 && col < joint) || (col === 0 && (!painted || row === 1))
                dot(x + col, y + row, seam ? (painted ? -53 : -96) : tone)
              }
            }
            const lip = pick(width - 2) + 1
            dot(x + lip, y + 1, tone + 36)
            dot(x + lip + 1, y + 1, tone + 36)
          }
        }
        break
      }
      case grain.needles:
      case grain.leaves: {
        // A shoulder and a shadow belong to the same spray. Keep a broad
        // midtone between sprays instead of scattering isolated highlights.
        const conifer = layer === grain.needles
        patches(12, 4, 2, 20)
        for (let i = 0; i < 30; i++) {
          const x = pick(size), y = pick(size)
          const width = 4 + pick(3)
          const sign = i % 2 ? 1 : -1
          const tone = (i % 3 ? -48 : 35) * (.75 + .25 * random())
          for (let j = 0; j < width; j++) {
            const u = x + sign * j
            const v = conifer ? y - Math.floor(j / 2) : y
            dot(u, v, tone)
            if (j > 0 && j < width - 1) {
              dot(u, v + 1, tone * .6)
              if (!conifer) dot(u, v - 1, tone * .75)
            }
            if (j < 3) dot(u, v + 2, tone < 0 ? 15 : 9)
          }
        }
        break
      }
    }
  }
  const atlas = new THREE.DataArrayTexture(data, size, size, grainLayers)
  atlas.format = THREE.RedFormat
  atlas.wrapS = atlas.wrapT = THREE.RepeatWrapping
  atlas.magFilter = THREE.NearestFilter
  atlas.minFilter = THREE.LinearMipmapLinearFilter
  atlas.generateMipmaps = true
  atlas.needsUpdate = true
  return atlas
}
