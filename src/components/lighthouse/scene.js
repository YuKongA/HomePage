import * as THREE from 'three'
import { buildLandscape, randomSequence, tenderCleatX, tenderPivot } from './landscape.js'
import { createSurfaceAtlas, grain, plain } from './surfaceAtlas.js'
import { createView } from './view.js'
import { createFrameBudget } from './quality.js'
import { createTower } from './tower.js'
import { createPierVisibility } from './pierShadows.js'
import { createMountains } from './mountains.js'
import { createAtmosphere, createShadows, shadowGLSL } from './atmosphere.js'
import { createSky } from './sky.js'
import { createGlazing, createLights, createLightEffects, localLightGLSL } from './lights.js'
import { createWater } from './water.js'

// The scene uses a painted, display-referred palette throughout both passes.
// Keep the same RGB values in the reflection texture as on the canvas.
function shorelineMaterial(uniforms) {
  const surfaceAtlas = createSurfaceAtlas(randomSequence(86071))
  const surfaceVaryings = `
    varying vec3 world, paint, face;
    varying vec2 grainUV;
    flat varying vec3 capColor;
    flat varying float surface, layer;
    varying float height, ao, belowTop, boardEdge;`
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, surfaceAtlas: { value: surfaceAtlas } },
    vertexShader: `
      attribute vec3 center, size, front, side, top;
      attribute float kind, grain;
      attribute vec4 ambient;
      uniform vec4 tenderPose;
      ${surfaceVaryings}
      void main() {
        world = center + position*size;
        paint = normal.y > .5 ? top : normal.x > .5 ? side : front;
        if (normal.y < -.5) paint *= .73;
        surface = kind;
        face = normal;
        height = position.y + .5;
        belowTop = (.5-position.y)*size.y;
        boardEdge = position.z;
        capColor = top;
        // Box projection in metres: adjacent rock faces line up, and a long
        // board has the same grain pitch as a short one. No camera-space UVs.
        vec2 uv = abs(normal.y) > .5 ? world.xz : abs(normal.x) > .5 ? world.zy : world.xy;
        float pitch = grain == ${grain.needles}. || grain == ${grain.leaves}. ? 1.28 : 1.04;
        if (grain == ${grain.bark}. || grain == ${grain.birch}.) pitch = .68;
        grainUV = uv/pitch;
        layer = grain;
        if (grain == ${grain.bark}. && normal.y > .5) {
          grainUV = position.xz+.5;
          layer = ${grain.rings}.;
        }
        // Subtle multi-frequency wave bobbing & roll for the moored tender
        // (kind 10) and weighted tether sway for its mooring line (kind 11).
        if (kind > 9.5) {
          float w = kind > 10.5 ? clamp((center.x - ${tenderCleatX.toFixed(3)}) / .30, 0., 1.) : 1.;
          float roll = tenderPose.z * w;
          float pitch = tenderPose.w * w;
          vec3 pivot = vec3(${tenderPivot.x.toFixed(3)}, ${tenderPivot.y.toFixed(3)}, ${tenderPivot.z.toFixed(3)});
          vec3 p = world - pivot;
          float cr = cos(roll), sr = sin(roll);
          p.xy = mat2(cr, -sr, sr, cr) * p.xy;
          float cp = cos(pitch), sp = sin(pitch);
          p.yz = mat2(cp, -sp, sp, cp) * p.yz;
          world = p + pivot + vec3(tenderPose.xy * w, 0.);
          face.xy = mat2(cr, -sr, sr, cr) * face.xy;
          face.yz = mat2(cp, -sp, sp, cp) * face.yz;
          face = normalize(face);
        }
        vec2 coord = position.xz + .5;
        vec2 row = mix(ambient.xz, ambient.yw, coord.x);
        ao = mix(1.,mix(row.x,row.y,coord.y),normal.y > .5 ? 1. : .45);
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      ${shadowGLSL}
      ${surfaceVaryings}
      uniform highp sampler2DArray surfaceAtlas;
      uniform float night, day, dawn;
      uniform vec3 sun, keyColor, mist;
      ${localLightGLSL}
      vec3 pigment(float detail) {
          if (cameraPosition.y < 0. || layer == ${plain}. || detail <= 0.) return paint;
          float tone = (texture(surfaceAtlas,vec3(grainUV,layer)).r-128./255.)*.46;
          vec3 c = paint;
          if (layer == ${grain.timber}. && face.y > .5) {
            c *= 1.-.09*smoothstep(.39,.5,abs(boardEdge));
          }
          return mix(paint,c*(1.+tone),detail);
      }
      vec3 illuminate() {
          // Full relief within six units. Fade to plain silhouettes at 25,
          // using the same world depth for the camera and its reflection.
          float t = clamp((25.-(cameraPosition.z-world.z))/19.,0.,1.);
          float detail = t*t*(1.7-.7*t);
          bool foliage = layer == ${grain.needles}. || layer == ${grain.leaves}.;
          vec3 c = pigment(foliage ? mix(detail,t,.45) : detail);
          float up = max(face.y,0.);
          float incidence = max(dot(face,sun),0.);
          float shadow = incidence > 0. ? shadowAt(world,face) : 0.;
          float direct = (1.-shadow)*smoothstep(0.,.36,incidence);
          float contact = ao * (.91+.09*height) * (.77+.23*smoothstep(0.,.54,world.y));
          if (surface == 4.) contact *= .71+.29*smoothstep(0.,.36,height);
          if (foliage) {
            contact *= 1.-.075*detail*(1.-smoothstep(0.,.65,height));
          }
          // Only the cap and its shallow fringe are green. The exposed
          // earth below keeps the same brown in daylight and moonlight.
          float turf = 0.;
          if (surface == 7.) {
            turf = 1.-smoothstep(.034,.047,belowTop);
            if (face.y == 0.) c = mix(c,capColor*.84,turf);
          }
          if (surface == 5. || surface == 7.) {
            c *= mix(vec3(1.),vec3(1.06,1.31,.96),day*(surface == 5. ? 1. : turf));
          }
          vec3 daylight = c*vec3(.94,1.,1.055) + (1.-c)*vec3(.066,.11,.109);
          vec3 midnight = c*vec3(.41,.53,.75)+vec3(.012,.027,.056);
          c = mix(c,midnight,night);
          c = mix(c,daylight,day);
          c += vec3(-.012,.024,.046)*dawn;
          float skyFill = night*(.24+.54*up+.22*direct);
          if (foliage || surface == 4.) c += skyFill*vec3(.025,.053,.066);
          if (layer == ${grain.timber}.) c += skyFill*vec3(.055,.067,.083);
          c *= 1. - up*(.036+.11*day);
          c += keyColor*direct*(vec3(.055)+.2*c)*(.62+.93*day);
          c *= contact;
          // Separate moonlit grass shelves from the cool, much darker wet
          // rock below them. Preserve the occlusion under trunks and eaves.
          if (surface == 6. || surface == 7.) {
            float wet = (1.-smoothstep(.075,.32,world.y))*(1.-up);
            c *= 1.-night*(1.-up)*.24-.17*wet;
            c += keyColor*.048*wet*incidence;
            c += night*up*contact*(.38+.62*direct)*mix(vec3(.038,.05,.08),vec3(.047,.108,.13),turf);
          }
          c = localLight(c);
          // A soft shoulder preserves the white wall's two distinct faces.
          vec3 excess = max(c-.78,0.);
          return mix(c,min(c,.78)+.22*excess/(.22+excess),day);
      }
      void main() {
        vec3 ray = world - cameraPosition;
        float depth = -ray.z;
        float dusk = 1.-night-day;
        float alignment = exp(-abs(ray.x / depth + sun.x / sun.z)*5.2);
        float fog = smoothstep(18.,61.,depth)*(.77+.06*dawn);
        if (surface == 5.) fog *= 1.-day*.17;
        if (surface == 4.) fog *= .67;
        if (surface == 6. || surface == 7.) fog *= 1.-night*.38;
        float low = (1.-smoothstep(.25,3.,world.y))*smoothstep(43.,60.,depth);
        fog += low * .075;
        vec3 haze = mist+alignment*(vec3(.26,.087,.085)*(dusk-dawn)+vec3(.16,.115,.068)*dawn);
        gl_FragColor = vec4(mix(illuminate(),haze,fog*(.76+.24*ao)),1.);
      }`,
  })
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

