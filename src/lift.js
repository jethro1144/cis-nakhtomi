// Thermals: columns of rising warm air over the land. They hold a canopy up, and circling inside earns points.
import * as THREE from 'three';
import { COMMON, LIGHT } from './glsl.js';
import { pick } from './shared.js';
import { rng, clamp, sstep } from './lib.js';

const MAX = 6, TOP = 900;
export class Lift {
  constructor(far) {
    this.l = []; this.k = 0; const n = 260 * MAX, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); const a = new Float32Array(n * 4), r = rng(5); for (let i = 0; i < n; i++) a.set([Math.floor(i / 260), r(), r(), r()], i * 4); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = 0; this.geo = g;
    this.uT = { value: Array.from({ length: MAX }, () => new THREE.Vector4()) }; this.uY = { value: new Float32Array(MAX) }; this.uLean = { value: new THREE.Vector2() }; this.uK = { value: 0 };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...pick('uKeyDir', 'uKeyLow', 'uKeyHigh', 'tAmb', 'uOver', 'uFlash', 'uTime'), uT: this.uT, uY: this.uY, uLean: this.uLean, uK: this.uK },
      vertexShader: `in vec4 aR;uniform vec4 uT[${MAX}];uniform float uY[${MAX}],uTime,uK;uniform vec2 uLean;out float vA;out vec2 vX;
      void main(){int i=int(aR.x+.5);vec4 T=uT[i];float u=fract(aR.y+uTime*(.0045+.0035*aR.w)),h=u*${TOP}.;float R=T.z*(.35+.6*sqrt(aR.z))*(.55+.45*smoothstep(0.,.25,u)),a=aR.z*40.+uTime*(.24+.2*aR.w)+u*9.;
       vec3 p=vec3(T.x+cos(a)*R+uLean.x*h,uY[i]+h,T.y+sin(a)*R+uLean.y*h);float d=length(p-cameraPosition);vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
       float sz=max(1.1+1.6*aR.w,d*.0011);vec3 w=p+r*position.x*sz*.45+vec3(0.,1.,0.)*position.y*sz*(1.6+aR.w*2.);vX=position.xy;vA=uK*smoothstep(0.,.05,u)*smoothstep(1.,.75,u)*smoothstep(5.,25.,d)*smoothstep(3800.,1500.,d);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `in float vA;in vec2 vX;out vec4 o;${COMMON}${LIGHT}void main(){float a=vA*exp(-dot(vX,vX)*2.6)*.6;if(a<.004)discard;o=vec4((ambUp()*1.5+keyCol(1000.)*.1)*vec3(1.,.95,.84),a);}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 18; far.add(this.mesh);
  }
  build(ter, place, c, on) {
    this.l = []; const r = rng(place * 91 + 17); if (on) for (let i = 0; i < 160 && this.l.length < 5; i++) { const a = r() * 6.2832, d = 260 + r() * 900, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y = ter.height(x, z), R = 72 + r() * 34; if (y < 1.5 && i < 110 || this.l.some((q) => Math.hypot(q.x - x, q.z - z) < 380)) continue; this.l.push({ x, z, y: Math.max(0, y), R, w: 5.2 + r() * 1.6 }); }
    this.l.forEach((q, i) => { this.uT.value[i].set(q.x, q.z, q.R, 0); this.uY.value[i] = q.y; }); this.geo.instanceCount = this.l.length * 260;
  }
  // sun and weather decide how strong the columns are
  set(k, wind) { this.k = k; this.uK.value = k; this.uLean.value.set(wind.x, wind.z).multiplyScalar(.055); this.mesh.visible = k > .05 && this.l.length > 0; }
  at(p) { // vertical speed of the air, m/s
    if (this.k < .05) return 0; for (const q of this.l) { const h = p.y - q.y; if (h < 0 || h > TOP) continue; const d = Math.hypot(p.x - q.x - this.uLean.value.x * h, p.z - q.z - this.uLean.value.y * h) / q.R; if (d < 1.5) return this.k * q.w * (d < 1 ? (1 - d * d) ** .8 : -.12 * sstep(1, 1.15, d) * sstep(1.5, 1.35, d)) * sstep(0, 90, h) * clamp((TOP - h) / 130, 0, 1); } return 0;
  }
}
