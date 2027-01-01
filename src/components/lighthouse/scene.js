import * as THREE from 'three/webgpu'
import {
  Fn, If, abs, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix,
  clamp, cos, dot, exp, float, max, min, mix, normalLocal, normalize, positionLocal,
  pow, select, sin, smoothstep, texture, uniform, varying, varyingProperty, vec2, vec3, vec4,
} from 'three/tsl'
import { buildLandscape, randomSequence, tenderCleatX, tenderPivot } from './landscape.js'
import { createSurfaceAtlas, grain, grainLayers, plain } from './surfaceAtlas.js'
import { createView } from './view.js'
import { createFrameBudget, drawingScale } from './quality.js'
import { createTower } from './tower.js'
import { createPierVisibility } from './pierShadows.js'
import { createMountains } from './mountains.js'
import { createAtmosphere, createShadowAt, createShadows } from './atmosphere.js'
import { createSky } from './sky.js'
import { createSkyAtlas } from './skyAtlas.js'
import { createBeamSweep, createGlazing, createLightEffects, createLights, createLocalLight, lampColors } from './lights.js'
import { createVoxelBirds, createVoxelFireflies } from './voxelLife.js'
import { createWater } from './water.js'
import { createWordmark } from './wordmark.js'

const rot2 = (v, c, s) => vec2(c.mul(v.x).add(s.mul(v.y)), s.negate().mul(v.x).add(c.mul(v.y)))

