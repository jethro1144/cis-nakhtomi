// The avalanche: big soft puffs born at the front and left behind it, and smaller slides that come down the walls ahead.
import * as THREE from 'three';
import { COMMON, NOISE2, LIGHT } from './glsl.js';
import { pick } from './shared.js';
import { PLACES, midX, fork } from './data.js';
import { clamp } from './lib.js';

const N = 1000, LIFE = 9;
// snow where the peaks are white, stone dust elsewhere
export const stuff = (place) => { const p = PLACES[place]; return p.st === 2 ? { n: 'ქვაზვავი', c: [.5, .27, .17] } : p.sn < -1000 || p.st === 1 ? { n: 'ქვაზვავი', c: [.52, .47, .4] } : { n: 'ზვავი', c: [.95, .97, 1], snow: 1 }; };
export class Avalanche {
  constructor(near, far) {
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = N;
    this.at = ['aP', 'aV'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }); this.uT = { value: 0 }; this.uC = { value: new THREE.Color() };
    // like the smoke: drawn in both passes, which meet at uNF.z
    this.mesh = [far, near].map((sc, k) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...pick('uKeyDir', 'uKeyLow', 'uKeyHigh', 'tAmb', 'uOver', 'uFlash', 'uTime', 'uNight', 'uNF'), uT: this.uT, uC: this.uC }, defines: k ? { NEAR: 1 } : {},
      vertexShader: `in vec4 aP,aV;uniform float uT;out vec2 vX;out float vA,vZ,vS,vH;
      void main(){float g=uT-aP.w,s=abs(aV.w),q=fract(s)*50.;vS=q;if(aP.w<=0.||g<0.||g>${LIFE}.){gl_Position=vec4(2.,2.,2.,1.);return;}
       float big=floor(s),e=1.-exp(-g*.75);vec3 c=aP.xyz+aV.xyz*e/.75;float r=big*(.32+.68*sqrt(g/2.4));c.y+=r*.35-g*g*.12;
       vec3 d=c-cameraPosition;float D=length(d);vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float a=q+g*(.25+.1*sin(q)),cs=cos(a),sn=sin(a);vec2 p=mat2(cs,sn,-sn,cs)*position.xy;
       vX=position.xy;vH=p.y;vA=smoothstep(0.,.35,g)*pow(1.-g/${LIFE}.,1.3)*smoothstep(r*.25,r*1.1+4.,D);vec4 w=viewMatrix*vec4(c+(R*p.x+U*p.y)*r,1.);vZ=-w.z;gl_Position=projectionMatrix*w;}`,
      fragmentShader: `in vec2 vX;in float vA,vZ,vS,vH;uniform vec3 uC;uniform float uNight,uTime;uniform vec4 uNF;out vec4 o;${COMMON}${NOISE2}${LIGHT}void main(){
#ifdef NEAR
if(vZ>uNF.z)discard;
#endif
float r=length(vX);if(r>1.)discard;float n=n2(vX*2.1+vS)*.6+n2(vX*5.3-vS*1.7)*.4,a=vA*smoothstep(1.,.35,r+(n-.5)*.75);if(a<.004)discard;
       float l=.5+.5*clamp(vH*.8+(n-.5)*1.3,-1.,1.);o=vec4(uC*(ambUp()*(1.1+.7*l)+keyCol(900.)*(.05+.2*l*l)+.004*uNight),min(a*1.05,.93));}` })); m.frustumCulled = false; m.renderOrder = 17; m.visible = false; sc.add(m); return m; });
    this.reset();
  }
  reset(ter, place) { this.ter = ter; this.w = place === undefined ? null : PLACES[place].w; if (this.w) this.uC.value.setRGB(...stuff(place).c); this.i = 0; this.acc = 0; this.end = -1; this.side = []; this.nx = undefined; this.at[0].array.fill(0); this.at[0].needsUpdate = true; for (const m of this.mesh) m.visible = false; }
  puff(x, y, z, vx, vy, vz, r) { const i = this.i; this.i = (i + 1) % N; this.at[0].array.set([x, y, z, this.uT.value + .0001], i * 4); this.at[1].array.set([vx, vy, vz, Math.floor(r) + Math.random() * .98], i * 4); this.end = this.uT.value + LIFE; this.new = 1; }
  // s: where the front is, v: its speed, p: how far along the valley the player is; rate: how many puffs are worth drawing
  update(dt, s, v, p, rate = 1) {
    this.uT.value += dt; const w = this.w; if (w && dt > 0) {
      const W = (fork(w, s)?.hw || w.hw) * .95 + 14, k = clamp(v / 55, 0, 1.2); this.acc += dt * 82 * k * rate; const dx = (midX(w, -s + 12) - midX(w, -s - 12)) / 24;
      while (this.acc > 1) { this.acc--; const q = Math.random() * 2 - 1, u = Math.sign(q) * Math.abs(q) ** .8, z = -s - Math.random() * 40 * (1 - Math.abs(u) * .4) + (1 - u * u) * 26, x = midX(w, z) + u * W, y = this.ter.surface(x, z), f = v * (.3 + .4 * Math.random()); this.puff(x, y + Math.random() * 10, z, dx * f + (Math.random() - .5) * 12 - u * 5, 5 + Math.random() * 15, f, 17 + Math.random() * 25 * (1 - .4 * Math.abs(u))); }
      // slides down the walls, set off a little ahead of the player
      if (p < (this.nx ??= p - 260) && p > 1300) { this.nx = p - 520 - Math.random() * 380; const sg = Math.random() < .5 ? -1 : 1, z = -(p - 400 - Math.random() * 120); this.side.push({ z, sg, t: 0, h: w.hw * 1.05 + w.steep * (.45 + .4 * Math.random()) }); }
      this.side = this.side.filter((q) => { q.t += dt; const u = clamp(q.t / 3.6, 0, 1), o = lerpS(q.h, w.hw * .55, u); for (let i = 0; i < 2 * rate; i++) if (Math.random() < dt * 26) { const z = q.z + (Math.random() - .5) * (26 + 44 * u), x = midX(w, z) + q.sg * o, y = this.ter.surface(x, z); this.puff(x, y + 3, z, -q.sg * (10 + 16 * u), 2 + Math.random() * 5, 0, 8 + 14 * u + Math.random() * 7); } return u < 1; });
    }
    if (this.new) { this.new = 0; for (const a of this.at) a.needsUpdate = true; } for (const m of this.mesh) m.visible = this.uT.value < this.end;
  }
}
const lerpS = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
