// Print shop v2: float relief with true distance bevels; per-form line angle; key plate; white cuts.
export const p = (d) => new Path2D(d);
export const circle = (x, y, r) => { const q = new Path2D(); q.arc(x, y, r, 0, 7); return q; };
export const ell = (x, y, a, b, r = 0) => { const q = new Path2D(); q.ellipse(x, y, a, b, r, 0, 7); return q; };
export const rr = (x, y, w, h, r = 0) => { const q = new Path2D(); q.roundRect(x, y, w, h, r); return q; };
function edt1(f, n, d, v, z) { let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = q - v[k]; d[q] = r * r + f[v[k]]; } }
export function dist(mask, w, h) { // inside distance in px, mask 0..1
  const INF = 1e12, g = new Float64Array(w * h), m = Math.max(w, h), f = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  for (let i = 0; i < w * h; i++) g[i] = mask[i] > .5 ? INF : 0;
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; edt1(f, h, d, v, z); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
  const o = new Float32Array(w * h); for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; edt1(f, w, d, v, z); for (let x = 0; x < w; x++) o[y * w + x] = Math.sqrt(Math.min(d[x], 1e8)); } return o;
}
const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export class Plate {
  constructor(w, h) { this.w = w; this.h = h; this.H = new Float32Array(w * h); this.cc = mkc(w, h); this.col = this.cc.getContext('2d'); this.kc = mkc(w, h); this.key = this.kc.getContext('2d'); this.key.fillStyle = '#000'; this.key.fillRect(0, 0, w, h); this.gc = mkc(w, h); this.glo = this.gc.getContext('2d'); this.glo.fillStyle = 'rgb(0,128,0)'; this.glo.fillRect(0, 0, w, h); this.s = mkc(w, h); this.sx = this.s.getContext('2d', { willReadFrequently: true }); this.T = null; }
  setT(a, b, c, d, e, f) { const m = [a, b, c, d, e, f]; this.T = m; for (const x of [this.col, this.key, this.glo, this.sx]) x.setTransform(...m); }
  reset() { this.T = null; for (const x of [this.col, this.key, this.glo, this.sx]) x.setTransform(1, 0, 0, 1, 0, 0); }
  mask(draw) { const { sx, w, h } = this; sx.save(); sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, w, h); sx.restore(); sx.fillStyle = '#fff'; sx.strokeStyle = '#fff'; draw(sx); const d = sx.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (d[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < 0) return null; x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(w - 1, x1 + 1); y1 = Math.min(h - 1, y1 + 1); const W = x1 - x0 + 1, HH = y1 - y0 + 1, m = new Float32Array(W * HH); for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) m[y * W + x] = d[((y + y0) * w + x + x0) * 4 + 3] / 255; return { m, x0, y0, W, HH }; }
  // solid form with rounded bevel. mode: over (replace), add
  form(path, { ink, base = 0, top = .5, bevel = 12, gloss = 0, ang = null, mode = 'over', prof = 'round', fn = null, stroke = 0 } = {}) {
    const dr = (c) => stroke ? (c.lineWidth = stroke, c.lineCap = 'round', c.lineJoin = 'round', c.stroke(path)) : c.fill(path);
    if (ink) { this.col.fillStyle = ink; this.col.strokeStyle = ink; dr(this.col); }
    if (mode === 'over') { const g = `rgb(${Math.round(gloss * 255)},${ang == null ? 128 : Math.round((ang / Math.PI + .5) * 255) & 255},0)`; this.glo.fillStyle = g; this.glo.strokeStyle = g; dr(this.glo); }
    const M = this.mask(dr); if (!M) return; const { m, x0, y0, W, HH } = M, D = dist(m, W, HH), { H, w } = this;
    for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) { const i = y * W + x, a = m[i]; if (!a) continue; const j = (y + y0) * w + x + x0; let t = Math.min(1, Math.max(0, D[i] - .5) / bevel); t = prof === 'round' ? Math.sqrt(1 - (1 - t) * (1 - t)) : prof === 'smooth' ? t * t * (3 - 2 * t) : prof === 'dome' ? Math.sin(t * Math.PI / 2) : t; let v = base + (top - base) * t; if (fn) v += fn(x + x0, y + y0, t); H[j] = mode === 'add' ? H[j] + v * a : H[j] * (1 - a) + v * a; }
  }
  // soft bump/groove along a path
  bump(path, amt, width, prof = 'dome') { this.form(path, { base: 0, top: amt, bevel: width / 2, stroke: width, mode: 'add', prof }); }
  noiseH(path, fn) { const M = this.mask(c => c.fill(path)); if (!M) return; const { m, x0, y0, W, HH } = M; for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) { const a = m[y * W + x]; if (a) this.H[(y + y0) * this.w + x + x0] += fn(x + x0, y + y0) * a; } }
  line(path, wd = 4, a = 1) { this.key.strokeStyle = `rgba(255,0,0,${a})`; this.key.lineWidth = wd; this.key.lineCap = this.key.lineJoin = 'round'; this.key.stroke(path); }
  solid(path, a = 1) { this.key.fillStyle = `rgba(255,0,0,${a})`; this.key.fill(path); }
  white(path, wd) { this.key.globalCompositeOperation = 'source-over'; if (wd) { this.key.strokeStyle = 'rgb(0,255,0)'; this.key.lineWidth = wd; this.key.lineCap = 'round'; this.key.stroke(path); } else { this.key.fillStyle = 'rgb(0,255,0)'; this.key.fill(path); } }
  ink(path, c) { this.col.fillStyle = c; this.col.fill(path); }
  text(s, x, y, font, { a = 1, align = 'left', color = null, rot = 0, relief = 0 } = {}) { for (const c of [this.key, this.col]) { if (c === this.col && !color) continue; if (c === this.key && color) continue; c.save(); c.translate(x, y); c.rotate(rot); c.font = font; c.textAlign = align; c.fillStyle = color || `rgba(255,0,0,${a})`; c.fillText(s, 0, 0); c.restore(); } }
  finish() { const { w, h, H } = this; let A = H, B = new Float32Array(w * h); const k = [.25, .5, .25]; for (let it = 0; it < 2; it++) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; B[i] = A[i - (x > 0)] * .25 + A[i] * .5 + A[i + (x < w - 1)] * .25; } const C = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; C[i] = B[y > 0 ? i - w : i] * .25 + B[i] * .5 + B[y < h - 1 ? i + w : i] * .25; } A = C; }
    const o = new Float32Array(w * h * 4), g = this.glo.getImageData(0, 0, w, h).data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; o[i * 4] = (A[x < w - 1 ? i + 1 : i] - A[x > 0 ? i - 1 : i]) * .5; o[i * 4 + 1] = (A[y < h - 1 ? i + w : i] - A[y > 0 ? i - w : i]) * .5; o[i * 4 + 2] = A[i]; o[i * 4 + 3] = g[i * 4] / 255; } this.nrm = o; this.gd = g; return this; }
}
const VS = `#version 300 es
in vec2 a; out vec2 uv; void main(){ uv=a*.5+.5; uv.y=1.-uv.y; gl_Position=vec4(a,0,1);} `;
const FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D uCol,uNrm,uKey,uGlo; uniform vec2 uRes; uniform vec3 uLamp; uniform float uPow,uFreq,uAmb,uK; uniform int uMode; uniform vec3 uInk,uPaper,uFill;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} 
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);} 
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+17.1;a*=.5;}return s;}
void main(){
  vec2 px=uv*uRes; vec2 wob=vec2(noise(px*.09),noise(px*.09+31.))-.5; vec2 u=uv+wob*1.5/uRes;
  vec4 n=texture(uNrm,u); vec3 N=normalize(vec3(-n.xy*uK,1.)); float h=n.z, gl=n.w;
  vec3 pos=vec3(px/uRes.y,h*.12); vec3 L=uLamp-pos; float d=length(L); L/=d;
  float dif=max(0.,dot(N,L)); float att=uPow/(1.+d*d*2.2);
  float sp=pow(max(0.,dot(N,normalize(L+vec3(0,0,1)))),mix(6.,70.,gl))*gl*1.5*att; float rim=max(0.,dot(N,normalize(uFill)))*uAmb;
  float lum=dif*att+sp+rim;
  vec4 c=texture(uCol,u+vec2(1.4,-1.)/uRes); float mask=texture(uCol,u).a; vec4 kk=texture(uKey,u); float key=kk.r, wht=kk.g;
  float ang=(texture(uGlo,u).g*255./255.-.5)*3.14159; if(abs(texture(uGlo,u).g*255.-128.)<1.) ang=.62;
  vec2 dir=vec2(cos(ang),sin(ang)); 
  float ph=dot(px,dir)*uFreq + h*6.5 + (noise(px*.010)-.5)*.9;
  float tri=abs(fract(ph)-.5)*2.; float jag=(noise(px*.33)-.5)*.20+(noise(px*.06)-.5)*.16;
  float t=clamp((lum-.10)/.66,0.,1.); float aa=.16; float cut=smoothstep(-aa*.5,aa*.5,t*1.16-.06-(tri+jag));
  if(t>.95) cut=1.; if(t<.03) cut=0.;
  float fleck=step(.88,noise(px*.6))*step(.62,noise(px*.12+9.));
  vec3 paper=uPaper*(.965+.05*fbm(px*.09)); vec3 plate=mix(paper,c.rgb,c.a*(.92+.15*(fbm(px*.2)-.5)));
  float K=mask*(1.-cut); K=max(K,key); K*=1.-wht; K*=1.-.5*fleck*(1.-key*.7);
  vec3 outc=mix(plate,uInk,clamp(K,0.,1.)); if(uMode==1) outc=vec3(lum); if(uMode==2) outc=vec3(h);
  o=vec4(outc,1.);
}`;
export function printer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const la = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n), tex = [];
  const setup = (i) => { const t = tex[i] || (tex[i] = gl.createTexture()); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  let P; return { load(pl) { P = pl.finish(); const cv = (i, c) => { setup(i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); }; cv(0, P.cc); setup(1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, P.w, P.h, 0, gl.RGBA, gl.FLOAT, P.nrm); cv(2, P.kc); setup(3); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, P.gc); ['uCol', 'uNrm', 'uKey', 'uGlo'].forEach((n, i) => gl.uniform1i(U(n), i)); gl.uniform2f(U('uRes'), P.w, P.h); },
    draw({ lamp = [.2, .1, .5], pow = 1.6, freq = .15, amb = .0, fill = [-.6, -.3, .5], k = 34, mode = 0, ink = [.085, .08, .115], paper = [.93, .885, .79] } = {}) { gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform3f(U('uLamp'), ...lamp); gl.uniform3f(U('uFill'), ...fill); gl.uniform1i(U('uMode'), mode); gl.uniform1f(U('uPow'), pow); gl.uniform1f(U('uFreq'), freq); gl.uniform1f(U('uAmb'), amb); gl.uniform1f(U('uK'), k); gl.uniform3f(U('uInk'), ...ink); gl.uniform3f(U('uPaper'), ...paper); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
}
