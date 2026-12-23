import * as THREE from '../../vendor/three.min.js';
import { rng } from '../core/geo.js';

// Tiling wave slope map: a sum of wind waves with integer wave vectors, so it
// repeats without seams. rg = slope, b = height, a = spare noise.
export function makeWaves(size = 256) {
  const R = rng(11), waves = [];
  for (let i = 0; i < 72; i++) { const k = 1.5 + 34 * R() ** 1.7, th = (R() - 0.5) * (2.2 + 0.075 * k) + (R() - 0.5) * 0.9, kx = Math.round(k * Math.cos(th)), ky = Math.round(k * Math.sin(th)), m = Math.hypot(kx, ky); if (!m) continue; waves.push([kx, ky, R() * 6.283, m ** -1.32 * Math.exp(-m * m / 1500) * Math.exp(-2.2 / (m * m)) * (0.6 + 0.8 * R())]); }
  const n = size * size, sx = new Float32Array(n), sy = new Float32Array(n), h = new Float32Array(n), w = 2 * Math.PI / size;
  for (const [kx, ky, p, a] of waves) for (let y = 0, i = 0; y < size; y++) { const q = ky * y * w + p; for (let x = 0; x < size; x++, i++) { const t = q + kx * x * w, s = Math.sin(t), c = Math.cos(t); h[i] += a * s; sx[i] += a * kx * c; sy[i] += a * ky * c; } }
  let v = 0, hv = 0; for (let i = 0; i < n; i++) { v += sx[i] ** 2 + sy[i] ** 2; hv += h[i] ** 2; } v = Math.sqrt(v / n / 2); hv = Math.sqrt(hv / n);
  const d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = Math.max(0, Math.min(255, 127.5 + sx[i] / v * 36)); d[i * 4 + 1] = Math.max(0, Math.min(255, 127.5 + sy[i] / v * 36)); d[i * 4 + 2] = Math.max(0, Math.min(255, 127.5 + h[i] / hv * 40)); d[i * 4 + 3] = R() * 255; }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// Tiling noise: r,g fractal value noise, b cellular, a white noise
