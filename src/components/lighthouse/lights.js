import * as THREE from 'three/webgpu'
import {
  Fn, If, abs, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix,
  cos, cross, dot, exp, float, instanceIndex, inverseSqrt, length, max, min, mix,
  normalize, positionLocal, select, sin, smoothstep, step, uniform, varying, vec2, vec3, vec4,
} from 'three/tsl'
import { deck, emitter, lampOffset, lantern, pierLamp, signal } from './landscape.js'
import { cornerRatio, gallery, paneAngle, windows } from './tower.js'
import { createPierVisibilitySamplers } from './pierShadows.js'

export function createLights(level) {
  const uniforms = {
    lantern: uniform(lantern),
    pierLamp: uniform(pierLamp),
    lampOffset: uniform(lampOffset),
    lowerPane: uniform(windows[0]),
    upperPane: uniform(windows[1]),
    light: uniform(level),
    guide: uniform(0),
    indoor: uniform(0),
    marker: uniform(0),
    bearing: uniform(new THREE.Vector2()),
  }
  function update(target, blend, day, night, time) {
    const { light, guide, indoor, marker, bearing } = uniforms
    light.value += (target - light.value) * blend
    if (target === 0 && light.value < .001) light.value = 0
    const dusk = Math.max(0, 1 - day - night)
    // Pier lamps share the same switch & brightness as the main lantern,
    // scaling gently with ambient darkness so night stays crisp and daylight stays believable.
    const guideTarget = target * (.55 * day + .88 * dusk + 1.22 * night)
    guide.value += (guideTarget - guide.value) * blend
    if (guideTarget === 0 && guide.value < .001) guide.value = 0
    indoor.value = .68 * dusk + night
    marker.value = .46 * dusk + .8 * night
    // A full revolution every 30 s. Reduced motion uses the opening bearing.
    const angle = -.2 + time * (2 * Math.PI / 30)
    bearing.value.set(Math.cos(angle), Math.sin(angle))
  }
  return { uniforms, update }
}

export const lampColors = {
  amber: vec3(1.0, 0.57, 0.205),
  warmWhite: vec3(1.0, 0.885, 0.61),
  roomGold: vec3(1.0, 0.485, 0.165),
  signalGold: vec3(1.0, 0.39, 0.105),
}

// Fold the eight identical sectors into one. The ray from the lens passes
// the post when the offset at that radius is less than half its width.
const frameShadow = Fn(([direction, radius, width, penumbra]) => {
  const p = abs(direction)
  const across = min(p.x, p.y).div(max(0.001, max(p.x, p.y)))
  const gap = abs(across.sub(cornerRatio)).mul(radius)
  return float(1.0).sub(smoothstep(width.mul(0.35), width.mul(0.65).add(penumbra), gap))
})

const mullionAxis = vec2(Math.cos(paneAngle), Math.sin(paneAngle))
const mullion = Fn(([direction, penumbra]) => {
  const local = vec2(dot(direction, mullionAxis), dot(direction, vec2(mullionAxis.y.negate(), mullionAxis.x)))
  return frameShadow(local, float(gallery.panes), float(gallery.post), penumbra)
})

// The beam axis rotates in world XZ. Its perpendicular cross-section faces
// the eye so the cone never flips or disappears when crossing a side view.
export function createBeamHelpers(uniforms) {
  const { lantern: uLantern, bearing, time } = uniforms
  const beamAxis = () => vec3(bearing.x, 0.0, bearing.y)
  const beamWidth = () => normalize(cross(cameraPosition.sub(uLantern), beamAxis()))
  const beamAt = Fn(([p]) => {
    const radius = float(0.14).add(p.x.mul(0.145))
    const d = abs(p.y).div(radius)
    const cone = float(0.70).mul(float(1.0).sub(smoothstep(0.32, 1.0, d))).add(float(0.30).mul(exp(d.mul(d).mul(-5.6))))
    // Subtle drifting sea-air mist variation inside the volumetric light shaft
    const mist = float(0.92).add(float(0.08).mul(sin(p.x.mul(0.9).sub(time.mul(0.55)).add(p.y.mul(1.8)))))
    const alignment = abs(dot(normalize(cameraPosition.sub(uLantern)), beamAxis()))
    const side = float(1.0).sub(float(0.78).mul(smoothstep(0.78, 0.995, alignment)))
    const frame = float(1.0).sub(float(0.54).mul(mullion(bearing, float(0.075))).mul(smoothstep(0.68, 0.81, p.x)))
    return side.mul(frame).mul(cone).mul(mist).mul(smoothstep(0.22, 0.86, p.x)).mul(float(1.0).sub(smoothstep(2.0, 14.5, p.x)))
  })
  return { beamAxis, beamWidth, beamAt }
}