export function createScene(canvas, props) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: false })
  renderer.setClearColor(0, 0)
  const scene = new THREE.Scene()
  const view = createView()
  const atmosphere = createAtmosphere(props.hour ?? props.atmosphere)
  const shadows = createShadows()
  const budget = createFrameBudget()
  const reflection = new THREE.WebGLRenderTarget(1, 1)
  const level = () => props.lit ? props.brightness / 100 : 0
  const lights = createLights(level())
  const uniforms = {
    time: { value: 0 },
    tenderPose: { value: new THREE.Vector4() },
    ...lights.uniforms,
    ...atmosphere.uniforms,
    ...shadows.uniforms,
    pierVisibility: { value: null },
  }
  const { mesh: shore, mirrorCount, coastMap } = buildLandscape(shorelineMaterial(uniforms))
  const fullCount = shore.geometry.instanceCount
  uniforms.coastMap = { value: coastMap }
  uniforms.pierVisibility.value = createPierVisibility(shore.geometry)
  const tower = createTower(shore.material)
  const sky = createSky(uniforms)
  const effects = createLightEffects(uniforms)
  const water = createWater(uniforms, reflection)
  const mountains = createMountains(uniforms)
  scene.add(shore, tower, ...mountains, water, sky, createGlazing(uniforms), effects)
  // The static tower shares the coast shader and its light-space depth pass.
  for (const mesh of [shore, tower]) {
    mesh.layers.enable(1)
    mesh.layers.enable(2)
  }

  let pointerX = 0, pointerY = 0
  let width, height, profile
  let mirrorYaw = 0, mirrorPitch = 0, nextMirror = 0

  function applyBudget() {
    profile = budget.profile
    const scale = Math.min(window.devicePixelRatio, 2, Math.sqrt(profile.pixels / (width * height)))
    const w = Math.round(width * scale), h = Math.round(height * scale)
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
    reflection.setSize(Math.ceil(w * profile.mirror), Math.ceil(h * profile.mirror))
    shadows.resize(profile.shadow)
    nextMirror = 0
  }

  function resize(w, h, crop) {
    view.resize(w, h, crop)
    nextMirror = 0
    if (width === w && height === h) return
    width = w
    height = h
    applyBudget()
  }

  function restore() {
    shadows.invalidate()
    nextMirror = 0
  }
  canvas.addEventListener('webglcontextrestored', restore)

  function render(dt, still) {
    if (profile !== budget.profile) applyBudget()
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

    const yaw = still ? 0 : 0.032 * Math.sin(t * 0.43) - 0.13 * pointerX
    const pitch = still ? 0 : 0.009 * Math.sin(t * 0.32) + 0.018 * pointerY
    view.orbit(yaw, pitch)
    const moved = Math.abs(yaw - mirrorYaw) + Math.abs(pitch - mirrorPitch) > .002
    // Direct shadows track every light update; reflections keep their own budget.
    if (still || moved || t + .001 >= nextMirror) {
      shore.geometry.instanceCount = mirrorCount
      renderer.setRenderTarget(reflection)
      renderer.render(scene, view.mirrored)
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

  function dispose() {
    sky.material.uniforms.skyAtlas.value.dispose()
    shore.material.uniforms.surfaceAtlas.value.dispose()
    uniforms.pierVisibility.value.dispose()
    coastMap.dispose()
    for (const mesh of scene.children) {
      mesh.geometry.dispose()
      if (mesh !== tower && mesh !== mountains[1]) mesh.material.dispose()
    }
    canvas.removeEventListener('webglcontextrestored', restore)
    shadows.dispose()
    reflection.dispose()
    renderer.dispose()
  }
  return { resize, render, budget, dispose }
}
