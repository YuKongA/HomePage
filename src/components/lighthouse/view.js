import * as THREE from 'three/webgpu'

// Opening frame, in pixels. Yaw and downward tilt fit the eaves, gallery,
// plinth and landing together. All scenery uses the same horizontal grid.
const width = 1600, height = 900, focal = 910
export const origin = new THREE.Vector3(1.25, 3.115, 15.8)
const yaw = 0.063, tilt = 0.051
const orientation = new THREE.Euler(-tilt, yaw, 0, 'YXZ')
const orbitCenter = new THREE.Vector3(origin.x - 4, origin.y, origin.z - 12)
const up = new THREE.Vector3(0, 1, 0)

// Conservative envelope of both eyes over the complete pointer + idle orbit.
export const eyeBounds = {
  minX: origin.x - 2.3,
  maxX: origin.x + 2.3,
  maxY: origin.y + 0.4,
}

// Map an image point back onto a constant-z plane. This keeps the mountain
// silhouettes in the opening frame while allowing parallax during the orbit.
export function referenceRay(x, y, out = new THREE.Vector3()) {
  out.set(x - width / 2, height / 2 - y, -focal).applyEuler(orientation)
  return out.divideScalar(-out.z)
}

export function ridgePoint(x, y, depth, out) {
  return referenceRay(x, y, out).multiplyScalar(depth).add(origin)
}

export function createView() {
  const camera = new THREE.PerspectiveCamera(1, 1, 0.3, 320)
  const mirrored = camera.clone()
  mirrored.layers.set(1)
  let frame

  function resize(w, h, crop) {
    frame = crop
    const { left, top, scale } = frame
    const cx = left + width / 2 * scale
    const cy = top + height / 2 * scale
    camera.fov = mirrored.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / (2 * focal * scale)))
    camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h)
    mirrored.setViewOffset(w, h, w / 2 - cx, cy - h / 2, w, h)
  }

  function orbit(horizontal, vertical) {
    const angle = horizontal * (horizontal > 0 ? frame.rightSweep : frame.leftSweep)
    const pitch = vertical * frame.pitch
    camera.position.copy(origin).sub(orbitCenter).applyAxisAngle(up, angle).add(orbitCenter)
    camera.position.y += 12 * pitch
    camera.rotation.set(-tilt - pitch, yaw + angle, 0, 'YXZ')
    mirrored.position.copy(camera.position)
    mirrored.position.y *= -1
    mirrored.rotation.set(tilt + pitch, yaw + angle, 0, 'YXZ')
  }
  return { camera, mirrored, resize, orbit }
}
