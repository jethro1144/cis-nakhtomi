import * as THREE from 'three';
import { COMMON, NOISE2, ATMOS, SKYLOOK, LIGHT, CLOUD, DEPTH } from './glsl.js';
import { Pass, rt } from './lib.js';
import { S, pick } from './shared.js';

const v2 = () => ({ value: new THREE.Vector2() }), v3 = () => ({ value: new THREE.Vector3() }), t = (x = null) => ({ value: x });
const CAMU = 'uniform vec3 uRight,uUpV,uFwd,uCam;uniform vec2 uTan,uJ,uRes;';

export class Pipeline {
  constructor(r, atm, clouds) {
    this.r = r; this.atm = atm; this.clouds = clouds; this.frame = 0; this.scale = .67; this.gl = r.getContext();
    const C = clouds.cam; this.cam = C;
    this.sh = [2048, 2048, 2048].map((n) => { const x = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); x.depthTexture = new THREE.DepthTexture(n, n, THREE.FloatType); return x; });
    this.sh.forEach((x, i) => { S['tSh' + i].value = x.depthTexture; }); this.shCam = [0, 1, 2].map(() => { const c = new THREE.OrthographicCamera(); c.layers.set(1); return c; });
    this.depthMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
    this.comp = new Pass(`${COMMON}${NOISE2}${ATMOS}${SKYLOOK}${LIGHT}${CLOUD}${DEPTH}${CAMU}out vec4 o;
    uniform sampler2D tCol,tDep,tCl,tCd;uniform vec3 uSunD,uMoonD,uMoonE;uniform float uSunE,uFrame,uNight,uStar,uAO;uniform vec4 uFog;uniform vec4 uBolt;uniform float uWet;
    float D(ivec2 p){return linZ(texelFetch(tDep,clamp(p,ivec2(0),ivec2(uRes)-1),0).r);}
    vec3 ray(vec2 px){vec2 n=px/uRes*2.-1.+uJ;return uFwd+uRight*n.x*uTan.x+uUpV*n.y*uTan.y;}
    float ao(ivec2 px,float z){ // screen-space horizon occlusion
     vec3 P=ray(vec2(px)+.5)*z;float zl=D(px-ivec2(1,0)),zr=D(px+ivec2(1,0)),zd=D(px-ivec2(0,1)),zu=D(px+ivec2(0,1));
     vec3 dx=abs(zl-z)<abs(zr-z)?P-ray(vec2(px)+vec2(-.5,.5))*zl:ray(vec2(px)+vec2(1.5,.5))*zr-P;vec3 dy=abs(zd-z)<abs(zu-z)?P-ray(vec2(px)+vec2(.5,-.5))*zd:ray(vec2(px)+vec2(.5,1.5))*zu-P;vec3 N=normalize(cross(dx,dy));if(dot(N,P)>0.)N=-N;
     float R=clamp(z*.09,.16,2.6),pr=min(R/(z*uTan.y)*uRes.y*.5,uRes.y*.14);float a0=ign(gl_FragCoord.xy,uFrame)*6.283,j=ign(gl_FragCoord.xy+37.,uFrame+13.),oc=0.;
     for(int i=0;i<12;i++){float f=(float(i)+j)/12.;float a=a0+float(i)*2.39996;vec2 q=vec2(px)+.5+vec2(cos(a),sin(a))*pr*sqrt(f);ivec2 iq=ivec2(q);if(any(lessThan(iq,ivec2(0)))||any(greaterThanEqual(iq,ivec2(uRes))))continue;vec3 d=ray(vec2(iq)+.5)*D(iq)-P;float l2=dot(d,d);oc+=max(dot(d,N)-.012*z*.1-R*.03,0.)/(l2+R*R*.02)*R*.62*smoothstep(R*R*2.4,R*R*.5,l2);}
     return pow(clamp(1.-oc/12.*1.55,0.,1.),1.4);}
    vec3 aerial(vec3 d,float dist,out vec3 T){ // single + multiple scattering along the view ray, plus weather fog
     float km=dist*.001,h0=max(uCam.y*.001,.002);T=vec3(1.);vec3 L=vec3(0.);float cs=dot(d,uSunD),cm=dot(d,uMoonD),pt=0.;const int N=10;float dh=1.-uOver*.8;
     for(int i=0;i<N;i++){float x=(float(i)+.5)/float(N),x1=float(i+1)/float(N);float t=x*x*km,t1=x1*x1*km,dt=t1-pt;pt=t1;float h=max(h0+d.y*t+t*t*(1.-d.y*d.y)/12720.,0.);vec3 rs,e;float ms;atmo(h,rs,ms,e);
      vec3 st=exp(-e*dt);vec3 ts=trans(h,uSunD.y)*dh,tm=trans(h,uMoonD.y)*dh;vec3 a=(rs*(phR(cs)*ts+msL(h,uSunD.y))+ms*(phM(cs)*ts+msL(h,uSunD.y)))*uSunE+(rs*(phR(cm)*tm+msL(h,uMoonD.y))+ms*(phM(cm)*tm+msL(h,uMoonD.y)))*uMoonE;a=mix(a,overGrey()*(rs+ms),uOver*.75);
      L+=T*(a-a*st)/e;T*=st;}
     if(uFog.x>1e-6){float a=uCam.y-uFog.y,H=uFog.z,k=d.y/H;float od=uFog.x*exp(-clamp(a/H,-1.,60.))*(abs(k*dist)<1e-3?dist:(1.-exp(-clamp(k*dist,-40.,40.)))/k);od=min(od,40.);float f=exp(-od);vec3 fc=ambUp()*.85+keyCol(uCam.y)*(hg(dot(d,uKeyDir),.6)*.55+.035)*mix(1.,.12,uOver);L=L*f+fc*(1.-f);T*=f;}
     return L;}
    vec3 stars(vec3 d){vec3 c=vec3(0.);for(int k=0;k<2;k++){float s=k==0?190.:420.;vec3 q=d*s,i=floor(q);vec3 r=hash33(i+float(k)*37.);if(r.x>(k==0?.982:.965)){vec3 p=(i+.25+.5*hash33(i+9.))/s;float a=length(d-normalize(p))*s;float m=pow(r.y,5.)*3.+.22;c+=mix(vec3(1.,.75,.55),vec3(.65,.8,1.),r.z)*m*smoothstep(k==0?.2:.3,0.,a)*(.8+.2*sin(uTime*(3.+r.z*5.)+r.y*50.));}}
     vec3 g=normalize(vec3(.45,.55,.7));float b=dot(d,g);float w=exp(-b*b*17.);vec2 u=vec2(atan(d.z,d.x)*2.2,b*4.);float n=fbm(u*2.3+3.,5),n2x=fbm(u*5.+9.,5);c+=w*(.012+.05*n*n)*mix(vec3(.75,.7,.9),vec3(1.,.85,.7),n2x)*smoothstep(.62,.35,n2x*exp(-b*b*60.)+.12);return c;}
    vec3 sky(vec3 d){vec3 c=skyLut(d);vec3 T=trans(max(uCam.y*.001,.002),max(d.y,-uDip+.002))*step(-uDip,d.y);
     float cs=dot(d,uSunD);float e=acos(clamp(cs,-1.,1.));float sr=.0062;float disc=smoothstep(sr,sr*.86,e);float mu=sqrt(max(0.,1.-e*e/(sr*sr)));c+=T*uSunE*disc*(.35+.65*mu)*420.;
     if(uStar>.001)c+=stars(d)*T*uStar*.06;
     float cm=dot(d,uMoonD);if(cm>.999){vec3 x=normalize(cross(vec3(0.,1.,0.),uMoonD)),y=cross(uMoonD,x);vec2 p=vec2(dot(d,x),dot(d,y))/.0105;float r=length(p);float m=smoothstep(1.,.94,r);if(m>0.){float z=sqrt(max(0.,1.-r*r));vec3 n=vec3(p,z);float mr=.55+.45*smoothstep(.35,.6,fbm(p*2.1+5.,5));mr*=.85+.3*fbm(p*9.+3.,4);float li=pow(max(dot(n,normalize(vec3(.45,.2,.85))),0.),.6);c+=T*m*mr*li*vec3(1.,.97,.9)*.85*max(uStar,.1);}}
     // cirrus sheet at 9.5 km
     if(d.y>.015){float y=9500.-uCam.y;if(y>0.){vec2 p=(uCam+d*(y/d.y)).xz-uCl1.xy*.4;vec4 a=textureLod(tWeather,p/vec2(61000.,26000.),0.),b=textureLod(tWeather,p.yx/vec2(9000.,21000.)+.3,1.);float q=smoothstep(.52,.95,a.a*.75+b.b*.55)*smoothstep(.015,.16,d.y)*.42*(1.-uOver);vec3 li=keyCol(9000.)*(hg(dot(d,uKeyDir),.7)*.55+.055)+ambUp()*.5;c=mix(c,li,q);}}
     return mix(c,overGrey()*(1.+.35*d.y),uOver*.0);}
    void main(){ivec2 px=ivec2(gl_FragCoord.xy);vec2 uv=gl_FragCoord.xy/uRes;float dp=texelFetch(tDep,px,0).r;vec4 c=texelFetch(tCol,px,0);vec3 rv=ray(gl_FragCoord.xy);float rl=length(rv);vec3 d=rv/rl;
     bool near=dp<.1,isky=dp>=1.;float z=linZ(dp),dist=isky?2e5:z*rl;vec3 col,T;float vis=0.;
     if(isky){col=sky(d);vis=1.;if(uFog.x>1e-6){vec3 L=vec3(0.);float a=uCam.y-uFog.y,H=uFog.z;float od=uFog.x*exp(-clamp(a/H,-1.,60.))*H/max(d.y,.004);if(d.y<0.)od=uFog.x*exp(-clamp((a+d.y*60000.)/H,-1.,60.))*20000.;float f=exp(-min(od,40.));vec3 fc=ambUp()*.85+keyCol(uCam.y)*(hg(dot(d,uKeyDir),.6)*.55+.035)*mix(1.,.12,uOver);col=col*f+fc*(1.-f);vis*=f;}}
     else{col=c.rgb;if(z<700.)col*=mix(1.,ao(px,z),uAO*(near?1.:.8));vec3 L=aerial(d,dist,T);col=col*T+L;}
     if(near){float ld=cloudD(uCam,uCam.y,0.,false);float f=exp(-ld*.02*dist);col=mix(ambUp()*.8+keyCol(uCam.y)*.04,col,f);}
     else{vec4 cl=textureLod(tCl,uv,0.);float cd=textureLod(tCd,uv,0.).r;vis*=cl.a;if(cl.a<.999){vec3 T2;vec3 L=aerial(d,min(cd,9e4),T2);col=col*cl.a+cl.rgb*T2+L*(1.-cl.a);}}
     o=vec4(max(col,vec3(0.)),vis);if(any(isnan(o))||any(isinf(o)))o=vec4(0.);o.rgb=min(o.rgb,vec3(8000.));}`,
    { ...pick('uMie', 'tTrans', 'tMS', 'tSky', 'uDip', 'uKeyDir', 'uKeyLow', 'uKeyHigh', 'tAmb', 'uOver', 'uFlash', 'tN3', 'tN3d', 'tWeather', 'uCl0', 'uCl1', 'uTime', 'uFrame', 'uNight', 'uNF', 'uFog', 'uWet'), ...C, ...atm.lights, uRes: v2(), tCol: t(), tDep: t(), tCl: t(), tCd: t(), uStar: t(0), uAO: t(1), uBolt: clouds.boltPos });

