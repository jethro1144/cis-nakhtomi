// Single-engine turboprop jump plane. Local frame: +z nose, +x left (door side), y=0 cabin floor, origin at the door.
import * as THREE from 'three';
import { mat, merge, M4, BUMP } from './mat.js';

const ST = [[7.2, .17, .17, .36, 2], [7.05, .34, .36, .36, 2.1], [6.6, .5, .53, .38, 2.3], [5.8, .6, .64, .44, 2.6], [5.1, .69, .73, .5, 2.8], [4.55, .78, .84, .62, 3], [4.1, .84, .95, .74, 3.2], [3.5, .87, 1.02, .82, 3.5], [2.6, .88, 1.03, .84, 3.8], [1.6, .88, 1.03, .84, 3.8], [.7, .88, 1.03, .84, 3.8], [0, .88, 1.03, .84, 3.8], [-.7, .88, 1.03, .84, 3.8], [-1.6, .87, 1.02, .85, 3.6], [-2.5, .82, .95, .89, 3.2], [-3.6, .69, .8, .98, 2.8], [-4.8, .5, .6, 1.12, 2.5], [-6, .31, .41, 1.27, 2.2], [-7, .16, .26, 1.39, 2], [-7.5, .05, .14, 1.45, 2]];
// helicopter cabin and tail boom, in the same frame, so the door and the seats stay where they are
const SH = [[4.05, .1, .1, .62, 2], [3.95, .3, .27, .64, 2], [3.6, .56, .5, .7, 2.1], [3, .76, .72, .78, 2.3], [2.2, .87, .92, .84, 2.6], [1.4, .89, 1, .85, 3], [.7, .89, 1.02, .85, 3.4], [0, .89, 1.02, .85, 3.4], [-.7, .89, 1.02, .85, 3.4], [-1.3, .86, .98, .88, 3], [-2, .68, .76, 1.08, 2.6], [-2.7, .4, .46, 1.3, 2.2], [-3.4, .24, .28, 1.42, 2], [-5, .19, .22, 1.5, 2], [-7, .14, .17, 1.58, 2], [-7.3, .04, .06, 1.6, 2]];
function loft(k, z0 = -99, z1 = 99, T = ST) {
  const s = T.filter((a) => a[0] >= z0 && a[0] <= z1), R = 56, P = [], I = [];
  const fine = []; for (let i = 0; i < s.length - 1; i++) for (let j = 0; j < 3; j++) { const t = j / 3; fine.push(s[i].map((v, q) => v + (s[i + 1][q] - v) * t)); } fine.push(s.at(-1));
  for (const [z, w, h, y, n] of fine) for (let i = 0; i <= R; i++) { const a = i / R * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); P.push(Math.sign(c) * Math.abs(c) ** (2 / n) * w * k, y + Math.sign(d) * Math.abs(d) ** (2 / n) * h * k, z); }
  for (let j = 0; j < fine.length - 1; j++) for (let i = 0; i < R; i++) { const a = j * (R + 1) + i, b = a + R + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function wing(half, c0, c1, th, sweep, n = 18) { // spans +x from 0
  const P = [], I = [], S = 10, prof = []; for (let i = 0; i <= n; i++) { const t = i / n; prof.push([t, 1]); } for (let i = n - 1; i > 0; i--) prof.push([i / n, -1]);
  const N = prof.length; for (let s = 0; s <= S; s++) { const u = s / S, c = (c0 + (c1 - c0) * u) * (s === S ? .86 : 1); for (const [t0, sd] of prof) { const t = t0 * t0 * (3 - 2 * t0) * .4 + t0 * .6; const y = 5 * th * c * (.2969 * Math.sqrt(t) - .126 * t - .3516 * t * t + .2843 * t ** 3 - .1036 * t ** 4) * (s === S ? .35 : 1); P.push(u * half, y * (sd > 0 ? 1.25 : -.7), -t * c - u * sweep); } }
  for (let s = 0; s < S; s++) for (let i = 0; i < N; i++) { const a = s * N + i, b = s * N + (i + 1) % N; I.push(a, a + N, b, b, a + N, b + N); }
  const o = S * N; for (let i = 1; i < N - 1; i++) I.push(o, o + i + 1, o + i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const mir = (g) => { const h = g.clone(); h.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1)); const a = h.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } h.computeVertexNormals(); return h; };