// The scene uses a painted, display-referred palette throughout both passes.
// Keep the same RGB values in the reflection texture as on the canvas.
function shorelineMaterial(uniforms, surfaceAtlas) {
  const {
    time, tenderPose, night, day, dawn, dusk, sun, sunSlope, keyColor, mist,
    shadowDepth, lightMatrix, shadowTexel,
  } = uniforms
  const shadowAt = createShadowAt(shadowDepth, lightMatrix, shadowTexel)
  const localLight = createLocalLight(uniforms)
  const beamSweep = createBeamSweep(uniforms)

  const centerKindAttr = attribute('centerKind', 'vec4')
  const sizeGrainAttr = attribute('sizeGrain', 'vec4')
  const centerAttr = centerKindAttr.xyz
  const sizeAttr = sizeGrainAttr.xyz
  const kindAttr = centerKindAttr.w
  const grainAttr = sizeGrainAttr.w
  const frontAttr = attribute('front', 'vec3')
  const sideAttr = attribute('side', 'vec3')
  const topAttr = attribute('top', 'vec3')
  const ambientAttr = attribute('ambient', 'vec4')

  const vWorld = varyingProperty('vec3', 'vShoreWorld')
  const vFace = varyingProperty('vec3', 'vShoreFace')
  const vPaint = varyingProperty('vec3', 'vShorePaint')
  const vGrainUV = varyingProperty('vec2', 'vShoreGrainUV')
  const vHeight = varyingProperty('float', 'vShoreHeight')
  const vAO = varyingProperty('float', 'vShoreAO')
  const vBelowTop = varyingProperty('float', 'vShoreBelowTop')
  const vBoardEdge = varyingProperty('float', 'vShoreBoardEdge')

  const isBarkCap = grainAttr.equal(float(grain.bark)).and(normalLocal.y.greaterThan(0.5))
  const vCapColor = varying(topAttr, 'vShoreCapColor').setInterpolation('flat')
  const vSurface = varying(kindAttr, 'vShoreSurface').setInterpolation('flat')
  const vLayer = varying(select(isBarkCap, float(grain.rings), grainAttr), 'vShoreLayer').setInterpolation('flat')

  const material = new THREE.NodeMaterial()
  material.fog = false
  material.vertexNode = Fn(() => {
    const world = centerAttr.add(positionLocal.mul(sizeAttr)).toVar()
    const basePaint = select(
      normalLocal.y.greaterThan(0.5),
      topAttr,
      select(normalLocal.x.greaterThan(0.5), sideAttr, frontAttr),
    )
    const paint = select(normalLocal.y.lessThan(-0.5), basePaint.mul(0.73), basePaint)
    const face = normalLocal.toVar()

    // Box projection in metres: adjacent rock faces line up, and a long
    // board has the same grain pitch as a short one. No camera-space UVs.
    const uv = select(
      abs(normalLocal.y).greaterThan(0.5),
      world.xz,
      select(abs(normalLocal.x).greaterThan(0.5), world.zy, world.xy),
    )
    const isFoliageGrain = grainAttr.equal(float(grain.needles)).or(grainAttr.equal(float(grain.leaves)))
    const isBarkGrain = grainAttr.equal(float(grain.bark)).or(grainAttr.equal(float(grain.birch)))
    const pitch = select(isBarkGrain, float(0.68), select(isFoliageGrain, float(1.28), float(1.04)))
    const grainUV = select(isBarkCap, positionLocal.xz.add(0.5), uv.div(pitch))

    // Continuous world-space breeze for foliage (kind 5):
    // - Ground grass/ferns (size.y < 0.25) pin their roots at 0 so they never detach from soil.
    // - Stacked tree crowns sample continuous world.xyz so shared tier vertices never shear apart.
    If(kindAttr.equal(5.0), () => {
      const isGroundPlant = sizeAttr.y.lessThan(0.25)
      const gust = time.mul(1.42).add(world.x.mul(0.42)).add(world.z.mul(0.32))
      const sway = sin(gust).mul(0.7).add(sin(gust.mul(2.1).add(1.2)).mul(0.3))
      const plantWeight = positionLocal.y.add(0.5)
      const crownAmp = clamp(world.y.sub(1.15).mul(0.0085), 0.0, 0.024)
      const amp = select(isGroundPlant, plantWeight.mul(0.015), crownAmp)
      world.x.addAssign(sway.mul(amp))
      world.z.addAssign(cos(gust.mul(0.85)).mul(amp).mul(0.42))
    })

    // Subtle multi-frequency wave bobbing & roll for the moored tender
    // (kind 10) and weighted tether sway for its mooring line (kind 11).
    If(kindAttr.greaterThan(9.5), () => {
      const w = select(kindAttr.greaterThan(10.5), clamp(centerAttr.x.sub(tenderCleatX).div(0.30), 0.0, 1.0), float(1.0))
      const roll = tenderPose.z.mul(w)
      const pitchAngle = tenderPose.w.mul(w)
      const pivot = vec3(tenderPivot.x, tenderPivot.y, tenderPivot.z)
      const p = world.sub(pivot).toVar()
      const cr = cos(roll)
      const sr = sin(roll)
      p.xy.assign(rot2(p.xy, cr, sr))
      const cp = cos(pitchAngle)
      const sp = sin(pitchAngle)
      p.yz.assign(rot2(p.yz, cp, sp))
      world.assign(p.add(pivot).add(vec3(tenderPose.xy.mul(w), 0.0)))
      face.xy.assign(rot2(face.xy, cr, sr))
      face.yz.assign(rot2(face.yz, cp, sp))
      face.assign(normalize(face))
    })

    const coord = positionLocal.xz.add(0.5)
    const row = mix(ambientAttr.xz, ambientAttr.yw, coord.x)
    const ao = mix(float(1.0), mix(row.x, row.y, coord.y), select(normalLocal.y.greaterThan(0.5), float(1.0), float(0.45)))

    vWorld.assign(world)
    vFace.assign(face)
    vPaint.assign(paint)
    vGrainUV.assign(grainUV)
    vHeight.assign(positionLocal.y.add(0.5))
    vAO.assign(ao)
    vBelowTop.assign(float(0.5).sub(positionLocal.y).mul(sizeAttr.y))
    vBoardEdge.assign(positionLocal.z)

    return cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(world, 1.0))
  })()

  material.fragmentNode = Fn(() => {
    // Sample mipmapped surface atlas and shadow map in uniform control flow (.toVar() prevents inlining).
    const atlasSample = texture(surfaceAtlas, vGrainUV).depth(clamp(vLayer, 0.0, grainLayers - 1)).r.toVar()
    const shadowSample = shadowAt(vWorld, vFace).toVar()

    // Full relief within six units. Fade to plain silhouettes at 25,
    // using the same world depth for the camera and its reflection.
    const t = clamp(float(25.0).sub(cameraPosition.z.sub(vWorld.z)).div(19.0), 0.0, 1.0)
    const detail = t.mul(t).mul(float(1.7).sub(t.mul(0.7)))
    const foliage = vLayer.equal(float(grain.needles)).or(vLayer.equal(float(grain.leaves)))
    const grainDetail = select(foliage, mix(detail, t, 0.45), detail)

    const tone = atlasSample.sub(128.0 / 255.0).mul(0.46)
    const timberEdge = select(
      vLayer.equal(float(grain.timber)).and(vFace.y.greaterThan(0.5)),
      float(1.0).sub(float(0.09).mul(smoothstep(0.39, 0.5, abs(vBoardEdge)))),
      float(1.0),
    )
    const grained = mix(vPaint, vPaint.mul(timberEdge).mul(float(1.0).add(tone)), grainDetail)
    const plainPixel = cameraPosition.y.lessThan(0.0).or(vLayer.equal(float(plain))).or(grainDetail.lessThanEqual(0.0))
    const c = select(plainPixel, vPaint, grained).toVar()

    const up = max(vFace.y, 0.0)
    const incidence = max(dot(vFace, sun), 0.0)
    const shadow = select(incidence.greaterThan(0.0), shadowSample, float(0.0))
    const direct = float(1.0).sub(shadow).mul(smoothstep(0.0, 0.36, incidence))

    const contact = vAO.mul(float(0.91).add(vHeight.mul(0.09))).mul(float(0.77).add(smoothstep(0.0, 0.54, vWorld.y).mul(0.23))).toVar()
    If(vSurface.equal(4.0), () => {
      contact.mulAssign(float(0.71).add(smoothstep(0.0, 0.36, vHeight).mul(0.29)))
    })
    If(foliage, () => {
      contact.mulAssign(float(1.0).sub(float(0.075).mul(detail).mul(float(1.0).sub(smoothstep(0.0, 0.65, vHeight)))))
    })

    // Only the cap and its shallow fringe are green. The exposed
    // earth below keeps the same brown in daylight and moonlight.
    const turf = float(0.0).toVar()
    If(vSurface.equal(7.0), () => {
      // Use the same stepped texels for the grass fringe and its surface colour.
      const fringe = atlasSample.sub(0.5).mul(0.32).add(0.057)
      turf.assign(float(1.0).sub(smoothstep(fringe, fringe.add(0.008), vBelowTop)))
      If(vFace.y.equal(0.0), () => {
        c.assign(mix(c, vCapColor.mul(0.84), turf))
      })
    })
    If(vSurface.equal(5.0).or(vSurface.equal(7.0)), () => {
      c.mulAssign(mix(vec3(1.0), vec3(1.06, 1.31, 0.96), day.mul(select(vSurface.equal(5.0), float(1.0), turf))))
    })

    const daylight = c.mul(vec3(0.94, 1.0, 1.055)).add(vec3(1.0).sub(c).mul(vec3(0.066, 0.11, 0.109)))
    const midnight = c.mul(vec3(0.41, 0.53, 0.75)).add(vec3(0.012, 0.027, 0.056))
    c.assign(mix(c, midnight, night))
    c.assign(mix(c, daylight, day))
    c.addAssign(vec3(-0.012, 0.024, 0.046).mul(dawn))

    const skyFill = night.mul(float(0.24).add(up.mul(0.54)).add(direct.mul(0.22)))
    If(foliage.or(vSurface.equal(4.0)), () => {
      c.addAssign(skyFill.mul(vec3(0.025, 0.053, 0.066)))
    })
    If(vLayer.equal(float(grain.timber)), () => {
      c.addAssign(skyFill.mul(vec3(0.055, 0.067, 0.083)))
    })

    c.mulAssign(float(1.0).sub(up.mul(float(0.036).add(day.mul(0.11)))))
    c.addAssign(keyColor.mul(direct).mul(vec3(0.055).add(c.mul(0.2))).mul(float(0.62).add(day.mul(0.93))))
    // Subtle cool sky tint in cast shadows so shaded voxels stay crisp & luminous rather than grey.
    c.addAssign(shadow.mul(vec3(0.008, 0.016, 0.034)).mul(float(1.0).sub(night.mul(0.6))))
    c.mulAssign(contact)

    // Subtle BSL-shader backlit translucency (SSS) on sunlit voxel foliage canopies.
    const V = normalize(cameraPosition.sub(vWorld))
    If(foliage, () => {
      const backDot = pow(clamp(dot(V, sun.negate()), 0.0, 1.0), 3.0)
      const sss = backDot.mul(float(1.0).sub(shadow)).mul(float(0.35).add(vHeight.mul(0.65)))
      c.addAssign(keyColor.mul(vec3(0.82, 1.05, 0.62)).mul(sss).mul(float(0.08).add(day.mul(0.07))).mul(float(1.0).sub(night.mul(0.75))))
    })

    // Separate moonlit grass shelves from the cool, much darker wet
    // rock below them, adding crisp wet-rock specular sheen near sea level.
    If(vSurface.equal(6.0).or(vSurface.equal(7.0)), () => {
      const wet = float(1.0).sub(smoothstep(0.075, 0.32, vWorld.y)).mul(float(1.0).sub(up))
      c.mulAssign(float(1.0).sub(night.mul(float(1.0).sub(up)).mul(0.24)).sub(wet.mul(0.17)))
      const H = normalize(sun.add(V))
      const wetSpec = pow(max(dot(vFace, H), 0.0), 36.0).mul(float(1.0).sub(shadow)).mul(incidence).mul(wet)
      c.addAssign(keyColor.mul(wet.mul(incidence).mul(0.048).add(wetSpec.mul(0.12))))
      c.addAssign(night.mul(up).mul(contact).mul(float(0.38).add(direct.mul(0.62))).mul(mix(vec3(0.038, 0.05, 0.08), vec3(0.047, 0.108, 0.13), turf)))
    })

    c.assign(localLight(c, vWorld, vFace, vSurface))
    c.addAssign(beamSweep(vWorld, vFace))

    // A soft shoulder preserves the white wall's two distinct faces.
    const excess = max(c.sub(0.78), 0.0)
    const illuminated = mix(c, min(c, 0.78).add(excess.mul(0.22).div(excess.add(0.22))), day)

    const ray = vWorld.sub(cameraPosition)
    const depth = ray.z.negate()
    const alignment = exp(abs(ray.x.div(depth).add(sunSlope)).mul(-5.2))
    const fog = smoothstep(18.0, 61.0, depth).mul(float(0.77).add(dawn.mul(0.06))).toVar()
    If(vSurface.equal(5.0), () => { fog.mulAssign(float(1.0).sub(day.mul(0.17))) })
    If(vSurface.equal(4.0), () => { fog.mulAssign(0.67) })
    If(vSurface.equal(6.0).or(vSurface.equal(7.0)), () => { fog.mulAssign(float(1.0).sub(night.mul(0.38))) })
    const low = float(1.0).sub(smoothstep(0.25, 3.0, vWorld.y)).mul(smoothstep(43.0, 60.0, depth))
    fog.addAssign(low.mul(0.075))
    const haze = mist.add(alignment.mul(
      vec3(0.26, 0.087, 0.085).mul(dusk.sub(dawn)).add(vec3(0.16, 0.115, 0.068).mul(dawn)),
    ))
    return vec4(mix(illuminated, haze, fog.mul(float(0.76).add(vAO.mul(0.24)))), 1.0)
  })()

  return material
}

