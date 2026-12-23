import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';
import { WINDOWS, WINR, PARTS, REG } from './plane.js';

// Shaders of the player's aeroplane: painted metal, cabin, glass and propeller.
// In the cockpit view all of it moves into the depth range reserved for it.
function inset(P, r) { // convex outline moved inwards so that adding r back rounds the corners
  const n = P.length; let A = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } const s = Math.sign(A), L = P.map((a, i) => { const b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * s, ny = dx / l * s; return [nx, ny, nx * a[0] + ny * a[1] + r]; });
  return P.map((_, i) => { const a = L[(i + n - 1) % n], b = L[i], d = a[0] * b[1] - b[0] * a[1]; return new THREE.Vector2((a[2] * b[1] - b[2] * a[1]) / d, (a[0] * b[2] - b[0] * a[2]) / d); });
}
const f3 = v => v.toFixed(4);
export const WIN = /* glsl */`
const vec2 WP[16]=vec2[16](${WINDOWS.flatMap((w, i) => inset(w, WINR[i])).map(v => `vec2(${f3(v.x)},${f3(v.y)})`).join(',')}); const float WR[4]=float[4](${WINR.map(f3).join(',')});
float win(vec2 p){ float m=9.; for(int w=0;w<4;w++){ float d=1e9,s=1.; for(int i=0,j=3;i<4;j=i,i++){ vec2 a=WP[w*4+i],b=WP[w*4+j],e=b-a,q=p-a,k=q-e*clamp(dot(q,e)/dot(e,e),0.,1.); d=min(d,dot(k,k)); bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*q.y>e.y*q.x); if(all(c)||all(not(c))) s=-s; } m=min(m,s*sqrt(d)-WR[w]); } return m; }
`;
export const PITZ = /* glsl */`
uniform vec4 uPit; uniform vec4 uProjZ;
vec4 pit(vec4 c){ if(uPit.x>.5){ if(uProjZ.z>.5) c.z=.9*c.w+.1*uPit.y; else { float n=uPit.y,f=uPit.z; c.z=-c.w+.05*((f+n)/(f-n)*c.w-2.*f*n/(f-n)+c.w); } } return c; }
`;
// daylight reaching a point of the cabin through each window
export const CABINGL = /* glsl */`
const vec3 WC[7]=vec3[7](vec3(0.,.36,-.86),vec3(-.51,.43,-.12),vec3(.51,.43,-.12),vec3(-.5,.42,.8),vec3(.5,.42,.8),vec3(0.,.64,1.62),vec3(0.,.66,-.58)); const vec3 WN[7]=vec3[7](vec3(0.,.69,-.724),vec3(-1.,0.,0.),vec3(1.,0.,0.),vec3(-1.,0.,0.),vec3(1.,0.,0.),vec3(0.,.86,.51),vec3(0.,.69,-.724)); const float WA[7]=float[7](.38,.46,.46,.28,.28,.32,.38);
// the cabin's own beige lining takes most of the blue out of what comes in
vec3 cabinLight(vec3 p,vec3 n,mat3 R){ vec3 e=vec3(0.); for(int i=0;i<7;i++){ vec3 d=WC[i]-p; float r=dot(d,d); vec3 l=d/sqrt(r); float k=smoothstep(.0,.16,r); e+=skyIrr(R*mix(WN[i],l,k))*WA[i]*max(dot(n,l)*.92+.08,0.)*max(dot(l,WN[i]),mix(.45,0.,k))/(PI*(r+WA[i]*.32)); } e=e*3.8+(skyIrr(vec3(0.,1.,0.))+uSunCol*.05*max(uSunDir.y,0.))*.32; return mix(e,vec3(1.05,1.,.93)*dot(e,vec3(.25,.6,.15)),.78); }
`;
const VERT = SURFACE + PITZ + CABINGL + /* glsl */`
in vec3 position; in vec4 normal,color; uniform mat4 modelMatrix,viewMatrix,projectionMatrix,uPart[${PARTS}]; out vec3 vRel,vN,vL,vAmb; out vec4 vC; flat out float vM;
void main(){
  int pt=int(normal.w*127.+.5); mat4 P=uPart[pt]; vec4 b=P*vec4(position,1.); vec3 n=mat3(P)*normal.xyz; mat3 R=mat3(modelMatrix); vRel=(modelMatrix*b).xyz; vN=R*n; vL=position; vC=color; vM=floor(color.a*255.+.5); vAmb=vec3(0.);
#ifdef INNER
  vAmb=cabinLight(b.xyz,normalize(n),R);
#endif
#ifdef SHADOW
  gl_Position=projectionMatrix*viewMatrix*vec4(vRel,1.);
#else
  gl_Position=pit(projectionMatrix*viewMatrix*vec4(vRel,1.));
#endif
}`;
const SHADOWF = SURFACE + WIN + `in vec3 vRel,vN,vL,vAmb; in vec4 vC; flat in float vM; out vec4 o; void main(){ if(vM>=8.&&win(vL.zy)<0.) discard; o=vec4(1.); }`;
const FRAG = SURFACE + WIN + /* glsl */`
in vec3 vRel,vN,vL,vAmb; in vec4 vC; flat in float vM; out vec4 o; uniform vec4 uState; uniform vec3 uDome; uniform sampler2D tDecal; // uState: height over ground, landing light, nav lights, strobe
vec3 envL(vec3 R){ return mix(skyIrr(vec3(R.x*.4,-.92,R.z*.4)),skyMir(vec3(R.x,max(R.y,.004),R.z)),smoothstep(-.05,.02,R.y)); }
float ln(float x,float w,float fw){ return smoothstep(w+fw,w-fw*.5,abs(x)); }
// livery: white, International Orange sweep, graphite pinstripe
vec3 livery(vec3 a,vec3 p,vec3 n,float fw){
  vec3 org=vec3(.60,.092,.030),gra=vec3(.028,.032,.038); float ax=abs(p.x);
  if(ax>.60&&p.y>.7&&p.z<2.){ float t=ax-4.62-(p.z+.4)*.18; a=mix(a,org,smoothstep(-fw,fw,t)); a=mix(a,gra,ln(t+.075,.022,fw)); return a; } // wing tips
  if(p.y<-.95){ float t=p.y+1.155+(p.z+.0)*.0; a=mix(a,org,ln(t,.022,fw)); return a; } // wheel fairings
  if(p.z>4.0&&p.y>.40&&ax<.12){ float t=p.y-.72-(p.z-5.)*.34; a=mix(a,org,smoothstep(-fw,fw,t)); a=mix(a,gra,ln(t+.045,.014,fw)); vec2 q=vec2((p.z-4.93-(p.y-.95)*.27)/.37,(p.y-.86)/.37); if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ vec4 d=texture(tDecal,vec2(.7031+q.x*.25,1.-q.y)); a=mix(a,vec3(.86),d.r); } return a; }
  if(p.z>4.0&&ax>.12&&p.y>.1&&p.y<.22){ float t=ax-1.42; a=mix(a,org,smoothstep(-fw,fw,t)); return a; }
  float z=p.z,c=-.205+.020*z+.0115*z*z*step(0.,z)+.012*sin(z*.9),h=mix(.115,.032,smoothstep(-2.4,4.6,z)); float d=(p.y-c); if(z>-2.29){ a=mix(a,org,smoothstep(h+fw,h-fw,abs(d))); a=mix(a,gra,smoothstep(fw,-fw,d+h+.03)*step(z,5.)*smoothstep(4.9,4.3,z)); a=mix(a,gra,ln(d-h-.028,.007,fw)); }
  vec2 q=vec2(p.x<0.?(z-2.35)/1.55:(3.90-z)/1.55,(p.y-.115-(z-3.1)*.03)/.235); if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) a=mix(a,gra,texture(tDecal,vec2(q.x*.7,1.-q.y)).r);
  return a;
}
void main(){
  float fl=floor(vM/8.); int m=int(vM-fl*8.+.5); vec3 p=vL; float dist=length(vRel),fw=dist*.0011+.0006,al=1.; vec3 V=-vRel/dist,N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 a=pow(max(vC.rgb,vec3(0.)),vec3(2.2)); float rim=0.;
#ifdef INNER
  if(fl>0.){ float f=fwidth(p.y)*.7+.0008; a=mix(vec3(.062,.060,.064),vec3(.275,.258,.229),smoothstep(-f,f,p.y+.30)); a=mix(a,vec3(.505,.482,.432),smoothstep(-f,f,p.y-.128)); a=mix(a,vec3(.625,.605,.555),smoothstep(-f,f,p.y-.735)); a*=1.-.65*(smoothstep(.0035+f,.0035-f*.5,abs(p.y-.128))+smoothstep(.0025+f,.0025-f*.5,abs(p.y-.735))); }
#endif
  if(fl>0.){ float s=win(p.zy); al=smoothstep(-.35,.35,s/max(fwidth(s),1e-5));
#ifndef A2C
    if(al<.5) discard; al=1.;
#endif
    rim=smoothstep(.016,.011,s); }
  float n=texture(tNoise,p.zy*1.7+p.x).r,n2=texture(tNoise,p.xz*7.+p.y*5.).g; float gl=60.,f0=.04,sp=1.;
#ifndef INNER
  if(m==1){ a=livery(a,p,N,fw); float t=0.; if(fl>0.){ t=max(t,ln(p.z+1.045,.0022,fw)); if(abs(p.x)>.34){ vec2 q=abs(p.zy-vec2(-.105,.10))-vec2(.575,.585); float d=length(max(q+.09,0.))+min(max(q.x,q.y)+.09,0.)-.09; t=max(t,ln(d,.0028,fw)); } if(p.z<-1.05) t=max(t,ln(p.y+.055+(p.z+1.)*.02,.0022,fw)*step(.2,abs(p.x))); t=max(t,ln(p.z-2.05,.0015,fw)*.5+ln(p.z-3.1,.0015,fw)*.5+ln(p.z-4.1,.0015,fw)*.5); vec2 r=vec2(fract(p.z/.62)*.62-.31,fract((abs(p.x)+p.y)/.034)*.034-.017); t=max(t,smoothstep(.0042,.0022,length(r))*.30*smoothstep(7.,2.,dist)*step(-1.,p.z)); } else if(p.y>.7&&p.z<2.){ vec2 r=vec2(fract(abs(p.x)/.46)*.46-.23,fract(p.z/.036)*.036-.018); t=max(t,smoothstep(.0045,.0022,length(r))*.30*smoothstep(8.,2.5,dist)); t=max(t,ln(p.z-.02,.0012,fw)*.4); } a*=1.-t*.8; a=mix(a,vec3(.012),rim); a*=.94+.1*n; gl=900.; }
  else
#endif
  if(m==2){ f0=.02; gl=14.; a*=.8+.4*n2; } else if(m==3){ f0=.62; gl=140.; } else if(m==4){ gl=300.; } else if(m==5){ f0=.03; gl=10.; a*=.86+.28*n2; } else if(m==6){ f0=.06; gl=900.; } else if(m==7){ f0=.05; gl=260.; } else if(m==0){ f0=.03; gl=12.; a*=.93+.14*n2; a=mix(a,vec3(.02),rim*.7); }
  float sh=sunShadow(vRel,N)*cloudShade(vRel),ndl=max(dot(N,uSunDir),0.),nv=max(dot(N,V),0.); vec3 R=reflect(-V,N),H=normalize(V+uSunDir); float F=f0+(1.-f0)*pow(1.-nv,5.)*(gl>40.?1.:.35);
#ifdef INNER
  vec3 amb=vAmb+uDome*(.45+.3*N.y)*(.35+.65*smoothstep(.45,.0,abs(p.x))); vec3 c=a*(uSunCol/PI*ndl*sh*.92+amb); c+=F*vAmb*.22+uSunCol*sh*ndl*F*pow(max(dot(N,H),0.),gl)*(gl+8.)/25.*.9;
#else
  float ao=1.; if(p.y<.84){ float h=.9-p.y,z=max(max(-.45-p.z,p.z-1.1),0.); ao-=.62*smoothstep(5.8,4.4,abs(p.x))*exp(-z*z/(.12+h*h*.7))*(1.-.72*smoothstep(.2,2.6,h))*clamp(N.y*.45+.62,0.,1.); } ao*=mix(1.,mix(.35,1.,smoothstep(.0,2.6,uState.x+p.y+1.4)),clamp(-N.y,0.,1.));
  vec3 amb=skyIrr(N)*ao,e=gl>100.?envL(R):skyIrr(R); vec3 c=(m==3?vec3(0.):a*(uSunCol/PI*ndl*sh+amb)); vec3 tint=m==3?a:vec3(1.); c+=tint*(e*ao*F+uSunCol*sh*ndl*(f0+.96*pow(1.-max(dot(H,V),0.),5.))*pow(max(dot(N,H),0.),gl)*(gl+8.)/25.);
  if(m==6){ bool land=p.y<.95&&p.x>-3.3&&p.x<-2.7&&p.z<0.; c+=land?vec3(1.,.95,.85)*uState.y*26.*smoothstep(.25,.85,nv):a*(p.z>5.&&p.y>1.?uState.w*9.:abs(p.x)>5.4&&p.z>0.02?uState.w*14.:uState.z*2.2); }
#endif
  o=vec4(aerial(c,vRel),al);
}`;
const GLASS = SURFACE + WIN + /* glsl */`
in vec3 vRel,vN,vL,vAmb; in vec4 vC; flat in float vM; out vec4 o; uniform sampler2D tDepth; uniform vec4 uProjZ,uPit;
void main(){
  float s=win(vL.zy); if(s>.003) discard; float zb=texelFetch(tDepth,ivec2(gl_FragCoord.xy),0).r,zf=gl_FragCoord.z; if(uProjZ.z>.5?zb>zf+1e-5*uPit.x+1e-7:zb<zf-1e-7) discard;
  float d=length(vRel); vec3 V=-vRel/d,N=normalize(vN); bool in0=dot(N,V)<0.; if(in0) N=-N; float F=.045+.955*pow(1.-max(dot(N,V),0.),5.); vec3 R=reflect(-V,N); vec3 e; float sh=cloudShade(vRel);
  if(in0){ e=skyIrr(vec3(0.,1.,0.))*.05; } else e=mix(skyIrr(vec3(R.x*.4,-.9,R.z*.4)),skyMir(vec3(R.x,max(R.y,.004),R.z)),smoothstep(-.05,.02,R.y))+uSunCol*sh*pow(max(dot(R,uSunDir),0.),1400.)*60.;
  vec2 q=vL.zy+vec2(0.,vL.x*.7); float g=texture(tNoise,q*2.3).r*.6+texture(tNoise,q*11.).g*.4,k=max(dot(-V,uSunDir),0.); vec3 dust=uSunCol*sh*(pow(k,6.)*.0035+pow(k,60.)*.02)*(.35+1.3*smoothstep(.35,.8,g)); // dust and fine scratches light up towards the sun
  float A=clamp(F*.85+.035,0.,1.); o=vec4(e*F+dust,in0?.03+F*.35:A);
}`;
const PROP = SURFACE + /* glsl */`
in vec3 vRel,vN,vL; in vec4 vC; out vec4 o; uniform sampler2D tDepth; uniform vec4 uProjZ,uPit,uProp; // uProp: angle, swept arc, visibility, slow shimmer
void main(){
  float zb=texelFetch(tDepth,ivec2(gl_FragCoord.xy),0).r,zf=gl_FragCoord.z; if(uProjZ.z>.5?zb>zf+1e-7:zb<zf-1e-7) discard; vec2 q=vL.xy-vec2(0.,-.08); float r=length(q); if(r>.968||r<.11) discard;
  float ch=mix(.10,.15,smoothstep(.1,.5,r))*mix(1.,.42,smoothstep(.5,.96,r)),a=ch*mix(.62,.93,r)/(2.*r),t=atan(q.x,q.y)-uProp.x; t=mod(t+PI*.5,PI)-PI*.5; float B=max(uProp.y,.02); // blades every half turn
  float lo=max(-a,t),hi=min(a,t+B); float c=max(hi-lo,0.); lo=max(-a+PI,t); hi=min(a+PI,t+B); c+=max(hi-lo,0.); c=B>=3.14?2.*a/PI:c/B; c=mix(c,2.*a/PI,.55); c*=1.+.22*cos(2.*(atan(q.x,q.y)-uProp.w)); c*=smoothstep(.968,.955,r)*uProp.z;
  vec3 N=normalize(vN),V=normalize(-vRel); if(dot(N,V)<0.) N=-N; vec3 b=mix(vec3(.024),vec3(.55,.50,.34),smoothstep(.885,.90,r)*smoothstep(.95,.94,r)); vec3 L=b*(uSunCol/PI*(.25+.5*max(dot(N,uSunDir),0.))*cloudShade(vRel)+skyIrr(N))+uSunCol*.010*pow(max(dot(reflect(-V,N),uSunDir),0.),6.);
  c=clamp(c,0.,.95); o=vec4(aerial(L,vRel)*c,c);
}`;
// soft darkening on the ground right under the aeroplane, where the sky cannot reach
const BLOB = SURFACE + /* glsl */`in vec3 vRel; in vec2 vQ; out vec4 o; uniform vec4 uState; void main(){ float h=max(uState.x,0.); float w=.55+h*.9; vec2 a=abs(vQ); float wing=(smoothstep(5.6+w,5.6-w*.6,a.x)*smoothstep(.85+w,.85-w*.5,abs(vQ.y-.35))),body=smoothstep(.55+w*.8,.45-w*.3,a.x)*smoothstep(3.9+w,3.9-w,abs(vQ.y-1.4)); float k=(wing*.55+body*.62*(1.-wing*.4))*exp(-h*.75); o=vec4(vec3(1.-k*.72),1.); }`;
const BLOBV = SURFACE + `in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vRel; out vec2 vQ; void main(){ vec3 r=(modelMatrix*vec4(position,1.)).xyz; r.y+=.03+length(r)*8e-4; vRel=r; vQ=position.xz; gl_Position=projectionMatrix*viewMatrix*vec4(r,1.); }`;

