// CSS viewport units and media queries include the native scrollbar. The
// canvas can be narrower, but the layout and camera bands must start together.
const splitWidth = 800
const splitRatio = 4 / 5
const widthBand = 220
const ratioBand = 0.14

export const stackedQuery = `(max-width: ${splitWidth - 1}px), (max-aspect-ratio: ${splitRatio})`
export const viewportStyle = {
  '--split-width': `${splitWidth}px`,
  '--split-ratio': splitRatio,
}

export function cameraBlend(width, height) {
  const t = Math.min(1, Math.max(0, (splitWidth - width) / widthBand, (splitRatio - width / height) / ratioBand))
  return t * t * (3 - 2 * t)
}
