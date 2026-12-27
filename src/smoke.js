// Smoke trails: two lines of stretched puffs behind every jumper who has them switched on.
import * as THREE from 'three';
import { COMMON, LIGHT } from './glsl.js';
import { pick } from './shared.js';

const N = 4096, MAX = 12, LIFE = 11, V = THREE.Vector3;
export const SMOKES = ['გამორთული', 'თეთრი', 'ფერადი', 'ორფერი'];
export class Smoke {
  constructor(near, far) {
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = N + MAX;
    this.at = ['aP', 'aV', 'aC'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array((N + MAX) * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }); this.uT = { value: 0 }; this.clear();
    // the picture is drawn in two passes that meet at uNF.z: each of them draws its own part of the smoke
    this.mesh = [far, near].map((sc, k) => { const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...pick('uKeyDir', 'uKeyLow', 'uKeyHigh', 'tAmb', 'uOver', 'uFlash', 'uTime', 'uNight', 'uNF'), uT: this.uT }, defines: k ? { NEAR: 1 } : {},
      vertexShader: `in vec4 aP,aV,aC;uniform float uT;out vec2 vX;out float vK,vA,vZ;out vec3 vC;
      void main(){float g=uT-aP.w;vZ=0.;vC=aC.rgb;if(g<0.||g>${LIFE}.||aC.w<=0.){gl_Position=vec4(2.,2.,2.,1.);vA=0.;vK=0.;vX=vec2(9.);return;}
       vec3 ax=aV.xyz;float L=length(ax);ax/=max(L,1e-3);float r=aC.w*(.06+.5*pow(g,.7)),q=aV.w*40.;vec3 c=aP.xyz+vec3(sin(q),sin(q*1.7)*.6+.5,cos(q*1.3))*min(g*.22,1.8);
       vec3 d=c-cameraPosition;float D=length(d);d/=max(D,1e-3);vec3 s=cross(ax,d);float sl=length(s);s=sl>.04?s/sl:vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vec3 u=normalize(cross(d,s));float h=L*.5*sl;
       vX=vec2(position.x,position.y*(h+r)/r);vK=h/r;vA=.62*smoothstep(0.,.05,g)*pow(1.-g/${LIFE}.,1.4)*mix(.45*smoothstep(.4,1.6,D),1.,smoothstep(4.,12.,D))*min(1.,.5/r+.28);vec4 w=viewMatrix*vec4(c+s*position.x*r+u*position.y*(h+r),1.);vZ=-w.z;gl_Position=projectionMatrix*w;}`,
      fragmentShader: `in vec2 vX;in float vK,vA,vZ;in vec3 vC;uniform float uNight;uniform vec4 uNF;out vec4 o;${COMMON}${LIGHT}void main(){
#ifdef NEAR
if(vZ>uNF.z)discard;
#endif
float e=max(0.,abs(vX.y)-vK),a=vA*exp(-(vX.x*vX.x+e*e)*2.4);if(a<.004)discard;o=vec4(vC*(ambUp()*1.7+keyCol(1500.)*(.2-.05*vX.x)+.006*uNight),a);}` })); mesh.frustumCulled = false; mesh.renderOrder = 19; mesh.visible = false; sc.add(mesh); return mesh; }); this.col = new THREE.Color();
  }
  clear() { this.i = 0; this.last = {}; this.own = {}; this.end = -1; this.at?.[2].array.fill(0); if (this.at) this.at[2].needsUpdate = true; }
  // k: whose smoke; P: the two points it comes from; m: 1 white, 2 one colour, 3 two colours
  emit(k, P, m, hex, sp) {
    const step = Math.max(1.1, sp * .028); P.forEach((p, j) => { const id = k + '|' + j, a = this.last[id]; if (!a || a.distanceTo(p) > 60) { this.last[id] = p.clone(); return; } const d = p.clone().sub(a), l = d.length(), n = Math.floor(l / step); this.col.set(m === 2 || m === 3 && j ? hex : '#f4f4f0'); if (n) d.multiplyScalar(step / l);
      for (let q = 0; q < n; q++) { const i = this.i; this.i = (i + 1) % N; this.at[0].array.set([a.x + d.x * .5, a.y + d.y * .5, a.z + d.z * .5, this.uT.value - (n - 1 - q) * .001], i * 4); this.at[1].array.set([d.x, d.y, d.z, Math.random()], i * 4); this.at[2].array.set([this.col.r, this.col.g, this.col.b, 1], i * 4); a.add(d); }
      { const i = N + (this.own[id] ??= Object.keys(this.own).length % MAX), r = p.clone().sub(a); this.at[0].array.set([a.x + r.x * .5, a.y + r.y * .5, a.z + r.z * .5, this.uT.value - .03], i * 4); this.at[1].array.set([r.x, r.y, r.z, 0], i * 4); this.at[2].array.set([this.col.r, this.col.g, this.col.b, 1], i * 4); } // the piece that still grows, up to the hand
      this.end = this.uT.value + LIFE; for (const x of this.at) x.needsUpdate = true; });
  }
  stop(k) { if (!this.last[k + '|0']) return; for (const j of [0, 1]) { const s = this.own[k + '|' + j]; if (s !== undefined) { this.at[2].array[(N + s) * 4 + 3] = 0; this.at[2].needsUpdate = true; } } delete this.last[k + '|0']; delete this.last[k + '|1']; }
  update(dt) { this.uT.value += dt; for (const m of this.mesh) m.visible = this.uT.value < this.end; }
}
export const feet = (H, wing) => (wing ? ['haL', 'haR'] : ['ftL', 'ftR']).map((n) => H.b[n].getWorldPosition(new V()));
