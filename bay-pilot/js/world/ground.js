import * as THREE from '../../vendor/three.min.js';
import { U } from '../render/uniforms.js';
import { fsMaterial, runPass } from '../render/pass.js';
import { load } from '../core/net.js';

// What the ground is made of close up. The aerial photo gives the colour of every
// place; these squares give what the photo is too coarse to show: scrub, grass,
// stones, rock faces, sand, asphalt. Four numbers per pixel: light and dark,
// height, and the tilt of the surface.
const N = 512, KINDS = 9, ROWS = 5;   // two kinds side by side in each row of the file

export async function loadGround(renderer, url, aniso = 4) {
  const bmp = await createImageBitmap(await (await load(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const src = new THREE.Texture(bmp); src.format = THREE.RedFormat; src.internalFormat = 'R8'; src.flipY = false; src.generateMipmaps = false; src.minFilter = src.magFilter = THREE.NearestFilter; src.unpackAlignment = 1; src.needsUpdate = true;
  const t = new THREE.WebGLArrayRenderTarget(N, N, KINDS, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso });
  const m = fsMaterial(/* glsl */`uniform sampler2D t; uniform ivec2 at; out vec4 o; void main(){ ivec2 p=ivec2(gl_FragCoord.xy)+at; o=vec4(texelFetch(t,p,0).r,texelFetch(t,p+ivec2(${N},0),0).r,texelFetch(t,p+ivec2(${2 * N},0),0).r,texelFetch(t,p+ivec2(${3 * N},0),0).r); }`, { t: { value: src }, at: { value: new THREE.Vector2() } });
  for (let k = 0; k < KINDS; k++) { t.texture.generateMipmaps = k === KINDS - 1; m.uniforms.at.value.set((k & 1) * 4 * N, (k >> 1) * N); runPass(renderer, m, t, k); }
  renderer.setRenderTarget(null); m.dispose(); src.dispose(); bmp.close(); U.tGnd.value = t.texture; U.uGnd.value = 1; return t;
}

export const GND_GLSL = /* glsl */`
uniform sampler2DArray tGnd; uniform float uGnd;
#define G_SCRUB 0.
#define G_GRASS 1.
#define G_SOIL 2.
#define G_ROCKY 3.
#define G_CLIFF 4.
#define G_SAND 5.
#define G_ASPHALT 6.
#define G_CONCRETE 7.
#define G_LITTER 8.
vec4 gnd(float k,vec2 p,vec2 dx,vec2 dy){ vec4 c=textureGrad(tGnd,vec3(p,k),dx,dy); return vec4(c.r*c.r*4.,c.g,c.ba*2.-1.); }
float lineCov(float d,float h,float w){ w=max(w,1e-3); return clamp((h+w*.5-abs(d))/w,0.,min(1.,2.*h/w)); } // how much of a pixel w wide a line 2h wide covers, d from its middle
`;

export const GROUND_GLSL = GND_GLSL + /* glsl */`
uniform vec4 uSlab; uniform vec2 uSlabD; // the airfield nearby: middle, reach, size of its concrete slabs and which way they lie
// The look of the ground around w: c is the colour the photo gives, n the slope of the land.
// town: how many lamps stand around; m: paved, mown, sand, wild from the map.
// Returns the colour with the fine structure in it and tilts n by the small shapes.
vec3 ground(vec3 c,vec2 w,float y,vec2 dx,vec2 dy,inout vec3 n,float town,vec4 m){
  float fp=sqrt(length(dx)*length(dy)+1e-6),k=smoothstep(1.7,.30,fp)*uGnd; if(uGnd<=0.) return c;
  float mx=max(c.r,max(c.g,c.b)),bare=smoothstep(.36,.22,1.-min(c.r,min(c.g,c.b))/max(mx,1e-3)),green=smoothstep(.02,.15,(c.g-max(c.r,c.b))/max(mx,1e-3)),paved=smoothstep(.30,.70,m.r),mown=smoothstep(.35,.75,m.g)*(1.-paved),sandy=smoothstep(.3,.7,m.b)*(1.-green),sc=max(1.-town*.8,m.a)*(1.-paved)*(1.-mown*.95)*(1.-sandy*.9);
  c=mix(c,dot(c,vec3(.3,.59,.11))*vec3(1.03,1.,.95),max(paved*.85,town*.24)*(1.-green*(1.-paved))); // yards of concrete, not of sand
  { float l=dot(c,vec3(.3,.59,.11)); c*=min(1.,(.30+(l-.30)*mix(.30,.75,sandy))/max(l,.30)); } // a white roof that is gone, a tent: no ground is as pale as that
  // slopes further away: the same scrub, laid out larger, so a hillside keeps its grain
  if(fp>.35&&fp<9.){ float l=dot(c,vec3(.3,.59,.11)),v=smoothstep(.16,.36,1.-min(c.r,min(c.g,c.b))/max(mx,1e-3))*(1.-smoothstep(.12,.25,(c.g-max(c.r,c.b))/max(mx,1e-3)))*sc*smoothstep(.35,1.,fp)*smoothstep(9.,4.,fp); if(v>.01){ mat2 R=mat2(.94,.34,-.34,.94); vec2 q=R*w/67.; vec4 s=gnd(G_SCRUB,q,R*dx/67.,R*dy/67.); float cv=smoothstep(.30,.06,l),h=smoothstep(1.05-cv,.93-cv*.9,s.g); c*=mix(1.,mix(.66,1.22,h)*mix(1.,s.r,.6),v*.75); n=normalize(n+vec3(s.b,0.,s.a)*v*.35); } }
  c=mix(c,max(dot(c,vec3(.3,.59,.11)),.045)*vec3(1.13,1.,.85),smoothstep(.88,.70,n.y)*.72*(1.-green)); // on a cliff the photo, seen from above, is a smear: keep its light, not its colour
  // aprons and taxiways are poured in slabs: each a little lighter or darker, with sealed joints between them
  if(uSlab.z>0.&&paved>0.&&fp<4.){ vec2 q=w-uSlab.xy,E=vec2(-uSlabD.y,uSlabD.x); float on=smoothstep(uSlab.z,uSlab.z-150.,length(q))*paved*smoothstep(4.,1.8,fp)*bare; if(on>0.){
    float S=uSlab.w,l=dot(c,vec3(.3,.59,.11)),pale=smoothstep(.07,.20,l); vec2 ax=abs(vec2(dot(dx,uSlabD),dot(dx,E)))+abs(vec2(dot(dy,uSlabD),dot(dy,E))); q=vec2(dot(q,uSlabD),dot(q,E))/S; vec2 i=floor(q),e=(.5-abs(fract(q)-.5))*S; vec4 f=texture(tNoise,w*.0137);
    float jo=max(lineCov(e.x,.04,ax.x),lineCov(e.y,.04,ax.y)),tone=(hash12(i+7.)-.5)*.17*smoothstep(S*1.5,S*.35,max(ax.x,ax.y)); tone-=.26*step(.965,hash12(i+31.))*smoothstep(S,S*.3,max(ax.x,ax.y));
    c*=mix(1.,(1.+tone*mix(.5,1.,pale))*(1.-.5*jo*mix(.6,1.,pale))*(1.-.16*smoothstep(.56,.76,f.r)),on); } }
  if(k<=0.) return c;
  mx=max(c.r,max(c.g,c.b)); float mn=min(c.r,min(c.g,c.b)),L=dot(c,vec3(.3,.59,.11)),sat=1.-mn/max(mx,1e-3),steep=smoothstep(.90,.72,n.y);
  float blue=smoothstep(0.,.06,c.b-max(c.r,c.g)),wild=max(max(smoothstep(.18,.40,sat)*(1.-blue),mown)*(1.-max(paved,town*.6*(1.-m.a))*(1.-green*.7)),steep*.9),red=smoothstep(.06,.24,(c.r-c.g)/max(mx,1e-3));
  vec4 mid=texture(tNoise,mat2(.8,.6,-.6,.8)*w*.043);
  vec2 t=vec2(0.); float r=1.; vec3 tint=vec3(1.);
  // built ground: asphalt where dark, concrete where light
  if(wild<1.){ float cc=smoothstep(.14,.30,L); vec4 q=cc<1.?gnd(G_ASPHALT,w/9.,dx/9.,dy/9.):vec4(0.); if(cc>0.){ mat2 R=mat2(.8,.6,-.6,.8); vec4 e=gnd(G_CONCRETE,w/7.,dx/7.,dy/7.),f=gnd(G_ASPHALT,R*w/11.3+.2,R*dx/11.3,R*dy/11.3); e.r=pow(e.r,2.4)*mix(1.,f.r,.7)*(.93+.14*e.g); e.ba+=f.ba*R*.6; q=mix(q,e,cc); } r=mix(1.,q.r,.8); t=q.ba*.4; }
  if(wild>0.){
    // open ground between the plants: grass, or soil where the photo is reddish or pale; bright green is a lawn
    float lawn=max(smoothstep(.12,.25,(c.g-max(c.r,c.b))/max(mx,1e-3)),mown)*(1.-steep),so=clamp(red+smoothstep(.30,.50,L)*.6-.2+(mid.g-.5)*.8,0.,1.)*(1.-lawn); vec4 g=so<.9?gnd(G_GRASS,w/5.3,dx/5.3,dy/5.3):vec4(1.,.5,0.,0.),s=so>.1?gnd(G_SOIL,w/7.7,dx/7.7,dy/7.7):vec4(1.,.5,0.,0.); if(so>.3){ float bg=texture(tNoise,w*.0061).g; vec4 ro=gnd(G_ROCKY,w/10.3,dx/10.3,dy/10.3); ro.r=mix(1.,ro.r,1.25); s=mix(s,ro,smoothstep(.36,.62,bg+(L-.25)*.8)*smoothstep(.3,.5,so)); } vec4 o=mix(g,s,smoothstep(-.15,.15,so-.5+(s.g-g.g)*.35)); o.r=mix(1.,o.r,1.15); vec2 ot=o.ba*.9; vec3 oc=mix(vec3(.96,1.05,.90),vec3(1.04,.98,.92)*mix(1.,.76,smoothstep(.24,.48,L)),so);
    // plants cover as much of the ground as the photo is dark
    float cv=smoothstep(.24,.045,L)*sc*(1.-steep*.4)*(1.-lawn*.95); cv=clamp(cv+(mid.r-.5)*.35*smoothstep(0.,.25,cv),0.,1.);
    float bush=0.,k2=1.; vec4 p=vec4(1.,0.,0.,0.);
    if(cv>.02){ mat2 R=mat2(.843,.538,-.538,.843); vec2 w2=R*w/18.7+.37; vec4 a=gnd(G_SCRUB,w/14.,dx/14.,dy/14.),b=gnd(G_SCRUB,w2,R*dx/18.7,R*dy/18.7); b.ba=b.ba*R; float e=clamp((a.g-b.g)*6.+.5,0.,1.); p=mix(b,a,e); float h=max(a.g,b.g),th=mix(1.02,-.10,cv); bush=smoothstep(th-.07,th+.07,h); k2=1./max(1.-.52*bush*.0-.50*cv,.35); }
    vec3 op=oc*o.r,bu=vec3(.90,1.06,.84)*mix(.62,p.r*1.05,step(.001,p.g))*.62; vec3 q=mix(op,bu,bush)*k2; vec2 qt=mix(ot,p.ba*1.25,bush);
    r=mix(r,1.,wild); t=mix(t,qt,wild); tint=mix(vec3(1.),q,wild);
  }
  if(sandy>0.){ vec4 s=gnd(G_SAND,w/6.,dx/6.,dy/6.); r=mix(r,s.r,sandy); t=mix(t,s.ba,sandy); tint=mix(tint,vec3(1.),sandy); }
  // bare rock on the steep faces, laid over them from the side
  if(steep>0.){
    vec2 a=n.xz*n.xz+1e-4; a/=a.x+a.y; float rk=smoothstep(.25,.75,steep+(mid.b-.5)*.9+(texture(tNoise,w*.0061).r-.5)*.8); vec2 q=a.x>a.y?vec2(w.y,-y):vec2(w.x,-y),qx=a.x>a.y?vec2(dx.y,-dFdx(y)):vec2(dx.x,-dFdx(y)),qy=a.x>a.y?vec2(dy.y,-dFdy(y)):vec2(dy.x,-dFdy(y)); vec4 s=gnd(G_CLIFF,q/17.,qx/17.,qy/17.); 
    tint=mix(tint,vec3(1.)*mix(.55,1.18,s.g)*s.r,rk); r=mix(r,1.,rk); t=mix(t,s.ba*1.1,rk);
  }
  n=normalize(vec3(n.x/n.y+t.x*k,1.,n.z/n.y+t.y*k)); return c*mix(vec3(1.),tint*r,k);
}
`;