// Subtle warm grazing sweep across upper canopies & cliffs inside the lantern's actual beam cone.
export function createBeamSweep(uniforms) {
  const { lantern: uLantern, bearing, light, day, night } = uniforms
  const { amber, warmWhite } = lampColors
  return Fn(([world, normal]) => {
    const sweep = vec3(0.0).toVar()
    If(light.greaterThan(0.001), () => {
      const toSurface = world.sub(uLantern)
      const distXZ = length(toSurface.xz)
      If(distXZ.greaterThan(2.0).and(distXZ.lessThan(18.5)), () => {
        const dirXZ = toSurface.xz.div(distXZ)
        const align = smoothstep(0.94, 0.996, dot(dirXZ, bearing))
        const toLight = normalize(toSurface.negate())
        const facing = max(dot(normal, toLight), 0.0)
        // Match the visible ±8.3° horizontal beam & soft lower Fresnel scatter skirt (avoid lighting low rocks directly underneath).
        const elev = toSurface.y.div(distXZ)
        const vertical = smoothstep(-0.34, -0.05, elev).mul(float(1.0).sub(smoothstep(0.11, 0.22, elev)))
        const atten = exp(distXZ.mul(-0.13)).mul(smoothstep(2.0, 4.0, distXZ))
        const strength = align.mul(facing).mul(vertical).mul(atten).mul(light).mul(float(1.0).sub(day.mul(0.88)).add(night.mul(0.35)))
        sweep.assign(mix(amber, warmWhite, 0.32).mul(strength).mul(0.18))
      })
    })
    return sweep
  })
}

