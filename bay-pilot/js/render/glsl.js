// Shared GLSL. Everything lights itself with the same sun, sky and haze, so
// terrain, buildings, water and aircraft always agree with the sky behind them.
export const HEAD = /* glsl */`
precision highp float; precision highp int;
precision highp sampler2D; precision highp sampler2DArray; precision highp sampler3D;
precision highp sampler2DShadow; precision highp usampler2D;
#define PI 3.14159265359
`;

export const NOISE = /* glsl */`
float hash11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2  hash22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec3  hash32(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
`;

// Rayleigh / Mie / ozone constants per km, after Hillaire 2020
export const MEDIUM = /* glsl */`
#define RG 6360.
#define RT 6460.
const vec3 BR=vec3(5.802e-3,13.558e-3,33.1e-3);
const vec3 BO=vec3(.650e-3,1.881e-3,.085e-3);
#define BM_S 3.996e-3
#define BM_E 4.44e-3
uniform vec4 uHaze; // x: aerosol amount, y: marine haze extinction /km, z: its scale height km, w: haze between eye and ground (1 = physical)
`;

export const SKY = /* glsl */`
uniform sampler2D tSky; uniform vec3 uCam;
vec2 skyUV(vec3 d){
  float r=RG+max(uCam.y,2.)*1e-3, cb=sqrt(r*r-RG*RG)/r, beta=acos(cb), zh=PI-beta, vz=acos(clamp(d.y,-1.,1.)), v;
  if(vz<zh){ v=.5*(1.-sqrt(1.-vz/zh)); v=min(v,.5-.5/128.); }
  else { v=.5+.5*sqrt((vz-zh)/beta); v=max(v,.5+.5/128.); }
  return vec2(atan(d.z,d.x)/(2.*PI)+.5,v);
}
vec3 skyLum(vec3 d){ return textureLod(tSky,skyUV(d),0.).rgb; }
`;

export const AERIAL = /* glsl */`
float odens(float h0,float dh,float H,float d){ float k=dh/H; float f=abs(k)<1e-3?1.-k*.5:(1.-exp(-k))/k; return d*exp(-h0/H)*f; }
vec3 tauTo(float h0,float h1,float d){
  float dh=h1-h0;
  return (BR*odens(h0,dh,8.,d)+vec3(BM_E*uHaze.x*odens(h0,dh,1.2,d)))*uHaze.w+vec3(uHaze.y*odens(h0,dh,uHaze.z,d));
}
// all the way to the ground, or out to space when the ray clears the horizon,
// which dips below level as you climb; the sky table changes over at the same angle
vec3 tauFull(float h0,vec3 v){
  float s=-v.y, q=s*s-2.*h0/RG; if(s>0.&&q>0.) return tauTo(h0,0.,RG*(s-sqrt(q)));
  float z=degrees(acos(clamp(v.y,-1.,1.))), m=1./(v.y+.50572*pow(max(96.07995-z,.1),-1.6364));
  return (BR*8.*exp(-h0/8.)+vec3(BM_E*uHaze.x*1.2*exp(-h0/1.2)+uHaze.y*uHaze.z*exp(-h0/uHaze.z)))*m;
}
// rel: camera-relative position (metres, before curvature)
vec3 aerial(vec3 col,vec3 rel){
  float d=length(rel); vec3 v=normalize(bend(rel));
  float h0=max(uCam.y,2.)*1e-3, h1=max(uCam.y+rel.y,0.)*1e-3;
  vec3 T=exp(-tauTo(h0,h1,d*1e-3)), F=exp(-tauFull(h0,v));
  return col*T+skyLum(v)*clamp((1.-T)/max(1.-F,vec3(1e-4)),0.,1.);
}
`;

export const LIGHT = /* glsl */`
uniform vec3 uSunDir,uSunCol,uSH[9]; uniform float uNight,uTime,uWet,uOver; uniform sampler2D tNoise; uniform vec2 uWind;
uniform sampler2DShadow tShadow; uniform mat4 uShadowM[4]; uniform vec4 uShadowR,uShadowTexel; uniform float uShadowOn,uShadowRes;
uniform sampler2D tCloudShadow; uniform vec4 uCloudShadow; uniform float uFogTop;
vec3 skyIrr(vec3 n){ return max(uSH[0]+uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x+uSH[4]*(n.x*n.y)+uSH[5]*(n.y*n.z)+uSH[6]*(3.*n.z*n.z-1.)+uSH[7]*(n.x*n.z)+uSH[8]*(n.x*n.x-n.y*n.y),vec3(0.)); }
// the sky as water, glass and wet asphalt mirror it: under a closed ceiling that is the grey of the clouds
vec3 skyMir(vec3 r){ vec3 s=skyLum(r); return uOver>0.?mix(s,skyIrr(vec3(0.,1.,0.))*mix(.62,.80,clamp(r.y*2.,0.,1.)),uOver):s; }
float cloudShade(vec3 rel){
  vec3 w=uCam+rel; vec2 p=w.xz+uSunDir.xz/max(uSunDir.y,.08)*(1200.-w.y);
  vec2 q=(p-uCloudShadow.xy)*uCloudShadow.z; vec2 e=smoothstep(vec2(.5),vec2(.4),abs(q));
  vec2 s=textureLod(tCloudShadow,q+.5,0.).rg; if(uFogTop>0.) s.r*=mix(1.,s.g,smoothstep(uFogTop+30.,uFogTop*.4,w.y)); return mix(1.,s.r,uCloudShadow.w*e.x*e.y);
}
float sunShadow(vec3 rel,vec3 n){
  if(uShadowOn<.5) return 1.;
  for(int i=0;i<4;i++){
    float tx=uShadowTexel[i]; if(tx<=0.) continue;
    vec3 c=(uShadowM[i]*vec4(rel+n*tx*1.7+uSunDir*tx*.6,1.)).xyz; vec2 q=abs(c.xy-.5);
    if(max(q.x,q.y)<.488&&c.z>0.&&c.z<1.){
      vec2 o=vec2(float(i&1),float(i>>1)), px=vec2(.5/uShadowRes); vec2 uv=(c.xy+o)*.5; float s=0.;
      s+=textureLod(tShadow,vec3(uv+px*vec2(-.9,-.35),c.z),0.); s+=textureLod(tShadow,vec3(uv+px*vec2(.35,-.9),c.z),0.);
      s+=textureLod(tShadow,vec3(uv+px*vec2(.9,.35),c.z),0.);   s+=textureLod(tShadow,vec3(uv+px*vec2(-.35,.9),c.z),0.);
      s*=.25;
      if(i==3){ vec2 f=smoothstep(vec2(.488),vec2(.42),q); s=mix(1.,s,f.x*f.y); }
      return s;
    }
  }
  return 1.;
}
`;

export const CURVE = /* glsl */`
uniform float uCurve;
vec3 bend(vec3 rel){ rel.y-=dot(rel.xz,rel.xz)*uCurve; return rel; }
vec3 unbend(vec3 rel){ rel.y+=dot(rel.xz,rel.xz)*uCurve; return rel; }
`;

export const SURFACE = HEAD + NOISE + MEDIUM + SKY + CURVE + AERIAL + LIGHT;
export const FS_VERT = /* glsl */`
in vec3 position; out vec2 vUv; uniform float uFarZ;
void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,uFarZ,1.); }
`;
