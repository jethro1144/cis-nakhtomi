// Shared GLSL chunks. Everything is in metres except the atmosphere, which works in km.
export const COMMON = /* glsl */`
#ifndef PI
#define PI 3.14159265359
#endif
float sat(float x){return clamp(x,0.,1.);}
vec3 sat3(vec3 x){return clamp(x,0.,1.);}
float rmp(float v,float a,float b,float c,float d){return c+(clamp(v,min(a,b),max(a,b))-a)/(b-a)*(d-c);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 hash33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float ign(vec2 px,float f){px+=5.588238*mod(f,64.);return fract(52.9829189*fract(dot(px,vec2(.06711056,.00583715))));}
float hg(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(4.*PI*k*sqrt(k));}
`;

export const NOISE2 = /* glsl */`
float n2(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p,int o){float a=.5,s=0.,w=0.;for(int i=0;i<o;i++){s+=a*n2(p);w+=a;a*=.5;p=mat2(1.6,1.2,-1.2,1.6)*p+17.3;}return s/w;}
float ridged(vec2 p,int o){float a=.5,s=0.,w=0.,pr=1.;for(int i=0;i<o;i++){float n=1.-abs(n2(p)*2.-1.);n*=n;s+=a*n*pr;w+=a;pr=clamp(n*1.6,0.,1.);a*=.5;p=mat2(1.6,1.2,-1.2,1.6)*p+31.7;}return s/w;}
`;

// ---- atmosphere (Hillaire-style LUTs) ----
export const ATMOS = /* glsl */`
const float Rg=6360.,Rt=6460.;
uniform float uMie;
uniform sampler2D tTrans,tMS;
void atmo(float h,out vec3 rs,out float ms,out vec3 ext){
 float rd=exp(-h/8.),md=exp(-h/1.25)*uMie;
 rs=vec3(5.802,13.558,33.1)*1e-3*rd;ms=3.996e-3*md;
 ext=rs+ms*1.11+vec3(.65,1.881,.085)*1e-3*max(0.,1.-abs(h-25.)/15.);
}
float raySph(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,q=b*b-c;if(q<0.)return -1.;q=sqrt(q);return -b-q>0.?-b-q:(-b+q>0.?-b+q:-1.);}
vec2 lutUV(float h,float mu){return vec2(.5+.5*sign(mu)*sqrt(abs(mu)),sqrt(clamp(h/100.,0.,1.)));}
vec3 trans(float h,float mu){return textureLod(tTrans,lutUV(h,mu),0.).rgb;}
vec3 msL(float h,float mu){return textureLod(tMS,lutUV(h,mu),0.).rgb;}
float phR(float c){return 3./(16.*PI)*(1.+c*c);}
float phM(float c){float g=.8;return 3./(8.*PI)*((1.-g*g)*(1.+c*c))/((2.+g*g)*pow(1.+g*g-2.*g*c,1.5));}
`;

export const SKYLOOK = /* glsl */`
uniform sampler2D tSky;uniform float uDip;
vec3 skyLut(vec3 d){
 float el=asin(clamp(d.y,-1.,1.));float v;
 if(el>-uDip)v=.5+.5*sqrt((el+uDip)/(PI*.5+uDip));else v=.5-.5*sqrt((-uDip-el)/(PI*.5-uDip));
 return textureLod(tSky,vec2(atan(d.z,d.x)/(2.*PI)+.5,clamp(v,.003,.997)),0.).rgb;}
`;

