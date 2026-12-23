import * as THREE from '../../vendor/three.min.js';
import { SURFACE } from '../render/glsl.js';
import { resetGL } from '../render/pass.js';
import { CLIP_GLSL, REL_GLSL } from './clipmap.js';
import { TREE_FRAG } from './trees.js';
import { treeAtlas, ELEV } from './treeatlas.js';
import { abs } from '../core/worker.js';

// Bushes, low clumps and boulders of the open hills. Where the ground shader paints a patch of scrub,
// a real bush stands in the first few hundred metres: the graphics card looks up photo, map and
// height itself, so nothing has to be stored or loaded for them.
const mid = (a, b) => ((ELEV[a] + ELEV[b]) / 2).toFixed(3), STEP = 2.7;
const VERT = height => SURFACE + CLIP_GLSL + REL_GLSL + height + /* glsl */`
in vec2 aC; uniform mat4 viewMatrix,projectionMatrix; uniform float uFar,uN; uniform vec4 uAir[6]; uniform sampler2D tGlow,tLand; uniform sampler2DArray tGnd; uniform highp usampler2D tRoad; uniform vec4 uRoad; out vec3 vRel,vX,vY,vZ; out vec2 vUv; out vec4 vTint; out float vG;
void main(){
  gl_Position=vec4(2.,2.,2.,1.); float id=float(gl_InstanceID); vec2 g=vec2(mod(id,uN),floor(id/uN))-floor(uN*.5)+floor(uCam.xz/${STEP}); vec2 rn=hash22(g+.5); vec2 w=(g+.05+.9*rn)*${STEP}; if(distance(w,uCam.xz)>uFar) return; bool air=false; for(int i=0;i<6;i++) if(w.x>uAir[i].x&&w.y>uAir[i].y&&w.x<uAir[i].z&&w.y<uAir[i].w) air=true; // an airfield is kept clear: only tufts in the grass
  vec3 b=vec3(w.x,H(w),w.y)-uCam; vec4 pr=projectionMatrix*viewMatrix*vec4(bend(b),1.); if(abs(pr.x)>pr.w+5.*projectionMatrix[0][0]||abs(pr.y)>pr.w+5.*projectionMatrix[1][1]) return;
  vec4 ph=clipTex(w,vec2(1.2,0.),vec2(0.,1.2)); if(ph.a<.9) return; vec3 im=photo(ph.rgb); float L=dot(im,vec3(.3,.59,.11)),mx=max(im.r,max(im.g,im.b)); vec2 lq=(w+24576.)/57344.; vec4 m=max(abs(lq.x-.5),abs(lq.y-.5))<.5?textureLod(tLand,lq,0.):vec4(0.); float town=smoothstep(.03,.20,textureLod(tGlow,lq,0.).r);
  float green=smoothstep(.02,.15,(im.g-max(im.r,im.b))/max(mx,1e-3)),paved=smoothstep(.30,.70,m.r),mown=smoothstep(.35,.75,m.g)*(1.-paved),sandy=smoothstep(.3,.7,m.b)*(1.-green),sc=max(1.-town*.8,m.a)*(1.-paved)*(1.-mown*.95)*(1.-sandy*.9),lawn=smoothstep(.12,.25,(im.g-max(im.r,im.b))/max(mx,1e-3)); if(air?mown<.8||L>.30:sc<.3) return;
  float rnd=fract(rn.x*17.3+rn.y*5.1),r2=fract(rn.x*7.7+rn.y*31.7),d=length(b),far=smoothstep(uFar,uFar*.7,d),cv=smoothstep(.24,.045,L)*sc*(1.-lawn*.95),wd,col,k; vec2 q=abs(w-uCam.xz); if(max(q.x,q.y)<uRoad.x){ uvec4 a=texelFetch(tRoad,ivec2(floor(w))&1023,0); if(a.x>0u&&33.-float(a.x)*.001<1.6) return; }
  mat2 R=mat2(.843,.538,-.538,.843); float h=max(textureLod(tGnd,vec3(w/14.,0.),4.).g,textureLod(tGnd,vec3(R*w/18.7+.37,0.),4.).g),th=mix(1.02,-.10,cv); vec2 sl=vec2(H(w+vec2(1.5,0.))-H(w-vec2(1.5,0.)),H(w+vec2(0.,1.5))-H(w-vec2(0.,1.5)))/3.; float st=length(sl);
  if(air){ col=6.+step(.5,r2); wd=mix(.35,.95,r2*r2); far=smoothstep(uFar*.6,uFar*.35,d); k=.92; }
  else if(rnd<.004+.05*smoothstep(.45,1.,st)&&lawn<.4){ col=4.+step(.5,r2); wd=mix(.7,2.6,r2*r2); k=1.05; }                                 // a boulder
  else if(cv>.10&&h>th){ col=floor(r2*3.999); wd=mix(1.7,4.3,rnd*rnd)*mix(.75,1.12,cv); k=mix(.92,.74,cv)/max(1.-.5*cv,.35); }   // a bush
  else if(rnd>.52){ col=6.+step(.5,r2); wd=mix(.5,1.25,r2*r2); far=smoothstep(uFar*.6,uFar*.35,d); k=.80; } else return;               // low growth between them
  wd*=far; if(wd<.15) return;
#ifdef SHADOW
  if(col>5.5) return; vec3 v=uSunDir;
#else
  vec3 v=normalize(-b);
#endif
  if(abs(v.y)>.995) v=normalize(v+vec3(.1,0.,.05)); vec3 r=normalize(vec3(v.z,0.,-v.x)),u=cross(v,r); float e=asin(clamp(v.y,-1.,1.)); int row=e<${mid(0, 1)}?0:e<${mid(1, 2)}?1:e<${mid(2, 3)}?2:3; float fl=fract(rnd*15.5)>.5?-1.:1.;
  vec2 c=aC*2.-1.; vec3 p=b+vec3(0.,wd*.21,0.)+(r*c.x+u*c.y*(col<4.?.86+.3*fract(rnd*7.3):1.))*.56*wd; p.y+=clamp(dot(p.xz-b.xz,sl),-.35*wd,.35*wd)*.8; if(col!=4.&&col!=5.) p+=r*length(uWind)*.0016*wd*aC.y*sin(uTime*(1.7+rnd)+rnd*40.);
  vG=col==4.||col==5.?1.:(p.y-b.y-dot(p.xz-b.xz,sl))/wd; vRel=p; vX=r*fl; vY=u; vZ=v; vUv=vec2((col+(aC.x*fl+(fl<0.?1.:0.))*.992+.004)/8.,(float(3-row)+aC.y*.992+.004)/4.);
#ifdef SHADOW
  vTint=vec4(0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
#else
  vec3 tn=col<4.?vec3(.93,1.04,.86):col<6.?mix(vec3(1.),vec3(L)/max(im,vec3(.02)),.55):vec3(1.); vTint=vec4(max(im,vec3(.018))*tn*k*2.*(.84+.32*fract(rnd*11.7)),(col==4.||col==5.?-1.:1.)*wd*.4); gl_Position=projectionMatrix*viewMatrix*vec4(bend(p),1.);
#endif
}`;