const CUT = `
float rr(vec2 p,vec2 c,vec2 h,float r){vec2 q=abs(p-c)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float doorD(vec3 p){return p.x>0.?rr(p.zy,vec2(0.,.81),vec2(.66,.79),.14):1.;}
float winD(vec3 p){float d=1.;for(int i=0;i<4;i++){float z=i==0?1.5:i==1?2.35:i==2?-1.35:-2.05;if(i==3&&p.x<0.)z=-2.05;d=min(d,rr(p.zy,vec2(z,1.18),vec2(.22,.25),.11));}if(p.x<0.)d=min(d,rr(p.zy,vec2(.35,1.18),vec2(.22,.25),.11));
 float f=rr(p.zy,vec2(3.42,1.2),vec2(.36,.27),.09);d=min(d,f);if(p.z>3.9&&p.z<4.95){float w=max(abs(p.y-(1.36-.42*(p.z-4.1)))-(.27-.05*(p.z-4.1)),-abs(abs(p.x)-.0)+.035);w=max(w,3.92-p.z);w=max(w,p.z-4.62);d=min(d,w);}return d;}`;

export class Plane {
  constructor() {
    const g = this.group = new THREE.Group(), b = this.body = new THREE.Group(); b.scale.setScalar(1.12); g.add(b);
    this.livery = { value: new THREE.Color(.62, .03, .02) };
    const c = (r, gg, bb) => new THREE.Color().setRGB(r, gg, bb), ID = 2;
    const paint = `{float y=vOb.y,z=vOb.z;vec3 wh=vec3(.72,.73,.73);diffuseColor.rgb=wh;float s=y-(.42+.055*(z+.5)*step(-20.,z)+.02*z*z*.12);
      vec3 lv=uLiv;float w=fwidth(s);diffuseColor.rgb=mix(diffuseColor.rgb,lv,1.-smoothstep(-w,w,s+.12));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.035,.045),smoothstep(-w,w,.022-abs(s+.02)));diffuseColor.rgb=mix(diffuseColor.rgb,lv,smoothstep(-w,w,.014-abs(s-.055)));
      if(z>4.6&&y>.78)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03),.85*smoothstep(4.6,4.75,z)*step(abs(vOb.x),.5));
      float gr=n2(vOb.zy*vec2(1.5,9.));diffuseColor.rgb*=.9+.14*gr;if(z>5.&&y<.45&&abs(vOb.x)>.3)diffuseColor.rgb*=.55+.45*smoothstep(6.3,5.2,z+gr*.4);}`;
    const seams = `float seam(float x){return smoothstep(.0,.006,abs(x));}float bumpH(vec3 p){float h=1.;h*=seam(fract(p.z/.92+.1)*.92-.46);h*=seam(p.y-.95);h*=seam(p.y-.12);vec2 r=vec2(fract(p.z/.046)-.5,(fract(p.y/.31)-.5)*6.7);h+=.5*smoothstep(.2,.12,length(r));h+=.35*n2(p.zy*2.3);return h;}`;
    const U = { uLiv: this.livery };
    const hull = new THREE.Mesh(loft(1), mat({ roughness: .32, metalness: .12, clearcoat: 1, clearcoatRoughness: .06 }, { id: ID, uniforms: U, head: `uniform vec3 uLiv;${CUT}${seams}`, color: `if(doorD(vOb)<0.||winD(vOb)<0.)discard;${paint}{float d=min(abs(doorD(vOb)-.02),abs(winD(vOb)-.018));diffuseColor.rgb=mix(vec3(.12),diffuseColor.rgb,smoothstep(.012,.022,d));}`, normal: BUMP(.0035, 14) }));
    const glass = new THREE.Mesh(loft(.995, -3, 5.1), mat({ color: 0x0b1216, transparent: true, opacity: .42, roughness: .02, metalness: 0, clearcoat: 1, clearcoatRoughness: .01, envMapIntensity: 1.6, side: THREE.DoubleSide }, { id: ID, head: CUT, color: 'if(winD(vOb)>0.)discard;' }));
    const inG = loft(.955, -2.6, 3.6);
    const inner = new THREE.Mesh(inG, mat({ side: THREE.BackSide, roughness: .85, envMapIntensity: .32 }, { id: ID, head: `${CUT}float bumpH(vec3 p){vec2 q=vec2(p.z,p.y+abs(p.x)*.8)*5.5;vec2 f=abs(fract(q)-.5);return -pow(max(f.x,f.y)*2.,6.)+smoothstep(.06,.03,abs(fract(p.z/.7)-.5)*.7)*2.;}`, color: `if(doorD(vOb)<0.||winD(vOb)<0.)discard;diffuseColor.rgb=mix(vec3(.3,.31,.3),vec3(.16,.17,.18),step(vOb.y,.55));float rb=smoothstep(.05,.04,abs(fract(vOb.z/.7)-.5)*.7);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.44,.42),rb);`, normal: BUMP(.02, 10), emis: 'totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.55,.4)*uNight*.10*smoothstep(-1.,2.,vOb.y));' }));
    const L = [], wt = c(.7, .71, .71), dk = c(.035, .037, .04), al = c(.42, .43, .44), rd = c(.5, .03, .02);
    // floor, bench, bulkheads, door frame, grab rail
    L.push({ g: new THREE.BoxGeometry(1.62, .04, 6.1), m: M4(0, -.02, .5), c: c(.1, .1, .11) }, { g: new THREE.BoxGeometry(.36, .3, 3.2), m: M4(-.55, .16, 1.7), c: c(.05, .06, .075) }, { g: new THREE.BoxGeometry(.34, .3, 2), m: M4(.55, .16, 2.3), c: c(.05, .06, .075) }, { g: new THREE.BoxGeometry(1.5, 1.7, .05), m: M4(0, .84, 3.45), c: c(.14, .15, .16) }, { g: new THREE.BoxGeometry(1.4, 1.6, .05), m: M4(0, .84, -2.5), c: c(.3, .31, .3) });
    const fr = new THREE.Shape(), ho = new THREE.Path(), rrp = (s, w, h, r) => { s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); }; rrp(fr, .71, .84, .16); rrp(ho, .655, .785, .13); fr.holes.push(ho);
    L.push({ g: new THREE.ExtrudeGeometry(fr, { depth: .05, bevelEnabled: false }), m: M4(.835, .81, 0, 0, Math.PI / 2, 0), c: c(.3, .31, .32) });
    L.push({ g: new THREE.CylinderGeometry(.017, .017, 1.9, 8), m: M4(.8, 1.72, 0, Math.PI / 2), c: c(.75, .55, .04) }, { g: new THREE.CylinderGeometry(.015, .015, 1, 8), m: M4(.9, .8, -.78), c: c(.75, .55, .04) });
    // wings, tail, struts
    const W = wing(8.1, 2, 1.45, .15, .12), H = wing(3, 1.25, .8, .11, .25), V = wing(2.35, 1.75, .95, .11, 1.05);
    L.push({ g: W, m: M4(0, 1.86, 2.75, 0, 0, .035), c: wt }, { g: mir(W), m: M4(0, 1.86, 2.75, 0, 0, -.035), c: wt }, { g: H, m: M4(0, 1.62, -6), c: wt }, { g: mir(H), m: M4(0, 1.62, -6), c: wt }, { g: V, m: M4(0, 1.45, -5.45, 0, 0, Math.PI / 2), c: rd });
    const bar = (a, bb, r, col, fl = 1) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...bb), d = B.clone().sub(A), l = d.length(); const g2 = new THREE.CylinderGeometry(r, r, l, 12); g2.scale(fl, 1, 1); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); L.push({ g: g2, m: new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)), c: col }); };
    for (const s of [1, -1]) {
      bar([s * .72, -.12, 2.05], [s * 4.1, 1.93, 1.95], .06, wt); bar([s * .4, -.05, 1.35], [s * 1.35, -.98, 1.25], .07, wt); L.push({ g: new THREE.TorusGeometry(.26, .13, 12, 24), m: M4(s * 1.45, -1.05, 1.25, 0, Math.PI / 2), c: dk }, { g: new THREE.CylinderGeometry(.17, .17, .16, 16), m: M4(s * 1.45, -1.05, 1.25, 0, 0, Math.PI / 2), c: al });
      L.push({ g: new THREE.CylinderGeometry(.11, .12, .6, 14), m: M4(s * .58, .22, 6.05, .5, 0, s * .9), c: c(.09, .07, .06) });
      L.push({ g: new THREE.SphereGeometry(.09, 12, 8), m: M4(s * 8.15, 2.14, 2, 0, 0, 0, .7, .7, 1.6), c: s > 0 ? c(1, .01, .01) : c(.01, 1, .1) });
    }
    bar([0, -.1, 5.7], [0, -1, 5.95], .055, al); L.push({ g: new THREE.TorusGeometry(.21, .1, 12, 22), m: M4(0, -1.05, 5.95, 0, Math.PI / 2), c: dk });
    const pod = new THREE.CapsuleGeometry(.42, 4.2, 6, 20); L.push({ g: pod, m: M4(0, -.3, 1.9, Math.PI / 2, 0, 0, 1.25, 1, .62), c: wt });
    // jump step
    L.push({ g: new THREE.BoxGeometry(.3, .04, .9), m: M4(1.02, -.2, 0), c: al });
    const misc = new THREE.Mesh(merge(L), mat({ vertexColors: true, roughness: .42, metalness: .15, clearcoat: .6, clearcoatRoughness: .12 }, { id: ID, head: 'float bumpH(vec3 p){float h=smoothstep(0.,.008,abs(fract(p.x/.75)*.75-.375));h+=.3*n2(p.xz*1.7);return h;}', normal: BUMP(.004, 16), color: 'if(abs(vOb.x)>6.9&&vOb.y>1.8&&vColor.r>.6&&vColor.b>.5)diffuseColor.rgb=uLiv;diffuseColor.rgb*=.92+.12*n2(vOb.xz*2.);', uniforms: U, emis: 'if(abs(vOb.x)>8.08)totalEmissiveRadiance+=vColor*(1.+uNight*6.);' }));
    misc.material.onBeforeCompile = ((f) => (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('varying vec3 vWP;', 'uniform vec3 uLiv;varying vec3 vWP;'); })(misc.material.onBeforeCompile);
    // propeller
    const prop = this.prop = new THREE.Group(); prop.position.set(0, .36, 7.2); const pl = []; for (let i = 0; i < 4; i++) { const w = wing(1.32, .2, .13, .1, 0, 8); pl.push({ g: w, m: M4(0, 0, .12, 0, 0, i * Math.PI / 2).multiply(M4(0, 0, 0, .7, 0, 0)).multiply(M4(.1, 0, .08)), c: dk }); }
    const spG = new THREE.SphereGeometry(.19, 24, 14); pl.push({ g: spG, m: M4(0, 0, .06, 0, 0, 0, 1, 1, 2.1), c: al }); prop.add(new THREE.Mesh(merge(pl), mat({ vertexColors: true, roughness: .22, metalness: .8 }, { id: ID })));
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(1.42, 48), mat({ transparent: true, side: THREE.DoubleSide, roughness: .5 }, { id: ID, color: 'float r=length(vOb.xy),a=atan(vOb.y,vOb.x)*4.+uTime*31.;diffuseColor=vec4(vec3(.05),(.10+.10*pow(.5+.5*sin(a),6.))*smoothstep(1.42,1.36,r)*smoothstep(.16,.3,r));if(r>1.3&&r<1.38)diffuseColor.rgb=vec3(.7,.6,.1);' })); this.disc.position.set(0, .36, 7.34); this.disc.castShadow = false;
    // jump light
    this.lamp = { value: new THREE.Vector3(1, 0, 0) };
    const box = new THREE.Mesh(new THREE.BoxGeometry(.05, .2, .11), mat({ color: 0x111111, roughness: .4 }, { id: ID, uniforms: { uLamp: this.lamp }, head: 'uniform vec3 uLamp;', emis: 'float ly=vOb.y;totalEmissiveRadiance+=(ly>0.?vec3(1.,.02,.01)*uLamp.x:vec3(.02,1.,.12)*uLamp.y)*smoothstep(.042,.03,length(vec2(ly-sign(ly)*.048,vOb.z)))*14.;' })); box.position.set(.8, 1.28, .82);
    this.strobe = new THREE.PointLight(0xffffff, 0, 30); this.cabin = new THREE.PointLight(0xff6a50, 0, 5, 2); this.cabin.position.set(0, 1.5, 1);
    b.add(hull, glass, inner, misc, prop, this.disc, box, this.cabin); this.meshes = [hull, inner, misc, box];
    this.meshes.forEach((m) => m.layers.enable(1)); b.traverse((m) => { m.frustumCulled = false; }); glass.renderOrder = 5; this.disc.renderOrder = 6;
    this.doorPos = new THREE.Vector3(.72, 0, 0).multiplyScalar(1.12);
  }
  // 'plane' | 'heli' | 'cliff': what the jump starts from. All three share the door frame, so nothing else has to know.
  setKind(k) { if (k !== 'plane' && !this[k]) this[k === 'heli' ? 'makeHeli' : 'makeDeck'](); this.kind = k; this.body.visible = k === 'plane'; if (this.heli) this.heli.visible = k === 'heli'; if (this.cliff) this.cliff.visible = k === 'cliff'; }
  parts(L, extra) { const o = new THREE.Mesh(merge(L), mat({ vertexColors: true, roughness: .45, metalness: .2, clearcoat: .4, clearcoatRoughness: .2, ...extra }, { id: 2 })); return o; }
  makeHeli() {
    const g = this.heli = new THREE.Group(), [hull, inner] = this.meshes, C = (r, gg, b) => new THREE.Color().setRGB(r, gg, b), dk = C(.035, .037, .04), al = C(.42, .43, .44), wt = C(.7, .71, .71), rd = C(.5, .03, .02), L = []; g.scale.setScalar(1.12); this.group.add(g);
    const nose = mat({ color: 0x0a1014, roughness: .03, metalness: .1, clearcoat: 1, clearcoatRoughness: .01, envMapIntensity: 1.5 }, { id: 2, color: 'if(vOb.z<2.05||vOb.y<.52+.1*(vOb.z-2.))discard;if(abs(vOb.x)<.022||abs(vOb.z-2.1)<.05)diffuseColor.rgb=vec3(.4);' });
    const add = (o, z = 0) => { o.frustumCulled = false; o.layers.enable(1); if (z) o.renderOrder = z; g.add(o); return o; }; add(new THREE.Mesh(loft(1, -99, 99, SH), hull.material)); add(new THREE.Mesh(loft(1.006, 1.4, 99, SH), nose)); add(new THREE.Mesh(loft(.955, -1.4, 2.2, SH), inner.material));
    const bar = (a, bb, r, col) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...bb), d = B.clone().sub(A), l = d.length(); L.push({ g: new THREE.CylinderGeometry(r, r, l, 10), m: new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)), c: col }); };
    L.push({ g: new THREE.BoxGeometry(1.62, .04, 3.4), m: M4(0, -.02, .4), c: C(.1, .1, .11) }, { g: new THREE.BoxGeometry(1.5, 1.7, .05), m: M4(0, .84, 2.02), c: C(.14, .15, .16) }, { g: new THREE.BoxGeometry(1.4, 1.6, .05), m: M4(0, .84, -1.3), c: C(.3, .31, .3) }, { g: new THREE.BoxGeometry(.34, .3, 1.9), m: M4(-.58, .16, .5), c: C(.05, .06, .075) });
    L.push({ g: new THREE.CapsuleGeometry(.42, 1.7, 6, 18), m: M4(0, 1.95, -.2, Math.PI / 2, 0, 0, 1.1, 1, .8), c: wt }, { g: new THREE.CylinderGeometry(.075, .1, .7, 12), m: M4(0, 2.5, .1), c: al }, { g: new THREE.CylinderGeometry(.24, .2, .12, 16), m: M4(0, 2.84, .1), c: dk });
    for (const s of [1, -1]) { bar([s * 1.12, -.72, -1.7], [s * 1.12, -.72, 2.5], .045, dk); bar([s * 1.12, -.72, 2.5], [s * 1.12, -.52, 2.95], .045, dk); bar([s * .5, -.02, 1.6], [s * 1.12, -.72, 1.6], .035, al); bar([s * .5, -.02, -.7], [s * 1.12, -.72, -.7], .035, al); bar([s * .32, 2.05, -1], [s * .36, 2.1, -1.75], .13, dk); }
    L.push({ g: wing(1.5, .75, .4, .12, .5), m: M4(0, 1.55, -6.6, 0, 0, Math.PI / 2), c: rd }, { g: wing(.6, .6, .4, .12, .25), m: M4(0, 1.55, -6.75, 0, 0, -Math.PI / 2 + .2), c: rd }, { g: wing(.95, .5, .35, .11, .05), m: M4(0, 1.52, -5.3), c: wt }, { g: mir(wing(.95, .5, .35, .11, .05)), m: M4(0, 1.52, -5.3), c: wt }, { g: new THREE.BoxGeometry(.34, .04, 1.1), m: M4(1.06, -.2, 0), c: al }); add(this.parts(L));
    const rot = this.rotor = new THREE.Group(); rot.position.set(0, 2.88, .1); const B = []; for (let i = 0; i < 3; i++) B.push({ g: wing(5.2, .3, .24, .1, 0, 8), m: M4(0, 0, 0, 0, i * Math.PI * 2 / 3, 0).multiply(M4(.25, 0, .1)), c: dk }); rot.add(this.parts(B)); g.add(rot);
    const disc = (r, n) => { const o = new THREE.Mesh(new THREE.CircleGeometry(r, 64), mat({ transparent: true, side: THREE.DoubleSide, roughness: .5 }, { id: 2, color: `float r=length(vOb.xy)/${r.toFixed(2)},a=atan(vOb.y,vOb.x)*3.+uTime*${n}.;diffuseColor=vec4(vec3(.05),(.07+.16*pow(.5+.5*sin(a),9.))*smoothstep(1.,.985,r)*smoothstep(.05,.2,r));if(r>.95&&r<.985)diffuseColor.rgb=vec3(.7,.6,.1);` })); o.castShadow = false; o.frustumCulled = false; o.renderOrder = 6; return o; };
    const d = disc(5.45, 27); d.rotation.x = -Math.PI / 2; d.position.set(0, 2.93, .1); g.add(d); const tr = this.tailR = new THREE.Group(); tr.position.set(.24, 1.95, -6.95); tr.rotation.y = Math.PI / 2; const td = disc(.85, 43); tr.add(td); g.add(tr); g.traverse((m) => { m.frustumCulled = false; });
  }
  // steel exit platform bolted to the cliff edge; +x points into the valley
  makeDeck() {
    const g = this.cliff = new THREE.Group(), C = (r, gg, b) => new THREE.Color().setRGB(r, gg, b), st = C(.24, .25, .26), ye = C(.7, .5, .03), L = []; this.group.add(g); g.scale.setScalar(1.12);
    L.push({ g: new THREE.BoxGeometry(4.2, .05, 4.6), m: M4(-1.3, -.04, 0), c: C(.17, .18, .185) }); for (let i = 0; i < 21; i++) L.push({ g: new THREE.BoxGeometry(.035, .022, 4.5), m: M4(-3.3 + i * .2, 0, 0), c: st }); L.push({ g: new THREE.BoxGeometry(.13, .024, 4.6), m: M4(.72, .002, 0), c: ye });
    for (const z of [-2.2, -.75, .75, 2.2]) { L.push({ g: new THREE.BoxGeometry(4.2, .14, .07), m: M4(-1.3, -.13, z), c: st }, { g: new THREE.BoxGeometry(3.2, .08, .08), m: M4(-.75, -.95, z, 0, 0, .52), c: st }, { g: new THREE.BoxGeometry(.12, 4.5, .12), m: M4(-2.9, -2.3, z), c: st }, { g: new THREE.BoxGeometry(.12, 3, .12), m: M4(-1.9, -1.6, z), c: st }); }
    for (const z of [-2.25, 2.25]) { for (const x of [-3.3, -2.1, -.9]) L.push({ g: new THREE.CylinderGeometry(.022, .022, 1.1, 8), m: M4(x, .55, z), c: ye }); for (const y of [.6, 1.1]) L.push({ g: new THREE.CylinderGeometry(.02, .02, 2.4, 8), m: M4(-2.1, y, z, 0, 0, Math.PI / 2), c: ye }); }
    const o = this.parts(L, { clearcoat: 0, roughness: .6, metalness: .35 }); o.frustumCulled = false; o.layers.enable(1); g.add(o);
  }
  update(dt, t, night) { if (this.kind === 'heli') { this.rotor.rotation.y += dt * 11; } this.prop.rotation.z += dt * 23; this.cabin.intensity = night * 1.6; }
}