function decal() { // registration on the left 70%, tail emblem on the right
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 256); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 800 190px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'; const w = g.measureText(REG).width; g.save(); g.translate(358, 134); g.scale(Math.min(1, 660 / w), 1); g.fillText(REG, 0, 0); g.restore();
  g.translate(720, 0); g.lineCap = 'round'; g.strokeStyle = '#fff'; const X = [70, 118]; for (const x of X) g.fillRect(x, 26, 13, 206); for (const y of [44, 92, 140, 186]) g.fillRect(70, y, 61, 10); g.lineWidth = 7; g.beginPath(); g.moveTo(-6, 40); g.quadraticCurveTo(30, 60, 76, 30); g.moveTo(125, 30); g.quadraticCurveTo(170, 170, 262, 176); g.stroke(); g.lineWidth = 3; for (let x = 146; x < 262; x += 15) { const t = (x - 125) / 137, y = (1 - t) ** 2 * 30 + 2 * t * (1 - t) * 170 + t * t * 176; g.beginPath(); g.moveTo(x, y); g.lineTo(x, 196); g.stroke(); } g.fillRect(0, 194, 262, 9);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t;
}

export function planeMaterials(engine) {
  const V4 = (a = 0, b = 0, c = 0, d = 0) => ({ value: new THREE.Vector4(a, b, c, d) }), msaa = engine.q.samples > 0, u = env({ uPart: { value: Array.from({ length: PARTS }, () => new THREE.Matrix4()) }, uPit: V4(0, 0.035, 14, 0), uProjZ: U.uProjZ, uState: V4(100, 0, 0, 0), uDome: { value: new THREE.Vector3() }, tDecal: { value: decal() }, tDepth: { value: null }, uProp: V4() });
  const M = (v, f, d = {}, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: v, fragmentShader: f, defines: d, ...o }); const a2 = msaa ? { A2C: 1 } : {}, a3 = { alphaToCoverage: msaa };
  const over = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide };
  const discV = SURFACE + PITZ + 'in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vRel,vN,vL; out vec4 vC; void main(){ vL=position; vC=vec4(1.); vRel=(modelMatrix*vec4(position,1.)).xyz; vN=mat3(modelMatrix)*vec3(0.,0.,1.); gl_Position=pit(projectionMatrix*viewMatrix*vec4(vRel,1.)); }';
  return { u, outer: M(VERT, FRAG, a2, a3), inner: M(VERT, FRAG, { ...a2, INNER: 1 }, a3), shadow: M(VERT, SHADOWF, { SHADOW: 1 }, { side: THREE.DoubleSide }), glass: M(VERT, GLASS.replace('uniform vec4 uProjZ,uPit;', 'uniform vec4 uProjZ,uPit;'), {}, over), prop: M(discV, PROP, {}, over),
    blob: M(BLOBV, BLOB, {}, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide }) };
}