// Lightweight planar reflection shader with full visual parity (foliage green, AO, wet rocks,
// rotating boat normals & analytical lamp spill) while skipping surfaceAtlas & 4-tap shadowAt.
function reflectionMaterial(uniforms) {
  const {
    tenderPose, night, day, dawn, sun, keyColor, mist,
    lantern, pierLamp, lampOffset, light, guide, indoor, marker,
  } = uniforms
  const { amber, roomGold, signalGold } = lampColors

  const centerKindAttr = attribute('centerKind', 'vec4')
  const sizeGrainAttr = attribute('sizeGrain', 'vec4')
  const centerAttr = centerKindAttr.xyz
  const sizeAttr = sizeGrainAttr.xyz
  const kindAttr = centerKindAttr.w
  const frontAttr = attribute('front', 'vec3')
  const sideAttr = attribute('side', 'vec3')
  const topAttr = attribute('top', 'vec3')
  const ambientAttr = attribute('ambient', 'vec4')

  const vWorld = varyingProperty('vec3', 'vRefWorld')
  const vFace = varyingProperty('vec3', 'vRefFace')
  const vPaint = varyingProperty('vec3', 'vRefPaint')
  const vAO = varyingProperty('float', 'vRefAO')
  const vSurface = varying(kindAttr, 'vRefSurface').setInterpolation('flat')

  const material = new THREE.NodeMaterial()
  material.fog = false
  material.vertexNode = Fn(() => {
    const world = centerAttr.add(positionLocal.mul(sizeAttr)).toVar()
    const basePaint = select(
      normalLocal.y.greaterThan(0.5),
      topAttr,
      select(normalLocal.x.greaterThan(0.5), sideAttr, frontAttr),
    )
    const paint = select(normalLocal.y.lessThan(-0.5), basePaint.mul(0.73), basePaint)
    const face = normalLocal.toVar()
    If(kindAttr.greaterThan(9.5), () => {
      const w = select(kindAttr.greaterThan(10.5), clamp(centerAttr.x.sub(tenderCleatX).div(0.30), 0.0, 1.0), float(1.0))
      const roll = tenderPose.z.mul(w)
      const pitchAngle = tenderPose.w.mul(w)
      const pivot = vec3(tenderPivot.x, tenderPivot.y, tenderPivot.z)
      const p = world.sub(pivot).toVar()
      const cr = cos(roll), sr = sin(roll)
      p.xy.assign(rot2(p.xy, cr, sr))
      const cp = cos(pitchAngle), sp = sin(pitchAngle)
      p.yz.assign(rot2(p.yz, cp, sp))
      world.assign(p.add(pivot).add(vec3(tenderPose.xy.mul(w), 0.0)))
      face.xy.assign(rot2(face.xy, cr, sr))
      face.yz.assign(rot2(face.yz, cp, sp))
      face.assign(normalize(face))
    })
    const coord = positionLocal.xz.add(0.5)
    const row = mix(ambientAttr.xz, ambientAttr.yw, coord.x)
    const ao = mix(float(1.0), mix(row.x, row.y, coord.y), select(normalLocal.y.greaterThan(0.5), float(1.0), float(0.45)))

    vWorld.assign(world)
    vFace.assign(face)
    vPaint.assign(paint)
    vAO.assign(ao)
    return cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(world, 1.0))
  })()

  material.fragmentNode = Fn(() => {
    const c = vPaint.toVar()
    const up = max(vFace.y, 0.0)
    const incidence = max(dot(vFace, sun), 0.0)
    const direct = smoothstep(0.0, 0.36, incidence)
    const contact = vAO.mul(float(0.77).add(smoothstep(0.0, 0.54, vWorld.y).mul(0.23)))

    // Match main pass daytime foliage & grass tinting so reflected trees never shift hue.
    If(vSurface.equal(5.0).or(vSurface.equal(7.0)), () => {
      c.mulAssign(mix(vec3(1.0), vec3(1.06, 1.31, 0.96), day.mul(select(vSurface.equal(5.0), float(1.0), up))))
    })

    const daylight = c.mul(vec3(0.94, 1.0, 1.055)).add(vec3(1.0).sub(c).mul(vec3(0.066, 0.11, 0.109)))
    const midnight = c.mul(vec3(0.41, 0.53, 0.75)).add(vec3(0.012, 0.027, 0.056))
    c.assign(mix(c, midnight, night))
    c.assign(mix(c, daylight, day))
    c.addAssign(vec3(-0.012, 0.024, 0.046).mul(dawn))
    c.mulAssign(float(1.0).sub(up.mul(float(0.036).add(day.mul(0.11)))))
    c.addAssign(keyColor.mul(direct).mul(vec3(0.055).add(c.mul(0.2))).mul(float(0.62).add(day.mul(0.93))))
    c.mulAssign(contact)

    // Wet shoreline rock darkening matching main pass.
    If(vSurface.equal(6.0).or(vSurface.equal(7.0)), () => {
      const wet = float(1.0).sub(smoothstep(0.075, 0.32, vWorld.y)).mul(float(1.0).sub(up))
      c.mulAssign(float(1.0).sub(night.mul(float(1.0).sub(up)).mul(0.24)).sub(wet.mul(0.17)))
    })

    // Match emitters & cheap analytical warm lamp spill on pier/gallery without texture fetches.
    If(vSurface.equal(1.0), () => {
      c.assign(mix(c, vec3(1.0, 0.85, 0.52), light.mul(float(1.0).sub(day.mul(0.34)))))
    }).ElseIf(vSurface.equal(2.0), () => {
      c.assign(mix(c, vec3(1.0, 0.72, 0.36), min(guide, 1.0)))
    }).ElseIf(vSurface.equal(3.0), () => {
      c.assign(mix(c, signalGold, marker.mul(0.86)))
    }).ElseIf(vSurface.equal(8.0).or(vSurface.equal(9.0)), () => {
      c.assign(mix(c, roomGold.mul(1.12), indoor))
    }).Else(() => {
      const pier = pierLamp.sub(vWorld)
      If(guide.greaterThan(0.0).and(abs(pier.x).lessThan(2.0)).and(abs(pier.z).lessThan(2.0)), () => {
        const dx = vec3(lampOffset, 0.0, 0.0)
        const a = pier.sub(dx), b = pier.add(dx)
        const glow = exp(dot(a, a).mul(-1.75)).add(exp(dot(b, b).mul(-1.75)))
        c.addAssign(amber.mul(guide).mul(glow).mul(smoothstep(0.35, 0.68, vWorld.y)).mul(0.55))
      })
      const d = lantern.sub(vWorld)
      If(light.greaterThan(0.0).and(vWorld.y.greaterThan(4.48)).and(abs(d.x).lessThan(1.7)).and(abs(d.z).lessThan(1.7)), () => {
        c.addAssign(amber.mul(light).mul(float(1.0).sub(day.mul(0.89)).add(night.mul(0.34))).mul(exp(dot(d, d).mul(-0.68))).mul(0.45))
      })
    })

    const depth = max(cameraPosition.z.sub(vWorld.z), 0.1)
    const fog = smoothstep(18.0, 61.0, depth).mul(float(0.75).add(dawn.mul(0.06)))
    return vec4(mix(c, mist, fog), 1.0)
  })()

  return material
}