// Project the filament through the Fresnel lens, not onto the outer glazing.
export function createLocalLight(uniforms) {
  const {
    lantern: uLantern, pierLamp: uPierLamp, lowerPane, upperPane,
    bearing, light, lampOffset: uLampOffset, guide, indoor, marker,
    day, night, pierVisibility,
  } = uniforms
  const { amber, warmWhite, roomGold, signalGold } = lampColors
  const { waterLights, deckLights } = createPierVisibilitySamplers(pierVisibility)

  const lighthouseGlass = Fn(([base, world]) => {
    const ray = normalize(world.sub(cameraPosition))
    const offset = uLantern.sub(cameraPosition)
    const closest = offset.sub(ray.mul(dot(offset, ray)))
    const p = vec2(length(closest.xz), closest.y)
    const r = length(p.mul(vec2(1.0, 0.82)))
    const core = float(1.0).sub(smoothstep(0.075, 0.19, r))
    const band = float(0.5).add(float(0.5).mul(cos(p.y.mul(72.0))))
    const forward = smoothstep(0.76, 1.0, dot(normalize(ray.xz.negate()), bearing))
    const glass = base.add(vec3(0.086, 0.108, 0.116).mul(float(0.34).add(band.mul(0.66))))
    const litBase = amber.mul(float(0.74).add(band.mul(0.13)).add(forward.mul(0.1))).add(warmWhite.mul(float(0.12).add(band.mul(0.08))))
    const lit = mix(litBase, vec3(1.0, 0.97, 0.78), core).mul(float(1.0).add(night.mul(0.12)))
    return mix(glass, lit, light.mul(float(1.0).sub(day.mul(0.34))))
  })

  const pool = Fn(([toLamp, face]) => {
    const d2 = dot(toLamp, toLamp)
    const facing = max(0.0, dot(face, toLamp)).mul(inverseSqrt(max(0.001, d2)))
    // The metal cap shades the sky-facing side. Retain a little bounced
    // light immediately under the shade and down the post.
    const hood = smoothstep(-0.13, 0.06, toLamp.y)
    const falloff = exp(d2.mul(-1.75)).div(float(1.0).add(dot(toLamp.xz, toLamp.xz).mul(2.2)))
    return hood.mul(float(0.17).add(facing.mul(0.83))).mul(falloff)
  })

  const galleryLight = Fn(([p, world, face]) => {
    const r = max(abs(p.x), abs(p.z))
    const facing = max(0.0, dot(face, p.negate())).mul(inverseSqrt(max(0.001, dot(p, p))))
    const falloff = exp(dot(p, p).mul(-0.68)).mul(float(0.35).add(facing.mul(0.65)))
    const radial = p.xz.div(max(0.001, length(p.xz)))
    const sweep = smoothstep(0.56, 0.995, dot(radial, bearing))
    const spread = max(0.0, r.sub(gallery.panes))
    const frame = mullion(p.xz, float(0.018).add(spread.mul(0.095))).mul(smoothstep(0.72, 0.78, r))
    const rail = frameShadow(p.xz, float(gallery.rail), float(gallery.railPost), float(0.022))
    const post = rail.mul(smoothstep(1.055, 1.088, r)).mul(step(p.y, -0.35))
    const floor = float(1.0).sub(smoothstep(0.0, 0.035, abs(world.y.sub(gallery.floor))))
    // Low spill grazes the gallery beyond the sill; only the direct part
    // follows the optic. Opaque decking cuts it off over the shaft.
    const direct = float(0.34).add(sweep.mul(0.8)).mul(float(1.0).sub(frame.mul(0.89))).mul(float(1.0).sub(post.mul(0.94)))
    const ledge = mix(float(1.0), float(0.49).add(smoothstep(0.76, 0.87, r).mul(0.51)), floor)
    const wall = smoothstep(4.48, 5.46, world.y)
    return falloff.mul(ledge).mul(wall).mul(float(0.19).add(direct.mul(wall)))
  })

  const windowSpill = Fn(([pane, world, face]) => {
    const p = world.sub(pane)
    // The projecting sill catches light on its upper edge and shades the
    // wall below. The jambs limit sideways leakage from the recessed glass.
    const sill = smoothstep(-0.23, -0.144, p.y)
    const jamb = float(1.0).sub(float(0.64).mul(smoothstep(0.105, 0.183, abs(p.x))))
    return exp(dot(p, p).mul(-12.0)).mul(sill).mul(jamb).mul(float(0.18).add(max(face.y, 0.0).mul(0.35)))
  })

  return Fn(([cIn, world, face, surface]) => {
    const c = cIn.toVar()
    const pier = uPierLamp.sub(world)
    If(surface.equal(float(emitter.lens)), () => {
      c.assign(lighthouseGlass(c, world))
    }).ElseIf(surface.equal(float(emitter.signal)), () => {
      c.assign(mix(c, signalGold, marker.mul(0.86)))
    }).ElseIf(surface.equal(float(emitter.guide)), () => {
      const wick = float(1.0).sub(smoothstep(0.026, 0.08, abs(pier.y)))
      c.assign(mix(c.add(vec3(0.08, 0.07, 0.05)), mix(amber, warmWhite, wick), min(guide, 1.0)))
    }).ElseIf(surface.equal(float(emitter.lower)).or(surface.equal(float(emitter.upper))), () => {
      const isLower = surface.equal(float(emitter.lower))
      const paneXY = select(isLower, lowerPane.xy, upperPane.xy)
      const d = world.xy.sub(paneXY)
      const center = float(1.0).sub(smoothstep(0.02, 0.16, length(d)))
      c.assign(mix(c, mix(roomGold, warmWhite, center.mul(0.56)), indoor.mul(select(isLower, float(1.0), float(0.82)))))
    }).Else(() => {
      If(guide.greaterThan(0.0).and(abs(pier.z).lessThan(2.0)).and(abs(pier.x).lessThan(2.0)), () => {
        const dx = vec3(uLampOffset, 0.0, 0.0)
        const pools = vec2(pool(pier.sub(dx), face), pool(pier.add(dx), face)).toVar()
        const post = vec2(abs(pier.x).sub(uLampOffset), pier.z)
        If(abs(world.y.sub(deck)).lessThan(0.003).and(face.y.greaterThan(0.5)), () => {
          const visibility = deckLights(pier.xz.negate())
          const base = smoothstep(0.084, 0.153, max(abs(post.x), abs(post.y)))
          c.mulAssign(float(1.0).sub(float(0.21).mul(min(guide, 1.0)).mul(float(1.0).sub(base))))
          pools.mulAssign(float(0.07).add(visibility.mul(0.93)).mul(base))
        })
        const underHood = exp(float(-39.0).mul(dot(post, post).add(pier.y.mul(pier.y))))
        const spill = smoothstep(0.38, 0.67, world.y).toVar()
        If(world.y.lessThan(0.38).and(abs(pier.x).greaterThan(0.73)), () => {
          pools.mulAssign(waterLights(pier.xz.negate()))
          spill.assign(0.45)
        })
        c.addAssign(amber.mul(guide).mul(pools.x.add(pools.y).mul(1.08).add(underHood.mul(0.24))).mul(spill))
      })
      const d = uLantern.sub(world)
      If(abs(d.x).lessThanEqual(1.7).and(abs(d.z).lessThanEqual(1.7)).and(world.y.greaterThanEqual(2.8)), () => {
        If(indoor.greaterThan(0.0).and(world.z.greaterThan(0.62)).and(world.y.lessThan(4.92)), () => {
          c.addAssign(roomGold.mul(indoor).mul(windowSpill(lowerPane, world, face).add(windowSpill(upperPane, world, face).mul(0.82))))
        })
        If(light.greaterThan(0.0).and(world.y.greaterThan(4.48)), () => {
          c.addAssign(amber.mul(light).mul(float(1.0).sub(day.mul(0.89)).add(night.mul(0.34))).mul(galleryLight(d.negate(), world, face)))
        })
      })
    })
    return c
  })
}

