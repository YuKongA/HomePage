import * as THREE from 'three'
import { shadowGLSL } from './atmosphere.js'
import { lampColors } from './lights.js'
import { pierShadowGLSL } from './pierShadows.js'
import { coastGLSL, tenderPivot } from './landscape.js'

export function createWater(uniforms, reflection) {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, reflection: { value: reflection.texture } },
    vertexShader: `
      varying vec3 world;
      varying vec4 clip;
      void main() {
        world = (modelMatrix * vec4(position,1.)).xyz;
        clip = projectionMatrix * viewMatrix * vec4(world,1.);
        gl_Position = clip;
      }`,
    fragmentShader: `
      ${shadowGLSL}
      varying vec3 world;
      varying vec4 clip;
      ${coastGLSL}
      uniform float time, day, night, dawn;
      uniform vec3 sunPos, moonPos, mist;
      uniform float sunVis, moonVis, sunRadius, moonRadius;
      uniform vec4 tenderPose;
      uniform sampler2D reflection;
      ${lampColors}
      ${pierShadowGLSL}
      uniform vec3 pierLamp;
      uniform float lampOffset, guide;

      // Intersect the eye-to-mirrored-lamp ray with sea level. Ripple
      // displacement is in world units, so each glint stays on its own post.
      float guideGlint(vec2 lamp, float shift, float rippleHeight) {
        vec2 axis = lamp-cameraPosition.xz;
        vec2 hit = cameraPosition.xz + axis*(cameraPosition.y/(cameraPosition.y+pierLamp.y));
        vec2 relative = world.xz-hit;
        vec2 along = normalize(axis);
        float side = dot(relative,vec2(-along.y,along.x)) + shift;
        float span = dot(relative,along) + rippleHeight;
        return exp(-side*side*33.-span*span*.52);
      }

      float hash(vec2 p) {
        vec3 v = fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        v += dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      // World-space rows narrow with perspective. Shift the origin per row
      // to avoid aligning the highlights into vertical stripes.
      vec3 ripple(vec2 p, float speed) {
        float row = floor(p.y);
        float phase = hash(vec2(row,13.1));
        float u = p.x + 7.*phase + .32*sin(time*speed + phase*6.28);
        float seed = hash(vec2(floor(u),row));
        float wave = .5+.5*sin(seed*31.4+time*speed+phase*6.28);
        return vec3(seed,wave,phase);
      }
      // Keep the two specular paths separate during the change of key light.
      float glitter(vec3 body, float radius, float heading, float elevation, float far,
                    float crossSlope, float facet, float sparkle) {
        float across = heading + body.x/body.z;
        float slope = abs(elevation-body.y);
        float spread = radius*(.63+.55*far)+.027*slope;
        float lateral = (across+crossSlope)/spread;
        float gleam = exp(-slope/(.105+.045*day+.036*(1.-day-night)));
        float glint = smoothstep(.55-.15*gleam,.76-.14*gleam,facet);
        return exp(-lateral*lateral)*(.16+.92*glint)*(.12+.88*gleam)
             + exp(-abs(across)*9.)*sparkle*(.21+.41*gleam);
      }

      float hullContact(vec2 p) {
        vec2 q = p - vec2(${tenderPivot.x.toFixed(3)}, ${tenderPivot.z.toFixed(3)}) - vec2(tenderPose.x,0.);
        if (abs(q.x) > .65 || abs(q.y) > 1.32) return 0.;
        float lift = tenderPose.y - q.x*tenderPose.z - q.y*tenderPose.w;
        float beam = .343-.21*smoothstep(.56,1.04,q.y)-.09*smoothstep(.58,.8,-q.y);
        vec2 d = abs(q-vec2(0.,.115))-vec2(beam,.91);
        return (1.-smoothstep(0.,.17,length(max(d,0.))))*clamp(.48-2.8*lift,.26,.68);
      }
      void main() {
        vec3 ray = world-cameraPosition;
        float depth = -ray.z;
        float heading = ray.x/depth;
        float distanceToSun = abs(heading + sunPos.x/sunPos.z);
        float elevation = -ray.y/length(ray);
        float shade = shadowAt(world,vec3(0.,1.,0.));
        float far = smoothstep(9.,39.,depth);
        float shallow = smoothstep(5.,15.,depth);
        vec2 p = world.xz;
        float bank = shoreWeight(p);
        // Coherent gusts move adjacent rows together. Short ripples are
        // sheltered by the coast and fade before the far shore aliases.
        float swell = sin(p.x*.84 + p.y*1.37 - time*.78);
        vec2 wind = vec2(p.x + .19*swell, p.y + .037*p.x);
        vec3 a = ripple(wind*vec2(.91,2.76),1.16);
        vec3 b = ripple(wind*vec2(2.09,5.1),1.79);
        float chop = .45*a.x + .29*a.y + .26*b.x;
        float wave = .38*a.z + .23*b.y + .39*b.z;
        vec2 uv = clip.xy/clip.w*.5+.5;
        vec2 distortion = (vec2(chop,wave)-.5)*vec2(.028,.054);
        vec2 mirrored = vec2(uv.x,1.-uv.y) + distortion * (1.-.77*far)*(1.-.43*bank);
        vec4 reflected = texture2D(reflection,clamp(mirrored,.001,.999));

        vec3 deep = mix(vec3(.066,.135,.28),vec3(.023,.052,.122),night);
        deep = mix(deep,vec3(.074,.273,.474),day);
        deep += dawn*vec3(.038,.083,.092);
        deep += bank*mix(vec3(.014,.058,.065),vec3(.005,.148,.086),day);
        vec3 haze = mist * vec3(.85,.9,.97) * (1.-.18*night);
        float dusk = 1.-day-night;
        float glow = exp(-distanceToSun*6.) * (dusk-.46*dawn) * sunVis;
        vec3 c = mix(deep,haze,.24*shallow+.73*far);
        c += vec3(.27,.164,.115)*glow*(shallow+.53*far);
        c += (chop-.47)*vec3(.14,.15,.18)*(1.-.52*far);
        c *= 1. - shade*(.13+.14*day);

        // Empty reflection pixels carry zero alpha. The reflected land masks
        // the warm sky path, while the short blue ripples cross both surfaces.
        vec3 tint = mix(vec3(.52,.61,.76),vec3(.83,.83,.91),far);
        float mirror = (.87-.31*wave) * (1.-.45*smoothstep(32.,68.,depth));
        c = c*(1.-reflected.a*mirror) + reflected.rgb*tint*mirror;
        float crest = smoothstep(.78,.87,.5*a.x+.25*a.y+.25*b.x);
        float fine = smoothstep(.87,.96,.47*b.x+.34*b.y+.19*a.z);
        float exposed = (.66+.26*swell)*(1.-.63*bank)*(1.-.58*far);
        c += vec3(.27,.39,.55)*(.49*crest+.22*fine)*(1.-.58*night)*exposed;
        float crossSlope = (wave-.5)*.049 + (b.x-.5)*.016;
        float facet = .43*a.z+.28*b.x+.29*b.y;
        float sparkle = smoothstep(.77,.94,.63*b.x+.37*a.y);
        vec3 paths = vec3(0.);
        if (sunVis > .001) {
          vec3 solar = mix(vec3(1.,.74,.52),vec3(1.,.96,.87),day) + dawn*vec3(0.,.135,.181);
          paths += solar*sunVis*glitter(sunPos,sunRadius,heading,elevation,far,crossSlope,facet,sparkle);
        }
        if (moonVis > .001) {
          paths += vec3(.505,.59,.69)*moonVis*glitter(moonPos,moonRadius,heading,elevation,far,crossSlope,facet,sparkle);
        }
        c += paths*(1.-reflected.a*.89)*(1.-shade);
        if (guide > 0. && world.z > pierLamp.z-1.5 && world.z < pierLamp.z+7. && abs(world.x-pierLamp.x)<6.) {
          vec2 offset = vec2(lampOffset,0.);
          float shift = (chop-.5)*.49;
          float drift = (wave-.5)*1.35;
          vec2 local = world.xz-pierLamp.xz;
          vec2 visibility = waterLights(local);
          vec2 streak = vec2(guideGlint(pierLamp.xz-offset,shift,drift),
                             guideGlint(pierLamp.xz+offset,shift,drift));
          // Preserve opaque silhouettes in the mirror. A reflected lamp
          // already contributes its glass colour through the scene pass.
          float openWater = 1.-reflected.a;
          float facets = .095+.905*smoothstep(.45,.83,facet);
          // The headland can occlude the ideal mirror point. Near the piles,
          // the steepest wave faces still catch some direct light from above.
          vec2 a = local+offset, b = local-offset;
          vec2 nearby = exp(-vec2(dot(a,a),dot(b,b))*1.7)*smoothstep(-.1,.35,local.y);
          float gleam = dot(visibility,streak*openWater*.83+nearby*.46);
          c += amber*guide*facets*gleam;
        }
        c *= 1.-hullContact(p);
        c = mix(c,haze+glow*vec3(.32,.14,.06),smoothstep(41.,85.,depth)*.72);
        gl_FragColor = vec4(c,1.);
      }`,
  })
  const water = new THREE.Mesh(new THREE.PlaneGeometry(640, 280), material)
  water.rotation.x = -Math.PI / 2
  water.position.z = -120
  water.renderOrder = 1
  return water
}
