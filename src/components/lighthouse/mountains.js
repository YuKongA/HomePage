import * as THREE from 'three'
import { eyeBounds, ridgePoint } from './view.js'

// Crest control points in the calibrated 1600 × 900 view. The lower, nearer
// ridges split around the inlet. Only the high range crosses the whole valley.
const ranges = [
  {
    depth: 112, thickness: 27, step: 9,
    crest: [
      [-1300, 185], [-80, 262], [52, 275], [102, 217], [170, 265], [265, 232],
      [400, 314], [465, 301], [535, 338], [583, 329], [639, 355], [685, 360],
      [729, 368], [782, 355], [846, 323], [890, 326], [981, 277], [1040, 283],
      [1124, 215], [1193, 240], [1240, 216], [1290, 207], [1353, 138],
      [1388, 106], [1409, 109], [1425, 127], [1442, 118], [1485, 166],
      [1520, 159], [1580, 233], [1645, 261], [1760, 150], [2020, 254], [2900, 160],
    ],
  },
  {
    depth: 89, thickness: 21, step: 8,
    crest: [
      [-1300, 237], [-100, 200], [50, 282], [112, 233], [176, 245], [230, 300],
      [380, 330], [454, 359], [535, 383], [590, 377], [650, 392], [724, 399],
      [817, 381], [924, 328], [965, 337], [1094, 267], [1170, 298], [1242, 246],
      [1310, 204], [1353, 241], [1420, 269], [1510, 197], [1558, 217], [1608, 256],
      [1750, 265], [1850, 187], [2900, 255],
    ],
  },
  {
    depth: 71, thickness: 17, step: 7,
    crest: [
      [-1300, 312], [-60, 239], [23, 255], [131, 339], [210, 274], [340, 331],
      [468, 369], [536, 393], [598, 400], [685, 428], [790, 425], [892, 345],
      [962, 309], [1060, 354], [1098, 318], [1180, 269], [1310, 313], [1390, 280],
      [1456, 321], [1502, 305], [1630, 189], [1800, 308], [2900, 224],
    ],
  },
  {
    depth: 56, thickness: 14, step: 7,
    crest: [
      [-1300, 330], [-20, 293], [106, 351], [187, 326], [305, 361], [408, 382],
      [520, 402], [614, 438], [835, 448], [890, 414], [977, 374], [1054, 385],
      [1161, 346], [1210, 318], [1288, 362], [1358, 354], [1480, 321], [1620, 345],
      [1810, 299], [2900, 350],
    ],
  },
]

// Coherent, repeatable variation at the scale of shoulders, spurs and rocks.
function noise(x) {
  const i = Math.floor(x), t = x - i
  const a = Math.imul(i ^ (i >>> 8), 1597334677)
  const b = Math.imul((i + 1) ^ ((i + 1) >>> 8), 1597334677)
  return (a + (b - a) * t * t * (3 - 2 * t)) / 2147483648
}

function buildRange({ depth, thickness, step, crest }, band, quad, silhouette) {
  const rows = 14
  const dz = thickness / rows
  const point = new THREE.Vector3()
  const start = -1300, columns = Math.ceil((2900 - start) / step)
  const x = new Float32Array(columns + 1)
  const heights = new Float32Array(columns * rows)
  const terrace = depth * .007
  let segment = 1
  for (let col = 0; col <= columns; col++) {
    const px = start + step * col
    x[col] = ridgePoint(px, 404, depth, point).x
    if (col === columns) break
    while (px > crest[segment][0]) segment++
    const [x0, y0] = crest[segment - 1], [x1, y1] = crest[segment]
    const u = px + band * 1761
    const rocky = 6 * noise(u / 23) + 4 * noise(u / 9)
    const y = y0 + (y1 - y0) * (px - x0) / (x1 - x0) + rocky
    const elevation = ridgePoint(px, y, depth, point).y
    const summit = 4 + 1.4 * noise(u / 105) + .64 * noise(u / 39)
    for (let row = 0; row < rows; row++) {
      const offset = row - summit
      const flank = Math.abs(offset) / (offset < 0 ? summit + 1 : rows - summit)
      const fold = noise((u + offset * 5) / 51) + .38 * noise((u - offset * 3) / 16)
      const slope = 1 - flank * (1.14 + .44 * fold)
      heights[row * columns + col] = Math.max(0, elevation) * Math.max(0, slope)
    }
  }

  const backEdge = point.z - 4 * dz
  const height = (i, j) => i < 0 || i >= columns || j < 0 || j >= rows ? 0 : heights[j * columns + i]
  const snap = h => Math.round(h / terrace) * terrace
  // Project each crest onto its range's summit plane. Sharing the plane
  // keeps adjacent columns watertight from both ends of the orbit.
  for (let i = 0; i < columns; i++) {
    let peak = 0
    for (let j = 1; j < rows; j++) if (height(i, j) > height(i, peak)) peak = j
    const top = snap(height(i, peak))
    if (top) silhouette(x[i], 0, backEdge + 5 * dz, x[i + 1] - x[i], top, 0, 0, 0, 0, band)
  }
  for (let j = 0; j < rows; j++) {
    const z = backEdge + j * dz
    for (let i = 0; i < columns; i++) {
      const h = height(i, j), top = snap(h)
      if (!top) continue
      const left = height(i - 1, j), right = height(i + 1, j)
      const back = height(i, j - 1), near = height(i, j + 1)
      const width = x[i + 1] - x[i]
      // Use the continuous slope for lighting, the snapped height for the
      // silhouette. Concave cells receive less sky than the exposed crest.
      const dx = (height(i - 2, j) - height(i + 2, j)) / (4 * width)
      const dzSlope = (back - near) / (2 * dz)
      const valley = THREE.MathUtils.clamp((left + right + near + back - 4 * h) / (4 * terrace), -1, 1)
      // Signed extents wind every visible face outwards. Both eyes are in
      // front of every range; the reflection eye is always below sea level.
      const l = snap(left), r = snap(right), n = snap(near)
      if (top <= eyeBounds.maxY) quad(x[i], top, z + dz, width, 0, -dz, dx, dzSlope, valley, band)
      if (x[i] > eyeBounds.minX && l < top) quad(x[i], l, z, 0, top - l, dz, dx - .4, dzSlope, valley, band)
      if (x[i + 1] < eyeBounds.maxX && r < top) quad(x[i + 1], r, z + dz, 0, top - r, -dz, dx + .4, dzSlope, valley, band)
      if (n < top) quad(x[i], n, z + dz, width, top - n, 0, dx, dzSlope, valley, band)
    }
  }
}

