import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';
import { CLIP_GLSL } from './clipmap.js';
import { BlockStore, BLOCK, FETCH } from './blocks.js';
import { FACADE_GLSL } from './facades.js';
import { PLAN_GLSL } from './plan.js';
import { DEPTH_FRAG } from '../render/shadows.js';

// 830 000 real Bay Area building footprints. Walls wear the fronts of facades.js, laid out by
// plan.js; low roofs take their colour from the aerial photo below them and their grain from a
// roof covering. Close to the eye the boxes give way to the models of houses.js.
export const WALLS_GLSL = /* glsl */`
void blank(inout Skin s,int k,vec2 q){ if(k==34){ plain(s,34,q,3.2); s.paint=vec3(1.); s.tint=vec3(.46,.33,.22); } else plain(s,k,q,k==3?4.06:k==16?9.:6.); }
void holes(inout Skin s,int k,int b,vec2 q,vec2 z,uint h,float share){ lay(s,k,q,z,vec2(float(h&7u),float((h>>3)&7u))); vec2 m=floor(s.uv*LAY[k].xy); if(rnd(h+uint(int(m.x)+64)*37u+uint(int(m.y)+64)*911u)<share) blank(s,b,q); }
void shop(inout Skin s,int row,vec2 q,float W,float gh,uint h){ float c=(row&1)==1?4.:3.,n=max(1.,floor(W*c/16.+.5)); s.sc=vec2(n/W/c,.25/gh); s.uv=vec2(float(h&3u)/c,float(row)*.25)+q*s.sc; s.k=13.; s.per=vec2(12.,4.); s.win=floor(s.uv*s.per); }
void street(inout Skin s,int g,vec2 q,float W,uint h){ float n=max(1.,floor(W/7.6+.5)),x=q.x/W*n; s.sc=vec2(n/W*.5,1./12.); s.uv=vec2((float(g&1)+min(fract(x),.999))*.5,(float(g>>1)+min(q.y/3.,.996))*.25); s.k=9.; s.per=vec2(4.,4.); s.win=floor(s.uv*s.per)+vec2(floor(x)*8.,0.); }
// what stands at q (metres along and up) on a wall of W by H metres; face 0 front, 1 back, 2 side
void wallSkin(inout Skin s,int st,int face,uint pl,uint h,vec2 q,float W,float H,float rim){
  int A=int(pl&31u),G=int((pl>>5)&15u),S=int((pl>>14)&3u),wk=S==3?11:S,bk=S==0?3:S==2?34:4; float top=H-rim,x=q.x; if(face==0&&((pl>>22)&1u)==1u&&st<2){ x=W-x; s.flip=-1.; } q.x=x;
  if(face==0&&st<3){ float up=min(float((pl>>25)&15u)*.3,max(top-3.,0.)); if(q.y<up){ blank(s,4,q); return; } q.y-=up; top-=up; }
  if(q.y>top-.32&&st<4){ if(rim>0.){ plain(s,4,q,6.); s.tint=vec3(q.y<top-.08?.60:1.); uint t=(pl>>16)&3u; if(S==3) s.paint=vec3(.52,.49,.43); else if(face==0&&t<3u) s.paint=t==0u?vec3(.80,.79,.76):t==1u?vec3(.72,.68,.58):s.paint*.6; return; } s.tint*=.72; }
  vec2 of=vec2(float(h&15u),float((h>>4)&15u));
  if(st==0){ float g=W<10.5?W:7.6; if(face==0&&q.y<3.&&G<8&&x<g&&W>5.) street(s,G,q,g,h); else if(face==0&&q.y<3.&&W>10.5) holes(s,wk,bk,q-vec2(g,0.),vec2(W-g,3.),h,.12); else { float y=face==0&&W>5.?3.:0.; if(q.y<y||top-y<2.2) blank(s,bk,q); else holes(s,wk,bk,q-vec2(0.,y),vec2(W,top-y),h,face==0?.08:.42); } }
  else if(st==1){ if(face==0){ if(q.y<3.) street(s,G,q,W,h); else if(top-3.<2.2) blank(s,bk,q); else lay(s,A,q-vec2(0.,3.),vec2(W,top-3.),vec2(0.)); } else if(face==1) holes(s,wk,bk,q,vec2(W,top),h,.22); else holes(s,wk,bk,q,vec2(W,top),h,.86); }
  else if(st==2){ if(face==0){ if(q.y<3.2){ if(G<8) street(s,G,q,W,h); else shop(s,G-8,q,W,3.2,h); } else if(top-3.2<2.2) blank(s,bk,q); else lay(s,A,q-vec2(0.,3.2),vec2(W,top-3.2),of); } else if(A>=11) lay(s,A,q,vec2(W,top),of); else holes(s,wk,bk,q,vec2(W,top),h,.30); }
  else if(st==3){ float g=G<12?min(top,4.2):0.; if(G<12&&q.y<g&&(face==0||(h&3u)==0u)) shop(s,G-8,q,W,g,h); else if(A==4||top-g<2.4) blank(s,4,q); else lay(s,A,q-vec2(0.,g),vec2(W,top-g),of); }
  else if(st==4){ if(face==0&&q.y<8.&&top>4.4){ float n=max(1.,floor(W/16.+.5)); s.sc=vec2(n/W,1./8.); s.uv=q*s.sc; s.k=17.; s.per=vec2(8.,1.); s.win=floor(s.uv*s.per); } else blank(s,A,q); }
  else if(st<7){ float g=G<12?min(4.8,top):0.; if(q.y<g) shop(s,G-8,q,W,g,h); else if(q.y>top) { plain(s,4,q,6.); s.paint=st==6?vec3(.30,.31,.32):s.paint; } else lay(s,A,q-vec2(0.,g),vec2(W,top-g),of); }
  else blank(s,(h&1u)==0u?16:4,q);
}
// towers: the photographed fronts, some in lighter stone, some warmer
vec3 towerTone(uint id){ return mix(1.15,2.2,rnd(id*13u+5u))*mix(vec3(.96,1.,1.05),vec3(1.10,1.,.86),rnd(id*17u+3u)); }
// the colour of a low roof: the hue the photo has around the middle of the roof (c, over r metres), because roofs
// lean over their neighbours in the picture; light and dark within bounds, less on a slope, which another sun lit
vec3 roofTone(vec3 w,vec2 dx,vec2 dy,vec2 c,float r,bool slope,out float red){
  vec4 im=clipTex(w.xz,dx,dy); red=0.; if(im.a<.7) return vec3(.34,.33,.31); const vec3 L=vec3(.3,.59,.11); vec3 at=photo(im.rgb),v=at; float q=smoothstep(2.4,1.4,max(length(dx),length(dy))); // where a pixel is as wide as a roof, one look at the photo will do
  if(q>0.) v=mix(at,photo(clipTex(c,vec2(r,0.),vec2(0.,r)).rgb),q); float lv=dot(v,L),lc=dot(at,L); red=(v.r-v.b)/max(v.r,.02); v=mix(v,vec3(.30,.29,.27),smoothstep(.05,.01,lv)); return v*mix(1.,clamp(lc/max(lv,.03),.74,1.28),slope?.25:.6);
}
`;
const FRAG = SURFACE + CLIP_GLSL + FACADE_GLSL + WALLS_GLSL + /* glsl */`
in vec3 vRel; in vec4 vQ; flat in vec4 vP; flat in vec4 vN; flat in uvec2 vK; flat in vec2 vT; flat in vec3 vC; out vec4 o; // vP: style, face, width and height of the wall; vN: normal, rim; vK: plan, number; vC: middle and size of the roof
void main(){
  int st=int(vP.x+.5),face=int(vP.y+.5); float W=vP.z,H=vP.w,rim=vN.w,dist=length(vRel); vec3 V=-vRel/dist,N=normalize(vN.xyz),w=uCam+vRel,col; vec2 dx=dFdx(vRel.xz),dy=dFdy(vRel.xz),gx=dFdx(vQ.xy),gy=dFdy(vQ.xy); float sh=dot(N,uSunDir)>-.05?sunShadow(vRel,N)*cloudShade(vRel):0.; uint pl=vK.x,id=vK.y;
  if(face>=3){
    bool slope=face==4; int cv=int((pl>>16)&7u),k=slope?31+cv:cv==5?36:cv==1?32:31; vec3 alb; float red=0.;
    if(H<34.&&st<5) alb=roofTone(w,dx,dy,vC.z>0.?vC.xy+uCam.xz:w.xz,vC.z>0.?vC.z:9.,slope,red); else { float n=texture(tNoise,w.xz*.021).r,m=texture(tNoise,w.xz*.17).g; alb=mix(vec3(.24,.24,.235),vec3(.52,.51,.48),rnd(id))*(.75+.35*n+.2*m); }
    if(slope&&red>.45) k=35; float ao=1.; if(!slope&&vQ.z>.01&&dist<2500.){ float e=min(min(vQ.x,vQ.y),min(vQ.z,vQ.w)),f=max(length(dx),length(dy)); alb=mix(alb,vec3(.62,.61,.58),(1.-smoothstep(.22-f*.5,.22+f*.5,e))*.6*clamp(.44/max(f,.44),0.,1.)); ao=mix(.62,1.,smoothstep(.2,1.3,e)); }
    col=roofLit(N,slope?normalize(vec3(N.z,0.,-N.x)):vec3(vT.x,0.,vT.y),alb,k,vQ.xy,gx,gy,sh,ao);
  } else {
    Skin s; s.flip=1.; s.tint=vec3(1.); s.paint=PAINT[(pl>>9)&31u]; wallSkin(s,st,face,pl,mix32(id+uint(face)*977u),vQ.xy,W,H,rim); if(st==4&&s.k==16.) s.paint*=1.35; if(st>4&&st<7&&s.k>=20.) s.tint*=towerTone(id);
    col=wallLit(vRel,N,V,s,gx*s.sc,gy*s.sc,vQ.y,sh,id,st==6?1.35:1.);
  }
  o=vec4(aerial(col,vRel),1.);
}`;
const COMMON = SURFACE + FETCH + PLAN_GLSL + /* glsl */`
uniform mat4 viewMatrix,projectionMatrix; uniform vec4 uLim; uniform sampler2D tNear; out vec3 vRel; out vec4 vQ; flat out vec4 vP; flat out vec4 vN; flat out uvec2 vK; flat out vec2 vT; flat out vec3 vC;
float fade(vec2 c,float far){ float d=length(c),L=far>.5?uLim.y:uLim.x; return 1.-smoothstep(L*.86,L*.99,d); }
#ifdef SHADOW
#define OUT(r) gl_Position=projectionMatrix*viewMatrix*vec4(r,1.);
#else
#define OUT(r) gl_Position=projectionMatrix*viewMatrix*vec4(bend(r),1.);
#endif
#define KILL { gl_Position=vec4(2.,2.,2.,1.); vRel=vec3(0.); vQ=vec4(0.); vP=vec4(0.); vN=vec4(0.,1.,0.,0.); vK=uvec2(0u); vT=vec2(1.,0.); vC=vec3(0.); return; }
`;
const V_BOX = COMMON + /* glsl */`
in vec4 aC; // x corner, z corner, level (0 base, 1 eave, 2 ridge), face (0 +z, 1 -z, 2 -x, 3 +x, 4/5 end gables, 6/7 slopes)
void main(){
  int k=gl_VertexID/30; if(k>=int(aInst.w)) KILL
  uvec4 d=prim(k); vec2 p=vec2(float(d.x&65535u),float(d.x>>16))/32.; float w=float(d.y&255u)*.25,dp=float((d.y>>8)&255u)*.25,h=float((d.y>>16)&255u)*.25;
  float base=float(d.z&65535u)*.1-20.,yaw=float((d.z>>16)&1023u)*(2.*PI/1024.); int roof=int((d.z>>26)&3u),st=int((d.z>>28)&7u); vec2 c=aInst.xy+p-uCam.xz; float f=fade(c,(h>=14.||w*dp>600.)?1.:0.); if(f<=0.) KILL
  if(uLim.z>0.&&dot(c,c)<uLim.w&&texelFetch(tNear,ivec2(floor((aInst.xy+p)/128.))&63,0).r>.5) KILL
  bool sw=w>dp; float a=min(w,dp)*.5,b=max(w,dp)*.5,rise=roof==0?0.:a*(.32+.05*float((d.w>>19)&7u)),hw=(h-rise*.6)*f,rim=roof==0?RIM[st]*f:0.; rise*=f; float inset=roof==2?max(b-a,0.):b;
  int fc=int(aC.w+.5); vec3 l=vec3(aC.x*a,aC.z<.5?0.:(aC.z<1.5?hw+(fc<4?rim:0.):hw+rise),aC.y*b); if(aC.z>1.5) l=vec3(0.,hw+rise,aC.y*inset);
  vec3 n=fc==0?vec3(0.,0.,1.):fc==1?vec3(0.,0.,-1.):fc==2?vec3(-1.,0.,0.):fc==3?vec3(1.,0.,0.):fc==4?(roof==2?normalize(vec3(0.,b-inset,rise)):vec3(0.,0.,1.)):fc==5?(roof==2?normalize(vec3(0.,b-inset,-rise)):vec3(0.,0.,-1.)):normalize(vec3(fc==6?-rise:rise,a,0.));
  vec2 lq=sw?vec2(l.z,-l.x):l.xz; vec3 ln=sw?vec3(n.z,n.y,-n.x):n; float s=sin(yaw),co=cos(yaw); vec2 q=vec2(co*lq.x+s*lq.y,-s*lq.x+co*lq.y); vN=vec4(co*ln.x+s*ln.z,ln.y,-s*ln.x+co*ln.z,rim); vT=sw?vec2(s,co):vec2(co,-s);
  vRel=vec3(c.x+q.x,base+l.y-uCam.y,c.y+q.y); bool isRoof=fc>=6||(roof==2&&fc>=4); float face=isRoof?(roof==0?3.:4.):(ln.z>.5?0.:ln.z<-.5?1.:2.);
  float W=abs(ln.z)>.5?w:dp, uu=abs(ln.z)>.5?lq.x*sign(ln.z):-lq.y*sign(ln.x); vQ=vec4(uu+W*.5,l.y,0.,0.);
  if(isRoof){ if(roof==0) vQ=vec4(a+l.x,b+l.z,a-l.x,b-l.z); else if(fc>=6) vQ=vec4(l.z,(a-abs(l.x))*sqrt(1.+rise*rise/(a*a)),0.,0.); else vQ=vec4(l.x,(b-abs(l.z))*sqrt(1.+rise*rise/max((b-inset)*(b-inset),.01)),0.,0.); }
  vP=vec4(float(st),face,W,roof==0||isRoof?h+rim:hw); vK=uvec2(d.w,mix32(d.x^d.w)&65535u); vC=vec3(c,clamp(a*.8,1.5,9.)); OUT(vRel)
}`;
const V_WALL = COMMON + /* glsl */`
in vec4 aC;
void main(){
  int k=gl_VertexID/4; if(k>=int(aInst.w)) KILL
  uvec4 d=prim(k); vec2 a=vec2(float(d.x&65535u),float(d.x>>16))/16.-512.,b=vec2(float(d.y&65535u),float(d.y>>16))/16.-512.; float base=float(d.z&65535u)*.1-20.,h=float(d.z>>16)*.1; int st=int((d.w>>24)&7u);
  float f=fade(aInst.xy+a-uCam.xz,h>13.?1.:0.); if(f<=0.) KILL
  vec2 e=b-a; float L=length(e),rim=RIM[st]; vec2 p=aC.x>.5?a:b; float y=aC.y*(h+rim)*f; vN=vec4(vec3(e.y,0.,-e.x)/max(L,.01),rim); vT=vec2(1.,0.); vRel=vec3(aInst.x+p.x-uCam.x,base+y-uCam.y,aInst.y+p.y-uCam.z);
  uint id=mix32(d.z+(d.w>>27)*977u),g=(d.w>>18)&31u; float face=((d.w>>23)&1u)==1u?1.:L<4.5?2.:st>2?0.:rnd(id+g*71u)<.42?0.:1.; vQ=vec4(aC.x*L,y,0.,0.); vP=vec4(float(st),face,L,h+rim); vK=uvec2(d.w&0x3ffffu,(id+(st>4?0u:g))&65535u); vC=vec3(0.); OUT(vRel)
}`;
const V_ROOF = COMMON + /* glsl */`
void main(){
  int k=gl_VertexID/3,c=gl_VertexID%3; if(k>=int(aInst.w)) KILL
  uvec4 d=prim(k); uint q=c==0?d.x:c==1?d.y:d.z; vec2 p=vec2(float(q&65535u),float(q>>16))/16.-512.; float top=float(d.w&65535u)*.1-20.; int st=int((d.w>>16)&7u); uint sd=(d.w>>19)&31u; float H=float((d.w>>24)&255u)*2.;
  float f=fade(aInst.xy+vec2(float(d.x&65535u),float(d.x>>16))/16.-512.-uCam.xz,H>13.?1.:0.); // one value per triangle
  if(f<=0.) KILL
  vRel=vec3(aInst.x+p.x-uCam.x,top-H*(1.-f)-uCam.y,aInst.y+p.y-uCam.z); vN=vec4(0.,1.,0.,0.); vT=vec2(1.,0.); vQ=vec4(p,0.,9.); vP=vec4(float(st),3.,20.,H); vK=uvec2((sd%3u==0u?1u:0u)<<16,sd*7u+uint(H)); vC=vec3(0.); OUT(vRel)
}`;

