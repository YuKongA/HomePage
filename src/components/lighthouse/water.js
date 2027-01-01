import * as THREE from 'three/webgpu'
import {
  Fn, If, abs, cameraPosition, cameraProjectionMatrix, cameraViewMatrix,
  clamp, cos, dot, exp, float, floor, fract, length, max, mix, modelWorldMatrix,
  normalize, positionLocal, pow, sin, smoothstep, texture, varying, vec2, vec3, vec4,
} from 'three/tsl'
import { createShadowAt } from './atmosphere.js'
import { lampColors } from './lights.js'
import { createPierVisibilitySamplers } from './pierShadows.js'
import { createShoreWeight, tenderPivot } from './landscape.js'

export function createWater(uniforms, reflection) {
  const {
    time, day, night, dawn, dusk, sunPos, moonPos, sunPosSlope, moonPosSlope, mist,
    sunVis, moonVis, sunRadius, moonRadius, tenderPose,
    lantern, bearing, light,
    pierLamp, lampOffset, guide, shadowDepth, lightMatrix, shadowTexel,
    pierVisibility, coastMap,
  } = uniforms
  const { amber, warmWhite } = lampColors
  const shadowAt = createShadowAt(shadowDepth, lightMatrix, shadowTexel)
  const shoreWeight = createShoreWeight(coastMap)
  const { waterLights } = createPierVisibilitySamplers(pierVisibility)

  const worldExpr = modelWorldMatrix.mul(vec4(positionLocal, 1.0)).xyz
  const clipExpr = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(worldExpr, 1.0))
  const vWorld = varying(worldExpr, 'vWaterWorld')
  const vClip = varying(clipExpr, 'vWaterClip')

  // Intersect the eye-to-mirrored-lamp ray with sea level. Ripple
  // displacement is in world units, so each glint stays on its own post.
  const guideGlint = Fn(([lamp, shift, rippleHeight, world]) => {
    const axis = lamp.sub(cameraPosition.xz)
    const hit = cameraPosition.xz.add(axis.mul(cameraPosition.y.div(cameraPosition.y.add(pierLamp.y))))
    const relative = world.xz.sub(hit)
    const along = normalize(axis)
    const side = dot(relative, vec2(along.y.negate(), along.x)).add(shift)
    const span = dot(relative, along).add(rippleHeight)
    return exp(side.mul(side).mul(-33.0).sub(span.mul(span).mul(0.52)))
  })

  const hash = Fn(([p]) => {
    const v = fract(p.xyx.mul(vec3(0.1031, 0.103, 0.0973))).toVar()
    v.addAssign(dot(v, v.yzx.add(33.33)))
    return fract(v.x.add(v.y).mul(v.z))
  })

  // World-space rows narrow with perspective. Shift the origin per row
  // to avoid aligning the highlights into vertical stripes.
  const ripple = Fn(([p, speed]) => {
    const row = floor(p.y)
    const phase = hash(vec2(row, 13.1))
    const u = p.x.add(phase.mul(7.0)).add(float(0.32).mul(sin(time.mul(speed).add(phase.mul(6.28)))))
    const seed = hash(vec2(floor(u), row))
    const wave = float(0.5).add(float(0.5).mul(sin(seed.mul(31.4).add(time.mul(speed)).add(phase.mul(6.28)))))
    return vec3(seed, wave, phase)
  })

  // Keep the two specular paths separate during the change of key light.
  const glitter = Fn(([bodyY, bodySlope, radius, heading, elevation, far, crossSlope, facet, sparkle]) => {
    const across = heading.add(bodySlope)
    const slope = abs(elevation.sub(bodyY))
    const spread = radius.mul(float(0.63).add(far.mul(0.55))).add(slope.mul(0.027))
    const lateral = across.add(crossSlope).div(spread)
    const gleam = exp(slope.negate().div(float(0.105).add(day.mul(0.045)).add(dusk.mul(0.036))))
    const glint = smoothstep(float(0.55).sub(gleam.mul(0.15)), float(0.76).sub(gleam.mul(0.14)), facet)
    return exp(lateral.mul(lateral).negate()).mul(float(0.16).add(glint.mul(0.92))).mul(float(0.12).add(gleam.mul(0.88)))
      .add(exp(abs(across).mul(-9.0)).mul(sparkle).mul(float(0.21).add(gleam.mul(0.41))))
  })

  const hullContact = Fn(([p]) => {
    const q = p.sub(vec2(tenderPivot.x, tenderPivot.z)).sub(vec2(tenderPose.x, 0.0))
    const contact = float(0.0).toVar()
    If(abs(q.x).lessThanEqual(0.65).and(abs(q.y).lessThanEqual(1.32)), () => {
      const lift = tenderPose.y.sub(q.x.mul(tenderPose.z)).sub(q.y.mul(tenderPose.w))
      const beam = float(0.343).sub(float(0.21).mul(smoothstep(0.56, 1.04, q.y))).sub(float(0.09).mul(smoothstep(0.58, 0.8, q.y.negate())))
      const d = abs(q.sub(vec2(0.0, 0.115))).sub(vec2(beam, 0.91))
      contact.assign(float(1.0).sub(smoothstep(0.0, 0.17, length(max(d, vec2(0.0))))).mul(clamp(float(0.48).sub(lift.mul(2.8)), 0.26, 0.68)))
    })
    return contact
  })

  function makeMaterial(withShadow) {
    const material = new THREE.NodeMaterial()
    material.fog = false
    material.vertexNode = clipExpr
    material.fragmentNode = Fn(() => {
      const ray = vWorld.sub(cameraPosition)
      const depth = ray.z.negate()
      const heading = ray.x.div(depth)
      const distanceToSun = abs(heading.add(sunPosSlope))
      const elevation = ray.y.negate().div(length(ray))
      const shade = withShadow ? shadowAt(vWorld, vec3(0.0, 1.0, 0.0)).toVar() : float(0.0)
      const far = smoothstep(9.0, 39.0, depth)
      const shallow = smoothstep(5.0, 15.0, depth)
      const p = vWorld.xz
      const bank = withShadow ? shoreWeight(p).toVar() : float(0.0)
      // Coherent gusts move adjacent rows together. Short ripples are
      // sheltered by the coast and fade before the far shore aliases.
      const swell = sin(p.x.mul(0.84).add(p.y.mul(1.37)).sub(time.mul(0.78)))
      // Tighten rows seaward of the pier as perspective stretches the foreground.
      // Anchor the spacing in the bay so the grid stays put during camera motion.
      const nearZ = max(p.y.sub(pierLamp.z), 0.0)
      const rows = p.y.add(nearZ.mul(nearZ).mul(0.105))
      const near = smoothstep(0.0, 6.0, nearZ)
      const wind = vec2(p.x.add(swell.mul(0.19)), rows.add(p.x.mul(0.037)))
      const a = ripple(wind.mul(vec2(0.91, 2.76)), float(1.16))
      const b = ripple(wind.mul(vec2(near.mul(0.92).add(2.09), 5.1)), float(1.79))
      const chop = a.x.mul(0.45).add(a.y.mul(0.29)).add(b.x.mul(0.26)).add(b.x.sub(a.x).mul(near).mul(0.22))
      const wave = a.z.mul(0.38).add(b.y.mul(0.23)).add(b.z.mul(0.39))

      const uv = vClip.xy.div(vClip.w).mul(0.5).add(0.5)
      const distortion = vec2(chop, wave).sub(0.5).mul(vec2(0.028, float(0.054).sub(near.mul(0.024))))
      // Use WebGPU's top-down render-target UV convention (v=0 at top).
      // TextureNode flips Y automatically on the WebGL2 fallback backend.
      const distortScale = float(1.0).sub(far.mul(0.77)).mul(float(1.0).sub(bank.mul(0.43)))
      const mirrored = uv.add(vec2(distortion.x, distortion.y.negate()).mul(distortScale))
      const reflected = texture(reflection.texture, clamp(mirrored, 0.001, 0.999)).level(0)

      let deep = mix(vec3(0.066, 0.135, 0.28), vec3(0.023, 0.052, 0.122), night)
      deep = mix(deep, vec3(0.074, 0.273, 0.474), day)
      deep = deep.add(dawn.mul(vec3(0.038, 0.083, 0.092)))
      deep = deep.add(bank.mul(mix(vec3(0.014, 0.058, 0.065), vec3(0.005, 0.148, 0.086), day))).toVar()
      // Outside the shallow shelf this contribution is identically zero.
      if (withShadow) {
        If(bank.greaterThan(0.22), () => {
          const caustUV = p.mul(2.1).add(vec2(swell.mul(0.22), time.mul(0.32)))
          const caust = pow(
            clamp(float(1.0).sub(abs(sin(caustUV.x.add(cos(caustUV.y.mul(1.25).sub(time.mul(0.45))).mul(0.7))))), 0.0, 1.0),
            3.5,
          )
          const shallowCaust = smoothstep(0.22, 0.85, bank).mul(float(1.0).sub(far.mul(0.8))).mul(float(1.0).sub(shade))
          deep.addAssign(mix(vec3(0.024, 0.068, 0.088), vec3(0.045, 0.14, 0.13), day)
            .mul(caust).mul(shallowCaust).mul(float(0.45).add(day.mul(0.55)).sub(night.mul(0.35))))
        })
      }

      const haze = mist.mul(vec3(0.85, 0.9, 0.97)).mul(float(1.0).sub(night.mul(0.18)))
      const glow = exp(distanceToSun.mul(-6.0)).mul(dusk.sub(dawn.mul(0.46))).mul(sunVis)

      const c = mix(deep, haze, shallow.mul(0.24).add(far.mul(0.73)))
        .add(vec3(0.27, 0.164, 0.115).mul(glow).mul(shallow.add(far.mul(0.53))))
        .add(chop.sub(0.47).mul(vec3(0.14, 0.15, 0.18)).mul(float(1.0).sub(far.mul(0.52))))
        .mul(float(1.0).sub(shade.mul(float(0.13).add(day.mul(0.14)))))
        .toVar()

      // Empty reflection pixels carry zero alpha. Gentle grazing Fresnel deepens horizon
      // reflections while keeping near-shore pier & boat reflections faithful to baseline.
      const fresnel = clamp(float(0.80).add(float(0.20).mul(pow(float(1.0).sub(clamp(elevation, 0.0, 1.0)), 2.4))), 0.80, 1.0)
      const tint = mix(vec3(0.52, 0.61, 0.76), vec3(0.83, 0.83, 0.91), far)
      const mirror = float(0.89).sub(wave.mul(0.30)).mul(fresnel).mul(float(1.0).sub(smoothstep(32.0, 68.0, depth).mul(0.45)))
      c.assign(c.mul(float(1.0).sub(reflected.a.mul(mirror))).add(reflected.rgb.mul(tint).mul(mirror)))

      const crest = smoothstep(0.78, 0.87, a.x.mul(0.5).add(a.y.mul(0.25)).add(b.x.mul(0.25)))
      const fine = smoothstep(0.87, 0.96, b.x.mul(0.47).add(b.y.mul(0.34)).add(a.z.mul(0.19)).add(near.mul(0.035)))
      const exposed = float(0.66).add(swell.mul(0.26)).mul(float(1.0).sub(bank.mul(0.63))).mul(float(1.0).sub(far.mul(0.58)))
      const highlights = mix(crest.mul(0.49).add(fine.mul(0.22)), crest.mul(0.21).add(fine.mul(0.46)), near)
      c.addAssign(vec3(0.27, 0.39, 0.55).mul(highlights).mul(float(1.0).sub(night.mul(0.58))).mul(exposed))

      const crossSlope = wave.sub(0.5).mul(0.049).add(b.x.sub(0.5).mul(0.016))
      const facet = a.z.mul(0.43).add(b.x.mul(0.28)).add(b.y.mul(0.29))
      const sparkle = smoothstep(0.77, 0.94, b.x.mul(0.63).add(a.y.mul(0.37)))
      const paths = vec3(0.0).toVar()
      If(sunVis.greaterThan(0.001), () => {
        const solar = mix(vec3(1.0, 0.74, 0.52), vec3(1.0, 0.96, 0.87), day).add(dawn.mul(vec3(0.0, 0.135, 0.181)))
        paths.addAssign(solar.mul(sunVis).mul(glitter(sunPos.y, sunPosSlope, sunRadius, heading, elevation, far, crossSlope, facet, sparkle)))
      })
      If(moonVis.greaterThan(0.001), () => {
        paths.addAssign(vec3(0.505, 0.59, 0.69).mul(moonVis).mul(glitter(moonPos.y, moonPosSlope, moonRadius, heading, elevation, far, crossSlope, facet, sparkle)))
      })
      c.addAssign(paths.mul(float(1.0).sub(reflected.a.mul(0.89))).mul(float(1.0).sub(shade)))

      if (withShadow) {
        // Subtle twinkling wave-facet glints out on the open bay where the rotating beam's downward scatter
        // actually reaches rippled slopes (never under the tower plinth or behind intervening headlands).
        If(light.greaterThan(0.001), () => {
          const fromLantern = p.sub(lantern.xz)
          const rBeam = length(fromLantern)
          const dirXZ = fromLantern.div(max(rBeam, 0.001))
          const cone = smoothstep(0.958, 0.998, dot(dirXZ, bearing))
          If(cone.greaterThan(0).and(rBeam.greaterThan(6)).and(rBeam.lessThan(25)), () => {
            const rangeFade = smoothstep(6.0, 11.5, rBeam).mul(float(1.0).sub(smoothstep(14.5, 25.0, rBeam)))
            const midCoast = shoreWeight(lantern.xz.add(fromLantern.mul(0.55)))
            const openPath = float(1.0).sub(smoothstep(0.35, 0.80, max(midCoast, bank)))
            const waveGlint = smoothstep(0.56, 0.88, facet).mul(0.55).add(sparkle.mul(0.65))
            const sweepAmt = cone.mul(rangeFade).mul(openPath).mul(waveGlint).mul(float(1.0).sub(reflected.a.mul(0.85)))
              .mul(light).mul(float(1.0).sub(day.mul(0.90)).add(night.mul(0.32)))
            c.addAssign(mix(amber, warmWhite, sparkle.mul(0.45)).mul(sweepAmt).mul(0.34))
          })
        })

        If(
          guide.greaterThan(0.0)
            .and(vWorld.z.greaterThan(pierLamp.z.sub(1.5)))
            .and(vWorld.z.lessThan(pierLamp.z.add(7.0)))
            .and(abs(vWorld.x.sub(pierLamp.x)).lessThan(6.0)),
          () => {
            const offset = vec2(lampOffset, 0.0)
            const shift = chop.sub(0.5).mul(0.49)
            const drift = wave.sub(0.5).mul(1.35)
            const local = vWorld.xz.sub(pierLamp.xz)
            const visibility = waterLights(local)
            const streak = vec2(
              guideGlint(pierLamp.xz.sub(offset), shift, drift, vWorld),
              guideGlint(pierLamp.xz.add(offset), shift, drift, vWorld),
            )
            // Preserve opaque silhouettes in the mirror. A reflected lamp
            // already contributes its glass colour through the scene pass.
            const openWater = float(1.0).sub(reflected.a)
            const facets = float(0.095).add(smoothstep(0.45, 0.83, facet).mul(0.905))
            // The headland can occlude the ideal mirror point. Near the piles,
            // the steepest wave faces still catch some direct light from above.
            const la = local.add(offset)
            const lb = local.sub(offset)
            const nearby = exp(vec2(dot(la, la), dot(lb, lb)).mul(-1.7)).mul(smoothstep(-0.1, 0.35, local.y))
            const gleam = dot(visibility, streak.mul(openWater).mul(0.83).add(nearby.mul(0.46)))
            c.addAssign(amber.mul(guide).mul(facets).mul(gleam))
          },
        )

        // Delicate breathing shoreline foam accent where voxel rocks meet the bay.
        If(bank.greaterThan(0.84), () => {
          const lap = sin(bank.mul(16.0).sub(time.mul(1.8)).add(chop.mul(2.4))).mul(0.5).add(0.5)
          const shoreFoam = smoothstep(0.84, 0.97, bank).mul(smoothstep(0.32, 0.88, lap.mul(0.75).add(crest.mul(0.45)))).mul(float(1.0).sub(far.mul(0.8)))
          const foamCol = mix(mix(vec3(0.72, 0.66, 0.74), vec3(0.36, 0.48, 0.68), night), vec3(0.88, 0.95, 0.99), day)
          c.assign(mix(c, foamCol, shoreFoam.mul(float(0.28).sub(night.mul(0.08)))))
        })

        c.mulAssign(float(1.0).sub(hullContact(p)))
      }

      c.assign(mix(c, haze.add(glow.mul(vec3(0.32, 0.14, 0.06))), smoothstep(41.0, 85.0, depth).mul(0.72)))
      return vec4(c, 1.0)
    })()
    return material
  }

  // Split the 640×280 sea plane along the verified conservative envelope of the
  // shadow camera, coast distance field, beam glints, pier lamps, and boat hull:
  // near [-46..42] × [-56..20] runs the full near-shore shader; far perimeter
  // skips shadowAt (4-tap PCF), coastMap, and all coastal branches.
  function rectGeometry(rects) {
    const positions = []
    const indices = []
    for (const [x0, x1, z0, z1] of rects) {
      const i = positions.length / 3
      // Winding matches PlaneGeometry rotated -PI/2 around X (upward +Y normal).
      positions.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x1, 0, z0)
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setIndex(indices)
    return geo
  }

  const nearWater = new THREE.Mesh(rectGeometry([[-46, 42, -56, 20]]), makeMaterial(true))
  const farWater = new THREE.Mesh(
    rectGeometry([
      [-320, 320, -260, -56],
      [-320, -46, -56, 20],
      [42, 320, -56, 20],
    ]),
    makeMaterial(false),
  )
  nearWater.renderOrder = farWater.renderOrder = 1
  return [nearWater, farWater]
}
