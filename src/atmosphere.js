import * as THREE from 'three';
import { COMMON, ATMOS, SKYLOOK, LIGHT } from './glsl.js';
import { Pass, rt } from './lib.js';
import { S, pick } from './shared.js';

const FL = { type: THREE.FloatType };
export class Atmosphere {
  constructor(renderer) {
    this.r = renderer;
    this.tr = rt(512, 128); this.ms = rt(32, 32); this.sky = rt(512, 256, { wrapS: THREE.RepeatWrapping }); this.amb = rt(2, 1);
    S.tTrans.value = this.tr.texture; S.tMS.value = this.ms.texture; S.tSky.value = this.sky.texture; S.tAmb.value = this.amb.texture;
    const head = COMMON + ATMOS + 'out vec4 o;';
    const inv = `void uvH(out float h,out float mu){vec2 u=gl_FragCoord.xy/uSz;float a=u.x*2.-1.;mu=sign(a)*a*a;h=u.y*u.y*100.;}`;
    this.pT = new Pass(`${head}uniform vec2 uSz;${inv}
    void main(){float h,mu;uvH(h,mu);vec3 p=vec3(0.,Rg+h+.001,0.),d=vec3(sqrt(max(0.,1.-mu*mu)),mu,0.);
     if(raySph(p,d,Rg)>0.&&mu<0.){o=vec4(0.,0.,0.,1.);return;}
     float L=raySph(p,d,Rt);vec3 od=vec3(0.);for(int i=0;i<48;i++){float t0=float(i)/48.,t1=float(i+1)/48.;t0*=t0;t1*=t1;float t=(t0+t1)*.5*L;
      vec3 r,e;float m;atmo(length(p+d*t)-Rg,r,m,e);od+=e*(t1-t0)*L;}
     o=vec4(exp(-od),1.);}`, { uSz: { value: new THREE.Vector2(512, 128) }, ...pick('uMie') });
    this.pM = new Pass(`${head}uniform vec2 uSz;${inv}
    void main(){float h,mu;uvH(h,mu);vec3 p=vec3(0.,Rg+max(h,.01),0.),s=vec3(sqrt(max(0.,1.-mu*mu)),mu,0.);vec3 Lt=vec3(0.),F=vec3(0.);
     for(int i=0;i<8;i++)for(int j=0;j<8;j++){float th=PI*(float(i)+.5)/8.,ph=acos(1.-2.*(float(j)+.5)/8.);vec3 d=vec3(cos(th)*sin(ph),cos(ph),sin(th)*sin(ph));
      float g=raySph(p,d,Rg),a=raySph(p,d,Rt);float L=g>0.?g:a;vec3 T=vec3(1.),l=vec3(0.),f=vec3(0.);float c=dot(d,s),pt=0.;
      for(int k=0;k<20;k++){float t=(float(k)+.3)/20.*L,dt=t-pt;pt=t;vec3 q=p+d*t;float qh=length(q)-Rg;vec3 r,e;float m;atmo(qh,r,m,e);
       vec3 st=exp(-dt*e);vec3 sn=r+m;f+=T*(sn-sn*st)/e;vec3 tr=trans(qh,dot(q,s)/length(q));l+=T*((r*phR(c)+m*phM(c))*tr*(1.-st)/e);T*=st;}
      if(g>0.){vec3 q=normalize(p+d*g);l+=T*.25/PI*max(dot(q,s),0.)*trans(0.,dot(q,s));}
      Lt+=l/64.;F+=f/64.;}
     o=vec4(Lt/(1.-F),1.);}`, { uSz: { value: new THREE.Vector2(32, 32) }, ...pick('uMie', 'tTrans') });
    this.lights = { uSunD: { value: new THREE.Vector3() }, uMoonD: { value: new THREE.Vector3() }, uSunE: { value: 20 }, uMoonE: { value: new THREE.Vector3(.07, .085, .12) }, uCamH: { value: 1 } };
    this.pS = new Pass(`${head}uniform vec3 uSunD,uMoonD,uMoonE;uniform float uSunE,uCamH,uDip;
    void main(){vec2 u=gl_FragCoord.xy/vec2(512.,256.);float az=(u.x-.5)*2.*PI,el;
     if(u.y<.5){float c=1.-2.*u.y;el=-uDip-c*c*(PI*.5-uDip);}else{float c=u.y*2.-1.;el=-uDip+c*c*(PI*.5+uDip);}
     vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az)),p=vec3(0.,Rg+uCamH,0.);
     float g=raySph(p,d,Rg),a=raySph(p,d,Rt);float L=g>0.&&el<0.?g:a;vec3 T=vec3(1.),l=vec3(0.);float ca=dot(d,uSunD),cb=dot(d,uMoonD),pt=0.;
     for(int k=0;k<36;k++){float x=(float(k)+.4)/36.;float t=x*x*L*.3+x*L*.7,dt=t-pt;pt=t;vec3 q=p+d*t;float r0=length(q),qh=r0-Rg;vec3 r,e;float m;atmo(qh,r,m,e);
      vec3 st=exp(-dt*e);float ma=dot(q,uSunD)/r0,mb=dot(q,uMoonD)/r0;
      vec3 sa=r*(phR(ca)*trans(qh,ma)+msL(qh,ma))+m*(phM(ca)*trans(qh,ma)+msL(qh,ma));
      vec3 sb=r*(phR(cb)*trans(qh,mb)+msL(qh,mb))+m*(phM(cb)*trans(qh,mb)+msL(qh,mb));
      vec3 s=sa*uSunE+sb*uMoonE;l+=T*(s-s*st)/e;T*=st;}
     o=vec4(l,1.);}`, { ...this.lights, ...pick('uMie', 'tTrans', 'tMS', 'uDip') });
    this.pA = new Pass(`${COMMON}${SKYLOOK}out vec4 o;
    void main(){vec3 s=vec3(0.);float w=0.;bool up=gl_FragCoord.x<1.;
     for(int i=0;i<12;i++)for(int j=0;j<8;j++){float a=(float(i)+.5)/12.*2.*PI,e=(float(j)+.5)/8.*PI*.5;if(!up)e*=.45;
      vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));float k=cos(e)*(up?sin(e):1.);s+=min(skyLut(d),vec3(30.))*k;w+=k;}
     o=vec4(s/w,1.);}`, pick('tSky', 'uDip'));
    this.lastMie = -1;
    // environment probe for the PBR objects
    this.pm = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    this.gnd = { value: new THREE.Vector3(.12, .14, .08) };
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, glslVersion: THREE.GLSL3, toneMapped: false, uniforms: { ...pick('tSky', 'uDip', 'uKeyDir', 'uKeyLow', 'uKeyHigh', 'tAmb', 'uOver', 'uFlash'), uGnd: this.gnd },
      vertexShader: 'out vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${COMMON}${SKYLOOK}${LIGHT}in vec3 vD;out vec4 o;uniform vec3 uGnd;void main(){vec3 d=normalize(vD);
       vec3 sk=mix(min(skyLut(d),vec3(12.)),overGrey()*(1.+.5*d.y),uOver*.92);
       vec3 g=uGnd*(uKeyLow*max(uKeyDir.y,0.)/PI*(1.-uOver*.9)+ambUp());
       o=vec4(mix(g,sk,smoothstep(-.12,.02,d.y)),1.);}`,
    })));
  }
  update(camH) {
    const r = this.r;
    if (this.lastMie !== S.uMie.value) { this.lastMie = S.uMie.value; this.pT.render(r, this.tr); this.pM.render(r, this.ms); }
    const h = Math.max(camH, 5) / 1000; this.lights.uCamH.value = h; S.uDip.value = Math.acos(6360 / (6360 + h));
    this.pS.render(r, this.sky); this.pA.render(r, this.amb);
  }
  env() { const t = this.pm.fromScene(this.envScene, 0, .1, 20, { size: 128 }); this.old?.dispose(); this.old = t; return t.texture; }
  // CPU transmittance toward a light, used for the key light colour
  static T(hKm, mu, mie) {
    const R = 6360, r0 = R + hKm, b = r0 * mu, top = 6460;
    if (mu < 0 && r0 * Math.sqrt(1 - mu * mu) < R) { // behind the planet: soft fade over the disc
      return [0, 0, 0];
    }
    const L = -b + Math.sqrt(b * b - r0 * r0 + top * top); let a = 0, g = 0, c = 0; const N = 60;
    for (let i = 0; i < N; i++) {
      const t0 = (i / N) ** 2 * L, t1 = ((i + 1) / N) ** 2 * L, t = (t0 + t1) / 2, h = Math.sqrt(r0 * r0 + t * t + 2 * b * t) - R;
      const rd = Math.exp(-h / 8), m = 4.44e-3 * Math.exp(-h / 1.25) * mie, oz = Math.max(0, 1 - Math.abs(h - 25) / 15), d = t1 - t0;
      a += (5.802e-3 * rd + m + .65e-3 * oz) * d; g += (13.558e-3 * rd + m + 1.881e-3 * oz) * d; c += (33.1e-3 * rd + m + .085e-3 * oz) * d;
    }
    return [Math.exp(-a), Math.exp(-g), Math.exp(-c)];
  }
}