function boxGeo() {
  const v = [], ix = []; const face = (f, pts) => { const s = v.length / 4; for (const p of pts) v.push(p[0], p[1], p[2], f); for (let i = 1; i < pts.length - 1; i++) ix.push(s, s + i, s + i + 1); };
  face(0, [[-1, 1, 0], [1, 1, 0], [1, 1, 1], [-1, 1, 1]]); face(1, [[1, -1, 0], [-1, -1, 0], [-1, -1, 1], [1, -1, 1]]);
  face(2, [[-1, -1, 0], [-1, 1, 0], [-1, 1, 1], [-1, -1, 1]]); face(3, [[1, 1, 0], [1, -1, 0], [1, -1, 1], [1, 1, 1]]);
  face(4, [[-1, 1, 1], [1, 1, 1], [0, 1, 2]]); face(5, [[1, -1, 1], [-1, -1, 1], [0, -1, 2]]);
  face(6, [[-1, -1, 1], [-1, 1, 1], [0, 1, 2], [0, -1, 2]]); face(7, [[1, 1, 1], [1, -1, 1], [0, -1, 2], [0, 1, 2]]);
  return repeat(v, ix, 30);
}
function repeat(v, ix, nv) {
  const n = BLOCK, a = new Float32Array(v.length * n), id = new Uint16Array(ix.length * n); for (let i = 0; i < n; i++) { a.set(v, i * v.length); for (let j = 0; j < ix.length; j++) id[i * ix.length + j] = ix[j] + i * nv; }
  const g = new THREE.BufferGeometry(); g.setAttribute('aC', new THREE.BufferAttribute(a, 4)); g.setIndex(new THREE.BufferAttribute(id, 1)); return g;
}