// Three front-facing glass shells in one batch. Opaque frames, reflectors
// and filaments use the normal depth buffer in both views.
export function createGlazing(uniforms) {
  const pane = new THREE.PlaneGeometry(1, 1)
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.index = pane.index
  geometry.setAttribute('position', pane.attributes.position)
  geometry.instanceCount = 8 + 2 * 4

  const { lantern: uLantern, pierLamp: uPierLamp, lampOffset: uLampOffset, light, guide, day, night, bearing } = uniforms
  const { amber } = lampColors

  const smallExpr = select(instanceIndex.lessThan(8), float(0.0), float(1.0))
  const angleExpr = float(instanceIndex).mul(0.7853981634).mul(float(1.0).add(smallExpr)).add(float(1.0).sub(smallExpr).mul(paneAngle))
  const faceExpr = vec3(sin(angleExpr), 0.0, cos(angleExpr))

  const vPoint = varying(positionLocal, 'vGlassPoint')
  const vFace = varying(faceExpr, 'vGlassFace')
  const vSmall = varying(smallExpr, 'vGlassSmall').setInterpolation('flat')

  const material = new THREE.NodeMaterial()
  material.transparent = true
  material.depthWrite = false
  material.fog = false
  material.vertexNode = Fn(() => {
    const dx = select(instanceIndex.lessThan(12), uLampOffset.negate(), uLampOffset)
    const center = mix(uLantern, uPierLamp.add(vec3(dx, 0.0, 0.0)), smallExpr)
    const radius = mix(float(gallery.panes), float(0.088), smallExpr)
    const width = mix(float(gallery.panes * cornerRatio * 2), float(0.176), smallExpr)
    const tangent = vec3(faceExpr.z, 0.0, faceExpr.x.negate())
    const world = center.add(faceExpr.mul(radius)).add(tangent.mul(positionLocal.x).mul(width)).toVar()
    world.y.addAssign(positionLocal.y.mul(mix(float(0.95), float(0.152), smallExpr)))
    return cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(world, 1.0))
  })()
  material.fragmentNode = Fn(() => {
    const side = abs(vFace.x)
    const edge = smoothstep(0.32, 0.49, abs(vPoint.y))
    const paneColor = mix(vec3(0.36, 0.52, 0.66), vec3(0.16, 0.24, 0.4), night).add(vec3(0.11, 0.12, 0.13).mul(side)).toVar()
    const out = vec4(0.0).toVar()
    If(vSmall.greaterThan(0.5), () => {
      const scatter = guide.mul(float(1.0).sub(side.mul(0.32)).sub(edge.mul(0.29)))
      paneColor.assign(mix(paneColor, amber, min(scatter, 1.0)))
      out.assign(vec4(paneColor, min(float(0.24).add(side.mul(0.14)).add(scatter.mul(0.26)), 1.0)))
    }).Else(() => {
      const angle = max(dot(vFace.xz, bearing), 0.0)
      const hot = light.mul(float(1.0).sub(day.mul(0.66)).add(night.mul(0.18))).mul(float(0.35).add(angle.mul(0.65)))
      paneColor.assign(mix(paneColor, vec3(1.0, 0.62, 0.21), min(hot, 1.0)))
      out.assign(vec4(paneColor, float(0.14).add(side.mul(0.08)).add(edge.mul(0.09)).add(hot.mul(0.19))))
    })
    return out
  })()

  const glass = new THREE.Mesh(geometry, material)
  glass.frustumCulled = false
  glass.layers.enable(1)
  return glass
}

