import * as THREE from 'three/webgpu'
import {
  Fn, If, abs, cameraPosition, cameraProjectionMatrix, cameraWorldMatrix,
  clamp, cross, dot, exp, float, floor, fract, fwidth, int, ivec2, length, max, min,
  mix, mod, normalize, positionLocal, screenCoordinate, sin, smoothstep, step,
  texture, textureLoad, uniform, varying, vec2, vec3, vec4,
} from 'three/tsl'
import { origin } from './view.js'
import { createBeamHelpers } from './lights.js'

export function createSky(uniforms, skyAtlas) {
  const eye = uniform(origin)
  const {
    time, day, night, dawn, dusk, light, sunVis, moonVis, sunRadius, moonRadius,
    sunPos, moonPos, keyColor, mist, lantern,
  } = uniforms
  const { beamAxis, beamWidth, beamAt } = createBeamHelpers(uniforms)

  const slopeExpr = positionLocal.xy
    .add(cameraProjectionMatrix.element(2).xy)
    .div(vec2(cameraProjectionMatrix.element(0).x, cameraProjectionMatrix.element(1).y))
  // Equivalent to vec3(slope, -1.) * mat3(viewMatrix) since cameraWorldMatrix's
  // upper-left 3x3 is orthonormal and equals transpose(mat3(viewMatrix)).
  const vRay = varying(cameraWorldMatrix.mul(vec4(slopeExpr, -1.0, 0.0)).xyz, 'vSkyRay')

  const beamMask = Fn(([ray]) => {
    const width = beamWidth()
    const normal = cross(beamAxis(), width)
    const denom = dot(ray, normal)
    const mask = float(0.0).toVar()
    If(abs(denom).greaterThanEqual(0.001), () => {
      const t = dot(lantern.sub(cameraPosition), normal).div(denom)
      const delta = cameraPosition.add(ray.mul(t)).sub(lantern)
      const along = dot(delta, beamAxis())
      If(t.greaterThan(0.0).and(along.greaterThan(0.0)).and(along.lessThan(14.5)), () => {
        mask.assign(beamAt(vec2(along, dot(delta, width))))
      })
    })
    return mask
  })

  const bank = Fn(([p, layer, depth, speed]) => {
    // Intersect the viewing ray with a plane beyond the mountains. Wind
    // wraps in texture space, independently of the camera's own movement.
    const offset = cameraPosition.sub(eye)
    const at = p.add(offset.xy.add(p.mul(offset.z)).div(depth))
    const cell = at.mul(vec2(112.0, 148.0)).add(vec2(float(192.0).sub(time.mul(speed)), 0.0))
    // Keep flat pixel interiors; filter only the boundary of a moving step.
    const pixel = min(fwidth(cell), vec2(1.0))
    const uvBase = floor(cell).add(0.5).add(smoothstep(vec2(1.0).sub(pixel), vec2(1.0), fract(cell)))
    const uv = vec2(uvBase.x, clamp(uvBase.y, 0.5, 95.5).add(layer.mul(96.0)))
    return texture(skyAtlas, uv.div(384.0)).level(0)
  })

  const cloudLight = Fn(([sky, layer, weight, halo, h]) => {
    const alpha = weight.mul(layer.r)
    const out = sky.toVar()
    If(alpha.greaterThan(0.0), () => {
      const top = layer.g
      const bottom = layer.b
      const core = layer.a
      const fringe = float(1.0).sub(core.mul(0.72))
      const duskTint = mix(vec3(0.94, 0.66, 0.76), vec3(0.57, 0.49, 0.71), smoothstep(0.06, 0.30, h))
        .add(vec3(0.105, 0.087, 0.031).mul(bottom).mul(float(0.45).add(halo)))
        .add(keyColor.mul(fringe).mul(halo).mul(0.08))
        .sub(core.mul(0.041))
      const moonTint = vec3(0.154, 0.211, 0.37)
        .add(keyColor.mul(top.mul(0.055).add(halo.mul(float(0.19).add(fringe.mul(0.09))))))
        .sub(core.mul(0.036))
      const daylight = vec3(0.88, 0.935, 0.99)
        .add(top.mul(0.096))
        .add(keyColor.mul(fringe).mul(halo).mul(0.10))
        .sub(vec3(0.104, 0.071, 0.025).mul(bottom).mul(core))
      const tint = mix(mix(duskTint, moonTint, night), daylight, day)
        .add(dawn.mul(vec3(-0.05, 0.075, 0.107)))
      out.assign(mix(sky, tint, alpha))
    })
    return out
  })

  const stars = Fn(([grid, px]) => {
    const cell = floor(grid)
    const result = vec3(0.0).toVar()
    If(cell.y.greaterThanEqual(0.0).and(cell.y.lessThan(96.0)), () => {
      const tx = clamp(int(mod(cell.x.add(192.0), 384.0)), 0, 383)
      const ty = clamp(int(cell.y.add(288.0)), 288, 383)
      const star = textureLoad(skyAtlas, ivec2(tx, ty), int(0))
      If(star.b.greaterThan(0.0), () => {
        const delta = abs(fract(grid).sub(star.rg).div(px))
        const d = length(delta)
        // Most stars are small and still. Only a few bright ones remain at dusk.
        const ordinary = step(0.65, star.b)
        const bright = step(0.92, star.b)
        const guide = step(0.99, star.b)
        const strength = float(0.28).add(ordinary.mul(0.19)).add(bright.mul(0.2)).add(guide.mul(0.12))
        const size = float(1.06).add(ordinary.mul(0.31)).add(bright.mul(0.28)).add(guide.mul(0.15))
        const pulse = float(1.0).sub(float(0.024).add(ordinary.mul(0.095)).mul(float(0.5).add(float(0.5).mul(sin(time.mul(float(0.49).add(star.a)).add(star.a.mul(83.0)))))))
        const point = float(1.0).sub(smoothstep(0.05, size, d))
        const glint = guide.mul(float(1.0).sub(smoothstep(0.0, 0.68, min(delta.x, delta.y)))).mul(max(0.0, float(1.0).sub(d.div(3.3))))
        const visibility = mix(smoothstep(0.69, 0.97, star.b), float(1.0), night)
        // Subtle spectral tint (cool blue-white -> silver -> warm cream) from existing star.a seed.
        const spectral = mix(
          mix(vec3(0.84, 0.92, 1.0), vec3(0.96, 0.98, 1.0), smoothstep(0.12, 0.55, star.a)),
          vec3(1.0, 0.92, 0.80),
          smoothstep(0.72, 0.96, star.a),
        )
        const intensity = point.add(bright.mul(0.16).mul(exp(d.mul(-0.72)))).add(glint.mul(0.31)).mul(strength).mul(pulse).mul(visibility)
        result.assign(spectral.mul(intensity))
      })
    })
    return result
  })

  // Quantized pixel-art lunar maria aligned 1:1 with the 12×12 stepped moon silhouette.
  const moonSurface = Fn(([q]) => {
    const maria = smoothstep(0.14, 0.34, length(q.sub(vec2(-0.30, 0.34))))
      .mul(smoothstep(0.14, 0.34, length(q.sub(vec2(-0.52, 0.06)))))
      .mul(smoothstep(0.10, 0.28, length(q.sub(vec2(0.22, 0.38)))))
      .mul(smoothstep(0.08, 0.24, length(q.sub(vec2(0.42, -0.18)))))
      .mul(smoothstep(0.08, 0.22, length(q.sub(vec2(-0.10, -0.34)))))
    const sea = mix(vec3(0.68, 0.77, 0.92), vec3(0.92, 0.96, 1.0), maria)
    const limb = float(1.0).sub(dot(q, q).mul(0.13)).sub(q.x.mul(0.055))
    return sea.mul(limb)
  })

  const material = new THREE.NodeMaterial()
  material.depthWrite = false
  material.fog = false
  material.vertexNode = vec4(positionLocal.xy, 1.0, 1.0)
  material.fragmentNode = Fn(() => {
    const direction = normalize(vRay)
    const p = vRay.xy.div(vRay.z.negate())
    const h = max(p.y.sub(0.078).mul(0.8), 0.0)
    const sunAngle = length(direction.sub(sunPos))
    const moonAngle = length(direction.sub(moonPos))
    const sunHalo = exp(sunAngle.mul(-5.1)).mul(sunVis)
    const moonHalo = exp(moonAngle.mul(-5.1)).mul(moonVis)
    const halo = max(sunHalo, moonHalo)
    const low = float(1.0).sub(smoothstep(-0.055, 0.14, h))

    const c = mix(vec3(0.69, 0.55, 0.71), vec3(0.235, 0.275, 0.53), smoothstep(0.015, 0.29, h))
      .add(vec3(0.21, 0.035, -0.09).mul(low))
      .add(vec3(0.22, 0.105, 0.032).mul(sunHalo))
      .add(vec3(0.125, 0.035, 0.006).mul(exp(sunAngle.mul(-2.3))).mul(sunVis))
      .toVar()
    const midnight = mix(vec3(0.28, 0.35, 0.55), vec3(0.028, 0.049, 0.153), smoothstep(-0.06, 0.26, h))
      .add(vec3(0.086, 0.14, 0.23).mul(moonHalo))
    c.assign(mix(c, midnight, night))
    const blue = mix(vec3(0.79, 0.909, 0.984), vec3(0.136, 0.467, 0.837), smoothstep(-0.035, 0.32, h))
    c.assign(mix(c, blue.add(vec3(0.22, 0.16, 0.075).mul(sunHalo)), day))

    // Silver upper air and a narrow apricot horizon, rather than evening rose.
    c.addAssign(dawn.mul(mix(vec3(-0.036, 0.115, 0.081), vec3(0.022, 0.127, 0.146), smoothstep(0.01, 0.26, h))))
    const horizon = float(1.0).sub(smoothstep(0.02, 0.164, p.y))
    c.assign(mix(c, mist.add(vec3(0.28, 0.15, 0.09).mul(dusk).mul(sunHalo)), horizon.mul(0.15)))
    c.addAssign(keyColor.mul(float(0.11).add(day.mul(0.09))).mul(exp(sunAngle.mul(-22.0))).mul(sunVis))
    c.addAssign(keyColor.mul(0.11).mul(exp(moonAngle.mul(-22.0))).mul(moonVis))
    c.addAssign(vec3(0.044, 0.058, 0.098).mul(night).mul(exp(moonAngle.mul(-9.0))).mul(moonVis))
    c.addAssign(vec3(0.038, 0.014, 0.004).mul(dusk).mul(exp(abs(p.y.sub(sunPos.y)).mul(-18.0))).mul(sunHalo))
    c.addAssign(vec3(0.013, -0.003, 0.012).mul(sin(p.x.mul(4.0).add(h.mul(3.0)))).mul(smoothstep(0.1, 0.31, h)))

    // Compute cloud layers & star derivatives in uniform control flow (.toVar() prevents TSL
    // from inlining fwidth() into non-uniform If branches, which breaks quad derivatives on Vulkan/Linux).
    // Cloud depths sit strictly beyond the farthest mountain range for monotonic depth parallax.
    const high = bank(p, float(0.0), float(900.0), float(0.081)).toVar()
    const mid = bank(p, float(1.0), float(420.0), float(0.148)).toVar()
    const lowBank = bank(p, float(2.0), float(230.0), float(0.234)).toVar()
    const starGrid = p.mul(96.0).toVar()
    const starPx = max(fwidth(starGrid), vec2(1e-4)).toVar()

    const clearSun = mix(float(1.0), smoothstep(sunRadius.add(0.002), sunRadius.add(0.068), sunAngle), sunVis)
    const clearMoon = mix(float(1.0), smoothstep(moonRadius.add(0.002), moonRadius.add(0.062), moonAngle), moonVis)
    const clearDisc = clearSun.mul(clearMoon)
    const openSky = smoothstep(0.014, 0.089, h).mul(clearDisc)
    // Thin out scattered fragments first; let soft high cirrus veil gently near the halo instead of cutting a hard hole.
    const cirrus = smoothstep(0.014, 0.089, h).mul(float(0.28).add(clearDisc.mul(0.72))).mul(float(0.5).sub(night.mul(0.19)).sub(day.mul(0.12)))
    const cloud = openSky.mul(float(0.79).sub(night.mul(0.31)).add(day.mul(0.08))).mul(mix(float(1.0), smoothstep(0.24, 0.57, mid.r), night))
    const wisp = openSky.mul(float(0.65).sub(night.mul(0.47)).sub(day.mul(0.24))).mul(mix(float(1.0), smoothstep(0.22, 0.54, lowBank.r), day))

    If(day.lessThan(1.0), () => {
      const density = high.r.mul(cirrus).add(mid.r.mul(cloud)).add(lowBank.r.mul(wisp))
      const thickness = max(high.a.mul(cirrus), max(mid.a.mul(cloud), lowBank.a.mul(wisp)))
      const visible = float(1.0).sub(smoothstep(0.025, 0.58, density.add(thickness.mul(0.86)))).toVar()
      If(light.greaterThan(0.0), () => {
        visible.mulAssign(float(1.0).sub(light.mul(light).mul(0.79).mul(beamMask(vRay))))
      })
      visible.mulAssign(smoothstep(float(0.055).sub(night.mul(0.033)), float(0.219).sub(night.mul(0.096)), h))
      visible.mulAssign(mix(float(1.0), smoothstep(sunRadius.add(0.018), sunRadius.add(0.16), sunAngle), sunVis))
      visible.mulAssign(mix(float(1.0), smoothstep(moonRadius.add(0.018), moonRadius.add(0.16), moonAngle), moonVis))
      c.addAssign(stars(starGrid, starPx).mul(visible).mul(float(1.0).sub(day)))
    })

    // Separate pixel-art sun (14×14) and moon (12×12) stepped discs harmonized with the pixel clouds & mountains.
    If(sunVis.greaterThan(0.001).and(sunAngle.lessThan(sunRadius.mul(1.12))), () => {
      const tangent = normalize(cross(sunPos, vec3(0.0, 1.0, 0.0)))
      const local = vec2(dot(direction, tangent), dot(direction, cross(tangent, sunPos))).div(sunRadius)
      const q = floor(local.mul(7.0)).add(0.5).div(7.0)
      const qr = length(q)
      const sunMask = step(qr, float(0.985))
      // Luminous pixel sun: continuous subtle limb warmth instead of hard concentric bullseye rings.
      const center = mix(vec3(1.0, 0.992, 0.88), vec3(1.0, 0.998, 0.96), day)
      const edge = mix(vec3(1.0, 0.92, 0.74), vec3(1.0, 0.985, 0.90), day)
      const sunDisc = mix(center, edge, smoothstep(0.35, 1.0, qr.mul(qr)))
      c.assign(mix(c, sunDisc, sunMask.mul(sunVis)))
    })
    If(moonVis.greaterThan(0.001).and(moonAngle.lessThan(moonRadius.mul(1.12))), () => {
      const tangent = normalize(cross(moonPos, vec3(0.0, 1.0, 0.0)))
      const local = vec2(dot(direction, tangent), dot(direction, cross(tangent, moonPos))).div(moonRadius)
      const q = floor(local.mul(6.0)).add(0.5).div(6.0)
      const moonMask = step(length(q), float(0.985))
      c.assign(mix(c, moonSurface(q), moonMask.mul(moonVis)))
    })

    c.assign(cloudLight(c, high, cirrus, halo, h))
    c.assign(cloudLight(c, mid, cloud, halo, h))
    c.assign(cloudLight(c, lowBank, wisp, halo, h))

    // Static sub-LSB noise softens gradient banding without frame flicker.
    const grain = fract(float(52.982).mul(fract(dot(screenCoordinate.xy, vec2(0.06711, 0.00584)))))
    return vec4(c.add(grain.sub(0.5).div(255.0)), 1.0)
  })()

  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  sky.frustumCulled = false
  sky.renderOrder = 2
  return sky
}
