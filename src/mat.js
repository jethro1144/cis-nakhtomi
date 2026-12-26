import * as THREE from 'three';
import { COMMON, NOISE2, LIGHT, CLOUD, SHADOW, TERR } from './glsl.js';
import { S } from './shared.js';

const LB = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
  'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=sceneShadow();');
if (!LB.includes('sceneShadow')) throw new Error('three.js light chunk changed');

export const MATID = { v: 0 }; // overrides the object id while the partner's materials are created
// Physical material wired into the game's own shadows, clouds and material-ID channel.
// o: {id, far, vHead, vert, head, color, normal, rough, emis, uniforms, shadow}
export function mat(params, o = {}) {
  const m = new THREE.MeshPhysicalMaterial(params), key = JSON.stringify(o, (k, v) => (k === 'uniforms' || k === 'id' ? undefined : v)) + m.transparent, uMatId = { value: MATID.v || o.id || 0 };
  m.customProgramCacheKey = () => key;
  if (m.transparent) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; m.depthWrite = false; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, S, o.uniforms, { uMatId });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vOb;uniform float uTime;${o.vHead || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvOb=position;${o.vert || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
       vec4 wq=vec4(transformed,1.);
       #ifdef USE_INSTANCING
       wq=instanceMatrix*wq;
       #endif
       wq=modelMatrix*wq;vWP=wq.xyz;
       ${o.far ? 'vec2 cr=wq.xz-cameraPosition.xz;wq.y-=dot(cr,cr)/12742000.;mvPosition=viewMatrix*wq;gl_Position=projectionMatrix*mvPosition;' : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vOb;uniform float uNight,uWet,uSnow;
       ${COMMON.replace(/#ifndef PI[\s\S]*?#endif/, '')}${NOISE2}${LIGHT}${CLOUD}${SHADOW}${TERR}
       uniform float uSunVis,uGround,uClipY,uMatId;
       float sceneShadow(){vec3 gn=normalize(cross(dFdx(vWP),dFdy(vWP)));if(!gl_FrontFacing)gn=gn;gn*=sign(dot(gn,cameraPosition-vWP)+1e-9);
        return ${o.shadow || (o.far ? 'mapShadow(vWP,gn,gl_FragCoord.xy)*terSh(vWP.xz)*cloudSh(vWP)' : 'mapShadow(vWP,gn,gl_FragCoord.xy)*uSunVis*cloudSh(vWP)')};}
       ${o.head || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.far ? '' : 'if(vWP.y<uClipY)discard;'}${o.color || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rough || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{vec3 fL=fieldLamp(vWP.xz,vWP.y-uGround,uNight);if(fL.r>1e-4){vec2 c=vWP.x<-170.?vec2(-345.,60.):vec2(0.);vec3 l=normalize((viewMatrix*vec4(vec3(c.x-14.,uGround+16.,c.y+18.)-vWP,0.)).xyz);totalEmissiveRadiance+=diffuseColor.rgb*fL*(.3+.9*max(dot(normal,l),0.));}}\n${o.emis || ''}`)
      .replace('#include <lights_fragment_begin>', LB)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${m.transparent ? '' : `gl_FragColor.a=uMatId;`}`);
  };
  return m;
}
S.uSunVis = { value: 1 }; S.uClipY = { value: -1e4 };

// bump from a scalar field evaluated in object space (needs `float bumpH(vec3 p)` in head)
export const BUMP = (k, dist = 25) => `{vec3 dpx=dFdx(vOb),dpy=dFdy(vOb);float b0=bumpH(vOb),bx=bumpH(vOb+dpx)-b0,by=bumpH(vOb+dpy)-b0;
 vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);
 float fd=1.-smoothstep(${(dist * .4).toFixed(1)},${dist.toFixed(1)},length(vViewPosition));vec3 gr=sign(dt)*(bx*r1+by*r2)*${k.toFixed(4)}*fd*faceDirection;normal=normalize(abs(dt)*normal-gr);}`;

export function merge(list) { // [{g, m, c}] → one geometry with vertex colours
  const P = [], Nn = [], C = [], I = []; let o = 0; const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const { g, m, c, col } of list) {
    const p = g.attributes.position, n = g.attributes.normal, gc = g.attributes.color; const M = m || new THREE.Matrix4(); nm.getNormalMatrix(M); const k = new THREE.Color(c ?? 0xffffff);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); Nn.push(v.x, v.y, v.z);
      if (col) { const q = col(p.getX(i), p.getY(i), p.getZ(i), i); C.push(...q); } else if (gc) C.push(gc.getX(i), gc.getY(i), gc.getZ(i)); else C.push(k.r, k.g, k.b);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + o); else for (let i = 0; i < p.count; i++) I.push(i + o);
    o += p.count;
  }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); r.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); r.setIndex(I); return r;
}
export const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
