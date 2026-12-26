import * as THREE from 'three';
import { COMMON, ATMOS, SKYLOOK, LIGHT, CLOUD, DEPTH } from './glsl.js';
import { Pass, rt, rt3D, mips } from './lib.js';
import { S, pick } from './shared.js';

const PERIODIC = `
vec3 h3(vec3 p,float P){p=mod(p,P);return hash33(p+3.7);}
float worley(vec3 u,float P){u*=P;vec3 i=floor(u),f=fract(u);float d=1.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z);vec3 r=o+h3(i+o,P)-f;d=min(d,dot(r,r));}return 1.-sat(sqrt(d));}
float gn(vec3 u,float P){u*=P;vec3 i=floor(u),f=fract(u),w=f*f*f*(f*(f*6.-15.)+10.);float r[8];
 for(int k=0;k<8;k++){vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1);r[k]=dot(h3(i+o,P)*2.-1.,f-o);}
 return mix(mix(mix(r[0],r[1],w.x),mix(r[2],r[3],w.x),w.y),mix(mix(r[4],r[5],w.x),mix(r[6],r[7],w.x),w.y),w.z);}
float pf(vec3 u,float P){float a=1.,s=0.;for(int i=0;i<6;i++){s+=a*gn(u,P);P*=2.;a*=.55;}return s;}
`;

export function makeNoise(r) {
  const out = 'out vec4 o;uniform float uZ;';
  const p1 = new Pass(`${COMMON}${PERIODIC}${out}void main(){vec3 u=vec3(gl_FragCoord.xy/128.,uZ);
   float p=sat(pf(u,4.)*.62+.5);p=abs(p*2.-1.)*.35+p*.65;
   float a=worley(u,4.)*.625+worley(u,8.)*.25+worley(u,16.)*.125,b=worley(u,8.)*.625+worley(u,16.)*.25+worley(u,32.)*.125,c=worley(u,16.)*.625+worley(u,32.)*.25+worley(u,64.)*.125;
   o=vec4(rmp(p,0.,1.,a*.75,1.),a,b,c);}`, { uZ: { value: 0 } });
  const t1 = rt3D(128); for (let i = 0; i < 128; i++) { p1.u.uZ.value = (i + .5) / 128; p1.render(r, t1, i); } mips(r, t1);
  const p2 = new Pass(`${COMMON}${PERIODIC}${out}void main(){vec3 u=vec3(gl_FragCoord.xy/48.,uZ);
   o=vec4(worley(u,3.)*.6+worley(u,6.)*.3+worley(u,12.)*.1,worley(u,6.)*.6+worley(u,12.)*.4,worley(u,12.)*.6+worley(u,24.)*.4,1.);}`, { uZ: { value: 0 } });
  const t2 = rt3D(48); for (let i = 0; i < 48; i++) { p2.u.uZ.value = (i + .5) / 48; p2.render(r, t2, i); } mips(r, t2);
  const p3 = new Pass(`${COMMON}${PERIODIC}out vec4 o;void main(){vec3 u=vec3(gl_FragCoord.xy/512.,.31);
   float a=sat(pf(u,5.)*.75+.5),w=worley(u,7.)*.6+worley(u+.1,14.)*.4;float b=sat(pf(u+.21,6.)*.8+.5),c=worley(u+.4,9.)*.65+worley(u,18.)*.35;
   float ci=0.,am=.5;vec2 q=u.xy;for(int i=0;i<5;i++){float P=4.*exp2(float(i));ci+=am*abs(gn(vec3(q.x,q.y,.17+.13*float(i)),P));am*=.6;}
   o=vec4(smoothstep(.12,.88,mix(a,w,.45)),smoothstep(.12,.88,mix(b,c,.5)),ci,a);}`);
  const t3 = rt(512, 512, { type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true }); p3.render(r, t3);
  S.tN3.value = t1.texture; S.tN3d.value = t2.texture; S.tWeather.value = t3.texture;
}