// ---- shared scene light ----
export const LIGHT = /* glsl */`
uniform vec3 uKeyDir,uKeyLow,uKeyHigh;uniform sampler2D tAmb;uniform float uOver,uFlash;
vec3 keyCol(float y){return mix(uKeyLow,uKeyHigh,1.-exp(-max(y,0.)/2500.));}
vec3 overGrey(){return (uKeyLow*max(uKeyDir.y,.03)*.1+textureLod(tAmb,vec2(.25,.5),0.).rgb*.45);}
// flood lights of the airfield: irradiance/PI at a point h metres above the grass
vec3 fieldLamp(vec2 p,float h,float n){if(n<.01)return vec3(0.);float k=exp(-max(h,0.)/16.);vec2 f=p-vec2(-345.,60.);return n*k*(vec3(1.,.88,.66)*exp(-dot(p,p)/1700.)*.75+vec3(1.,.86,.62)*exp(-dot(f,f)/6000.)*.6);}
vec3 ambUp(){return mix(textureLod(tAmb,vec2(.25,.5),0.).rgb,overGrey(),uOver)+uFlash*vec3(.5,.6,1.);}
vec3 ambHz(){return mix(textureLod(tAmb,vec2(.75,.5),0.).rgb,overGrey()*.85,uOver)+uFlash*vec3(.4,.5,.9);}
`;

// ---- volumetric cloud density ----
export const CLOUD = /* glsl */`
uniform sampler3D tN3,tN3d;uniform sampler2D tWeather;
uniform vec4 uCl0;   // base, top, coverage, density
uniform vec4 uCl1;   // wind offset xz, erosion, anvil
uniform float uTime;
float cloudD(vec3 p,float alt,float lod,bool cheap){
 float hf=(alt-uCl0.x)/(uCl0.y-uCl0.x);
 if(hf<=0.||hf>=1.||uCl0.z<=.001)return 0.;
 vec2 w=p.xz-uCl1.xy;
 vec4 wm=textureLod(tWeather,w/42000.,0.);
 vec4 wm2=textureLod(tWeather,w/9700.+.37,0.);
 float cv=wm.r*.62+wm2.g*.38;
 float cov=sat((cv-(1.-uCl0.z*1.12))/.34+uCl0.z*uCl0.z*.35);
 if(cov<=.0)return 0.;
 float topv=mix(.22+.78*smoothstep(.0,.55,cov)*(.45+.55*wm2.r),1.,uCl1.w);
 float g=smoothstep(0.,.055,hf)*(1.-smoothstep(topv*.62,topv,hf));
 if(g<=0.)return 0.;
 vec4 n=textureLod(tN3,vec3(w.x,alt*1.25,w.y)/2900.,lod);
 float f=n.g*.625+n.b*.25+n.a*.125;
 float b=sat((n.r-(f-1.)*.62-.38)/.98);
 // cauliflower tops: billows grow with height, flat dark bases stay solid
 float d=sat((b*g-(1.-cov*mix(1.,.86,hf)))/max(cov,.05))*cov;
 if(d<=0.)return 0.;
 if(!cheap){
  vec3 q=vec3(w.x,alt,w.y)/520.+vec3(0.,-uTime*.006,0.);q+=(textureLod(tN3,q*.31+.2,1.).gbr-.5)*.22;
  vec3 e=textureLod(tN3d,q,0.).rgb,e2=textureLod(tN3d,q.zxy*3.9+.4,0.).rgb;
  float ef=e.r*.46+e.g*.24+e2.r*.2+e2.g*.1;
  ef=mix(1.-ef,ef,sat(hf*6.));
  float er=uCl1.z*1.35;d=sat((d-(1.-ef)*er*(1.-d*.35))/(1.-er*.55));d=sat(d*2.6);
 }
 return d*mix(.5,1.3,sat(hf*1.4))*uCl0.w;
}
float cloudSh(vec3 p){
 if(p.y>uCl0.y||uCl0.z<=.001)return 1.;
 float sy=max(uKeyDir.y,.09),T=0.;float th=uCl0.y-uCl0.x;
 for(int i=0;i<3;i++){
  float y=uCl0.x+th*(.14+.24*float(i));
  if(y<p.y)continue;
  vec3 q=p+uKeyDir*((y-p.y)/sy);
  T+=cloudD(vec3(q.x,y,q.z),y,1.,true);
 }
 return mix(.03,1.,exp(-T*th*.24*.016));
}
`;

