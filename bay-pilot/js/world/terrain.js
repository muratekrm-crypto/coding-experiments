import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';
import { fsMaterial, runPass, rt } from '../render/pass.js';
import { DEPTH_FRAG } from '../render/shadows.js';
import { CLIP_GLSL, REL_GLSL } from './clipmap.js';
import { GROUND_GLSL } from './ground.js';
import { STREET_GLSL } from './streets.js';
import { WATER_GLSL } from './water.js';

// Terrain is a CDLOD quadtree drawn as instanced 32x32 patches whose vertices
// read real USGS heights in the shader and morph smoothly between levels. Level 0
// has a vertex every 8 m, like the height grid; near hills go on to 4 and 2 m,
// where the fine relief from laser surveys takes over.
const PATCH = 32, BASE = 8, NODE0 = PATCH * 2 * BASE, ROOT = 262144, LEVELS = 10, FINER = 2;

export class Terrain {
  constructor(grids) { this.g = grids; this.r0 = 1100; this.buildMinMax(); }

  // ---- CPU queries -------------------------------------------------------
  static at(g, x, z) {
    const fx = (x - g.x0) / g.s, fz = (z - g.z0) / g.s, ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix < 0 || iz < 0 || ix >= g.w - 1 || iz >= g.h - 1) return NaN;
    const i = iz * g.w + ix, d = g.data, u = fx - ix, v = fz - iz;
    return ((d[i] * (1 - u) + d[i + 1] * u) * (1 - v) + (d[i + g.w] * (1 - u) + d[i + g.w + 1] * u) * v - 100) * g.q;
  }
  height(x, z) {
    let h = Terrain.at(this.g.hi, x, z); if (h === h) return h;
    h = Terrain.at(this.g.core, x, z); if (h === h) return h;
    h = Terrain.at(this.g.far, x, z); return h === h ? h : 0;
  }
  normal(x, z, out, e = 6) {
    const a = this.height(x - e, z), b = this.height(x + e, z), c = this.height(x, z - e), d = this.height(x, z + e);
    return out.set(a - b, 2 * e, c - d).normalize();
  }
  buildMinMax() {
    const f = this.g.far, n0 = ROOT / NODE0; this.mm = []; let n = n0, mn = new Float32Array(n * n), mx = new Float32Array(n * n); const st = NODE0 / f.s;
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      let a = 1e9, b = -1e9; for (let j = 0; j <= st; j++) for (let i = 0; i <= st; i++) { const v = f.data[(z * st + j) * f.w + x * st + i]; if (v < a) a = v; if (v > b) b = v; }
      a = (a - 100) * f.q; b = (b - 100) * f.q; mn[z * n + x] = Math.max(-5, a - 40 - (b - a) * 0.3); mx[z * n + x] = b < 1 ? 8 : b + 40 + (b - a) * 0.4;
    }
    this.mm.push([n, mn, mx]);
    while (n > 1) { const m = n >> 1, a = new Float32Array(m * m), b = new Float32Array(m * m); for (let z = 0; z < m; z++) for (let x = 0; x < m; x++) { const i = z * 2 * n + x * 2; a[z * m + x] = Math.min(mn[i], mn[i + 1], mn[i + n], mn[i + n + 1]); b[z * m + x] = Math.max(mx[i], mx[i + 1], mx[i + n], mx[i + n + 1]); } n = m; mn = a; mx = b; this.mm.push([n, mn, mx]); }
  }

  // ---- GPU ---------------------------------------------------------------
  init(renderer, { useHi = true, r0 = 1100, normalAniso = 8 } = {}) {
    this.r0 = r0; this.useHi = useHi;
    const tex = g => { const t = new THREE.DataTexture(g.data, g.w, g.h, THREE.RedIntegerFormat, THREE.UnsignedShortType); t.internalFormat = 'R16UI'; t.minFilter = t.magFilter = THREE.NearestFilter; t.unpackAlignment = 2; t.needsUpdate = true; return t; };
    const nrm = (g, t) => {
      const target = rt(g.w, g.h, { type: THREE.UnsignedByteType, format: THREE.RGFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: normalAniso });
      const m = fsMaterial(/* glsl */`uniform usampler2D t; uniform vec4 k; in vec2 vUv; out vec4 o;
        float H(ivec2 p){ return float(texelFetch(t,clamp(p,ivec2(0),ivec2(k.xy)-1),0).r)*k.z; }
        void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec3 n=normalize(vec3(H(p-ivec2(1,0))-H(p+ivec2(1,0)),2.*k.w,H(p-ivec2(0,1))-H(p+ivec2(0,1)))); o=vec4(n.xz*.5+.5,0.,1.); }`,
        { t: { value: t }, k: { value: new THREE.Vector4(g.w, g.h, g.q, g.s) } });
      runPass(renderer, m, target); m.dispose(); return target.texture;
    };
    const u = this.u = env({ tClip: U.tClip, uClip: U.uClip, tWaves: U.tWaves, uWave: U.uWave, uR0: { value: r0 }, tGlow: U.tGlow, tLand: U.tLand, tRel: U.tRel, uRel: U.uRel, tGnd: U.tGnd, uGnd: U.uGnd, uSlab: U.uSlab, uSlabD: U.uSlabD, tRoad: U.tRoad, uRoad: U.uRoad, uParked: U.uParked, uUseHi: { value: useHi ? 1 : 0 }, uLL: { value: [new THREE.Vector4(), new THREE.Vector4()] } });
    for (const k of useHi ? ['hi', 'core', 'far'] : ['core', 'far']) { const g = this.g[k], t = tex(g); u['h_' + k] = { value: t }; u['n_' + k] = { value: nrm(g, t) }; u['g_' + k] = { value: new THREE.Vector4(g.x0, g.z0, g.s, g.q) }; }
    renderer.setRenderTarget(null);
    const grid = `
      uniform highp usampler2D h_core,h_far; uniform vec4 g_core,g_far; ${useHi ? 'uniform highp usampler2D h_hi; uniform vec4 g_hi;' : ''}
      float bil(highp usampler2D t,vec4 g,vec2 w){ ivec2 z=textureSize(t,0); vec2 f=clamp((w-g.xy)/g.z,vec2(0.),vec2(z-1)-.001); ivec2 i=ivec2(f); vec2 u=f-vec2(i);
        float a=float(texelFetch(t,i,0).r),b=float(texelFetch(t,i+ivec2(1,0),0).r),c=float(texelFetch(t,i+ivec2(0,1),0).r),d=float(texelFetch(t,i+ivec2(1,1),0).r);
        return (mix(mix(a,b,u.x),mix(c,d,u.x),u.y)-100.)*g.w; }`;
    const inside = `
      float ins(ivec2 z,vec4 g,vec2 w,float m){ vec2 a=(w-g.xy),b=vec2(z-1)*g.z-a; float e=min(min(a.x,a.y),min(b.x,b.y)); return clamp(e/m,0.,1.); }`;
    const H = `
        float H(vec2 w){ float c=ins(textureSize(h_core,0),g_core,w,1500.); float h; if(c<1.){ h=bil(h_far,g_far,w); if(c>0.) h=mix(h,bil(h_core,g_core,w),c); } else {
          ${useHi ? 'float k=ins(textureSize(h_hi,0),g_hi,w,160.); if(k>0.){ h=bil(h_hi,g_hi,w); if(k<1.) h=mix(bil(h_core,g_core,w),h,k); } else' : ''} h=bil(h_core,g_core,w); } return h+relief(w); }`; this.heightGLSL = grid + inside + H;   // height of the ground at w, for everything that grows on it
    const mat = this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: u,
      vertexShader: SURFACE + REL_GLSL + grid + inside + /* glsl */`
        in vec2 position; in vec4 aInst; uniform mat4 viewMatrix,projectionMatrix; uniform float uR0; out vec3 vRel;
${H}
        void main(){
          float sp=aInst.z,R=uR0*exp2(aInst.w); vec2 w=aInst.xy+position*sp; float d=distance(vec3(w.x,H(w),w.y),uCam);
          w-=fract(position*.5)*2.*sp*clamp((d/R-.62)/.34,0.,1.);
          vRel=vec3(w.x,H(w),w.y)-uCam; gl_Position=projectionMatrix*viewMatrix*vec4(
#ifdef SHADOW
          vRel
#else
          bend(vRel)
#endif
          ,1.);
        }`,
      fragmentShader: SURFACE + CLIP_GLSL + REL_GLSL + GROUND_GLSL + STREET_GLSL + WATER_GLSL + inside + /* glsl */`
        uniform sampler2D n_core,n_far,tGlow,tLand; uniform vec4 g_core,g_far,uLL[2]; ${useHi ? 'uniform sampler2D n_hi; uniform vec4 g_hi;' : ''}
        in vec3 vRel; out vec4 o;
        vec2 nn(sampler2D t,vec4 g,vec2 w){ return texture(t,((w-g.xy)/g.z+.5)/vec2(textureSize(t,0))).xy*2.-1.; }
        void main(){
          vec2 w=uCam.xz+vRel.xz; float dist=length(vRel); vec3 V=-vRel/dist; vec2 dx=dFdx(vRel.xz),dy=dFdy(vRel.xz);
          vec2 a=nn(n_core,g_core,w); float c=ins(textureSize(n_core,0),g_core,w,1500.); if(c<1.) a=mix(nn(n_far,g_far,w),a,c);
          ${useHi ? 'float k=ins(textureSize(n_hi,0),g_hi,w,160.); if(k>0.) a=mix(a,nn(n_hi,g_hi,w),k);' : ''}
          vec3 N=normalize(vec3(a.x,sqrt(max(1.-dot(a,a),.02)),a.y)); N=normalize(vec3(N.xz/N.y+relSlope(w,max(length(dx),length(dy))*.8),1.)).xzy; float fpx=max(length(dx),length(dy)); vec2 wj=w; if(fpx<.45&&dist<900.){ wj+=(texture(tNoise,w*.31).xy-.5)*2.1*smoothstep(.45,.12,fpx); } vec4 im=clipTex(wj,dx,dy); if(im.a<.999&&fpx<.45){ vec4 q=clipTex(w,dx,dy); im=q.a>.98?vec4(im.rgb,q.a):q; }
          float land=smoothstep(.70,.92,im.a); land=max(land,smoothstep(.992,.975,N.y)); vec3 col=vec3(0.);
          float sh=1.; if(land>0.||dist<9000.) sh=sunShadow(vRel,N); sh*=cloudShade(vRel);
          if(land<.999){ float shore=(1.-im.a/.63)*60.; col=shadeWater(vRel,w,V,dist,shore,im.rgb,sh,dx,dy); }
          if(land>.001){
            vec3 alb=photo(im.rgb); float lum=dot(im.rgb,vec3(.3,.59,.11));
            float grn=clamp((im.g-max(im.r,im.b))*14.+.25,0.,1.); vec3 nd=N; float town=smoothstep(.03,.20,texture(tGlow,(w+24576.)/57344.).r); vec2 lq=(w+24576.)/57344.; vec4 made=max(abs(lq.x-.5),abs(lq.y-.5))<.5?texture(tLand,lq):vec4(0.); float open=max(town,smoothstep(.45,.8,made.r));
            Road rd; float rf; bool full=false,on=dist<8000.&&streetAt(w,fpx,rd,rf,full);
            if(!full&&open>0.&&dist<2600.){ // yards and lots: lift the shadows that other houses threw in the photo
              vec3 av=photo(clipTex(w,vec2(18.,0.),vec2(0.,18.)).rgb); float la=dot(av,vec3(.3,.59,.11)),l=max(dot(alb,vec3(.3,.59,.11))/max(la,.02),.06),k=l<.85?mix(l,.85,.82*open)/l:l>1.2?mix(l,1.2,.6*made.r)/l:1.; alb=mix(alb,av*l,.55*open*clamp(1.-l/.85,0.,1.))*min(k,4.); }
            float wetRoad=0.; if(!full){ alb=ground(alb,w,uCam.y+vRel.y,dx,dy,nd,town,made); float l=dot(alb,vec3(.3,.59,.11)); alb*=1.-.34*smoothstep(.16,.42,l)*smoothstep(.45,.8,made.r); } if(on) alb=street(rd,rf,alb,w,dx,dy,nd,N,wetRoad,town,made);
            float ndl=max(dot(nd,uSunDir),0.); vec3 lit=alb*(uSunCol/PI*(ndl*sh+max(uSunDir.y,0.)*.055*open*vec3(1.,.95,.88))+skyIrr(nd)*mix(1.,.86,grn));
            if(uNight>0.){ vec2 q=(w+24576.)/57344.; float g=texture(tGlow,q).r; float road=smoothstep(.32,.05,abs(lum-.17)/.35)*(1.-grn*.7); lit+=alb*vec3(1.,.70,.40)*g*uNight*mix(.05,.16,road); }
            if(uWet>0.){ float f=(pow(1.-max(V.y,0.),5.)*.45+.03)*smoothstep(.985,.999,N.y)*exp(-dist/1800.); lit=mix(lit*mix(1.,.75,uWet),skyMir(reflect(-V,normalize(mix(N,vec3(0.,1.,0.),.9)))),f*uWet); }
            if(uLL[0].w>0.){ vec3 L=uLL[0].xyz-(uCam+vRel); float q=length(L); L/=q; float cone=smoothstep(.93,.985,dot(-L,uLL[1].xyz)); lit+=alb*vec3(1.,.93,.8)*uLL[0].w*cone*max(dot(nd,L),0.)/(q*q); }
            col=mix(col,lit,land);
          }
          o=vec4(aerial(col,vRel),1.);
        }`,
    });
    this.shadowMat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, defines: { SHADOW: 1 }, vertexShader: mat.vertexShader, fragmentShader: DEPTH_FRAG, side: THREE.DoubleSide });
    const n = PATCH + 1, pos = new Float32Array(n * n * 2), idx = []; let p = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { pos[p++] = i; pos[p++] = j; }
    for (let j = 0; j < PATCH; j++) for (let i = 0; i < PATCH; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
    this.idx = new THREE.BufferAttribute(new Uint16Array(idx), 1); this.pos = new THREE.BufferAttribute(pos, 2);
    this.box = new THREE.Box3(); this.mesh = this.view(mat, 3000); this.mesh.name = 'terrain'; this.mesh.renderOrder = 5;
    return this.mesh;
  }
  // one mesh per camera, each with its own list of visible patches
  view(mat, max) {
    const geo = new THREE.InstancedBufferGeometry(); geo.setIndex(this.idx); geo.setAttribute('position', this.pos);
    const inst = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aInst', inst); geo.boundingSphere = new THREE.Sphere();
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.inst = inst; m.max = max; return m;
  }
  shadowView() { return this.view(this.shadowMat, 1200); }
  // frustum is relative to the camera at cam
  select(mesh, fr, cam, curve = 1 / 12742000) {
    const out = mesh.inst.array, half = ROOT / 2, r0 = this.r0, box = this.box, mm = this.mm, cx = cam.x, cy = cam.y, cz = cam.z, max = mesh.max; let n = 0;
    const d2box = (x, z, s, a, b) => { const dx = Math.max(x - cx, 0, cx - x - s), dz = Math.max(z - cz, 0, cz - z - s), dy = Math.max(a - cy, 0, cy - b); return dx * dx + dz * dz + dy * dy; };
    const bendY = (x, z, s) => { const dx = Math.max(Math.abs(x - cx), Math.abs(x + s - cx)), dz = Math.max(Math.abs(z - cz), Math.abs(z + s - cz)); return (dx * dx + dz * dz) * curve; };
    const vis = (x, z, s, a, b) => { box.min.set(x - cx, a - bendY(x, z, s) - cy, z - cz); box.max.set(x + s - cx, b - cy, z + s - cz); return fr.intersectsBox(box); };
    const patch = (x, z, s, l) => { if (n < max) { const i = n++ * 4; out[i] = x; out[i + 1] = z; out[i + 2] = s / PATCH; out[i + 3] = l; } };
    const rec = (l, ix, iz) => {
      const k0 = l < 0 ? -l : 0, [nn, mn, mx] = mm[l + k0], s = NODE0 * 2 ** l, x = ix * s - half, z = iz * s - half, i0 = (iz >> k0) * nn + (ix >> k0), a = mn[i0], b = mx[i0], d = d2box(x, z, s, a, b), R = r0 * 2 ** l;
      if (d > R * R && l < LEVELS - 1) return false;
      if (!vis(x, z, s, a, b)) return true;
      const h = s / 2, Rl = R / 2;
      if (l === -FINER || d > Rl * Rl || (l === 0 && b - a < 95)) { for (let k = 0; k < 4; k++) { const px = x + (k & 1) * h, pz = z + (k >> 1) * h; if (vis(px, pz, h, a, b)) patch(px, pz, h, l); } return true; }
      for (let k = 0; k < 4; k++) { const kx = ix * 2 + (k & 1), kz = iz * 2 + (k >> 1); if (!rec(l - 1, kx, kz)) { const px = x + (k & 1) * h, pz = z + (k >> 1) * h; if (vis(px, pz, h, a, b)) patch(px, pz, h, l); } }
      return true;
    };
    rec(LEVELS - 1, 0, 0);
    mesh.geometry.instanceCount = n; mesh.visible = n > 0; mesh.inst.clearUpdateRanges(); mesh.inst.addUpdateRange(0, n * 4); mesh.inst.needsUpdate = true; return n;
  }
}
