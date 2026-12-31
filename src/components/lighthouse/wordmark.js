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
  const width = rows[0].length + .5
  const height = rows.length + .5
  function quad(a, b, c, d, nx, ny, nz) {
    const i = positions.length / 3
    for (const [x, y, z] of [a, b, c, d]) {
      positions.push((x + z * .5) / width - .5, .5 - (y + z * .5) / height, -z * .55 / width)
      normals.push(nx, ny, nz)
    }
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  for (const [y, row] of rows.entries()) {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== '#') continue
      const a = [x, y, 0], b = [x, y + 1, 0], c = [x + 1, y + 1, 0], d = [x + 1, y, 0]
      const back = ([u, v]) => [u, v, 1]
      quad(a, b, c, d, 0, 0, 1)
      if (row[x - 1] !== '#') quad(b, a, back(a), back(b), -1, 0, 0)
      if (row[x + 1] !== '#') quad(d, c, back(c), back(d), 1, 0, 0)
      if (rows[y - 1]?.[x] !== '#') quad(a, d, back(d), back(a), 0, 1, 0)
      if (rows[y + 1]?.[x] !== '#') quad(c, b, back(b), back(c), 0, -1, 0)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('face', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setIndex(indices)
  return geometry
}

function titleMaterial({ time, mist, keyColor, night, day, light, bearing, lantern, sun }) {
  const material = new THREE.NodeMaterial()
  const world = varying(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz, 'vTitleWorld')
  const normal = attribute('face', 'vec3')
  const incidence = max(dot(normal, sun), 0)
  const edge = mix(vec3(.24, .32, .46), vec3(.29, .46, .60), day)
    .add(keyColor.mul(incidence.mul(.22).add(normal.y.mul(.065))))
  const ivory = mix(vec3(1, .94, .79), vec3(1, 1, .99), day)
  const paint = varying(select(normal.z.greaterThan(.5), mix(ivory, keyColor, .16), edge))
  const elevation = varying(positionLocal.y.add(.5))
  material.fragmentNode = Fn(() => {
    const drift = world.x.mul(.86).sub(time.mul(.38))
    const bank = sin(drift).mul(.07).add(sin(drift.mul(2.7).add(time.mul(.3))).mul(.035))
    const fog = float(1).sub(smoothstep(.08, .64, elevation.add(bank)))
    const base = mix(paint, mist, fog.mul(.21))
    const toward = normalize(world.sub(lantern))
    const sweep = smoothstep(.94, .998, dot(toward.xz, bearing))
      .mul(light).mul(float(1).sub(day.mul(.88)))
    const rim = float(1).sub(smoothstep(.05, .28, abs(toward.y)))
    const lit = base.add(vec3(.24, .14, .045).mul(sweep).mul(rim))
    const reflected = mix(mist, lit, .42).mul(float(.86).sub(night.mul(.24)))
    return vec4(select(cameraPosition.y.lessThan(0), reflected, lit), 1)
  })()
  return material
}

export function createWordmark(heading, uniforms) {
  const intro = heading.parentElement
  const mesh = new THREE.Mesh(lettering(), titleMaterial(uniforms))
  mesh.layers.enable(1)

  const anchor = new THREE.Vector3()
  const opening = new THREE.Vector3()
  const eye = new THREE.Vector3()
  const inverse = new THREE.Quaternion()
  let units, travelX, travelY
  let dx = 0, dy = 0

  function fit(camera, x, y, width, height) {
    const { fullWidth, fullHeight } = camera.view
    const p = camera.projectionMatrix.elements
    const cx = ((x - dx + width / 2) * 2 / fullWidth - 1 + p[8]) / p[0]
    const cy = (1 - (y - dy + height / 2) * 2 / fullHeight + p[9]) / p[5]
    const pixel = 2 / (fullHeight * p[5])
    // Between the distant ridges and the coastal pines. On phones the heading
    // sits below the horizon: move it forward to keep its baseline above water.
    const depth = Math.min(23, camera.position.y / Math.max(.01, .052 - cy + (height / 2 + 22) * pixel))
    units = pixel * depth
    opening.set(cx * depth, cy * depth, -depth)
    anchor.copy(opening).applyQuaternion(camera.quaternion).add(camera.position)
    mesh.scale.set(width * units, height * units, width * units)
    travelX = Math.min(32, fullWidth * .022)
    travelY = Math.min(12, height * .14)
  }

  function place(camera) {
    // Project the world anchor once for both the mesh and its HTML links. Limit
    // travel near the screen edges without pinning the title to the viewport.
    eye.copy(anchor).sub(camera.position).applyQuaternion(inverse.copy(camera.quaternion).invert())
    eye.multiplyScalar(opening.z / eye.z)
    const x = Math.round(travelX * Math.tanh((eye.x - opening.x) / (units * travelX * 2)))
    const y = Math.round(travelY * Math.tanh((opening.y - eye.y) / (units * travelY * 2)))
    if (x !== dx || y !== dy) {
      dx = x
      dy = y
      intro.style.translate = `${x}px ${y}px`
    }
    mesh.position.set(opening.x + dx * units, opening.y - dy * units, opening.z)
      .applyQuaternion(camera.quaternion).add(camera.position)
    mesh.quaternion.copy(camera.quaternion)
  }

  function dispose() {
    intro.style.removeProperty('translate')
  }
  return { mesh, fit, place, dispose }
}