export class Clouds {
  constructor() {
    this.cam = { uRight: { value: new THREE.Vector3() }, uUpV: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() }, uTan: { value: new THREE.Vector2() }, uJ: { value: new THREE.Vector2() } };
    this.boltPos = { value: new THREE.Vector4(0, 0, 0, 0) };
    const shared = pick('tN3', 'tN3d', 'tWeather', 'uCl0', 'uCl1', 'uTime', 'uKeyDir', 'uKeyLow', 'uKeyHigh', 'tAmb', 'uOver', 'uFlash', 'uFrame', 'uNF', 'tSky', 'uDip', 'uGround');
    this.pass = new Pass(`${COMMON}${DEPTH}${SKYLOOK}${LIGHT}${CLOUD}
    layout(location=0) out vec4 oC;layout(location=1) out vec4 oD;
    uniform vec3 uRight,uUpV,uFwd,uCam;uniform vec2 uTan,uJ,uRes;uniform sampler2D tDepth;uniform float uSteps,uFrame;uniform vec4 uBolt;uniform vec3 uGnd;
    // altitude crossing of the curved shell (parabolic approximation keeps float precision)
    vec2 shell(float y0,vec3 d,float H){float a=dot(d.xz,d.xz)/(2.*6371000.),b=d.y,c=y0-H;if(a<1e-10)a=1e-10;float q=b*b-4.*a*c;if(q<0.)return vec2(-1.);q=sqrt(q);float s=-.5*(b+(b<0.?-q:q));float t0=s/a,t1=abs(s)>1e-9?c/s:0.;return vec2(min(t0,t1),max(t0,t1));}
    void main(){
     vec2 uv=gl_FragCoord.xy/uRes;vec2 nd=uv*2.-1.+uJ;vec3 rv=uFwd+uRight*nd.x*uTan.x+uUpV*nd.y*uTan.y;float rl=length(rv);vec3 d=rv/rl;
     float dp=textureLod(tDepth,uv,0.).r;float maxT=(dp<.1||dp>=1.)?1e9:linZ(dp)*rl;
     vec2 st=shell(uCam.y,d,uCl0.y),sb=shell(uCam.y,d,uCl0.x);float t0,t1;
     if(uCam.y>uCl0.y){if(st.y<=0.||st.x<0.&&st.y<0.||st.x==-1.&&st.y==-1.){oC=vec4(0.,0.,0.,1.);oD=vec4(1e5);return;}t0=max(st.x,0.);t1=sb.x>0.?sb.x:st.y;}
     else if(uCam.y<uCl0.x){t0=sb.y;t1=st.y;if(sb.x>0.){t0=sb.y;}}
     else{t0=0.;t1=sb.x>0.?sb.x:st.y;}
     t1=min(t1,maxT);t1=min(t1,95000.);
     if(uCl0.z<=.001||t0>=t1||t0>90000.){oC=vec4(0.,0.,0.,1.);oD=vec4(1e5);return;}
     float jit=ign(gl_FragCoord.xy,uFrame);
     float c=dot(d,uKeyDir);vec3 L=vec3(0.);float T=1.,ds=0.,dw=0.;
     vec3 aU=ambUp(),aH=ambHz();
     float t=t0,stp=0.;int empty=4;float th=uCl0.y-uCl0.x;
     float p0=mix(hg(c,.78),hg(c,-.18),.32)+hg(c,.96)*.05,p1=mix(hg(c,.45),hg(c,-.1),.4),p2=1./(4.*PI)*1.1;
     vec3 gb=uGnd*(uKeyLow*max(uKeyDir.y,0.)/PI*(1.-uOver)+aU*.6);
     float base=max(26.,th/70.);
     for(float i=0.;i<uSteps;i++){
      float fs=max(base,t*mix(.013,.022,smoothstep(4000.,14000.,t)));stp=empty>=3?fs*2.4:fs;
      float tt=t+stp*jit;if(tt>=t1||T<.015)break;
      vec3 p=uCam+d*tt;float alt=p.y+dot(d.xz,d.xz)*tt*tt/(2.*6371000.);
      float lod=clamp(log2(tt/9000.),0.,4.);
      float den=cloudD(p,alt,lod,empty>=3);
      if(den>0.&&empty>=3){empty=0;continue;}
      t+=stp;
      if(den<=0.){empty++;continue;}
      empty=0;den*=1.-smoothstep(60000.,92000.,tt);
      float od=0.,ls=th*.022,lt=0.;
      for(int j=0;j<5;j++){lt+=ls;vec3 q=p+uKeyDir*lt+(hash33(vec3(gl_FragCoord.xy,uFrame+float(j)))-.5)*ls*.5;od+=cloudD(q,alt+uKeyDir.y*lt,lod+float(j)*.5,j>2)*ls;ls*=1.9;}
      float hf=sat((alt-uCl0.x)/th),SG=.05;
      vec3 kc=keyCol(alt);float o1=od*SG;
      float pw=1.-.5*exp(-den*7.);
      vec3 li=kc*(exp(-o1)*p0+exp(-o1*.27)*p1*.68+exp(-o1*.07)*p2*.5)*mix(pw,1.,sat(c*.5+.5));
      li+=mix(aH*.55+gb*.35,aU,.25+.75*hf)*mix(.55,1.,hf)*exp(-den*.6)*.8;
      if(uBolt.w>0.){vec3 bv=p-uBolt.xyz;li+=vec3(.6,.7,1.)*uBolt.w*exp(-dot(bv,bv)/(2200.*2200.))*9.;}
      float sg=den*SG,sT=exp(-sg*stp);
      L+=T*(li-li*sT);float w=T*(1.-sT);ds+=tt*w;dw+=w;T*=sT;
     }
     T=T<.02?0.:T;
     oC=vec4(L,T);oD=vec4(dw>0.?ds/dw:1e5);
    }`, { ...shared, ...this.cam, uRes: { value: new THREE.Vector2() }, tDepth: { value: null }, uSteps: { value: 128 }, uBolt: this.boltPos, uGnd: { value: new THREE.Vector3(.1, .12, .07) } });
    this.temporal = new Pass(`${COMMON}
    layout(location=0) out vec4 oC;layout(location=1) out vec4 oD;
    uniform sampler2D tC,tD,tHC,tHD;uniform vec2 uRes;uniform mat4 uPV;uniform vec3 uRight,uUpV,uFwd,uMove;uniform vec2 uTan,uJ;uniform float uReset;
    void main(){ivec2 px=ivec2(gl_FragCoord.xy);vec2 uv=gl_FragCoord.xy/uRes;vec4 c=texelFetch(tC,px,0);float dc=texelFetch(tD,px,0).r;
     vec4 mn=c,mx=c,m=vec4(0.),m2=vec4(0.);float dm=dc;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ivec2 q=clamp(px+ivec2(x,y),ivec2(0),ivec2(uRes)-1);vec4 s=texelFetch(tC,q,0);m+=s;m2+=s*s;dm=min(dm,texelFetch(tD,q,0).r);}
     m/=9.;vec4 sg=sqrt(max(m2/9.-m*m,0.));
     vec2 nd=uv*2.-1.;vec3 d=normalize(uFwd+uRight*nd.x*uTan.x+uUpV*nd.y*uTan.y);
     vec4 pc=uPV*vec4(d*min(dm,80000.)+uMove,1.);vec2 pu=pc.xy/pc.w*.5+.5;
     float k=.07;if(any(lessThan(pu,vec2(0.)))||any(greaterThan(pu,vec2(1.)))||pc.w<=0.||uReset>.5)k=1.;
     vec4 h=textureLod(tHC,pu,0.);h=clamp(h,m-sg*2.2-.004,m+sg*2.2+.004);
     oC=max(mix(h,c,k),vec4(0.));oD=vec4(mix(clamp(textureLod(tHD,pu,0.).r,dm,1e5),dc,k));}`,
      { tC: { value: null }, tD: { value: null }, tHC: { value: null }, tHD: { value: null }, uRes: { value: new THREE.Vector2() }, uPV: { value: new THREE.Matrix4() }, uMove: { value: new THREE.Vector3() }, uReset: { value: 1 }, ...this.cam });
  }
  resize(w, h) {
    this.t?.forEach((x) => x.dispose());
    this.t = [0, 1, 2].map(() => rt(w, h, { count: 2 }));
    this.pass.u.uRes.value.set(w, h); this.temporal.u.uRes.value.set(w, h); this.temporal.u.uReset.value = 1; this.i = 0;
  }
  render(r, depth, prevVP, move) {
    this.pass.u.tDepth.value = depth; this.pass.render(r, this.t[2]);
    const a = this.t[this.i], b = this.t[1 - this.i], u = this.temporal.u; this.i = 1 - this.i;
    u.tC.value = this.t[2].textures[0]; u.tD.value = this.t[2].textures[1]; u.tHC.value = a.textures[0]; u.tHD.value = a.textures[1];
    u.uPV.value.copy(prevVP); u.uMove.value.copy(move);
    this.temporal.render(r, b); u.uReset.value = 0; this.out = b;
  }
}