export class City {
  constructor(renderer, q) {
    this.q = q; const S = q.cityRows; this.kinds = {};
    const geos = { box: boxGeo(), wall: repeat([1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0].map((x, i) => x), [0, 1, 2, 0, 2, 3], 4), roof: null };
    // wall corners seen from outside, left to right: p1, p0
    geos.wall = repeat([0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0], [0, 1, 2, 0, 2, 3], 4);
    const rg = new THREE.BufferGeometry(); rg.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(BLOCK * 3), 1)); rg.setIndex(new THREE.BufferAttribute(Uint16Array.from({ length: BLOCK * 3 }, (_, i) => i), 1)); geos.roof = rg;
    this.lim = { value: new THREE.Vector4(q.nearCity, q.farCity, 0, 0) }; this.near = new Uint8Array(4096); const nt = this.nearTex = new THREE.DataTexture(this.near, 64, 64, THREE.RedFormat); nt.unpackAlignment = 1; nt.needsUpdate = true; this.group = new THREE.Group(); this.group.matrixAutoUpdate = false;
    for (const [k, vs, rows] of [['box', V_BOX, S[0]], ['wall', V_WALL, S[1]], ['roof', V_ROOF, S[2]]]) {
      const st = new BlockStore(renderer, rows, 4, 10), u = env({ tData: st.uniform, uLim: this.lim, tNear: { value: nt }, tClip: U.tClip, uClip: U.uClip, tFacA: U.tFacA, tFacB: U.tFacB });
      const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: vs, fragmentShader: FRAG }), smat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, defines: { SHADOW: 1 }, vertexShader: vs, fragmentShader: DEPTH_FRAG, side: THREE.DoubleSide });
      const mesh = st.view(geos[k], mat, rows * 16); mesh.renderOrder = 2; mesh.name = 'city-' + k; this.group.add(mesh); this.kinds[k] = { st, geo: geos[k], mat, smat, mesh, cap: rows * 16 };
    }
    this.files = new Map(); this.tall = [];
  }
  shadowView() { const g = new THREE.Group(); g.parts = {}; for (const k in this.kinds) { const q = this.kinds[k], m = q.st.view(q.geo, q.smat, q.cap); g.add(m); g.parts[k] = m; } return g; }
  add(key, d) {
    for (const k in this.kinds) if (!this.kinds[k].st.add(key, d[k], true)) { for (const j in this.kinds) this.kinds[j].st.remove(key); return false; }
    this.files.set(key, d.tall); return true;
  }
  remove(key) { for (const k in this.kinds) this.kinds[k].st.remove(key); this.files.delete(key); }
  select(frustum, cam) {
    this.lim.value.z = 1; const n2 = this.lim.value.x ** 2, f2 = this.lim.value.y ** 2, rule = (d2, far, n) => d2 < (far ? f2 : n2) ? n : 0; let s = 0;
    for (const k in this.kinds) s += this.kinds[k].st.select(this.kinds[k].mesh, frustum, cam, rule); return s;
  }
  selectShadow(g, frustum, cam, cascade) {
    this.lim.value.z = cascade === 3 ? 0 : 1; // the models stand only in the near shadow pictures
    const nr = Math.min(this.lim.value.x, cascade === 3 ? this.q.nearShadow : 1e9) ** 2, f2 = this.lim.value.y ** 2, rule = (d2, far, n) => d2 < (far ? f2 : nr) ? n : 0;
    for (const k in this.kinds) this.kinds[k].st.select(g.parts[k], frustum, cam, rule, 0);
  }
  // height of the building top at a point, or -1; used for collisions
  topAt(x, z, y) {
    let best = -1; const inB = (b, p) => x >= b[p] && x <= b[p + 3] && z >= b[p + 2] && z <= b[p + 5] && y < b[p + 4] + 0.5 && y > b[p + 1] - 2;
    for (const f of this.kinds.box.st.files.values()) for (let i = 0; i < f.count; i++) { if (!inB(f.blocks, i * 10 + 4)) continue; const cx = f.blocks[i * 10], cz = f.blocks[i * 10 + 1], n = f.blocks[i * 10 + 2];
      for (let j = 0; j < n; j++) { const o = (i * BLOCK + j) * 4, d0 = f.data[o], d1 = f.data[o + 1], d2 = f.data[o + 2], dx = x - cx - (d0 & 65535) / 32, dz = z - cz - (d0 >>> 16) / 32, w = (d1 & 255) / 8, d = (d1 >> 8 & 255) / 8; if (dx * dx + dz * dz > w * w + d * d) continue; const a = (d2 >>> 16 & 1023) * Math.PI / 512, s = Math.sin(a), c = Math.cos(a); if (Math.abs(c * dx - s * dz) <= w && Math.abs(s * dx + c * dz) <= d) best = Math.max(best, (d2 & 65535) / 10 - 20 + (d1 >>> 16 & 255) / 4); } }
    for (const f of this.kinds.roof.st.files.values()) for (let i = 0; i < f.count; i++) { if (x < f.blocks[i * 10 + 4] || x > f.blocks[i * 10 + 7] || z < f.blocks[i * 10 + 6] || z > f.blocks[i * 10 + 9] || y > f.blocks[i * 10 + 8] + 0.5) continue; const cx = f.blocks[i * 10], cz = f.blocks[i * 10 + 1], n = f.blocks[i * 10 + 2];
      for (let j = 0; j < n; j++) { const o = (i * BLOCK + j) * 4, P = q => [(q & 65535) / 16 - 512 + cx, (q >>> 16) / 16 - 512 + cz], a = P(f.data[o]), b = P(f.data[o + 1]), c = P(f.data[o + 2]); const s1 = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]), s2 = (c[0] - b[0]) * (z - b[1]) - (c[1] - b[1]) * (x - b[0]), s3 = (a[0] - c[0]) * (z - c[1]) - (a[1] - c[1]) * (x - c[0]); if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) best = Math.max(best, (f.data[o + 3] & 65535) / 10 - 20); } }
    return best;
  }
}
