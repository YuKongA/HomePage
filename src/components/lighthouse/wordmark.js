import * as THREE from 'three/webgpu'
import {
  Fn, abs, attribute, cameraPosition, dot, float, max, mix, modelWorldMatrix, normalize,
  positionLocal, select, sin, smoothstep, varying, vec3, vec4,
} from 'three/tsl'

// YuKongA rasterized at the native grid of Ark Pixel 10px Prop Latin.
// Copyright 2021 TakWolf, SIL OFL 1.1 (public/fonts/Ark-Pixel-LICENSE.txt).
const rows = [
  '#...#......#...#..................#..',
  '#...#......#..#...................#..',
  '.#.#..#..#.#.#....##..###...###..#.#.',
  '.#.#..#..#.##....#..#.#..#.#..#..#.#.',
  '..#...#..#.#.#...#..#.#..#.#..#..###.',
  '..#...#..#.#..#..#..#.#..#.#..#.#...#',
  '..#....###.#...#..##..#..#..###.#...#',
  '..............................#......',
  '............................##.......',
]

// One mesh for both cameras. Only silhouette edges have returns, so no
// internal walls show through the lettering when the view moves.
function lettering() {
  const positions = [], normals = [], indices = []
  // Alternate a 3/4-cell core and a 1/4-cell shared strip. Filling the strips
  // on both sides gives a 1.25-cell stroke, including at diagonal joins.
  const width = rows[0].length + .75
  const height = rows.length + .75
  const edge = i => Math.floor(i / 2) + (i % 2) * .25
  const filled = (x, y) => {
    const col = Math.floor(x / 2), row = Math.floor(y / 2)
    const ink = line => line?.[col] === '#' || (x % 2 === 0 && line?.[col - 1] === '#')
    return ink(rows[row]) || (y % 2 === 0 && ink(rows[row - 1]))
  }
  function quad(a, b, c, d, nx, ny, nz) {
    const i = positions.length / 3
    for (const [x, y, z] of [a, b, c, d]) {
      positions.push((x + z * .5) / width - .5, .5 - (y + z * .5) / height, -z * .55 / width)
      normals.push(nx, ny, nz)
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  const back = ([u, v]) => [u, v, 1]
  for (let y = 0; y <= rows.length * 2; y++) {
    for (let x = 0; x <= rows[0].length * 2; x++) {
      if (!filled(x, y)) continue
      const left = edge(x), right = edge(x + 1), top = edge(y), bottom = edge(y + 1)
      const a = [left, top, 0], b = [left, bottom, 0], c = [right, bottom, 0], d = [right, top, 0]
      quad(a, b, c, d, 0, 0, 1)
      if (!filled(x - 1, y)) quad(b, a, back(a), back(b), -1, 0, 0)
      if (!filled(x + 1, y)) quad(d, c, back(c), back(d), 1, 0, 0)
      if (!filled(x, y - 1)) quad(a, d, back(d), back(a), 0, 1, 0)
      if (!filled(x, y + 1)) quad(c, b, back(b), back(c), 0, -1, 0)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('face', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setIndex(indices)
  return geometry
}

function titleMaterial({ time, mist, keyColor, night, day, dawn, light, bearing, lantern, sun }) {
  const material = new THREE.NodeMaterial()
  const world = varying(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz, 'vTitleWorld')
  const normal = attribute('face', 'vec3')
  const incidence = max(dot(normal, sun), 0)
  const height = positionLocal.y.add(.5)
  const edge = mix(mix(vec3(.25, .28, .44), vec3(.29, .46, .60), day), vec3(.14, .21, .35), night)
    .add(dawn.mul(vec3(-.02, .08, .08)))
    .add(keyColor.mul(incidence.mul(.22).add(normal.y.mul(.065))))
  const ivory = mix(mix(vec3(1, .93, .77), vec3(1, 1, .99), day), vec3(.86, .92, 1), night)
    .add(dawn.mul(vec3(0, .035, .10)))
  const face = mix(ivory, keyColor, float(.18).sub(height.mul(.05)))
    .add(vec3(.025, .025, .03).mul(height.sub(.5)))
  const paint = varying(select(normal.z.greaterThan(.5), face, edge))
  const elevation = varying(height)
  material.fragmentNode = Fn(() => {
    const drift = world.x.mul(.86).sub(time.mul(.38))
    const bank = sin(drift).mul(.07).add(sin(drift.mul(2.7).add(time.mul(.3))).mul(.035))
    const fog = float(1).sub(smoothstep(.08, .64, elevation.add(bank)))
    const base = mix(paint, mist, fog.mul(.21))
    const toward = normalize(world.sub(lantern))
    const sweep = smoothstep(.94, .998, dot(toward.xz, bearing))
      .mul(light).mul(float(1).sub(day.mul(.88)))
    const rim = float(1).sub(smoothstep(.05, .28, abs(toward.y)))
    const beam = sweep.mul(rim)
    const glint = mix(vec3(1, .92, .72), vec3(1, .84, .56), night)
    const lit = mix(base, glint, beam.mul(.55)).add(vec3(.09, .055, .015).mul(beam))
    const reflected = mix(mist, lit, .42).mul(float(.86).sub(night.mul(.24)))
    return vec4(select(cameraPosition.y.lessThan(0), reflected, lit), 1)
  })()
  return material
}

export function createWordmark(heading, uniforms) {
  const { style } = heading.parentElement
  const mesh = new THREE.Mesh(lettering(), titleMaterial(uniforms))
  mesh.layers.enable(1)

  const anchor = new THREE.Vector3()
  const opening = new THREE.Vector3()
  const eye = new THREE.Vector3()
  const inverse = new THREE.Quaternion()
  const relative = new THREE.Matrix4()
  let units, pixel, slopeX, slopeY, travelX, travelY

  function fit(camera, x, y, width, height) {
    const { fullWidth, fullHeight } = camera.view
    const p = camera.projectionMatrix.elements
    slopeX = ((x + width / 2) * 2 / fullWidth - 1 + p[8]) / p[0]
    slopeY = (1 - (y + height / 2) * 2 / fullHeight + p[9]) / p[5]
    pixel = 2 / (fullHeight * p[5])
    // Between the distant ridges and the coastal pines. On phones the heading
    // sits below the horizon: move it forward to keep its baseline above water.
    const depth = Math.min(23, camera.position.y / Math.max(.01, .052 - slopeY + (height / 2 + 22) * pixel))
    units = pixel * depth
    opening.set(slopeX * depth, slopeY * depth, -depth)
    anchor.copy(opening).applyQuaternion(camera.quaternion).add(camera.position)
    mesh.quaternion.copy(camera.quaternion)
    mesh.scale.set(width * units, height * units, width * units)
    style.transformOrigin = `${width / 2}px ${height / 2}px`
    travelX = Math.min(32, fullWidth * .022)
    travelY = Math.min(12, height * .14)
  }

  function place(camera, still) {
    if (still) {
      mesh.position.copy(anchor)
      style.removeProperty('--hero-projection')
      return
    }

    // Keep the opening orientation in world space, but bound the anchor's
    // screen-space drift near the edges without snapping it to whole pixels.
    inverse.copy(camera.quaternion).invert()
    eye.copy(anchor).sub(camera.position).applyQuaternion(inverse)
    eye.multiplyScalar(opening.z / eye.z)
    const dx = travelX * Math.tanh((eye.x - opening.x) / (units * travelX * 2))
    const dy = travelY * Math.tanh((opening.y - eye.y) / (units * travelY * 2))
    mesh.position.set(opening.x + dx * units, opening.y - dy * units, opening.z)
      .applyQuaternion(camera.quaternion).add(camera.position)

    // Project the same front plane for the DOM. Its X/Y axes are camera
    // right/down; the fourth row applies perspective around the lens center.
    const r = relative.makeRotationFromQuaternion(inverse.multiply(mesh.quaternion)).elements
    style.setProperty('--hero-projection', `matrix3d(${r[0] + slopeX * r[2]},${-r[1] - slopeY * r[2]},0,${-pixel * r[2]},${-r[4] - slopeX * r[6]},${r[5] + slopeY * r[6]},0,${pixel * r[6]},0,0,1,0,${dx},${dy},0,1)`)
  }

  function dispose() {
    style.removeProperty('--hero-projection')
    style.removeProperty('transform-origin')
  }
  return { mesh, fit, place, dispose }
}
