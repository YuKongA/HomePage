const INSET = 4
const MIN_RADIUS = 12

export function measureTarget(control) {
  const style = getComputedStyle(control)
  const box = { x: 0, y: 0, width: 0, height: 0, radius: 0 }
  let radius
  return (rect, dirty) => {
    if (dirty) radius = Math.max(MIN_RADIUS, parseFloat(style.borderTopLeftRadius) + INSET)
    box.x = rect.left + rect.width / 2
    box.y = rect.top + rect.height / 2
    box.width = rect.width + 2 * INSET
    box.height = rect.height + 2 * INSET
    box.radius = Math.min(box.width / 2, box.height / 2, radius)
    return box
  }
}

export function captureRing(el) {
  const rect = el.getBoundingClientRect()
  const style = getComputedStyle(el)
  return {
    start: performance.now(), x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
    width: parseFloat(style.width), height: parseFloat(style.height), radius: parseFloat(style.borderTopLeftRadius),
  }
}