export class Scrub {
  constructor(engine, airports) {
    const air = Object.values(airports).map(a => { const x = a.rwy.flatMap(r => [r[2], r[4]]), z = a.rwy.flatMap(r => [r[3], r[5]]); return new THREE.Vector4(Math.min(...x) - 220, Math.min(...z) - 220, Math.max(...x) + 220, Math.max(...z) + 220); }).slice(0, 6); while (air.length < 6) air.push(new THREE.Vector4());
    this.e = engine; const q = engine.q, T = engine.terrain, r = engine.renderer, half = engine.touch || q.clip < 1536, a2c = q.samples > 0, N = this.n = Math.ceil(this.range * 2 / STEP), A = { value: null }, B = { value: null };
    const uni = { ...T.u, uAir: { value: air }, tTreeA: A, tTreeB: B, uTexS: { value: half ? new THREE.Vector2(1024, 512) : new THREE.Vector2(2048, 1024) }, uFar: this.far = { value: this.range }, uN: this.un = { value: N } };
    treeAtlas(r, abs('data/fac/'), half, engine.touch ? 2 : 4, 'bush', 2048).then(([a, b]) => { A.value = a; B.value = b; this.on = true; resetGL(r); }, e => { this.off = true; console.warn('scrub', e); });
    const M = sh => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: uni, vertexShader: VERT(T.heightGLSL), fragmentShader: TREE_FRAG, defines: { BUSH: 1, ...(sh ? { SHADOW: 1 } : a2c ? { A2C: 1 } : {}) }, side: THREE.DoubleSide, alphaToCoverage: !sh && a2c });
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2)); g.setIndex([0, 1, 3, 0, 3, 2]); g.instanceCount = N * N; g.boundingSphere = new THREE.Sphere();
    const add = (scene, m, ro) => { const s = new THREE.Mesh(g, m); s.frustumCulled = false; s.visible = false; s.renderOrder = ro; scene.add(s); return s; };
    this.mesh = add(engine.scene, M(false), 4); this.mesh.name = 'scrub'; this.sh = engine.touch ? null : add(engine.shadows.c[1].scene, M(true), 0);
  }
  get range() { return this.e.q.scrubR || 0; }
  get pendingCount() { return this.on || this.off ? 0 : 1; }
  update(dt, cam, e) {
    const R = this.range, N = Math.ceil(R * 2 / STEP); if (N !== this.n) { this.n = N; this.far.value = R; this.un.value = N; this.g.instanceCount = N * N; }
    this.mesh.visible = !!this.on && R > 0 && cam.y - Math.max(0, e.terrain.height(cam.x, cam.z)) < R;
  }
  shadow(c) { if (c.i === 1 && this.sh) this.sh.visible = this.mesh.visible; }
}