// ---- shadow maps with contact-hardening penumbra ----
export const SHADOW = /* glsl */`
uniform sampler2D tSh0,tSh1,tSh2;uniform mat4 uShM[3];uniform vec4 uShP[3];uniform float uFrame;
const vec2 PD[12]=vec2[12](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
float shTap(sampler2D t,vec4 P,vec3 c,float rot,float soft){
 float s=sin(rot),k=cos(rot);mat2 R=mat2(k,s,-s,k);
 float bl=0.,bn=0.;
 for(int i=0;i<6;i++){float z=textureLod(t,c.xy+R*PD[i*2]*soft/P.x,0.).r;if(z<c.z-P.z){bl+=z;bn+=1.;}}
 if(bn<.5)return 1.;
 float pen=clamp((c.z-bl/bn)*P.y*.018,P.x*.0009,soft)/P.x;
 float a=0.;for(int i=0;i<12;i++){a+=step(c.z-P.z,textureLod(t,c.xy+R*PD[i]*pen,0.).r);}
 return a/12.;
}
// P: x=world width, y=depth range, z=bias, w=enabled
float mapShadow(vec3 w,vec3 n,vec2 fc){
 float rot=ign(fc,uFrame)*6.283;float r=1.;
 vec3 c=(uShM[0]*vec4(w+n*uShP[0].x*.0016,1.)).xyz;
 if(uShP[0].w>.5&&all(greaterThan(c,vec3(.01)))&&all(lessThan(c,vec3(.99)))){r=shTap(tSh0,uShP[0],c,rot,.09);if(uShP[1].w<.5)return r;}
 if(uShP[1].w>.5){
  c=(uShM[1]*vec4(w+n*.25,1.)).xyz;
  if(all(greaterThan(c,vec3(.01)))&&all(lessThan(c,vec3(.99))))return min(r,shTap(tSh1,uShP[1],c,rot,1.6));
  c=(uShM[2]*vec4(w+n*.8,1.)).xyz;
  if(all(greaterThan(c,vec3(.01)))&&all(lessThan(c,vec3(.99))))return min(r,shTap(tSh2,uShP[2],c,rot,3.5));
 }
 return r;
}
`;

// ---- terrain height / splat sampling (3 nested levels) ----
export const TERR = /* glsl */`
uniform sampler2DArray tH,tNm,tSp,tTSh;
const float LE[3]=float[3](12288.,49152.,196608.);
vec2 mir(vec2 u){return u;}
void lv(vec2 p,out float l,out float f){
 float a=max(abs(p.x),abs(p.y));
 if(a<5900.){l=0.;f=smoothstep(4900.,5850.,a);}
 else if(a<23800.){l=1.;f=smoothstep(19500.,23500.,a);}
 else{l=2.;f=0.;}
}
float hAt(vec2 p){float l,f;lv(p,l,f);float h=textureLod(tH,vec3(p/LE[int(l)]+.5,l),0.).r;
 if(f>0.)h=mix(h,textureLod(tH,vec3(p/LE[int(l)+1]+.5,l+1.),0.).r,f);return h;}
vec4 lvG(sampler2DArray t,vec2 p,vec2 dx,vec2 dy){float l,f;lv(p,l,f);float e=LE[int(l)];vec4 v=textureGrad(t,vec3(p/e+.5,l),dx/e,dy/e);
 if(f>0.){e=LE[int(l)+1];v=mix(v,textureGrad(t,vec3(p/e+.5,l+1.),dx/e,dy/e),f);}return v;}
float terSh(vec2 p){float l,f;lv(p,l,f);float s=textureLod(tTSh,vec3(p/LE[int(l)]+.5,l),0.).r;
 if(f>0.)s=mix(s,textureLod(tTSh,vec3(p/LE[int(l)+1]+.5,l+1.),0.).r,f);return s;}
`;

// view-depth decode for the split depth range (near objects in [0,.1], world in [.1,1])
export const DEPTH = /* glsl */`
uniform vec4 uNF;
float linZ(float d){float n,f,z;if(d<.1){z=d/.1;n=uNF.x;f=uNF.y;}else{z=(d-.1)/.9;n=uNF.z;f=uNF.w;}return n*f/(f-z*(f-n));}
`;