export function makeNoise(size = 256) {
  const R = rng(5), d = new Uint8Array(size * size * 4);
  const fbm = seed => { const out = new Float32Array(size * size); let amp = 1, sum = 0; for (let f = 4; f <= 128; f *= 2) { const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = R(); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * f, v = y / size * f, ix = u | 0, iy = v | 0, a = u - ix, b = v - iy, sa = a * a * (3 - 2 * a), sb = b * b * (3 - 2 * b), jx = (ix + 1) % f, jy = (iy + 1) % f; out[y * size + x] += amp * ((g[iy * f + ix] * (1 - sa) + g[iy * f + jx] * sa) * (1 - sb) + (g[jy * f + ix] * (1 - sa) + g[jy * f + jx] * sa) * sb); } sum += amp; amp *= 0.62; } let lo = 1e9, hi = -1e9; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return out.map(v => (v - lo) / (hi - lo)); };
  const a = fbm(), b = fbm(), pts = Array.from({ length: 256 }, (_, i) => [((i & 15) + R()) * 16, ((i >> 4) + R()) * 16]);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    let m = 1e9; const cx = x >> 4, cy = y >> 4; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const p = pts[((cy + j) & 15) * 16 + ((cx + k) & 15)]; let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, size - dx); dy = Math.min(dy, size - dy); m = Math.min(m, dx * dx + dy * dy); }
    d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = Math.min(255, Math.sqrt(m) * 14); d[i * 4 + 3] = R() * 255;
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export const WATER_GLSL = /* glsl */`
uniform sampler2D tWaves; uniform float uWave;
// one octave of moving waves; returns slope and adds what is too small to see to the roughness
vec2 wv(vec2 w,float span,vec2 dir,float spd,float amp,float foot,inout float var){
  mat2 r=mat2(dir.x,dir.y,-dir.y,dir.x); vec2 q=(w*r)/span-vec2(uTime*spd/span,0.);
  float f=1.-smoothstep(span*.012,span*.11,foot); var+=amp*amp*(1.-f*f);
  if(f<=0.) return vec2(0.); vec2 s=(textureLod(tWaves,q,log2(max(foot/span*256.,1.))*.55).xy*2.-1.)*3.5*amp*f; return r*s;
}
vec3 shadeWater(vec3 rel,vec2 w,vec3 V,float dist,float shore,vec3 im,float sh,vec2 dx,vec2 dy){
  float foot=max(length(dx),length(dy)); foot=sqrt(foot*max(min(length(dx),length(dy)),dist*6e-4));
  vec2 wd=normalize(uWind+vec2(1e-3,0.)); float ocean=smoothstep(-4200.,-6800.,w.x+w.y*.12-600.*step(6000.,w.y)); float lake=smoothstep(1.2,3.5,uCam.y+rel.y); ocean*=smoothstep(60000.,30000.,w.x)*(1.-lake);
  float gust=texture(tNoise,w*.00021-uTime*wd*.0006).r*.6+texture(tNoise,w*.0013-uTime*wd*.002).g*.4;
  float sea=uWave*(.55+.9*gust)*mix(.72,1.15,ocean)*(1.-.75*lake), var=.0012+.004*uWave; vec2 s=vec2(0.);
  vec2 p1=vec2(wd.x*.92-wd.y*.39,wd.y*.92+wd.x*.39), p2=vec2(wd.x*.86+wd.y*.51,wd.y*.86-wd.x*.51);
  s+=wv(w,17.,wd,1.7,.10*sea+.012,foot,var); s+=wv(w+31.7,41.,p1,2.9,.095*sea+.008,foot,var);
  s+=wv(w+7.1,131.,p2,5.1,.075*sea+.003,foot,var); s+=wv(w+91.,470.,wd,8.2,.035*sea,foot,var);
  if(ocean>0.) s+=wv(w,2300.,vec2(.93,.36),13.,.034*ocean,foot,var);
  vec3 N=normalize(vec3(-s.x,1.,-s.y)); float nv=max(dot(N,V),.012), sg=sqrt(var);
  float F=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
  vec3 R=reflect(-V,N); R.y=abs(R.y)+sg*.55*(1.-nv); R=normalize(R); vec3 refl=skyMir(R);
  // sun glitter from the unresolved slope distribution
  vec3 Hh=normalize(V+uSunDir); float hn=max(dot(Hh,vec3(0.,1.,0.)),1e-3); vec2 hs=-Hh.xz/Hh.y-s; float v2=max(2.*var,2e-4);
  float D=exp(-dot(hs,hs)/v2)/(PI*v2*hn*hn*hn*hn), Fs=.02+.98*pow(1.-max(dot(V,Hh),0.),5.);
  vec3 spec=uSunCol*min(D*Fs/(4.*max(V.y,.06)),220.)*sh*sh*sh*smoothstep(0.,.03,uSunDir.y); // cubed: a mirror only sees the direct beam
  // light scattered back out of the water
  vec3 deep=vec3(.005,.024,.040), bay=vec3(.027,.052,.055), south=vec3(.056,.068,.052);
  float plume=texture(tNoise,w*.00007+.3).r; vec3 body=mix(mix(mix(bay,south,smoothstep(2000.,26000.,w.y+9000.*(plume-.5))),deep,ocean),vec3(.018,.028,.018),lake)*(.8+.5*plume);
  float shal=exp(-max(shore,0.)/mix(16.,26.,ocean)); im=min(im,vec3(mix(mix(.13,.34,ocean),.085,smoothstep(3.,24.,shore)))); /* a ship at a quay is no sandbank */ im.r=min(im.r,im.g*1.08+.004); im.b=min(im.b,im.g*1.25+.01); body=mix(body,im*.55+body*.35,shal*.75);
  vec3 E=uSunCol*max(uSunDir.y,0.)*mix(.35,1.,sh)/PI+skyIrr(vec3(0.,1.,0.)); vec3 col=body*E*(1.-F)*1.6+refl*F+spec;
  // whitecaps and surf
  float foam=0.; if(foot<4.&&sea>.34){ // short-lived streaks on a jittered grid, each with its own size, angle and age
    float fl=max(log2(max(foot,1e-3)*.19*float(textureSize(tNoise,0).x)),0.); mat2 wr=mat2(wd.x,wd.y,-wd.y,wd.x); vec2 q=w*wr; float cov=smoothstep(.40,1.05,sea)*.55;
    for(int L=0;L<2;L++){ vec2 g=L==0?vec2(23.,31.):vec2(41.,17.),u=q*(L==0?mat2(.96,.28,-.28,.96):mat2(.92,-.39,.39,.92)); u.x-=uTime*(L==0?1.1:.7); vec2 c=floor(u/g); vec4 r=fract(sin(vec4(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9)),dot(c,vec2(73.7,157.3)))+float(L)*17.)*43758.5453); float age=fract(uTime*.13*(.7+.6*r.w)+r.z);
      if(r.x*r.w*1.4+.02<cov*(.35+1.3*gust*gust)){ vec2 d=(fract(u/g)-.5)*g-(r.yz-.5)*g*.62; float sz=mix(.9,2.6,r.y*r.y)*(.45+age); d.x+=d.y*d.y*.05*(r.x-.3); float e=length(d/vec2(sz*.55,sz*1.9)); float t=textureLod(tNoise,(w+r.xy*90.)*.19,fl).r*.7+textureLod(tNoise,w*.61,fl+1.7).g*.5; foam=max(foam,smoothstep(1.,.25,e+t*.55-.2)*smoothstep(1.,.35,age)*smoothstep(0.,.12,age)); } }
    foam*=smoothstep(4.,.8,foot)*.7; }
  if(shore<58.){
    // surf: broken lines of breakers that come and go along the shore, and a wet edge
    float n1=texture(tNoise,w*.0045).r,n2=texture(tNoise,w*.021).g,n3=texture(tNoise,w*.0017+.4).g; float a=shore+n1*18.+n2*7.; float per=mix(26.,34.,n3),ph=a/per+uTime*.055*mix(.5,1.,ocean),brk=fract(ph),id=floor(ph);
    float gap=smoothstep(.38,.62,texture(tNoise,w*.0063+id*.37+uTime*.004).r); float line=smoothstep(.60,.93,brk)*smoothstep(1.,.97,brk)*gap; float tex=texture(tNoise,w*.09+uTime*.01).b*.6+texture(tNoise,w*.31).r*.6; float out0=mix(20.,52.,smoothstep(.35,.75,n3));
    float surf=(line*smoothstep(out0,out0*.25,shore)*1.35+exp(-shore/3.6)*(.55+.7*n2))*mix(.10,1.,ocean)*(1.-lake); foam=max(foam,surf*smoothstep(.35,.95,tex+surf*.30)*mix(1.,.55,smoothstep(1.5,9.,foot)));
  }
  foam=clamp(foam,0.,1.); return mix(col,vec3(.62)*E,foam);
}
`;
