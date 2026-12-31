const INSET = 4
const MIN_RADIUS = 12

// Project the card's z=0 plane around the control centre. Translation stays in
// screen space so changing perspective cannot pull the cursor off its path.
function project(matrix, out, dx, dy) {
  const w = matrix.m14 * dx + matrix.m24 * dy + matrix.m44
  const cx = (matrix.m11 * dx + matrix.m21 * dy + matrix.m41) / w
  const cy = (matrix.m12 * dx + matrix.m22 * dy + matrix.m42) / w
  out.m11 = (matrix.m11 - cx * matrix.m14) / w
  out.m12 = (matrix.m12 - cy * matrix.m14) / w
  out.m21 = (matrix.m21 - cx * matrix.m24) / w
  out.m22 = (matrix.m22 - cy * matrix.m24) / w
  out.m14 = matrix.m14 / w
  out.m24 = matrix.m24 / w
}

function measurePlane(control, card, plane) {
  const [ox, oy] = plane.style.transformOrigin.split(' ').map(parseFloat)
  const width = control.offsetWidth
  const height = control.offsetHeight
  let dx = width / 2 - ox, dy = height / 2 - oy
  for (let node = control; node !== card; node = node.offsetParent) {
    dx += node.offsetLeft + node.offsetParent.clientLeft
    dy += node.offsetTop + node.offsetParent.clientTop
  }
  plane.width = width
  plane.height = height
  plane.dx = dx
  plane.dy = dy
  plane.transform = null
}

// Layout changes invalidate the local measurements. While a card tilts, only
// the live matrix and screen position need updating; reuse the same output.
export function measureTarget(control, card) {
  const style = getComputedStyle(control)
  const plane = card && { style: getComputedStyle(card), source: new DOMMatrix(), projection: new DOMMatrix() }
  const box = { x: 0, y: 0, width: 0, height: 0, radius: 0, projection: null }
  let radius
  return (rect, dirty) => {
    if (dirty) radius = Math.max(MIN_RADIUS, parseFloat(style.borderTopLeftRadius) + INSET)
    let { width, height } = rect
    let left = -width / 2, top = -height / 2
    const transform = plane && plane.style.transform
    if (plane && transform !== 'none') {
      if (dirty || !box.projection) measurePlane(control, card, plane)
      const { dx, dy, source, projection } = plane
      width = plane.width
      height = plane.height
      if (transform !== plane.transform) {
        plane.transform = transform
        project(source.setMatrixValue(transform), projection, dx, dy)
        // Recover the projected centre from the axis-aligned bounding rect.
        plane.left = plane.top = Infinity
        for (let i = 0; i < 4; i++) {
          const x = (i & 1 ? width : -width) / 2
          const y = (i & 2 ? height : -height) / 2
          const w = projection.m14 * x + projection.m24 * y + 1
          plane.left = Math.min(plane.left, (projection.m11 * x + projection.m21 * y) / w)
          plane.top = Math.min(plane.top, (projection.m12 * x + projection.m22 * y) / w)
        }
      }
      left = plane.left
      top = plane.top
      box.projection = projection
    } else box.projection = null
    box.x = rect.left - left
    box.y = rect.top - top
    box.width = width + 2 * INSET
    box.height = height + 2 * INSET
    box.radius = Math.min(box.width / 2, box.height / 2, radius)
    return box
  }
}

const coefficients = ['m11', 'm12', 'm14', 'm21', 'm22', 'm24']

export function captureRing(el) {
  const rect = el.getBoundingClientRect()
  const style = getComputedStyle(el)
  return {
    start: performance.now(), x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
    width: parseFloat(style.width), height: parseFloat(style.height), radius: parseFloat(style.borderTopLeftRadius),
    projection: style.transform === 'none' ? null : new DOMMatrix(style.transform),
  }
}

export function mixPlane(from, to, remaining, out) {
  for (const key of coefficients) {
    const identity = key === 'm11' || key === 'm22' ? 1 : 0
    const end = to?.[key] ?? identity
    out[key] = end + ((from?.[key] ?? identity) - end) * remaining
  }
  return out
}