    // temporal super-resolution: jittered low-res input accumulated at output resolution
    this.taa = new Pass(`${COMMON}${DEPTH}uniform vec3 uRight,uUpV,uFwd;uniform vec2 uTan,uJ,uRes,uOut;out vec4 o;uniform sampler2D tC,tDep,tId,tH;uniform mat4 uPV;uniform mat4 uObj[4];uniform float uReset,uRatio;
    vec3 enc(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 dec(vec3 c){return c/max(1e-4,1.-max(c.r,max(c.g,c.b)));}
    vec3 ycc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 rgb(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
    uniform float uExpo;
    vec4 hist(vec2 uv){vec2 p=uv*uOut-.5,f=fract(p),b=floor(p)+.5;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,t0=(b-1.)/uOut,t3=(b+2.)/uOut,t12=(b+w2/w12)/uOut;
     vec4 r=textureLod(tH,vec2(t12.x,t0.y),0.)*w12.x*w0.y+textureLod(tH,vec2(t0.x,t12.y),0.)*w0.x*w12.y+textureLod(tH,t12,0.)*w12.x*w12.y+textureLod(tH,vec2(t3.x,t12.y),0.)*w3.x*w12.y+textureLod(tH,vec2(t12.x,t3.y),0.)*w12.x*w3.y;return max(r/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y),0.);}
    void main(){vec2 uv=gl_FragCoord.xy/uOut;vec2 J=uJ*uRes*.5,P=uv*uRes;ivec2 c=ivec2(floor(P-J));ivec2 hi=ivec2(uRes)-1;
     vec3 m1=vec3(0.),m2=vec3(0.),acc=vec3(0.),mn=vec3(9.),mx=vec3(-9.);float ws=0.,vis=0.,bz=1e9,bd=1.,conf=0.;ivec2 bp=c;
     for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ivec2 q=clamp(c+ivec2(x,y),ivec2(0),hi);vec4 s=texelFetch(tC,q,0);vec3 k=ycc(enc(s.rgb*uExpo));m1+=k;m2+=k*k;if(x*y==0){mn=min(mn,k);mx=max(mx,k);}vec2 d=vec2(q)+.5+J-P;float w=exp(-2.4*dot(d,d));acc+=k*w;vis+=s.a*w;ws+=w;conf=max(conf,w);float dz=texelFetch(tDep,q,0).r;if(dz<bz){bz=dz;bp=q;}}
     m1/=9.;vec3 sg=sqrt(max(m2/9.-m1*m1,vec3(0.)));vec3 cur=acc/ws;vis/=ws;
     float id=texelFetch(tId,bp,0).a;int oi=bz>=1.?0:int(clamp(floor(id+.5),0.,3.));
     vec2 n=uv*2.-1.;vec3 rv=uFwd+uRight*n.x*uTan.x+uUpV*n.y*uTan.y;vec3 wp=rv*(bz>=1.?250000.:linZ(bz));
     vec4 pc=uPV*(uObj[oi]*vec4(wp,1.));vec2 pu=pc.xy/pc.w*.5+.5;float mo=length((pu-uv)*uOut);
     vec3 r;float a=1.;
     if(uReset<.5&&pc.w>0.&&all(greaterThan(pu,vec2(0.)))&&all(lessThan(pu,vec2(1.)))){vec4 hs=hist(pu);vec3 h=ycc(hs.rgb);float g=mix(1.7,1.05,sat(mo/24.));vec3 lo=m1-sg*g,hh=m1+sg*g;lo=min(lo,cur);hh=max(hh,cur);
      vec3 ce=(lo+hh)*.5,ex=(hh-lo)*.5+1e-4,dv=h-ce,un=abs(dv/ex);float mu=max(un.x,max(un.y,un.z));vec3 hc=mu>1.?ce+dv/mu:h;
      a=mix(.025,.12,conf*conf);a=mix(a,max(a,.13),sat(mo/40.));a=mix(a,max(a,.16),sat((mu-1.)*.35));r=mix(hc,cur,a);vis=mix(hs.a,vis,.12);}else r=cur;
     o=vec4(max(rgb(r),vec3(0.)),vis);}`,
    { ...pick('uNF'), ...C, uRes: v2(), uOut: v2(), tC: t(), tDep: t(), tId: t(), tH: t(), uPV: { value: new THREE.Matrix4() }, uObj: { value: [0, 1, 2, 3].map(() => new THREE.Matrix4()) }, uReset: t(1), uRatio: t(1), uExpo: t(1) });