export function createMountains(uniforms) {
  // The camera always looks down -Z, including the reflection pass. Emit only
  // exposed tops, side steps and forward cliffs, batched into one draw call.
  function batch() {
    const origins = [], extents = [], slopes = []
    function quad(x, y, z, w, h, d, dx, dz, valley, band) {
      origins.push(x, y, z)
      extents.push(w, h, d)
      slopes.push(dx, dz, valley, band)
    }
    function mesh(material, layer) {
      const geometry = new THREE.InstancedBufferGeometry()
      geometry.setIndex([0, 1, 2, 2, 1, 3])
      geometry.setAttribute('position', new THREE.Float32BufferAttribute([0,0,0, 1,0,0, 0,1,0, 1,1,0], 3))
      geometry.setAttribute('origin', new THREE.InstancedBufferAttribute(new Float32Array(origins), 3))
      geometry.setAttribute('extent', new THREE.InstancedBufferAttribute(new Float32Array(extents), 3))
      geometry.setAttribute('slope', new THREE.InstancedBufferAttribute(new Float32Array(slopes), 4))
      geometry.instanceCount = origins.length / 3
      const result = new THREE.Mesh(geometry, material)
      result.frustumCulled = false
      result.layers.set(layer)
      return result
    }
    return { quad, mesh }
  }
  const terrain = batch(), mirror = batch()
  ranges.forEach((range, band) => buildRange(range, band, terrain.quad, mirror.quad))
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec3 origin, extent;
      attribute vec4 slope;
      uniform vec3 sun;
      varying vec3 world;
      flat varying vec3 relief;
      void main() {
        vec3 uv = vec3(position.xy, extent.x == 0. ? position.x : position.y);
        world = origin + extent * uv;
        vec3 n = normalize(vec3(slope.x,1.,slope.y));
        float incident = max(0.,dot(n,sun));
        float ridge = max(0.,-slope.z);
        float shade = .21*n.x - .37*max(0.,slope.z) + .1*ridge;
        relief = vec3(incident,shade,slope.w / 3.);
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 world;
      flat varying vec3 relief;
      uniform float day, night, dawn;
      uniform vec3 sun, mist, keyColor;
      void main() {
        vec3 ray = world-cameraPosition;
        float range = relief.z;
        float dusk = 1.-night-day;
        float facing = exp(-abs(ray.x/ray.z - sun.x/sun.z)*5.2);
        float basin = 1.-smoothstep(.2,6.5,world.y);
        vec3 color = mix(vec3(.78,.465,.56),vec3(.255,.27,.412),range);
        color += facing * vec3(.225,.115,.079) * (.25+.75*basin);
        color = mix(color,mix(vec3(.27,.335,.51),vec3(.104,.149,.263),range),night);
        color = mix(color,mix(vec3(.636,.781,.903),vec3(.263,.44,.61),range),day);
        color += dawn*mix(vec3(-.14,.085,.15),vec3(.005,.063,.083),range);
        float contrast = .091+.081*day-.046*night;
        color += contrast * (relief.y + keyColor * relief.x * .59);
        vec3 fog = mist + facing*((dusk-dawn)*vec3(.345,.19,.124)+dawn*vec3(.21,.15,.085)+night*vec3(.04,.062,.09));
        float lowMist = basin*(.18+.25*facing) + .06*(1.-range);
        gl_FragColor = vec4(mix(color,fog,lowMist),1.);
      }`,
  })
  return [terrain.mesh(material, 0), mirror.mesh(material, 1)]
}
