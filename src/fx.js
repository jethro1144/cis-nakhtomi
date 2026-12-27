// Precipitation, lightning, stage smoke of the weather system.
import * as THREE from 'three';
import { COMMON, LIGHT } from './glsl.js';
import { S, pick } from './shared.js';
import { rng, damp } from './lib.js';

const BL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false, glslVersion: THREE.GLSL3 };
export class Fx {
  constructor(near, far) {
    const mk = (n, box, size) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); const a = new Float32Array(n * 4), r = rng(n); for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; };
    this.off = { value: new THREE.Vector3() }; this.rel = { value: new THREE.Vector3(0, -9, 0) }; this.kr = { value: 0 }; this.ks = { value: 0 }; this.amt = { value: 0 };
    const U = { ...pick('uKeyDir', 'uKeyLow', 'uKeyHigh', 'tAmb', 'uOver', 'uFlash', 'uTime'), uOff: this.off, uRel: this.rel };
    this.rain = new THREE.Mesh(mk(9000), new THREE.ShaderMaterial({ ...BL, side: THREE.DoubleSide, uniforms: { ...U, uK: this.kr }, vertexShader: `in vec4 aR;uniform vec3 uOff,uRel;uniform float uK;out float vA;out float vX;
      void main(){vec3 B=vec3(26.);vec3 p=mod(aR.xyz*B-uOff,B)-B*.5;float d=length(p);vec3 v=uRel*.021;float l=length(v);vec3 dir=v/max(l,1e-4);vec3 s=normalize(cross(dir,normalize(p+1e-3)));
       vec3 w=cameraPosition+p+dir*position.y*min(l,1.1)+s*position.x*(.0016+d*.0006);vA=step(aR.w,uK)*smoothstep(13.,8.,d)*smoothstep(.6,2.,d)*(.5+.5*aR.w);vX=position.x;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `in float vA;in float vX;out vec4 o;${COMMON}${LIGHT}void main(){float a=vA*(1.-vX*vX)*.34;if(a<.003)discard;o=vec4(ambUp()*1.7+keyCol(1000.)*.03,a);}` }));
    this.snow = new THREE.Mesh(mk(12000), new THREE.ShaderMaterial({ ...BL, side: THREE.DoubleSide, uniforms: { ...U, uK: this.ks }, vertexShader: `in vec4 aR;uniform vec3 uOff,uRel;uniform float uK,uTime;out float vA;out vec2 vX;
      void main(){vec3 B=vec3(24.);vec3 p=mod(aR.xyz*B-uOff+vec3(sin(uTime*1.3+aR.w*40.),0.,cos(uTime*1.1+aR.w*70.))*.35,B)-B*.5;float d=length(p);vec3 v=uRel*.017;float l=length(v);vec3 f=normalize(p+1e-3),dir=l>.01?v/l:vec3(0.,1.,0.);vec3 s=normalize(cross(dir,f)),u=normalize(cross(f,s));
       float r=.006+.011*aR.w+d*.0006;vec3 w=cameraPosition+p+s*position.x*r+u*(position.y*2.-1.)*r+dir*(position.y-.5)*l;vA=step(fract(aR.w*7.),uK)*smoothstep(12.,7.,d)*smoothstep(.4,1.4,d)*r/(r+l*.35);vX=vec2(position.x,position.y*2.-1.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `in float vA;in vec2 vX;out vec4 o;${COMMON}${LIGHT}void main(){float a=vA*smoothstep(1.,.3,length(vX))*.95;if(a<.004)discard;o=vec4(ambUp()*1.15+keyCol(1000.)*.09*(1.-uOver*.8),a);}` }));
    // dust and ice crystals rushing past at speed
    this.kv = { value: 0 }; this.vo = { value: new THREE.Vector3() }; this.vr = { value: new THREE.Vector3(0, 0, -60) };
    this.dust = new THREE.Mesh(mk(900), new THREE.ShaderMaterial({ ...BL, side: THREE.DoubleSide, uniforms: { ...U, uOff: this.vo, uRel: this.vr, uK: this.kv }, vertexShader: `in vec4 aR;uniform vec3 uOff,uRel;uniform float uK;out float vA;out vec2 vX;
      void main(){vec3 B=vec3(52.);vec3 p=mod(aR.xyz*B-uOff,B)-B*.5;float d=length(p);vec3 v=uRel*(.018+.03*uK);float l=length(v);vec3 dir=v/max(l,1e-4);vec3 s=normalize(cross(dir,normalize(p+1e-3)));float off=length(p-dir*dot(p,dir));
       vec3 w=cameraPosition+p+dir*position.y*l+s*position.x*(.006+d*.0011);vA=step(aR.w,.25+.75*uK)*uK*smoothstep(26.,15.,d)*smoothstep(2.,5.,off)*(.35+.65*aR.w);vX=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `in float vA;in vec2 vX;out vec4 o;${COMMON}${LIGHT}void main(){float a=vA*(1.-vX.x*vX.x)*sin(vX.y*3.1416)*.75;if(a<.003)discard;o=vec4(ambUp()*2.4+keyCol(1000.)*.12,a);}` })); this.dust.visible = false;
    for (const m of [this.rain, this.snow, this.dust]) { m.frustumCulled = false; m.renderOrder = 20; near.add(m); }
    // lightning bolt ribbon
    this.bg = new THREE.BufferGeometry(); this.bp = new Float32Array(900 * 18); this.bg.setAttribute('position', new THREE.BufferAttribute(this.bp, 3)); this.ba = { value: 0 };
    this.bolt = new THREE.Mesh(this.bg, new THREE.ShaderMaterial({ ...BL, blendDst: THREE.OneFactor, side: THREE.DoubleSide, uniforms: { uA: this.ba }, vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'out vec4 o;uniform float uA;void main(){o=vec4(vec3(.65,.75,1.)*55.*uA,1.);}' })); this.bolt.frustumCulled = false; far.add(this.bolt);
    this.next = 3; this.fl = 0; this.r = rng(99);
  }
  strike(cam, ground, base, clouds) {
    const r = this.r, a = r() * 6.28, d = 1800 + r() * 6500, P = this.bp; let n = 0; const o = new THREE.Vector3(cam.x + Math.cos(a) * d, base + 250, cam.z + Math.sin(a) * d), side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const go = (p, dir, len, w, dep) => { let c = p.clone(); const st = 46; for (let l = 0; l < len && n < 890; l += st) { const nx = c.clone().addScaledVector(dir, st).add(new THREE.Vector3((r() - .5) * 52, (r() - .5) * 20, (r() - .5) * 52)); const q = [[c, -1], [c, 1], [nx, -1], [c, 1], [nx, 1], [nx, -1]]; q.forEach(([v, s], i) => { P[n * 18 + i * 3] = v.x + side.x * s * w; P[n * 18 + i * 3 + 1] = v.y; P[n * 18 + i * 3 + 2] = v.z + side.z * s * w; }); n++; if (dep < 2 && r() < .13) go(nx, dir.clone().add(new THREE.Vector3((r() - .5) * 1.7, .1, (r() - .5) * 1.7)).normalize(), len * (.15 + r() * .25), w * .45, dep + 1); c = nx; } };
    if (r() < .65) go(o, new THREE.Vector3((r() - .5) * .3, -1, (r() - .5) * .3).normalize(), o.y - ground, 3.2, 0); this.bg.setDrawRange(0, n * 6); this.bg.attributes.position.needsUpdate = true;
    clouds.boltPos.value.set(o.x, base + 700, o.z, 1); this.fl = 1; this.fd = d; return Math.hypot(d, cam.y - base) / 340;
  }
  speed(dt, k, rel) { this.kv.value = damp(this.kv.value, k, 4, dt); this.dust.visible = this.kv.value > .02; this.vr.value.copy(rel); this.vo.value.addScaledVector(rel, -dt); for (const a of ['x', 'y', 'z']) this.vo.value[a] %= 52; }
  update(dt, cam, vRel, rain, snow, storm, info, clouds, onThunder) {
    this.kr.value = rain; this.ks.value = snow; this.rain.visible = rain > .01; this.snow.visible = snow > .01;
    this.rel.value.copy(vRel); this.off.value.addScaledVector(vRel, -dt); for (const k of ['x', 'y', 'z']) this.off.value[k] %= 312;
    this.next -= dt * storm; if (storm > .3 && this.next < 0) { this.next = 2.5 + this.r() * 7; onThunder(this.strike(cam, info.ground, info.base, clouds), this.fd); }
    this.fl = Math.max(0, this.fl - dt * 2.3); const f = this.fl > 0 ? this.fl * (.45 + .55 * Math.abs(Math.sin(this.fl * 26))) : 0; S.uFlash.value = f * .9 * Math.min(1, 2600 / (this.fd || 1e4)); clouds.boltPos.value.w = f * 5; this.ba.value = f; this.bolt.visible = f > .02;
  }
}
