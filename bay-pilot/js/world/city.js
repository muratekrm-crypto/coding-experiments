import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';
import { CLIP_GLSL } from './clipmap.js';
import { BlockStore, BLOCK, FETCH } from './blocks.js';
import { DEPTH_FRAG } from '../render/shadows.js';

// 830 000 real Bay Area building footprints. Walls are drawn by a procedural
// facade shader (row houses, apartments, offices, glass towers ...), low roofs
// take their colour from the aerial photo below them.
const FACADE = /* glsl */`
// share of [x-w/2, x+w/2] covered by unit-period pulses of width d starting at o
float pulse(float x,float o,float d,float w){ x-=o; w=max(w,1e-4); float a=x-w*.5,b=x+w*.5; return clamp((floor(b)*d+min(fract(b),d)-floor(a)*d-min(fract(a),d))/w,0.,1.); }
float span(float x,float a,float b,float w){ w=max(w,1e-4); return clamp((min(x+w*.5,b)-max(x-w*.5,a))/w,0.,1.); }
const vec3 HOUSE[12]=vec3[12](vec3(.80,.74,.62),vec3(.84,.83,.79),vec3(.72,.66,.55),vec3(.55,.62,.66),vec3(.78,.66,.48),vec3(.62,.65,.56),vec3(.76,.60,.53),vec3(.87,.85,.80),vec3(.47,.50,.53),vec3(.83,.76,.56),vec3(.66,.72,.74),vec3(.58,.45,.38));
const vec3 BLOCKC[8]=vec3[8](vec3(.72,.67,.58),vec3(.80,.78,.73),vec3(.58,.55,.50),vec3(.52,.33,.26),vec3(.66,.60,.50),vec3(.45,.45,.45),vec3(.77,.72,.66),vec3(.61,.51,.42));
const vec3 GLASS[6]=vec3[6](vec3(.10,.16,.20),vec3(.09,.14,.15),vec3(.14,.17,.19),vec3(.08,.11,.17),vec3(.17,.15,.12),vec3(.12,.18,.19));
struct Wall{ vec3 alb; float glass; float lit; float rough; vec3 tint; };
Wall facade(int st,float sd,vec2 q,float W,float H,int face,vec2 fw,vec3 idn){
  Wall o; o.glass=0.; o.lit=0.; o.rough=.9; o.tint=vec3(.05,.06,.07); float u=q.x,v=q.y,h1=hash11(sd*91.7+idn.x),h2=hash11(sd*37.3+idn.y+2.),h3=hash11(h1*77.+h2*13.);
  float px=3.2,py=3.1,dx=.4,dy=.45,ox=.3,oy=.32,mask=1.,prob=.32; vec3 trim=vec3(.86,.85,.82);
  if(st<=1){
    vec3 c=HOUSE[int(h1*11.99)]; c=mix(c,vec3(dot(c,vec3(.33))),h2*.35); o.alb=c*(.86+.2*h3); float n=max(1.,floor(H/3.05+.35)); py=H/n;
    if(st==1&&face==0){ // row house: garage and door below, bay window above, cornice on top
      float g=span(v,0.,2.35,fw.y)*span(u,W*.10,W*.10+2.7,fw.x), e=span(v,.2,2.5,fw.y)*span(u,W*.74,W*.74+1.1,fw.x); if(H<4.2) g=0.;
      o.alb=mix(o.alb,mix(vec3(.72),c*.55,step(.5,h2)),g*(1.-.25*pulse(v/.55,0.,.12,fw.y/.55))); o.alb=mix(o.alb,vec3(.16,.10,.07),e);
      float bay=span(u,W*.08,W*.62,fw.x); px=W*.18; float wb=pulse((u-W*.08)/px,.12,.76,fw.x/px)*bay, ws=span(u,W*.73,W*.90,fw.x); float up=step(H/n*.98,v)+step(H,4.2); float row=pulse(v/py,.28,.56,fw.y/py);
      float w=max(wb,ws)*row*min(up,1.); float fr=max(bay*pulse(v/py,.20,.72,fw.y/py),span(u,W*.71,W*.92,fw.x)*pulse(v/py,.23,.66,fw.y/py))*min(up,1.);
      o.alb=mix(o.alb,trim,fr*.75); o.glass=w; float bs=span(u,W*.62,W*.65,fw.x)*min(up,1.); o.alb*=1.-.35*bs;
      float co=span(v,H-.55,H+.1,fw.y); o.alb=mix(o.alb,trim*.95,co*.8); o.alb*=1.-.4*span(v,H-.75,H-.55,fw.y); o.lit=step(hash12(vec2(floor(v/py)+sd*7.,h1*31.+step(W*.68,u))),.34); return o;
    }
    px=face==0?2.9:4.1; dx=face==0?.46:.24; dy=.42; ox=.27; mask=(st==1&&face==2)?.25:1.; float w=pulse(u/px,ox,dx,fw.x/px)*pulse(v/py,.33,dy,fw.y/py)*mask; float fr=pulse(u/px,ox-.03,dx+.06,fw.x/px)*pulse(v/py,.29,dy+.08,fw.y/py)*mask;
    o.alb=mix(o.alb,trim,fr*.6); o.glass=w; prob=.3;
  } else if(st==2){
    vec3 c=BLOCKC[int(h1*7.99)]; o.alb=c*(.85+.25*h2); float n=max(1.,floor(H/3.05+.3)); py=H/n; px=mix(2.6,4.2,h3); dx=mix(.38,.66,h2); dy=mix(.44,.58,h1); oy=.28;
    float w=pulse(u/px,.5-dx*.5,dx,fw.x/px)*pulse(v/py,oy,dy,fw.y/py); o.alb*=1.-.22*pulse(v/py,.0,.09,fw.y/py)*step(.4,h3); o.alb=mix(o.alb,trim,span(v,H-.6,H+.1,fw.y)*step(.5,h2)*.6);
    if(v<py) { float s=pulse(u/5.2,.08,.8,fw.x/5.2)*span(v,.5,2.7,fw.y)*step(h1,.55); w=max(w*step(.55,h1),s); } o.glass=w; prob=.36;
  } else if(st==3){
    vec3 c=mix(BLOCKC[int(h1*7.99)],vec3(.74,.72,.68),.45); o.alb=c*(.85+.25*h2); py=4.; float n=max(1.,floor(H/4.)); py=H/n; px=mix(3.,6.,h3);
    float s=pulse(u/5.6,.06,.86,fw.x/5.6)*span(v,.4,3.,fw.y)*step(.3,h2); float w=pulse(u/px,.2,.6,fw.x/px)*pulse(v/py,.34,.42,fw.y/py)*step(py,v+.01); o.glass=max(s,w); o.alb=mix(o.alb,vec3(.42,.12,.10)*step(.6,h1)+vec3(.2,.3,.4)*step(h1,.6),span(v,3.2,3.9,fw.y)*step(.6,h3)); prob=.4;
  } else if(st==4){
    vec3 c=mix(vec3(.68,.68,.66),vec3(.55,.58,.60),h1); if(h2>.72) c=vec3(.62,.56,.46); o.alb=c*(.8+.3*h3); o.alb*=1.-.13*pulse(u/1.1,0.,.45,fw.x/1.1); float d=pulse(u/9.,.2,.42,fw.x/9.)*span(v,0.,4.2,fw.y)*step(.35,h2)*step(5.,H); o.alb=mix(o.alb,vec3(.40,.41,.42),d*.7); o.glass=pulse(u/4.,.2,.6,fw.x/4.)*span(v,H-1.8,H-.9,fw.y)*step(.6,h3); o.rough=.7; prob=.2;
  } else if(st==5){
    vec3 c=h1<.2?vec3(.78,.76,.72):h1<.42?vec3(.60,.55,.47):h1<.6?vec3(.46,.44,.42):h1<.8?vec3(.69,.65,.58):vec3(.40,.29,.23); o.alb=c*(.88+.2*h2); float n=max(1.,floor(H/3.85)); py=H/n; prob=.42; float w;
    if(h3<.38){ px=mix(1.6,3.1,h2); w=pulse(u/px,.22,.56,fw.x/px)*pulse(v/py,.28,.52,fw.y/py); }
    else if(h3<.66){ px=1.55; w=pulse(v/py,.30,.50,fw.y/py)*(1.-.10*pulse(u/px,0.,.1,fw.x/px)); }
    else { px=mix(1.5,2.4,h2); w=pulse(u/px,.24,.52,fw.x/px)*pulse(v/py,.06,.86,fw.y/py); }
    if(v<py*1.6) w=max(w*.3,pulse(u/6.,.1,.8,fw.x/6.)*span(v,.4,py*1.4,fw.y)); w*=1.-span(v,H-3.2,H+1.,fw.y); o.glass=w; o.tint=GLASS[int(h2*5.99)]*.8;
  } else {
    float n=max(1.,floor(H/3.95)); py=H/n; px=1.55; o.tint=GLASS[int(h1*5.99)]*(.7+.6*h2); vec3 m=mix(vec3(.58,.60,.61),vec3(.22,.23,.24),step(.45,h3)); o.alb=m; float mu=pulse(u/px,.0,.055,fw.x/px),fl=pulse(v/py,.0,.05,fw.y/py), sp=pulse(v/py,.05,.22,fw.y/py)*step(.3,h2);
    float fin=step(.72,h1)*pulse(u/6.2,.0,.07,fw.x/6.2); o.glass=(1.-mu*.8)*(1.-fl*.8)*(1.-fin); o.tint=mix(o.tint,o.tint*1.5+.03,sp); float cr=span(v,H-4.5,H+1.,fw.y); o.glass*=1.-cr*.55; prob=.40; o.rough=.25;
  }
  // which rooms are lit: whole office floors tend to switch together
  vec2 id=vec2(floor(u/px),floor(v/py)); float fl=hash12(vec2(id.y,sd*53.+h1*19.)), r=hash12(id+vec2(h1*117.,h2*231.)), p=st>=5?mix(prob*.35,min(prob*1.9,1.),step(.62,fl)):prob; float near=smoothstep(1.1,.35,max(fw.x/px,fw.y/py)); o.lit=mix(p,step(r,p),near); return o;
}
`;
const FRAG = SURFACE + CLIP_GLSL + FACADE + /* glsl */`
in vec3 vRel; in vec4 vQ; flat in vec4 vP; flat in vec3 vN; flat in vec3 vI; out vec4 o;
void main(){
  int st=int(vP.x), face=int(vI.z+.5); float W=vP.z,H=vP.w,dist=length(vRel); vec3 V=-vRel/dist,N=normalize(vN),w=uCam+vRel; vec2 dx=dFdx(vRel.xz),dy=dFdy(vRel.xz); vec2 fw=max(abs(dFdx(vQ.xy)),abs(dFdy(vQ.xy))); vec3 col; float sh=dot(N,uSunDir)>-.05?sunShadow(vRel,N)*cloudShade(vRel):0.;
  if(face>=3){
    vec3 alb; float lift=1.; if(H<34.&&st!=5&&st!=6){ vec4 im=clipTex(w.xz,dx,dy); alb=im.rgb; float l=dot(alb,vec3(.3,.59,.11)); alb=mix(vec3(l),alb,1.14)*vec3(.87,.88,.91)*mix(.6,.84,smoothstep(.04,.6,l)); alb=mix(alb,vec3(.30,.29,.27),smoothstep(.02,.004,l)); if(im.a<.7) alb=vec3(.34,.33,.31); }
    else { float n=texture(tNoise,w.xz*.021).r,m=texture(tNoise,w.xz*.17).g; float k=hash11(vP.y*51.+vI.x); alb=mix(vec3(.24,.24,.235),vec3(.50,.49,.46),k)*(.75+.35*n+.2*m); }
    if(face==4){ float r=texture(tNoise,w.xz*.35).g; alb*=.9+.2*r; }
    else if(dist<2500.){ float e=min(min(vQ.x,vQ.y),min(vQ.z,vQ.w)); float f=max(length(dx),length(dy)); alb=mix(alb,vec3(.62,.61,.58),span(e,0.,.35,f)*.45*step(.01,vQ.z)); alb*=1.-.28*span(e,.35,1.1,f)*step(.01,vQ.z); }
    col=alb*(uSunCol/PI*max(dot(N,uSunDir),0.)*sh+skyIrr(N));
  } else {
    Wall f=facade(st,vP.y,vQ.xy,W,H,face,fw,vI); float ndl=max(dot(N,uSunDir),0.); float v=vQ.y; float ao=mix(st>=5?.55:.62,1.,smoothstep(-1.,st>=5?46.:11.,v)); vec3 sky=skyIrr(N)*ao;
    vec3 dif=uSunCol/PI*ndl*sh+sky; float dirt=texture(tNoise,vec2(vQ.x*.03+vP.y*9.,v*.011)).r; vec3 wall=f.alb*(.76+.24*dirt)*dif;
    if(f.glass>.001){
      vec3 id=vec3(floor(vQ.x/1.55),floor(v/3.9),vP.y*32.); vec2 j=(hash22(id.xy+id.z)-.5)*(st==6?.022:.05); vec3 T=normalize(vec3(-N.z,0.,N.x)); vec3 n2=normalize(N+T*j.x+vec3(0.,j.y,0.)); vec3 R=reflect(-V,n2); float nv=max(dot(n2,V),0.), F=(st==6?.085:.045)+.92*pow(1.-nv,5.);
      float city=smoothstep(.10,-.05,R.y+.12*(texture(tNoise,vec2(atan(R.z,R.x)*.7,vP.y)).r-.5)-max(0.,30.-v)*.004); vec3 env=mix(skyLum(vec3(R.x,max(R.y,.01),R.z)),skyIrr(vec3(R.x,.2,R.z))*vec3(.30,.30,.29),city);
      float s=max(dot(R,uSunDir),0.); vec3 sun=uSunCol*(pow(s,900.)*60.+pow(s,90.)*1.6)*sh; float bl=step(hash12(id.xy*1.7+id.z),.35)*smoothstep(900.,200.,dist)*(st>=5?.5:1.); vec3 inn=mix(f.tint,vec3(.42,.40,.36),bl*.45)*dif*.8; vec3 g=inn*(1.-F)+(env+sun)*F*(st==6?1.35:1.);
      if(uNight>0.){ vec3 lc=mix(vec3(1.,.72,.42),vec3(.86,.93,1.),step(.62,hash11(id.z*3.1+floor(v/3.9)*(st>=5?.77:.1)))*(st>=2?1.:.25)); g+=lc*f.lit*uNight*(st>=5?.20:.26)*(.55+.9*hash12(id.xy+3.)); }
      wall=mix(wall,g,f.glass);
    }
    col=wall; if(uNight>0.) col+=f.alb*vec3(1.,.66,.36)*uNight*.035*exp(-max(v,0.)/7.);
  }
  o=vec4(aerial(col,vRel),1.);
}`;
const COMMON = SURFACE + FETCH + /* glsl */`
uniform mat4 viewMatrix,projectionMatrix; uniform vec4 uLim; out vec3 vRel; out vec4 vQ; flat out vec4 vP; flat out vec3 vN; flat out vec3 vI;
float fade(vec2 c,float far){ float d=length(c),L=far>.5?uLim.y:uLim.x; return 1.-smoothstep(L*.86,L*.99,d); }
#ifdef SHADOW
#define OUT(r) gl_Position=projectionMatrix*viewMatrix*vec4(r,1.);
#else
#define OUT(r) gl_Position=projectionMatrix*viewMatrix*vec4(bend(r),1.);
#endif
#define KILL { gl_Position=vec4(2.,2.,2.,1.); vRel=vec3(0.); vQ=vec4(0.); vP=vec4(0.); vN=vec3(0.,1.,0.); vI=vec3(0.); return; }
`;
const V_BOX = COMMON + /* glsl */`
in vec4 aC; // x corner, z corner, level (0 base, 1 eave, 2 ridge), face (0 +z, 1 -z, 2 -x, 3 +x, 4/5 end gables, 6/7 slopes)
void main(){
  int k=gl_VertexID/30; if(k>=int(aInst.w)) KILL
  uvec4 d=prim(k); vec2 p=vec2(float(d.x&65535u),float(d.x>>16))/32.; float w=float(d.y&255u)*.25,dp=float((d.y>>8)&255u)*.25,h=float((d.y>>16)&255u)*.25,sd=float(d.y>>24)/32.+.01;
  float base=float(d.z&65535u)*.1-20.,yaw=float((d.z>>16)&1023u)*(2.*PI/1024.); int roof=int((d.z>>26)&3u),st=int((d.z>>28)&7u); vec2 c=aInst.xy+p-uCam.xz; float f=fade(c,(h>=14.||w*dp>600.)?1.:0.); if(f<=0.) KILL
  bool sw=w>dp; float a=min(w,dp)*.5,b=max(w,dp)*.5,rise=roof==0?0.:a*mix(.5,.72,fract(sd*7.))*(roof==2?.85:1.); float hw=(h-rise*.6)*f; rise*=f; float inset=roof==2?max(b-a,0.):b;
  int fc=int(aC.w+.5); vec3 l=vec3(aC.x*a,aC.z<.5?0.:(aC.z<1.5?hw:hw+rise),aC.y*b); if(aC.z>1.5) l=vec3(0.,hw+rise,aC.y*inset);
  vec3 n=fc==0?vec3(0.,0.,1.):fc==1?vec3(0.,0.,-1.):fc==2?vec3(-1.,0.,0.):fc==3?vec3(1.,0.,0.):fc==4?(roof==2?normalize(vec3(0.,b-inset,rise)):vec3(0.,0.,1.)):fc==5?(roof==2?normalize(vec3(0.,b-inset,-rise)):vec3(0.,0.,-1.)):normalize(vec3(fc==6?-rise:rise,a,0.));
  vec2 lq=sw?vec2(l.z,-l.x):l.xz; vec3 ln=sw?vec3(n.z,n.y,-n.x):n; float s=sin(yaw),co=cos(yaw); vec2 q=vec2(co*lq.x+s*lq.y,-s*lq.x+co*lq.y); vN=vec3(co*ln.x+s*ln.z,ln.y,-s*ln.x+co*ln.z);
  vRel=vec3(c.x+q.x,base+l.y-uCam.y,c.y+q.y); bool isRoof=fc>=6||(roof==2&&fc>=4); float face=isRoof?(roof==0?3.:4.):(ln.z>.5?0.:ln.z<-.5?1.:2.);
  float W=abs(ln.z)>.5?w:dp, uu=abs(ln.z)>.5?lq.x*sign(ln.z):-lq.y*sign(ln.x); vQ=isRoof?vec4(a+l.x,b+l.z,a-l.x,b-l.z):vec4(uu+W*.5,l.y,0.,0.); vP=vec4(float(st),sd,W,hw); vI=vec3(floor(p*.5),face); OUT(vRel)
}`;
const V_WALL = COMMON + /* glsl */`
in vec4 aC;
void main(){
  int k=gl_VertexID/4; if(k>=int(aInst.w)) KILL
  uvec4 d=prim(k); vec2 a=vec2(float(d.x&65535u),float(d.x>>16))/16.-512.,b=vec2(float(d.y&65535u),float(d.y>>16))/16.-512.; float base=float(d.z&65535u)*.1-20.,h=float(d.z>>16)*.1,run=float(d.w&65535u)*.25; int st=int((d.w>>16)&7u); float sd=float((d.w>>19)&31u)/32.+.01;
  float f=fade(aInst.xy+a-uCam.xz,h>13.?1.:0.); if(f<=0.) KILL
  vec2 e=b-a; float L=length(e); vec2 p=aC.x>.5?a:b; float y=aC.y*h*f; vN=vec3(e.y,0.,-e.x)/max(L,.01); vRel=vec3(aInst.x+p.x-uCam.x,base+y-uCam.y,aInst.y+p.y-uCam.z);
  vQ=vec4(run+(aC.x>.5?L:0.),y,0.,0.); vP=vec4(float(st),sd,max(L,3.),h); vI=vec3(sd*32.,h,fract(run*.137)<.4?0.:1.); OUT(vRel)
}`;
const V_ROOF = COMMON + /* glsl */`
void main(){
  int k=gl_VertexID/3,c=gl_VertexID%3; if(k>=int(aInst.w)) KILL
  uvec4 d=prim(k); uint q=c==0?d.x:c==1?d.y:d.z; vec2 p=vec2(float(q&65535u),float(q>>16))/16.-512.; float top=float(d.w&65535u)*.1-20.; int st=int((d.w>>16)&7u); float sd=float((d.w>>19)&31u)/32.+.01,H=float((d.w>>24)&255u)*2.;
  float f=fade(aInst.xy+vec2(float(d.x&65535u),float(d.x>>16))/16.-512.-uCam.xz,H>13.?1.:0.); // one value per triangle
  if(f<=0.) KILL
  vRel=vec3(aInst.x+p.x-uCam.x,top-H*(1.-f)-uCam.y,aInst.y+p.y-uCam.z); vN=vec3(0.,1.,0.); vQ=vec4(9.); vQ.z=0.; vP=vec4(float(st),sd,20.,H); vI=vec3(sd*32.,H,3.); OUT(vRel)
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
    this.lim = { value: new THREE.Vector4(q.nearCity, q.farCity, 0, 0) }; this.group = new THREE.Group(); this.group.matrixAutoUpdate = false;
    for (const [k, vs, rows] of [['box', V_BOX, S[0]], ['wall', V_WALL, S[1]], ['roof', V_ROOF, S[2]]]) {
      const st = new BlockStore(renderer, rows, 4, 10), u = env({ tData: st.uniform, uLim: this.lim, tClip: U.tClip, uClip: U.uClip });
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
    const n2 = this.lim.value.x ** 2, f2 = this.lim.value.y ** 2, rule = (d2, far, n) => d2 < (far ? f2 : n2) ? n : 0; let s = 0;
    for (const k in this.kinds) s += this.kinds[k].st.select(this.kinds[k].mesh, frustum, cam, rule); return s;
  }
  selectShadow(g, frustum, cam, cascade) {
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
