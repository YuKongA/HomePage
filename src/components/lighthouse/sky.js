import * as THREE from 'three'
import { origin } from './view.js'
import { createSkyAtlas } from './skyAtlas.js'
import { beamGLSL } from './lights.js'

export function createSky(uniforms) {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, skyAtlas: { value: createSkyAtlas() }, eye: { value: origin } },
    depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        vec2 slope = (position.xy + projectionMatrix[2].xy) /
          vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
        ray = vec3(slope, -1.) * mat3(viewMatrix);
        gl_Position = vec4(position.xy, 1., 1.);
      }`,
    fragmentShader: `
      uniform sampler2D skyAtlas;
      uniform float time, day, night, dawn, light, sunVis, moonVis, sunRadius, moonRadius;
      uniform vec3 sun, sunPos, moonPos, keyColor, eye, mist;
      varying vec3 ray;
      ${beamGLSL}
      float beamMask() {
        vec3 width = beamWidth();
        vec3 normal = cross(beamAxis(),width);
        float denom = dot(ray,normal);
        if (abs(denom) < .001) return 0.;
        float t = dot(lantern-cameraPosition,normal)/denom;
        vec3 delta = cameraPosition + ray*t - lantern;
        float along = dot(delta,beamAxis());
        if (t <= 0. || along <= 0. || along >= 9.6) return 0.;
        return beamAt(vec2(along,dot(delta,width)));
      }

      vec4 bank(vec2 p, float layer, float depth, float speed) {
        // Intersect the viewing ray with a plane beyond the mountains. Wind
        // wraps in texture space, independently of the camera's own movement.
        vec3 offset = cameraPosition - eye;
        vec2 at = p + (offset.xy + offset.z*p) / depth;
        vec2 cell = at * vec2(84.,148.) + vec2(192. - time*speed,0.);
        // Keep flat pixel interiors; filter only the boundary of a moving step.
        vec2 pixel = min(fwidth(cell),vec2(1.));
        vec2 uv = floor(cell) + .5 + smoothstep(1.-pixel,vec2(1.),fract(cell));
        uv.y = clamp(uv.y,.5,95.5) + layer*96.;
        return texture2D(skyAtlas,uv/384.);
      }

      vec3 cloudLight(vec3 sky, vec4 layer, float weight, float halo, float h) {
        float top = layer.g, bottom = layer.b, core = layer.a;
        vec3 duskTint = mix(vec3(.94,.66,.76),vec3(.57,.49,.71),smoothstep(.06,.30,h));
        duskTint += vec3(.105,.087,.031)*bottom*(.45+halo) - .041*core;
        vec3 moonTint = vec3(.154,.211,.37) + keyColor*(.055*top+.21*halo) - .036*core;
        vec3 daylight = vec3(.88,.935,.99) + .096*top - vec3(.104,.071,.025)*bottom*core;
        vec3 tint = mix(mix(duskTint,moonTint,night),daylight,day);
        tint += dawn*vec3(-.05,.075,.107);
        return mix(sky,tint,weight*layer.r);
      }

      float stars(vec2 grid) {
        vec2 px = fwidth(grid);
        vec2 cell = floor(grid);
        if (cell.y < 0. || cell.y >= 96.) return 0.;
        vec4 star = texelFetch(skyAtlas,ivec2(mod(cell.x+192.,384.),288.+cell.y),0);
        if (star.b == 0.) return 0.;
        vec2 delta = abs((fract(grid)-star.rg)/px);
        float d = length(delta);
        // Most stars are small and still. Only a few bright ones remain at dusk.
        float ordinary = step(.65,star.b), bright = step(.92,star.b), guide = step(.99,star.b);
        float strength = .28+.19*ordinary+.2*bright+.12*guide;
        float size = 1.06+.31*ordinary+.28*bright+.15*guide;
        float pulse = 1.-(.024+.095*ordinary)*(.5+.5*sin(time*(.49+star.a)+star.a*83.));
        float point = 1.-smoothstep(.05,size,d);
        float glint = guide * (1.-smoothstep(.0,.68,min(delta.x,delta.y))) * max(0.,1.-d/3.3);
        float visibility = mix(smoothstep(.69,.97,star.b),1.,night);
        return (point + .16*bright*exp(-d*.72) + .31*glint)*strength*pulse*visibility;
      }

      float moonSurface(vec2 uv) {
        // Broad lunar maria with stepped edges to match the voxel sky.
        vec2 q = floor(uv*13.)/13.;
        float maria = smoothstep(.09,.31,length(q-vec2(-.32,.36)));
        maria *= smoothstep(.12,.32,length(q-vec2(-.57,.09)));
        maria *= smoothstep(.07,.24,length(q-vec2(.19,.42)));
        maria *= smoothstep(.03,.18,length(q-vec2(.46,-.16)));
        return .9+.1*maria-.09*dot(uv,uv)-.04*uv.x;
      }
      void main() {
        vec3 direction = normalize(ray);
        vec2 p = ray.xy / -ray.z;
        float h = max((p.y - .078) * .8, 0.);
        float sunAngle = length(direction - sunPos);
        float moonAngle = length(direction - moonPos);
        float sunHalo = exp(-sunAngle*5.1)*sunVis;
        float moonHalo = exp(-moonAngle*5.1)*moonVis;
        float halo = max(sunHalo, moonHalo);
        float low = 1. - smoothstep(-.055, .14, h);
        vec3 c = mix(vec3(.69,.55,.71),vec3(.235,.275,.53),smoothstep(.015,.29,h));
        c += vec3(.21,.035,-.09)*low + vec3(.22,.105,.032)*sunHalo;
        c += vec3(.125,.035,.006)*exp(-sunAngle*2.3)*sunVis;
        vec3 midnight = mix(vec3(.28,.35,.55),vec3(.028,.049,.153),smoothstep(-.06,.26,h));
        midnight += vec3(.086,.14,.23)*moonHalo;
        c = mix(c,midnight,night);
        vec3 blue = mix(vec3(.79,.909,.984),vec3(.136,.467,.837),smoothstep(-.035,.32,h));
        c = mix(c,blue+vec3(.22,.16,.075)*sunHalo,day);

        // Silver upper air and a narrow apricot horizon, rather than evening rose.
        c += dawn * mix(vec3(-.036,.115,.081),vec3(.022,.127,.146),smoothstep(.01,.26,h));
        float dusk = 1.-night-day;
        float horizon = 1.-smoothstep(.02,.164,p.y);
        c = mix(c,mist+vec3(.28,.15,.09)*dusk*sunHalo,.15*horizon);
        c += keyColor*(.11+.09*day)*exp(-sunAngle*22.)*sunVis;
        c += keyColor*.11*exp(-moonAngle*22.)*moonVis;
        c += vec3(.044,.058,.098)*night*exp(-moonAngle*9.)*moonVis;
        c += vec3(.038,.014,.004)*dusk*exp(-abs(p.y-sunPos.y)*18.)*sunHalo;
        c += vec3(.013,-.003,.012)*sin(p.x*4.+h*3.)*smoothstep(.1,.31,h);

        vec4 high = bank(p,0.,510.,.081);
        vec4 mid = bank(p,1.,276.,.148);
        vec4 lowBank = bank(p,2.,152.,.234);
        float clearSun = mix(1., smoothstep(sunRadius+.004,sunRadius+.097,sunAngle), sunVis);
        float clearMoon = mix(1., smoothstep(moonRadius+.004,moonRadius+.097,moonAngle), moonVis);
        float openSky = smoothstep(.014,.089,h) * clearSun * clearMoon;
        // Thin out scattered fragments first, keeping a few substantial banks.
        float cirrus = openSky*(.5-.19*night-.12*day);
        float cloud = openSky*(.79-.31*night+.08*day)*mix(1.,smoothstep(.24,.57,mid.r),night);
        float wisp = openSky*(.65-.47*night-.24*day)*mix(1.,smoothstep(.22,.54,lowBank.r),day);
        if (day < 1.) {
          float density = high.r*cirrus + mid.r*cloud + lowBank.r*wisp;
          float thickness = max(high.a*cirrus,max(mid.a*cloud,lowBank.a*wisp));
          float visible = 1.-smoothstep(.025,.58,density+thickness*.86);
          if (light > 0.) visible *= 1.-.79*light*light*beamMask();
          visible *= smoothstep(.055-.033*night,.219-.096*night,h);
          visible *= mix(1., smoothstep(sunRadius+.018,sunRadius+.16,sunAngle), sunVis);
          visible *= mix(1., smoothstep(moonRadius+.018,moonRadius+.16,moonAngle), moonVis);
          c += vec3(.95,.97,1.)*stars(p*96.)*visible*(1.-day);
        }
        // Separate sun and moon discs so they rise/set independently without morphing.
        if (sunVis > .001 && sunAngle < sunRadius+.002) {
          vec3 sunDisc = mix(vec3(1.,.984,.81),vec3(1.,.997,.947),day);
          float sunEdge = 1.-smoothstep(sunRadius-.0009,sunRadius+.0009,sunAngle);
          c = mix(c,sunDisc,sunEdge*sunVis);
        }
        if (moonVis > .001 && moonAngle < moonRadius+.002) {
          vec3 tangent = normalize(cross(moonPos,vec3(0.,1.,0.)));
          vec2 local = vec2(dot(direction,tangent),dot(direction,cross(tangent,moonPos)))/moonRadius;
          vec3 moonDisc = vec3(.88,.947,1.)*moonSurface(local);
          float moonEdge = 1.-smoothstep(moonRadius-.0009,moonRadius+.0009,moonAngle);
          c = mix(c,moonDisc,moonEdge*moonVis);
        }
        c = cloudLight(c,high,cirrus,halo,h);
        c = cloudLight(c,mid,cloud,halo,h);
        c = cloudLight(c,lowBank,wisp,halo,h);
        // Static sub-LSB noise softens gradient banding without frame flicker.
        float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        gl_FragColor = vec4(c+(grain-.5)/255.,1.);
      }`,
  })
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  sky.frustumCulled = false
  sky.renderOrder = 2
  return sky
}