    const DEC = 'vec3 dec(vec3 c){return c/max(1e-3,1.-min(max(c.r,max(c.g,c.b)),.9985));}';
    this.lumP = new Pass(`${COMMON}uniform sampler2D tC;uniform float uEP;out vec4 o;void main(){vec2 u=gl_FragCoord.xy/64.;float s=0.;for(int i=0;i<4;i++){vec2 q=u+(vec2(i&1,i>>1)-.5)/64.;s+=log2(max(lum(min(textureLod(tC,q,0.).rgb,vec3(60.))),1e-5));}vec2 k=(u-vec2(.5,.45))*1.5;float w=exp(-dot(k,k)*1.4);o=vec4(s*.25*w,w,0.,1.);}`, { tC: t(), uEP: t(1) });
    this.expP = new Pass(`uniform sampler2D tL,tP;uniform float uDt,uReset,uBias,uNight;out vec4 o;void main(){vec2 l=textureLod(tL,vec2(.5),6.).rg;float L=exp2(l.x/max(l.y,1e-3));float key=mix(.27,.075,uNight);key*=clamp(1.+.13*log2(max(L,.0001)/1.5),.6,1.2);float e=clamp(key/max(L,1e-5),.012,mix(3.,9.,uNight))*exp2(uBias);float p=texelFetch(tP,ivec2(0),0).r;if(uReset>.5||!(p>0.))p=e;o=vec4(exp2(mix(log2(p),log2(e),1.-exp(-uDt*(e<p?2.6:1.3)))),L,0.,1.);}`, { tL: t(), tP: t(), uDt: t(.016), uReset: t(1), uBias: t(0), uNight: S.uNight });
    this.down = new Pass(`uniform sampler2D tC;uniform vec2 uT;uniform float uFirst,uExpo;out vec4 o;${DEC}void main(){vec2 u=gl_FragCoord.xy*uT;vec2 e=uT*.5;
     #define X(a,b) (uFirst>.5?min(dec(textureLod(tC,u+vec2(a,b)*e,0.).rgb),vec3(90.)):textureLod(tC,u+vec2(a,b)*e,0.).rgb)
     vec3 a=X(-1.,-1.),b=X(1.,-1.),c=X(-1.,1.),d=X(1.,1.),m=X(0.,0.);vec3 s=(X(-2.,-2.)+X(2.,-2.)+X(-2.,2.)+X(2.,2.))*.03125+(X(-2.,0.)+X(2.,0.)+X(0.,-2.)+X(0.,2.))*.0625+m*.125+(a+b+c+d)*.125;
     if(uFirst>.5){float l=max(s.r,max(s.g,s.b));s*=1./(1.+l*.02);}o=vec4(s,1.);}`, { tC: t(), uT: v2(), uFirst: t(0), uExpo: t(1) });
    this.upP = new Pass(`uniform sampler2D tC,tB;uniform vec2 uT;uniform float uK;out vec4 o;void main(){vec2 u=gl_FragCoord.xy*uT;vec2 e=uT*1.1;vec3 s=textureLod(tC,u,0.).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i<2?1.:-1.,i%2==0?1.:-1.);s+=textureLod(tC,u+d*e,0.).rgb;s+=textureLod(tC,u+(i<2?vec2(d.y,0.):vec2(0.,d.y))*e,0.).rgb*2.;}s/=16.;o=vec4(mix(textureLod(tB,u,0.).rgb,s,uK),1.);}`, { tC: t(), tB: t(), uT: v2(), uK: t(.6) });
    this.rays = new Pass(`${COMMON}uniform sampler2D tC;uniform vec2 uSun;uniform vec2 uR;uniform float uFrame;out vec4 o;void main(){vec2 u=gl_FragCoord.xy/uR;vec2 d=(uSun-u);float j=ign(gl_FragCoord.xy,uFrame);float s=0.,w=0.,k=1.;for(int i=0;i<40;i++){vec2 q=u+d*(float(i)+j)/40.*.96;float v=(q.x<0.||q.y<0.||q.x>1.||q.y>1.)?.4:textureLod(tC,q,0.).a;s+=v*k;w+=k;k*=.972;}o=vec4(s/w);}`, { tC: t(), uSun: v2(), uR: v2(), uFrame: S.uFrame });
    this.grade = new Pass(`${COMMON}uniform sampler2D tC,tB,tR,tE;uniform vec2 uOut,uSun;uniform vec3 uSunC;uniform float uSunK,uBl,uNight,uTime,uDrops,uVel,uFade,uHurt,uExpo,uSat;out vec4 o;${DEC}
    vec3 aces(vec3 c){c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return sat3(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c);}
    vec3 drops(vec2 uv,float asp){ // water beads creeping over the lens
     vec3 r=vec3(0.);for(int k=0;k<3;k++){float s=k==0?9.:k==1?17.:29.;vec2 g=uv*vec2(asp,1.)*s;g.y+=uTime*(k==2?0.:.25+.15*float(k))*(1.-uVel*2.);g.y+=hash12(vec2(floor(g.x),float(k)))*9.;vec2 i=floor(g),f=fract(g)-.5;vec3 h=hash33(vec3(i,float(k)*7.+3.));float life=fract(uTime*(.12+.2*h.z)+h.x*7.);if(h.y>uDrops*.55)continue;vec2 p=(h.xz-.5)*.55;float rr=(.1+.17*h.z)*smoothstep(0.,.08,life)*smoothstep(1.,.6,life);vec2 q=(f-p)*vec2(1.,.82);float d=length(q);float m=smoothstep(rr,rr*.55,d);r.xy+=-q/max(rr,.01)*m*(k==0?.028:.016);r.z=max(r.z,m);}return r;}
    void main(){vec2 uv=gl_FragCoord.xy/uOut;float asp=uOut.x/uOut.y;vec2 c=uv-.5;vec3 dr=vec3(0.);if(uDrops>.01)dr=drops(uv,asp);vec2 u=uv+dr.xy;
     float E=texelFetch(tE,ivec2(0),0).r/uExpo;vec2 ca=c*dot(c,c)*.0035;vec3 h=vec3(dec(textureLod(tC,u-ca,0.).rgb).r,dec(textureLod(tC,u,0.).rgb).g,dec(textureLod(tC,u+ca,0.).rgb).b);
     vec3 b=textureLod(tB,u,0.).rgb;h=mix(h,b,uBl*(1.+dr.z*1.5));
     if(uSunK>.001){float r=textureLod(tR,uv,0.).r;vec2 d=(uv-uSun)*vec2(asp,1.);float g=exp(-dot(d,d)*2.6)*.7+exp(-length(d)*7.)*.8;h+=uSunC*g*r*uSunK*uExpo*.02;
      float occ=textureLod(tC,clamp(uSun,0.,1.),0.).a*step(0.,uSun.x)*step(uSun.x,1.)*step(0.,uSun.y)*step(uSun.y,1.);vec3 fl=vec3(0.);vec2 s=uSun-.5;for(int i=0;i<5;i++){float k=i==0?-.35:i==1?-.7:i==2?.45:i==3?-1.25:.2;float rd=i==0?.05:i==1?.09:i==2?.03:i==3?.2:.018;float l=length((c-s*k)*vec2(asp,1.));vec3 t=i==0?vec3(.4,.9,.5):i==1?vec3(.9,.5,.3):i==2?vec3(.4,.6,1.):i==3?vec3(.35,.3,.7):vec3(1.,.8,.5);fl+=t*(smoothstep(rd,rd*.82,l)*.5+.5*smoothstep(rd*.12,0.,abs(l-rd)))*.05;}fl+=vec3(.35,.55,1.)*exp(-abs((uv.y-uSun.y))*190.)*exp(-abs(uv.x-uSun.x)*3.2)*.22;h+=fl*occ*uSunC*uExpo*uSunK*.055;}
     h*=E;h*=1.-.42*pow(dot(c*vec2(1.,.82),c*vec2(1.,.82))*2.,1.25);
     float L=lum(h);h=mix(h,L*vec3(.72,.92,1.35),uNight*.45*smoothstep(.35,.0,L)); // scotopic shift
     vec3 k=aces(h*1.72);k=mix(vec3(lum(k)),k,uSat);k=mix(k,k*k*(3.-2.*k),.16);k=mix(k,vec3(lum(k))*vec3(1.1,.25,.2),uHurt);k*=uFade;o=vec4(pow(k,vec3(1./2.2)),1.);}`,
    { tC: t(), tB: t(), tR: t(), tE: t(), uOut: v2(), uSun: v2(), uSunC: v3(), uSunK: t(0), uBl: t(.055), uNight: S.uNight, uTime: S.uTime, uDrops: t(0), uVel: t(0), uFade: t(1), uHurt: t(0), uExpo: t(1), uSat: t(1.1) });
    this.sharp = new Pass(`${COMMON}uniform sampler2D tC;uniform float uK,uTime,uGrain;uniform vec2 uOut;out vec4 o;void main(){ivec2 p=ivec2(gl_FragCoord.xy),h=ivec2(uOut)-1;vec3 e=texelFetch(tC,p,0).rgb,a=texelFetch(tC,min(p+ivec2(0,1),h),0).rgb,b=texelFetch(tC,max(p-ivec2(0,1),ivec2(0)),0).rgb,c=texelFetch(tC,min(p+ivec2(1,0),h),0).rgb,d=texelFetch(tC,max(p-ivec2(1,0),ivec2(0)),0).rgb;
     vec3 mn=min(e,min(min(a,b),min(c,d))),mx=max(e,max(max(a,b),max(c,d)));vec3 am=sqrt(sat3(min(mn,1.-mx)/max(mx,vec3(1e-4))));vec3 w=-am*mix(.125,.2,uK)*step(.001,uK);vec3 r=sat3((e+(a+b+c+d)*w)/(1.+4.*w));
     float n=hash12(gl_FragCoord.xy+fract(uTime)*917.)-.5;r+=n*uGrain*(1.-.6*lum(r));r+=(hash12(gl_FragCoord.xy*1.7)-.5)/255.;o=vec4(r,1.);}`, { tC: t(), uK: t(.6), uTime: S.uTime, uGrain: t(.022), uOut: v2() });
    this.exp = [0, 1].map(() => rt(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); this.lumT = rt(64, 64, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.prevVP = new THREE.Matrix4(); this.prevCam = new THREE.Vector3(); this.prevObj = [null, new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()]; this.reset = 1; this.cloudScale = .66;
  }
  size(W, H) {
    W = Math.max(64, W | 0); H = Math.max(64, H | 0); const w = Math.max(48, Math.round(W * this.scale)), h = Math.max(48, Math.round(H * this.scale)); if (this.W === W && this.H === H && this.w === w && this.h === h && this._cs === this.cloudScale) return; const full = this.W !== W || this.H !== H; this._cs = this.cloudScale;
    Object.assign(this, { W, H, w, h });
    this.scene?.depthTexture.dispose(); this.scene?.dispose(); this.scene = rt(w, h, { depthBuffer: true }); this.scene.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType); this.compT?.dispose(); this.compT = rt(w, h);
    this.clouds.resize(Math.round(w * this.cloudScale), Math.round(h * this.cloudScale)); this.comp.u.uRes.value.set(w, h); this.taa.u.uRes.value.set(w, h);
    if (full) { this.his?.forEach((x) => x.dispose()); this.his = [rt(W, H), rt(W, H)]; this.hi = 0; this.ldr?.dispose(); this.ldr = rt(W, H, { type: THREE.UnsignedByteType }); this.bl?.forEach((p) => p.forEach((x) => x.dispose())); this.bl = []; let a = W >> 1, b = H >> 1; for (let i = 0; i < 7 && b > 4; i++) { this.bl.push([rt(a, b), rt(a, b)]); a >>= 1; b >>= 1; } this.ray?.dispose(); this.ray = rt(W >> 2, H >> 2); this.taa.u.uOut.value.set(W, H); this.grade.u.uOut.value.set(W, H); this.sharp.u.uOut.value.set(W, H); this.r.setSize(W, H, false); this.reset = 1; }
  }
  shadows(near, far, list) { // list: [{c, r, depth, far, near}]
    const r = this.r, k = S.uKeyDir.value; list.forEach((l, i) => {
      const P = S.uShP.value[i]; if (!l) { P.w = 0; return; } const c = this.shCam[i]; c.left = -l.r; c.right = l.r; c.top = l.r; c.bottom = -l.r; c.near = 0; c.far = l.d * 2; c.updateProjectionMatrix();
      c.up.set(0, 1, 0); if (Math.abs(k.y) > .98) c.up.set(1, 0, 0); c.position.copy(l.c).addScaledVector(k, l.d); c.lookAt(l.c); c.updateMatrixWorld();
      if (l.snap) { const inv = c.matrixWorldInverse, o = l.c.clone().multiplyScalar(0).applyMatrix4(inv), tx = 2 * l.r / 2048; const dx = o.x - Math.round(o.x / tx) * tx, dy = o.y - Math.round(o.y / tx) * tx; const X = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), Y = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1); c.position.addScaledVector(X, dx).addScaledVector(Y, dy); c.updateMatrixWorld(); }
      r.setRenderTarget(this.sh[i]); r.clear(); if (l.near) { near.overrideMaterial = this.depthMat; r.render(near, c); near.overrideMaterial = null; } if (l.far) { far.overrideMaterial = this.depthMat; r.render(far, c); far.overrideMaterial = null; }
      const m = S.uShM.value[i]; m.makeTranslation(.5, .5, .5).multiply(new THREE.Matrix4().makeScale(.5, .5, .5)).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); P.set(l.r * 2, l.d * 2, (l.bias || .012) / (l.d * 2), 1);
    });
  }
  render(cam, near, far, objs, dt, o) { // objs: matrixWorld of moving groups [jumper, plane]
    const r = this.r, gl = this.gl; this.frame++; S.uFrame.value = this.frame % 1024; r.autoClear = false;
    const N = Math.min(64, Math.ceil(12 / (this.scale * this.scale))), hal = (i, b) => { let f = 1, x = 0; while (i > 0) { f /= b; x += f * (i % b); i = Math.floor(i / b); } return x; }; const ji = this.frame % N + 1, jx = (hal(ji, 2) - .5) * 2 / this.w, jy = (hal(ji, 3) - .5) * 2 / this.h;
    const agl = o.agl, nf = S.uNF.value; nf.set(.08, 400, Math.min(40, Math.max(.6, agl * .12)), 420000);
    const cU = this.cam, ty = Math.tan(cam.fov * Math.PI / 360), tx = ty * cam.aspect; cam.updateMatrixWorld(); cU.uRight.value.setFromMatrixColumn(cam.matrixWorld, 0); cU.uUpV.value.setFromMatrixColumn(cam.matrixWorld, 1); cU.uFwd.value.setFromMatrixColumn(cam.matrixWorld, 2).negate(); cU.uCam.value.copy(cam.position); cU.uTan.value.set(tx, ty);
    // unjittered camera-relative view-projection for reprojection
    const vr = cam.matrixWorldInverse.clone(); vr.setPosition(0, 0, 0); cam.near = .5; cam.far = 1000; cam.updateProjectionMatrix(); const VP = cam.projectionMatrix.clone().multiply(vr); const move = cam.position.clone().sub(this.prevCam);
    // three's shift convention: ndc -= e8
    cU.uJ.value.set(jx, jy); const J = () => { cam.projectionMatrix.elements[8] += jx; cam.projectionMatrix.elements[9] += jy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); };
    r.setRenderTarget(this.scene); gl.depthRange(0, 1); r.setClearColor(0, 0); r.clear();
    cam.near = nf.z; cam.far = nf.w; cam.updateProjectionMatrix(); J(); gl.depthRange(.1, 1); r.render(far, cam);
    cam.near = nf.x; cam.far = nf.y; cam.updateProjectionMatrix(); J(); gl.depthRange(0, .1); r.render(near, cam); gl.depthRange(0, 1);
    this.clouds.render(r, this.scene.depthTexture, this.prevVP, move);
    const c = this.comp.u; c.tCol.value = this.scene.texture; c.tDep.value = this.scene.depthTexture; c.tCl.value = this.clouds.out.textures[0]; c.tCd.value = this.clouds.out.textures[1]; this.comp.render(r, this.compT);
    // exposure
    this.lumP.u.tC.value = this.compT.texture; this.lumP.render(r, this.lumT); const e = this.expP.u, a = this.exp[this.frame & 1], b = this.exp[1 - (this.frame & 1)]; e.tL.value = this.lumT.texture; e.tP.value = a.texture; e.uDt.value = dt; e.uReset.value = this.reset || o.snap ? 1 : 0; e.uBias.value = o.ev || 0; this.expP.render(r, b); this.expT = b;
    // TSR
    const T = this.taa.u, H0 = this.his[this.hi], H1 = this.his[1 - this.hi]; this.hi = 1 - this.hi; T.tC.value = this.compT.texture; T.tDep.value = this.scene.depthTexture; T.tId.value = this.scene.texture; T.tH.value = H0.texture; T.uPV.value.copy(this.prevVP); T.uReset.value = this.reset || o.cut ? 1 : 0; const ex = S.uNight.value > .5 ? 3 : .35; T.uExpo.value = ex; if (this._ex !== ex) { T.uReset.value = 1; this._ex = ex; }
    const Tc = new THREE.Matrix4().makeTranslation(cam.position.x, cam.position.y, cam.position.z), Tp = new THREE.Matrix4().makeTranslation(-this.prevCam.x, -this.prevCam.y, -this.prevCam.z); T.uObj.value[0].copy(Tp).multiply(Tc); objs.forEach((m, i) => { T.uObj.value[i + 1].copy(Tp).multiply(this.prevObj[i + 1]).multiply(m.clone().invert()).multiply(Tc); this.prevObj[i + 1].copy(m); });
    this.taa.render(r, H1); this.prevVP.copy(VP); this.prevCam.copy(cam.position);
    // bloom chain
    const L = this.bl; this.down.u.uExpo.value = ex; L.forEach((p, i) => { this.down.u.tC.value = i ? L[i - 1][0].texture : H1.texture; this.down.u.uFirst.value = i ? 0 : 1; this.down.u.uT.value.set(1 / p[0].width, 1 / p[0].height); this.down.render(r, p[0]); }); for (let i = L.length - 2; i >= 0; i--) { const u = this.upP.u; u.tC.value = (i === L.length - 2 ? L[i + 1][0] : L[i + 1][1]).texture; u.tB.value = L[i][0].texture; u.uT.value.set(1 / L[i][0].width, 1 / L[i][0].height); u.uK.value = .62; this.upP.render(r, L[i][1]); }
    // sun shafts
    const g = this.grade.u, kd = S.uKeyDir.value, cl = new THREE.Vector4(kd.x, kd.y, kd.z, 1).applyMatrix4(VP); const sx = cl.x / cl.w * .5 + .5, sy = cl.y / cl.w * .5 + .5; const on = cl.w > 0 ? Math.max(0, 1 - Math.max(0, Math.hypot(sx - .5, sy - .5) - .5) * 1.6) : 0; g.uSunK.value = on * (o.sunK ?? 1); g.uSun.value.set(sx, sy); g.uSunC.value.copy(S.uKeyLow.value).lerp(S.uKeyHigh.value, 1 - Math.exp(-Math.max(0, cam.position.y) / 2500));
    if (on > 0) { this.rays.u.tC.value = H1.texture; this.rays.u.uSun.value.set(sx, sy); this.rays.u.uR.value.set(this.ray.width, this.ray.height); this.rays.render(r, this.ray); }
    g.tC.value = H1.texture; g.tB.value = L[0][1].texture; g.tR.value = this.ray.texture; g.tE.value = b.texture; g.uExpo.value = ex; this.grade.render(r, this.ldr); this.sharp.u.tC.value = this.ldr.texture; this.sharp.render(r, null); this.reset = 0;
  }
}
