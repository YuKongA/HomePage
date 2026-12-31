// Decodes Base91 + varint TrueType outlines with pre-resolved `gvar` wght (150..330..700) deltas.

export const SYMBOL_MIN_WEIGHT = 150
export const SYMBOL_REGULAR_WEIGHT = 330
export const SYMBOL_MAX_WEIGHT = 700
const SYMBOL_ASCENT = 1040

const ALPHABET =
  "!#%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}~"
const DIGITS = new Uint8Array(128)
for (let i = 0; i < ALPHABET.length; i++) DIGITS[ALPHABET.charCodeAt(i)] = i

const round1 = (v) => Math.round(v * 10) / 10

function decodeBase91(encoded) {
  const bytes = new Uint8Array(Math.ceil((encoded.length * 7) / 8))
  let offset = 0
  let buffer = 0
  let pendingBits = 0
  let i = 0
  for (; i + 1 < encoded.length; i += 2) {
    const pair = DIGITS[encoded.charCodeAt(i)] + 91 * DIGITS[encoded.charCodeAt(i + 1)]
    buffer |= pair << pendingBits
    pendingBits += (pair & 8191) > 88 ? 13 : 14
    while (pendingBits >= 8) {
      bytes[offset++] = buffer
      buffer >>>= 8
      pendingBits -= 8
    }
  }
  if (i < encoded.length) {
    bytes[offset] = buffer | (DIGITS[encoded.charCodeAt(i)] << pendingBits)
  }
  return bytes
}

export function decodeSymbolOutline(encoded) {
  const bytes = decodeBase91(encoded)
  let offset = 0

  const readUnsigned = () => {
    let value = 0
    let shift = 0
    while (true) {
      const byte = bytes[offset++]
      value |= (byte & 127) << shift
      if (byte < 128) return value
      shift += 7
    }
  }

  const readSigned = () => {
    const value = readUnsigned()
    return (value >>> 1) ^ -(value & 1)
  }

  const contourCount = readUnsigned()
  const pointCount = readUnsigned()
  const contourEnds = new Int32Array(contourCount)
  let lastPoint = -1
  for (let i = 0; i < contourCount; i++) {
    lastPoint += readUnsigned()
    contourEnds[i] = lastPoint
  }

  const bitEnd = offset + Math.ceil(pointCount / 8)
  const curveBits = bytes.slice(offset, bitEnd)
  offset = bitEnd

  // 6 shorts per point: [baseX, baseY, dxMin, dyMin, dxMax, dyMax]
  const coords = new Int16Array(pointCount * 6)
  let x = 0
  let y = 0
  for (let i = 0; i < coords.length; i += 6) {
    x += readSigned()
    y += readSigned()
    coords[i] = x
    coords[i + 1] = y
  }
  for (const deltaOffset of [2, 4]) {
    for (let i = deltaOffset; i < coords.length; i += 6) {
      coords[i] = readSigned()
      coords[i + 1] = readSigned()
    }
  }

  return { contourEnds, curveBits, coords }
}

export function buildSymbolPath(outline, weight) {
  const { contourEnds, curveBits, coords } = outline
  const clamped = Math.max(SYMBOL_MIN_WEIGHT, Math.min(SYMBOL_MAX_WEIGHT, weight))
  const lighter = clamped < SYMBOL_REGULAR_WEIGHT
  const deltaOffset = lighter ? 2 : 4
  const endpoint = lighter ? SYMBOL_MIN_WEIGHT : SYMBOL_MAX_WEIGHT
  const fraction = (clamped - SYMBOL_REGULAR_WEIGHT) / (endpoint - SYMBOL_REGULAR_WEIGHT)

  let path = ''
  let start = 0
  for (let c = 0; c < contourEnds.length; c++) {
    const end = contourEnds[c]
    if (end <= start) {
      start = end + 1
      continue
    }

    const startOn = (curveBits[start >>> 3] & (1 << (start & 7))) !== 0
    const endOn = (curveBits[end >>> 3] & (1 << (end & 7))) !== 0
    const first = startOn ? start + 1 : start
    const last = !startOn && endOn ? end - 1 : end

    let startX, startY
    if (startOn) {
      const b = start * 6
      startX = coords[b] + coords[b + deltaOffset] * fraction
      startY = SYMBOL_ASCENT - (coords[b + 1] + coords[b + deltaOffset + 1] * fraction)
    } else if (endOn) {
      const b = end * 6
      startX = coords[b] + coords[b + deltaOffset] * fraction
      startY = SYMBOL_ASCENT - (coords[b + 1] + coords[b + deltaOffset + 1] * fraction)
    } else {
      const bs = start * 6
      const be = end * 6
      startX = (coords[be] + coords[be + deltaOffset] * fraction + coords[bs] + coords[bs + deltaOffset] * fraction) * 0.5
      startY = SYMBOL_ASCENT - (coords[be + 1] + coords[be + deltaOffset + 1] * fraction + coords[bs + 1] + coords[bs + deltaOffset + 1] * fraction) * 0.5
    }

    const sx = round1(startX)
    const sy = round1(startY)
    path += `M${sx} ${sy}`

    let pending = false
    let ctrlX = 0
    let ctrlY = 0
    for (let i = first; i <= last; i++) {
      const b = i * 6
      const nextX = coords[b] + coords[b + deltaOffset] * fraction
      const nextY = SYMBOL_ASCENT - (coords[b + 1] + coords[b + deltaOffset + 1] * fraction)
      if ((curveBits[i >>> 3] & (1 << (i & 7))) !== 0) {
        if (pending) {
          path += `Q${round1(ctrlX)} ${round1(ctrlY)} ${round1(nextX)} ${round1(nextY)}`
          pending = false
        } else {
          path += `L${round1(nextX)} ${round1(nextY)}`
        }
      } else {
        if (pending) {
          path += `Q${round1(ctrlX)} ${round1(ctrlY)} ${round1((ctrlX + nextX) * 0.5)} ${round1((ctrlY + nextY) * 0.5)}`
        }
        ctrlX = nextX
        ctrlY = nextY
        pending = true
      }
    }
    if (pending) {
      path += `Q${round1(ctrlX)} ${round1(ctrlY)} ${sx} ${sy}`
    }
    path += 'Z'
    start = end + 1
  }
  return path
}