// A single depth-tested batch: one world-space shaft and six small halos.
export function createLightEffects(uniforms) {
  const plane = new THREE.PlaneGeometry(2, 2)
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.index = plane.index
  geometry.setAttribute('position', plane.attributes.position)
  const anchors = new Float32Array([
    ...lantern, ...lantern,
    pierLamp.x - lampOffset, pierLamp.y, pierLamp.z,
    pierLamp.x + lampOffset, pierLamp.y, pierLamp.z,
    ...windows[0], ...windows[1], ...signal,
  ])
  // Halo radius, depth to front of housing, source type.
  const effectsData = new Float32Array([
    0, 0, 0, 2.05, .41, 1,
    .64, .055, 2, .64, .055, 2,
    .39, .055, 3, .36, .055, 4, .33, .14, 5,
  ])
  geometry.setAttribute('anchor', new THREE.InstancedBufferAttribute(anchors, 3))
  geometry.setAttribute('effect', new THREE.InstancedBufferAttribute(effectsData, 3))
  geometry.instanceCount = anchors.length / 3

  const { lantern: uLantern, light, day, night, guide, indoor, marker, bearing } = uniforms
  const { amber, warmWhite, roomGold, signalGold } = lampColors
  const { beamAxis, beamWidth, beamAt } = createBeamHelpers(uniforms)

  const anchorAttr = attribute('anchor', 'vec3')
  const effectAttr = attribute('effect', 'vec3')
  const isBeam = effectAttr.z.equal(0.0)
  const deltaExpr = select(isBeam, vec2(positionLocal.x.add(1.0).mul(7.3), positionLocal.y.mul(2.8)), positionLocal.xy)
  const vDelta = varying(deltaExpr, 'vEffectDelta')
  const vSource = varying(effectAttr.z, 'vEffectSource').setInterpolation('flat')

  const material = new THREE.NodeMaterial()
  material.transparent = true
  material.depthWrite = false
  material.blending = THREE.AdditiveBlending
  material.fog = false
  material.vertexNode = Fn(() => {
    const out = vec4(0.0).toVar()
    If(isBeam, () => {
      const point = anchorAttr.add(beamAxis().mul(deltaExpr.x)).add(beamWidth().mul(deltaExpr.y))
      out.assign(cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(point, 1.0)))
    }).Else(() => {
      const center = cameraViewMatrix.mul(vec4(anchorAttr, 1.0)).toVar()
      center.xy.addAssign(deltaExpr.mul(effectAttr.x))
      // Bias only to the glass, not past the rails or foreground trees.
      center.xyz.mulAssign(float(1.0).add(effectAttr.y.div(center.z)))
      out.assign(cameraProjectionMatrix.mul(center))
    })
    return out
  })()
  material.fragmentNode = Fn(() => {
    const color = vec3(0.0).toVar()
    If(vSource.equal(0.0), () => {
      color.assign(mix(warmWhite, vec3(1.0, 0.81, 0.54), night).mul(0.235).mul(beamAt(vDelta)))
    }).Else(() => {
      const d2 = dot(vDelta, vDelta)
      const glow = float(0.58).mul(exp(d2.mul(-5.0))).add(float(0.42).mul(exp(d2.mul(-26.0)))).mul(float(1.0).sub(smoothstep(0.6, 1.0, d2)))
      If(vSource.equal(1.0), () => {
        const pass = smoothstep(0.88, 1.0, dot(normalize(cameraPosition.xz.sub(uLantern.xz)), bearing))
        color.assign(mix(amber, warmWhite, exp(d2.mul(-23.0))).mul(float(0.53).add(pass.mul(0.18))).mul(glow))
      }).ElseIf(vSource.equal(2.0), () => {
        color.assign(amber.mul(0.44).mul(guide).mul(glow))
      }).ElseIf(vSource.equal(5.0), () => {
        color.assign(signalGold.mul(0.28).mul(marker).mul(glow))
      }).Else(() => {
        color.assign(roomGold.mul(select(vSource.equal(3.0), float(0.18), float(0.15))).mul(indoor).mul(glow))
      })
    })
    If(vSource.lessThanEqual(1.0), () => {
      color.mulAssign(light.mul(float(0.48).add(light.mul(0.52))).mul(float(1.0).sub(day.mul(0.92)).add(night.mul(0.42))))
    })
    return vec4(color, 1.0)
  })()

  const effects = new THREE.Mesh(geometry, material)
  effects.frustumCulled = false
  effects.renderOrder = 1
  return effects
}
