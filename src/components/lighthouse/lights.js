import * as THREE from 'three'
import { deck, emitter, lampOffset, lantern, pierLamp, signal } from './landscape.js'
import { cornerRatio, gallery, paneAngle, windows } from './tower.js'
import { pierShadowGLSL } from './pierShadows.js'

export function createLights(level) {
  const uniforms = {
    lantern: { value: lantern },
    pierLamp: { value: pierLamp },
    lampOffset: { value: lampOffset },
    lowerPane: { value: windows[0] },
    upperPane: { value: windows[1] },
    light: { value: level },
    guide: { value: 0 },
    indoor: { value: 0 },
    marker: { value: 0 },
    bearing: { value: new THREE.Vector2() },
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

export const lampColors = `
  const vec3 amber = vec3(1.,.57,.205);
  const vec3 warmWhite = vec3(1.,.885,.61);
  const vec3 roomGold = vec3(1.,.485,.165);
  const vec3 signalGold = vec3(1.,.39,.105);
`

// Fold the eight identical sectors into one. The ray from the lens passes
// the post when the offset at that radius is less than half its width.
const frameGLSL = `
  float frameShadow(vec2 direction, float radius, float width, float penumbra) {
    vec2 p = abs(direction);
    float across = min(p.x,p.y) / max(.001,max(p.x,p.y));
    float gap = abs(across-${cornerRatio}) * radius;
    return 1.-smoothstep(width*.35,width*.65+penumbra,gap);
  }
  float mullion(vec2 direction, float penumbra) {
    const vec2 axis = vec2(${Math.cos(paneAngle)},${Math.sin(paneAngle)});
    vec2 local = vec2(dot(direction,axis),dot(direction,vec2(-axis.y,axis.x)));
    return frameShadow(local,${gallery.panes},${gallery.post},penumbra);
  }
`

// Project the filament through the Fresnel lens, not onto the outer glazing.
export const localLightGLSL = `
  ${lampColors}
  ${frameGLSL}
  ${pierShadowGLSL}
  uniform vec3 lantern, pierLamp, lowerPane, upperPane;
  uniform vec2 bearing;
  uniform float light, lampOffset, guide, indoor, marker;

  vec3 lighthouseGlass(vec3 base) {
    vec3 ray = normalize(world-cameraPosition);
    vec3 offset = lantern-cameraPosition;
    vec3 closest = offset-ray*dot(offset,ray);
    vec2 p = vec2(length(closest.xz),closest.y);
    float r = length(p*vec2(1.,.82));
    float core = 1.-smoothstep(.075,.19,r);
    float band = .5+.5*cos(p.y*72.);
    float forward = smoothstep(.76,1.,dot(normalize(-ray.xz),bearing));
    vec3 glass = base + vec3(.086,.108,.116)*(.34+.66*band);
    vec3 lit = amber*(.74+.13*band+.1*forward) + warmWhite*(.12+.08*band);
    lit = mix(lit,vec3(1.,.97,.78),core)*(1.+.12*night);
    return mix(glass,lit,light*(1.-day*.34));
  }

  float pool(vec3 toLamp) {
    float d2 = dot(toLamp,toLamp);
    float facing = max(0.,dot(face,toLamp))*inversesqrt(max(.001,d2));
    // The metal cap shades the sky-facing side. Retain a little bounced
    // light immediately under the shade and down the post.
    float hood = smoothstep(-.13,.06,toLamp.y);
    float falloff = exp(-1.75*d2)/(1.+2.2*dot(toLamp.xz,toLamp.xz));
    return hood*(.17+.83*facing)*falloff;
  }

  float galleryLight(vec3 p) {
    float r = max(abs(p.x),abs(p.z));
    float facing = max(0.,dot(face,-p))*inversesqrt(max(.001,dot(p,p)));
    float falloff = exp(-dot(p,p)*.68)*(.35+.65*facing);
    vec2 radial = p.xz / max(.001,length(p.xz));
    float sweep = smoothstep(.56,.995,dot(radial,bearing));
    float spread = max(0.,r-${gallery.panes});
    float frame = mullion(p.xz,.018+spread*.095)*smoothstep(.72,.78,r);
    float rail = frameShadow(p.xz,${gallery.rail},${gallery.railPost},.022);
    float post = rail*smoothstep(1.055,1.088,r)*step(p.y,-.35);
    float floor = 1.-smoothstep(.0,.035,abs(world.y-${gallery.floor}));
    // Low spill grazes the gallery beyond the sill; only the direct part
    // follows the optic. Opaque decking cuts it off over the shaft.
    float direct = (.34+.8*sweep)*(1.-.89*frame)*(1.-.94*post);
    float ledge = mix(1.,.49+.51*smoothstep(.76,.87,r),floor);
    float wall = smoothstep(4.48,5.46,world.y);
    return falloff*ledge*wall*(.19+direct*wall);
  }

  float windowSpill(vec3 pane) {
    vec3 p = world-pane;
    // The projecting sill catches light on its upper edge and shades the
    // wall below. The jambs limit sideways leakage from the recessed glass.
    float sill = smoothstep(-.23,-.144,p.y);
    float jamb = 1.-.64*smoothstep(.105,.183,abs(p.x));
    return exp(-dot(p,p)*12.)*sill*jamb*(.18+.35*max(face.y,0.));
  }

  vec3 localLight(vec3 c) {
    if (surface == ${emitter.lens}.) return lighthouseGlass(c);
    if (surface == ${emitter.signal}.) return mix(c,signalGold,marker*.86);
    vec3 pier = pierLamp-world;
    if (surface == ${emitter.guide}.) {
      float wick = 1.-smoothstep(.026,.08,abs(pier.y));
      return mix(c+vec3(.08,.07,.05),mix(amber,warmWhite,wick),min(guide,1.));
    }
    if (surface == ${emitter.lower}. || surface == ${emitter.upper}.) {
      bool lower = surface == ${emitter.lower}.;
      vec2 d = world.xy-(lower ? lowerPane.xy : upperPane.xy);
      float center = 1.-smoothstep(.02,.16,length(d));
      return mix(c,mix(roomGold,warmWhite,center*.56),indoor*(lower ? 1. : .82));
    }
    if (guide > 0. && abs(pier.z) < 2. && abs(pier.x) < 2.) {
      vec3 dx = vec3(lampOffset,0.,0.);
      vec2 pools = vec2(pool(pier-dx),pool(pier+dx));
      vec2 post = vec2(abs(pier.x)-lampOffset,pier.z);
      if (abs(world.y-${deck}) < .003 && face.y > .5) {
        vec2 visibility = deckLights(-pier.xz);
        float base = smoothstep(.084,.153,max(abs(post.x),abs(post.y)));
        c *= 1.-.21*min(guide,1.)*(1.-base);
        pools *= (.07+.93*visibility)*base;
      }
      float underHood = exp(-39.*(dot(post,post)+pier.y*pier.y));
      float spill = smoothstep(.38,.67,world.y);
      if (world.y < .38 && abs(pier.x) > .73) {
        pools *= waterLights(-pier.xz);
        spill = .45;
      }
      c += amber*guide*(1.08*(pools.x+pools.y)+.24*underHood)*spill;
    }
    vec3 d = lantern-world;
    if (abs(d.x) > 1.7 || abs(d.z) > 1.7 || world.y < 2.8) return c;
    if (indoor > 0. && world.z > .62 && world.y < 4.92) {
      c += roomGold*indoor*(windowSpill(lowerPane)+.82*windowSpill(upperPane));
    }
    if (light > 0. && world.y > 4.48) {
      c += amber*light*(1.-.89*day+.34*night)*galleryLight(-d);
    }
    return c;
  }
`

// The beam axis rotates in world XZ. Its perpendicular cross-section faces
// the eye so the cone never flips or disappears when crossing a side view.
export const beamGLSL = `
  ${frameGLSL}
  uniform vec3 lantern;
  uniform vec2 bearing;
  vec3 beamAxis() { return vec3(bearing.x,0.,bearing.y); }
  vec3 beamWidth() { return normalize(cross(cameraPosition-lantern,beamAxis())); }
  float beamAt(vec2 p) {
    float radius = .135 + .135*p.x;
    float d = abs(p.y)/radius;
    float cone = .73*(1.-smoothstep(.37,1.,d)) + .27*exp(-d*d*5.);
    float alignment = abs(dot(normalize(cameraPosition-lantern),beamAxis()));
    float side = 1.-.8*smoothstep(.78,.995,alignment);
    float frame = 1.-.56*mullion(bearing,.075)*smoothstep(.68,.81,p.x);
    return side*frame*cone*smoothstep(.22,.84,p.x)*(1.-smoothstep(1.2,9.6,p.x));
  }
`

// Three front-facing glass shells in one batch. Opaque frames, reflectors
// and filaments use the normal depth buffer in both views.
export function createGlazing(uniforms) {
  const pane = new THREE.PlaneGeometry(1, 1)
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.index = pane.index
  geometry.setAttribute('position', pane.attributes.position)
  geometry.instanceCount = 8 + 2 * 4
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform vec3 lantern, pierLamp;
      uniform float lampOffset;
      varying vec3 point, face;
      flat varying float small;
      void main() {
        small = gl_InstanceID < 8 ? 0. : 1.;
        float angle = float(gl_InstanceID)*.7853981634*(1.+small) + (1.-small)*${paneAngle};
        float dx = gl_InstanceID < 12 ? -lampOffset : lampOffset;
        vec3 center = mix(lantern,pierLamp+vec3(dx,0.,0.),small);
        float radius = mix(${gallery.panes},.088,small);
        float width = mix(${gallery.panes * cornerRatio * 2},.176,small);
        point = position;
        face = vec3(sin(angle),0.,cos(angle));
        vec3 tangent = vec3(face.z,0.,-face.x);
        vec3 world = center + face*radius + tangent*point.x*width;
        world.y += point.y*mix(.95,.152,small);
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      ${lampColors}
      varying vec3 point, face;
      flat varying float small;
      uniform float light, guide, day, night;
      uniform vec2 bearing;
      void main() {
        float side = abs(face.x);
        float edge = smoothstep(.32,.49,abs(point.y));
        vec3 pane = mix(vec3(.36,.52,.66),vec3(.16,.24,.4),night);
        pane += vec3(.11,.12,.13)*side;
        if (small > .5) {
          float scatter = guide*(1.-.32*side-.29*edge);
          pane = mix(pane,amber,min(scatter,1.));
          gl_FragColor = vec4(pane,min(.24+.14*side+.26*scatter,1.));
        } else {
          float angle = max(dot(face.xz,bearing),0.);
          float hot = light*(1.-.66*day+.18*night)*(.35+.65*angle);
          pane = mix(pane,vec3(1.,.62,.21),min(hot,1.));
          gl_FragColor = vec4(pane,.14+.08*side+.09*edge+.19*hot);
        }
      }`,
  })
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
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 anchor, effect;
      ${beamGLSL}
      varying vec2 delta;
      flat varying float source;
      void main() {
        source = effect.z;
        if (source == 0.) {
          delta = vec2((position.x+1.)*4.8, position.y*1.9);
          vec3 point = anchor + beamAxis()*delta.x + beamWidth()*delta.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(point,1.);
        } else {
          delta = position.xy;
          vec4 center = viewMatrix * vec4(anchor,1.);
          center.xy += delta*effect.x;
          // Bias only to the glass, not past the rails or foreground trees.
          center.xyz *= 1.+effect.y/center.z;
          gl_Position = projectionMatrix * center;
        }
      }`,
    fragmentShader: `
      ${lampColors}
      ${beamGLSL}
      uniform float light, day, night, guide, indoor, marker;
      varying vec2 delta;
      flat varying float source;
      void main() {
        vec3 color;
        if (source == 0.) {
          color = mix(warmWhite,vec3(1.,.81,.54),night)*.235*beamAt(delta);
        } else {
          float d2 = dot(delta,delta);
          float glow = (.58*exp(-d2*5.)+.42*exp(-d2*26.))*(1.-smoothstep(.6,1.,d2));
          if (source == 1.) {
            float pass = smoothstep(.88,1.,dot(normalize(cameraPosition.xz-lantern.xz),bearing));
            color = mix(amber,warmWhite,exp(-d2*23.))*(.51+.16*pass)*glow;
          }
          else if (source == 2.) color = amber*.42*guide*glow;
          else if (source == 5.) color = signalGold*.27*marker*glow;
          else color = roomGold*(source == 3. ? .17 : .14)*indoor*glow;
        }
        if (source <= 1.) color *= light*(.48+.52*light)*(1.-.92*day+.42*night);
        gl_FragColor = vec4(color,1.);
      }`,
  })
  const effects = new THREE.Mesh(geometry, material)
  effects.frustumCulled = false
  effects.renderOrder = 1
  return effects
}
