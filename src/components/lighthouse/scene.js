import * as THREE from 'three'
import { buildLandscape, randomSequence, tenderCleatX, tenderPivot } from './landscape.js'
import { createSurfaceAtlas, grain, plain } from './surfaceAtlas.js'
import { createView } from './view.js'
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
      uniform float time;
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
          float dy = (.020 * sin(time * 1.16 + .4) + .011 * sin(time * 1.79 + 2.1) + .006 * cos(time * .73)) * w;
          float dx = (.009 * sin(time * .67 + .9) + .005 * cos(time * 1.37)) * w;
          float roll = (.034 * sin(time * 1.07 + 1.3) + .017 * cos(time * 1.83 + .5)) * w;
          float pitch = (.020 * sin(time * .89 + 2.7) + .010 * sin(time * 1.61)) * w;
          vec3 pivot = vec3(${tenderPivot.x.toFixed(3)}, ${tenderPivot.y.toFixed(3)}, ${tenderPivot.z.toFixed(3)});
          vec3 p = world - pivot;
          float cr = cos(roll), sr = sin(roll);
          p.xy = mat2(cr, -sr, sr, cr) * p.xy;
          float cp = cos(pitch), sp = sin(pitch);
          p.yz = mat2(cp, -sp, sp, cp) * p.yz;
          world = p + pivot + vec3(dx, dy, 0.);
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
      uniform float night, day;
      uniform vec3 sun, keyColor, mist;
      ${localLightGLSL}
      vec3 pigment(float detail) {
          if (layer == ${plain}. || detail <= 0.) return paint;
          float tone = (texture(surfaceAtlas,vec3(grainUV,layer)).r-128./255.)*.52;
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
        float fog = smoothstep(18.,61.,depth)*.77;
        if (surface == 4.) fog *= .67;
        if (surface == 6. || surface == 7.) fog *= 1.-night*.38;
        float low = (1.-smoothstep(.25,3.,world.y))*smoothstep(43.,60.,depth);
        fog += low * .075;
        vec3 haze = mist+vec3(.26,.087,.085)*alignment*dusk;
        gl_FragColor = vec4(mix(illuminate(),haze,fog*(.76+.24*ao)),1.);
      }`,
  })
}

export function createScene(canvas, props) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: false })
  renderer.setClearColor(0, 0)
  const scene = new THREE.Scene()
  const view = createView()
  const atmosphere = createAtmosphere(props.hour ?? props.atmosphere)
  const shadows = createShadows()
  canvas.addEventListener('webglcontextrestored', shadows.invalidate)
  const reflection = new THREE.WebGLRenderTarget(1, 1)
  const level = () => props.lit ? props.brightness / 100 : 0
  const lights = createLights(level())
  const uniforms = {
    time: { value: 0 },
    ...lights.uniforms,
    ...atmosphere.uniforms,
    ...shadows.uniforms,
    pierVisibility: { value: null },
  }
  const shore = buildLandscape(shorelineMaterial(uniforms))
  uniforms.pierVisibility.value = createPierVisibility(shore.geometry)
  const tower = createTower(shore.material)
  const sky = createSky(uniforms)
  const effects = createLightEffects(uniforms)
  const water = createWater(uniforms, reflection)
  scene.add(shore, tower, createMountains(uniforms), water, sky, createGlazing(uniforms), effects)
  // The static tower shares the coast shader and its light-space depth pass.
  for (const mesh of [shore, tower]) {
    mesh.layers.enable(1)
    mesh.layers.enable(2)
  }

  let pointerX = 0, pointerY = 0
  function resize(width, height, clearHeight) {
    view.resize(width, height, clearHeight)
    const scale = Math.min(window.devicePixelRatio, 2, Math.sqrt(2600000 / (width * height)))
    const w = Math.round(width * scale), h = Math.round(height * scale)
    renderer.setSize(w, h, false)
    reflection.setSize(Math.ceil(w * 0.52), Math.ceil(h * 0.52))
  }

  function render(dt, still) {
    if (!still) uniforms.time.value += dt
    const t = still ? 0 : uniforms.time.value
    const blend = still ? 1 : 1 - Math.exp(-dt * 5)
    const colorBlend = still ? 1 : 1 - Math.exp(-dt * 3.8)
    pointerX += (props.pointerX - pointerX) * blend
    pointerY += (props.pointerY - pointerY) * blend
    const { light, guide, indoor, marker, sun, day, night } = uniforms
    const changed = atmosphere.update(props.hour ?? props.atmosphere, colorBlend)
    lights.update(level(), still ? 1 : 1 - Math.exp(-dt * 8), day.value, night.value, t)
    shadows.render(renderer, scene, sun.value, changed)
    effects.visible = light.value > 0 || guide.value > 0 || indoor.value > 0 || marker.value > 0

    const yaw = still ? 0 : 0.032 * Math.sin(t * 0.43) - 0.13 * pointerX
    const pitch = still ? 0 : 0.009 * Math.sin(t * 0.32) + 0.018 * pointerY
    view.orbit(yaw, pitch)
    renderer.setRenderTarget(reflection)
    renderer.render(scene, view.mirrored)
    renderer.setRenderTarget(null)
    renderer.render(scene, view.camera)
  }

  function dispose() {
    sky.material.uniforms.skyAtlas.value.dispose()
    shore.material.uniforms.surfaceAtlas.value.dispose()
    uniforms.pierVisibility.value.dispose()
    for (const mesh of scene.children) {
      mesh.geometry.dispose()
      if (mesh !== tower) mesh.material.dispose()
    }
    canvas.removeEventListener('webglcontextrestored', shadows.invalidate)
    shadows.dispose()
    reflection.dispose()
    renderer.dispose()
  }
  return { resize, render, dispose }
}
