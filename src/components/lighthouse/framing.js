import { cameraBlend } from '../../heroViewport.js'

// Both the camera and the stills use the same 1600 × 900 reference frame.
// The drawing buffer also covers the drawer and overscroll. It must not set
// the zoom: those extra pixels change when the controls move below the bay.
export function frameBay(width, { viewportWidth, viewportHeight, clearance, safeTop, bleed }) {
  const aspect = width / viewportHeight
  const room = Math.min(1, Math.max(0, (aspect - 1) / 0.65))
  const desktopScale = (Math.max(540, viewportHeight) + 96) / 900
  const mobileScale = Math.min(width / 730, clearance / 750)

  // The camera follows the viewport, not the timed card transition.
  const blend = cameraBlend(viewportWidth, viewportHeight)
  const mix = (a, b) => a + (b - a) * blend
  const desktopX = width * (0.215 + 0.035 * room) - 400 * desktopScale
  const desktopY = Math.max(0, safeTop + 82 - 96 * desktopScale)
  return {
    scale: mix(desktopScale, mobileScale),
    left: mix(desktopX, width * 0.34 - 405 * mobileScale),
    top: bleed + mix(desktopY, safeTop + 96 + clearance * 0.44 - 404 * mobileScale),
    rightSweep: mix(0.28 + 0.18 * room, 0.28),
    leftSweep: mix(0.68 + 0.32 * room, 0.46),
    pitch: mix(1, 0.5),
  }
}

export function stillCrop(width, height, frame) {
  const { left, top, scale } = frame
  // The live scene can see beyond the painted edges. Cover extra width
  // without shifting the tower, and feather only the exposed edges.
  const tower = left + 400 * scale
  const zoom = Math.max(scale, tower / 400, (width - tower) / 1200)
  const imageHeight = 900 * zoom
  return {
    width: `${1600 * zoom}px`,
    height: `${imageHeight}px`,
    left: `${tower - 400 * zoom}px`,
    top: `${top}px`,
    '--fade-top': `${Math.min(top, imageHeight * 0.07)}px`,
    '--fade-bottom': `${Math.min(Math.max(0, height - top - imageHeight), imageHeight * 0.09)}px`,
  }
}
