import * as THREE from '../../vendor/three.min.js';
import { U } from '../render/uniforms.js';
import { fsMaterial, runPass } from '../render/pass.js';
import { load } from '../core/net.js';
import { LAYERS, PLAN_GLSL } from './plan.js';

// Pictures of house fronts, tower fronts and roof coverings, one square each, kept in two
// texture arrays: colour with corner shade, and glass, paint, tilt. Walls near and far use
// the same squares, so a house keeps its windows when it turns from a box into a model.
const ACROSS = 8;
export async function loadFacades(renderer, base, size, aniso = 4) {
  const get = async k => { const b = await createImageBitmap(await (await load(`${base}fac${size}_${k}.webp`)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); const t = new THREE.Texture(b); if (k !== 'c') { t.format = THREE.RedFormat; t.internalFormat = 'R8'; t.unpackAlignment = 1; } t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
  const K = ['c', 'ao', 'gl', 'pt', 'nx', 'ny'], T = await Promise.all(K.map(get)), S = Object.fromEntries(K.map((k, i) => [k, { value: T[i] }]));
  const target = srgb => new THREE.WebGLArrayRenderTarget(size, size, LAYERS, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, internalFormat: srgb ? 'SRGB8_ALPHA8' : 'RGBA8', depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso });
  const at = { value: new THREE.Vector2() }, P = `ivec2 p=ivec2(int(gl_FragCoord.x),${size - 1}-int(gl_FragCoord.y))+ivec2(at);`, pass = (t, m) => { for (let k = 0; k < LAYERS; k++) { t.texture.generateMipmaps = k === LAYERS - 1; at.value.set(k % ACROSS * size, Math.floor(k / ACROSS) * size); runPass(renderer, m, t, k); } m.dispose(); };
  const A = target(true), B = target(false);   // v runs upwards in the arrays
  pass(A, fsMaterial(`uniform sampler2D c,ao; uniform vec2 at; out vec4 o; vec3 li(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); } void main(){ ${P} o=vec4(li(texelFetch(c,p,0).rgb),texelFetch(ao,p,0).r); }`, { c: S.c, ao: S.ao, at }));
  pass(B, fsMaterial(`uniform sampler2D gl,pt,nx,ny; uniform vec2 at; out vec4 o; void main(){ ${P} o=vec4(texelFetch(gl,p,0).r,texelFetch(pt,p,0).r,texelFetch(nx,p,0).r,texelFetch(ny,p,0).r); }`, { gl: S.gl, pt: S.pt, nx: S.nx, ny: S.ny, at }));
  renderer.setRenderTarget(null); for (const t of T) { t.image.close(); t.dispose(); } U.tFacA.value = A.texture; U.tFacB.value = B.texture; return [A, B];
}

export const FACADE_GLSL = PLAN_GLSL + /* glsl */`
uniform sampler2DArray tFacA,tFacB;
struct Skin{ float k; vec2 uv,sc; vec3 paint,tint; vec2 win,per; float flip; }; // square, place in it, squares per metre, wall paint, tint of all, number of the window, windows per square, -1 if mirrored
// lays picture k over a wall of z metres so that bays and floors come out whole; q: metres from its lower left corner
void lay(inout Skin s,int k,vec2 q,vec2 z,vec2 off){ vec4 L=LAY[k],P=LAP[k]; vec2 n=max(vec2(1.),floor(z/L.zw+.5)); s.sc=n/z/L.xy; s.uv=(off+P.xy)/L.xy+q*s.sc; s.k=float(k); s.per=P.zw; s.win=floor(s.uv*P.zw+P.xy); }
void plain(inout Skin s,int k,vec2 q,float m){ s.k=float(k); s.sc=vec2(1./m); s.uv=q*s.sc; s.per=vec2(1.); s.win=vec2(0.); }
// one lit wall. vb: height above the street, id: number of the house, gx gy: change of s.uv across a pixel
vec3 wallLit(vec3 rel,vec3 N,vec3 V,Skin s,vec2 gx,vec2 gy,float vb,float sh,uint id,float gloss){
  vec3 at=vec3(s.uv,s.k); vec4 a=textureGrad(tFacA,at,gx,gy),b=textureGrad(tFacB,at,gx,gy); if(gloss>1.&&b.r>.1) a.rgb=mix(a.rgb,textureLod(tFacA,at,5.).rgb,.55*b.r); /* the panes of a glass tower are alike */ vec3 T=normalize(vec3(N.z,0.,-N.x)+vec3(1e-5,0.,0.)),up=cross(N,T); vec2 t=(b.ba*2.-1.)*vec2(s.flip,1.); vec3 n=normalize(N*max(.35,1.-dot(t,t)*.5)+T*t.x+up*t.y);
  vec3 alb=a.rgb*mix(vec3(1.),s.paint,b.g)*s.tint; vec3 w=rel+uCam; float dirt=texture(tNoise,vec2(dot(w.xz,T.xz)*.031+float(id&63u)*.17,w.y*.013)).r,ao=mix(.62,1.,smoothstep(-1.,vb>30.?46.:11.,vb))*mix(.35,1.,a.a);
  vec3 dif=uSunCol/PI*max(dot(n,uSunDir),0.)*sh*mix(.75,1.,a.a)+skyIrr(n)*ao, col=alb*(.80+.20*dirt)*dif;
  if(b.r>.004){
    uint h=mix32(id*7919u+uint(int(s.win.x)+512)*131u+uint(int(s.win.y)+512)*4099u); vec2 j=(vec2(float(h&255u),float((h>>8)&255u))/255.-.5)*(gloss>1.?.007:.045); if(gloss>1.) j+=(fract(s.uv*s.per)-.5)*vec2(s.flip,1.)*.014; vec3 m=normalize(N+T*j.x+vec3(0.,j.y,0.)),R=reflect(-V,m); float F=.045+.04*step(1.1,gloss)+.92*pow(1.-max(dot(m,V),0.),5.);
    float city=smoothstep(.10,-.05,R.y+.12*(texture(tNoise,vec2(atan(R.z,R.x)*.7,float(id&31u)*.13)).r-.5)-max(0.,30.-vb)*.004); vec3 env=mix(skyMir(vec3(R.x,max(R.y,.01),R.z)),skyIrr(vec3(R.x,.2,R.z))*vec3(.30,.30,.29),city);
    float sp=max(dot(R,uSunDir),0.); vec3 sun=uSunCol*(pow(sp,900.)*60.+pow(sp,90.)*1.6)*sh; col=mix(col,col*(1.-F),b.r)+(env+sun)*F*gloss*b.r;
    if(uNight>0.){ float r=float((h>>16)&255u)/255.,lit=step(r,vb>40.?.30:.36); if(gloss>1.) lit=mix(lit*.35,step(.30,r),step(.82,rnd(id*31u+uint(int(s.win.y)+512)))); vec3 lc=mix(vec3(1.,.70,.40),vec3(.86,.93,1.),step(gloss>1.?.45:.86,float((h>>24)&255u)/255.)); float near=smoothstep(1.2,.3,max(length(gx*s.per),length(gy*s.per))); col+=lc*mix(.30,lit,near)*uNight*(.036+.42*dot(a.rgb,vec3(.33)))*b.r*(.5+float((h>>20)&15u)/12.); }
  }
  if(uNight>0.) col+=alb*vec3(1.,.66,.36)*uNight*.035*exp(-max(vb,0.)/7.); return col;
}
// roof covering k under the colour c of the photo; p: metres along the eaves and up the slope, T: direction of the eaves
vec3 roofLit(vec3 N,vec3 T,vec3 c,int k,vec2 p,vec2 gx,vec2 gy,float sh,float ao){
  float m=k==33?2.7:k==34?3.2:k==35?2.6:k==32?5.:k==31?3.:4.; vec3 at=vec3(p/m,float(k)); vec4 a=textureGrad(tFacA,at,gx/m,gy/m),b=textureGrad(tFacB,at,gx/m,gy/m); vec3 B=cross(N,T); vec2 t=b.ba*2.-1.; vec3 n=normalize(N+(T*t.x+B*t.y)*.8);
  return c*mix(1.,a.r*2.,k<=32?.55:.85)*(uSunCol/PI*max(dot(n,uSunDir),0.)*sh+skyIrr(n)*ao*mix(.6,1.,a.a));
}
`;