// One pose drives the hull, mooring, mirror and water contact.
function moveTender(pose, t) {
  pose.set(
    .009 * Math.sin(t * .67 + .9) + .005 * Math.cos(t * 1.37),
    .020 * Math.sin(t * 1.16 + .4) + .011 * Math.sin(t * 1.79 + 2.1) + .006 * Math.cos(t * .73),
    .034 * Math.sin(t * 1.07 + 1.3) + .017 * Math.cos(t * 1.83 + .5),
    .020 * Math.sin(t * .89 + 2.7) + .010 * Math.sin(t * 1.61),
  )
}

export async function createScene(canvas, props, onDeviceLost) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, alpha: false, stencil: false })
  const initPromise = renderer.init()

  // Build pure-JS geometry, procedural atlases, and TSL node graphs while the
  // browser asynchronously acquires the GPU adapter and device.
  const scene = new THREE.Scene()
  const view = createView()
  const atmosphere = createAtmosphere(props.hour ?? props.atmosphere)
  const shadows = createShadows()
  const budget = createFrameBudget()
  const reflection = new THREE.RenderTarget(1, 1)
  const level = () => props.lit ? props.brightness / 100 : 0
  const lights = createLights(level())
  const surfaceAtlas = createSurfaceAtlas(randomSequence(86071))
  const skyAtlas = createSkyAtlas()

  const { mesh: shore, mirrorCount, coastMap } = buildLandscape(null)
  const fullCount = shore.geometry.instanceCount
  const pierVisibility = createPierVisibility(shore.geometry)
  const uniforms = {
    time: uniform(0),
    tenderPose: uniform(new THREE.Vector4()),
    ...lights.uniforms,
    ...atmosphere.uniforms,
    ...shadows.uniforms,
    coastMap,
    pierVisibility,
  }
  const coastMaterial = shorelineMaterial(uniforms, surfaceAtlas)
  const mirrorMaterial = reflectionMaterial(uniforms)
  shore.material = coastMaterial
  const tower = createTower(coastMaterial)
  const sky = createSky(uniforms, skyAtlas)
  const effects = createLightEffects(uniforms)
  const water = createWater(uniforms, reflection)
  const mountains = createMountains(uniforms)
  const birds = createVoxelBirds(uniforms)
  const fireflies = createVoxelFireflies(uniforms)
  const title = createWordmark(props.heading, uniforms)
  scene.add(shore, tower, ...mountains, ...water, sky, createGlazing(uniforms), effects, birds, fireflies, title.mesh)
  // The static tower shares the coast shader and its light-space depth pass.
  for (const mesh of [shore, tower]) {
    mesh.layers.enable(1)
    mesh.layers.enable(2)
  }

  let disposed = false
  let pointerX = 0, pointerY = 0
  let pixelWidth, pixelHeight, profile, renderScale
  let mirrorYaw = 0, mirrorPitch = 0, nextMirror = 0
  const gpuTimer = new THREE.GPUTimer(renderer)
  let canTime = false
  let timing = false, nextSample = 0

  function restore() {
    shadows.invalidate()
    nextMirror = 0
  }

  function dispose() {
    disposed = true
    mirrorMaterial.dispose()
    title.dispose()
    skyAtlas.dispose()
    surfaceAtlas.dispose()
    pierVisibility.dispose()
    coastMap.dispose()
    for (const mesh of scene.children) {
      mesh.geometry.dispose()
      if (mesh !== tower && mesh !== mountains[1]) mesh.material.dispose()
    }
    canvas.removeEventListener('webglcontextrestored', restore)
    shadows.dispose()
    reflection.dispose()
    try { renderer.dispose() } catch {}
  }

  try {
    await initPromise
  } catch (error) {
    dispose()
    throw error
  }
  // Output display-referred RGB directly (no tone mapping or extra sRGB copy pass).
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.toneMapping = THREE.NoToneMapping
  renderer.setClearColor(0, 0)
  canTime = renderer.hasFeature('timestamp-query')

  // Precompile main-pass pipelines asynchronously so the first draw does not stall the main thread.
  try {
    await renderer.compileAsync(scene, view.camera)
  } catch {}

  function applyBudget(scale) {
    profile = budget.effects
    renderScale = scale
    const ratio = drawingScale(pixelWidth, pixelHeight, scale)
    const w = Math.max(1, Math.round(pixelWidth * ratio))
    const h = Math.max(1, Math.round(pixelHeight * ratio))
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
    reflection.setSize(Math.ceil(w * profile.mirror), Math.ceil(h * profile.mirror))
    shadows.resize(profile.shadow)
    nextMirror = 0
  }

  function resize(w, h, crop, pw, ph) {
    view.resize(w, h, crop)
    pixelWidth = pw
    pixelHeight = ph
    budget.resize(pw, ph)
    renderScale = null
  }

  function fitHeading(x, y, width, height) {
    view.orbit(0, 0)
    title.fit(view.camera, x, y, width, height)
  }

  canvas.addEventListener('webglcontextrestored', restore)
  renderer.onDeviceLost = (info) => {
    if (disposed || info?.reason === 'destroyed') return
    console.warn('Lighthouse GPU device lost:', info?.message || info?.reason)
    onDeviceLost?.(info)
  }

  function drawScene(dt, still) {
    const t = still ? 0 : uniforms.time.value + dt
    uniforms.time.value = t
    moveTender(uniforms.tenderPose.value, t)
    const blend = still ? 1 : 1 - Math.exp(-dt * 5)
    const colorBlend = still ? 1 : 1 - Math.exp(-dt * 3.8)
    pointerX += (props.pointerX - pointerX) * blend
    pointerY += (props.pointerY - pointerY) * blend
    const { light, guide, indoor, marker, sun, day, night } = uniforms
    atmosphere.update(props.hour ?? props.atmosphere, colorBlend)
    lights.update(level(), still ? 1 : 1 - Math.exp(-dt * 8), day.value, night.value, t)
    shadows.render(renderer, scene, sun.value)
    effects.visible = light.value > 0 || guide.value > 0 || indoor.value > 0 || marker.value > 0
    birds.visible = night.value < 0.92
    fireflies.visible = day.value < 0.95

    const yaw = still ? 0 : 0.032 * Math.sin(t * 0.43) - 0.13 * pointerX
    const pitch = still ? 0 : 0.009 * Math.sin(t * 0.32) + 0.018 * pointerY
    view.orbit(yaw, pitch)
    title.place(view.camera, still)
    // Only bust the mirror cache on deliberate pointer motion, not subtle idle breathing.
    const moved = Math.abs(yaw - mirrorYaw) + Math.abs(pitch - mirrorPitch) > 0.012
    if (still || moved || t + .001 >= nextMirror) {
      shore.geometry.instanceCount = mirrorCount
      shore.material = tower.material = mirrorMaterial
      renderer.setRenderTarget(reflection)
      renderer.render(scene, view.mirrored)
      shore.material = tower.material = coastMaterial
      shore.geometry.instanceCount = fullCount
      mirrorYaw = yaw
      mirrorPitch = pitch
      const interval = 1 / profile.mirrorFps
      nextMirror = !still && !moved && nextMirror > 0 && Math.abs(t - nextMirror) < interval
        ? nextMirror + interval : t + interval
    }
    renderer.setRenderTarget(null)
    renderer.render(scene, view.camera)
  }

  function render(now, dt, still) {
    const scale = still ? 1 : budget.scale
    if (profile !== budget.effects || renderScale !== scale) applyBudget(scale)
    if (!canTime || still || timing || now < nextSample || !budget.sampling) {
      drawScene(dt, still)
      return
    }

    // Sample all passes in this frame without waiting for GPU readback.
    gpuTimer.begin()
    try {
      drawScene(dt, still)
    } finally {
      timing = true
      nextSample = now + 215
      gpuTimer.end().then(result => {
        if (result === null) canTime = false
        else if (!disposed && result.delta > 0) budget.recordGpu(now, result.delta)
        timing = false
      }, () => {
        timing = false
        canTime = false
      })
    }
  }

  return { resize, fitHeading, render, budget, dispose }
}
