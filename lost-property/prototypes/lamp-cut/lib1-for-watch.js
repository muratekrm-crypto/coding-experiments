// Minimal "print shop": draws colour plate + relief/key/gloss plate, then prints with a lamp.
export function makePlate(w, h) {
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: false }); return [c, x]; };
  const [cc, col] = mk(), [rc, rel] = mk(), [kc, key] = mk(), [gc, glo] = mk();
  rel.fillStyle = '#000'; rel.fillRect(0, 0, w, h);
  key.fillStyle = '#000'; key.fillRect(0, 0, w, h);
  glo.fillStyle = '#000'; glo.fillRect(0, 0, w, h);
  const g = (v) => { const n = Math.max(0, Math.min(255, Math.round(v * 255))); return `rgb(${n},${n},${n})`; };
  const P = {
    w, h, col, rel, key, glo, canvases: { cc, rc, kc, gc },
    // filled form: colour ink, height from base..top with a rounded bevel of given width
    form(path, { ink, base = 0, top = 0.5, bevel = 12, gloss = 0, steps = 14, round = 1 }) {
      if (ink) { col.fillStyle = ink; col.fill(path); }
      glo.fillStyle = g(gloss); glo.fill(path);
      rel.save(); rel.clip(path); rel.fillStyle = g(top); rel.fill(path);
      for (let i = 0; i < steps; i++) { const t = i / steps; const y = round ? Math.sqrt(1 - (1 - t) * (1 - t)) : t; rel.lineWidth = bevel * 2 * (1 - t); rel.strokeStyle = g(base + (top - base) * y); rel.lineJoin = 'round'; rel.stroke(path); }
      rel.restore();
    },
    raise(path, amount, width, steps = 5) { rel.save(); rel.globalCompositeOperation = 'lighter'; for (let i = 0; i < steps; i++) { rel.strokeStyle = g(amount / steps); rel.lineWidth = width * (1 - i / steps); rel.lineCap = 'round'; rel.stroke(path); } rel.restore(); },
    cut(path, amount, width, steps = 4) { rel.save(); rel.globalCompositeOperation = 'difference'; for (let i = 0; i < steps; i++) { rel.strokeStyle = g(amount / steps); rel.lineWidth = Math.max(.6, width * (1 - i / steps)); rel.lineCap = 'round'; rel.stroke(path); } rel.restore(); },
    line(path, width, a = 1) { key.strokeStyle = g(a); key.lineWidth = width; key.lineCap = 'round'; key.lineJoin = 'round'; key.stroke(path); },
    solid(path, a = 1) { key.fillStyle = g(a); key.fill(path); },
    ink(path, c) { col.fillStyle = c; col.fill(path); },
    inkLine(path, c, w) { col.strokeStyle = c; col.lineWidth = w; col.lineCap = 'round'; col.lineJoin = 'round'; col.stroke(path); },
  };
  return P;
}
export const p = (d) => new Path2D(d);
export const circle = (x, y, r) => { const q = new Path2D(); q.arc(x, y, r, 0, 7); return q; };
export const rr = (x, y, w, h, r) => { const q = new Path2D(); q.roundRect(x, y, w, h, r); return q; };

const VS = `#version 300 es
in vec2 a; out vec2 uv; void main(){ uv=a*.5+.5; uv.y=1.-uv.y; gl_Position=vec4(a,0,1);} `;
const FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D uCol,uRel,uKey,uGlo; uniform vec2 uRes; uniform vec3 uLamp; uniform float uScale; uniform int uMode; uniform vec3 uInk,uPaper;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} 
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);} 
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+17.1;a*=.5;}return s;}
float H(vec2 u){ vec2 e=1.2/uRes; float s=texture(uRel,u).r*4.; s+=(texture(uRel,u+vec2(e.x,0)).r+texture(uRel,u-vec2(e.x,0)).r+texture(uRel,u+vec2(0,e.y)).r+texture(uRel,u-vec2(0,e.y)).r)*2.; s+=texture(uRel,u+e).r+texture(uRel,u-e).r+texture(uRel,u+vec2(e.x,-e.y)).r+texture(uRel,u+vec2(-e.x,e.y)).r; return s/16.; }
void main(){
  vec2 px=uv*uRes; 
  vec2 wob=vec2(noise(px*.08),noise(px*.08+31.))-.5; vec2 u=uv+wob*1.6/uRes; // hand-cut edge
  vec2 e=1.5/uRes; float h=H(u);
  vec2 g=vec2(H(u+vec2(e.x,0))-H(u-vec2(e.x,0)),H(u+vec2(0,e.y))-H(u-vec2(0,e.y)));
  float k=26.; vec3 N=normalize(vec3(-g*k*uScale,1.));
  vec3 pos=vec3(px/uRes.y,h*.22); vec3 Lp=uLamp; vec3 L=Lp-pos; float d=length(L); L/=d;
  float dif=max(0.,dot(N,L)); float att=1./(1.+d*d*.9);
  float gl=texture(uGlo,u).r; vec3 V=vec3(0,0,1); float sp=pow(max(0.,dot(N,normalize(L+V))),mix(8.,90.,gl))*gl*1.6;
  float lum=dif*att*1.95+sp; 
  // colour plate slightly off register
  vec4 c=texture(uCol,u+vec2(1.6,-1.1)/uRes); float mask=texture(uCol,u).a; float key=texture(uKey,u).r;
  // carving: lines follow a base direction and are pushed by the relief
  float ang=mix(.62,-.5,smoothstep(.0,1.,noise(px*.0016+3.)));
  vec2 dir=vec2(cos(ang),sin(ang)); float freq=.135; 
  float ph=dot(px,dir)*freq + h*7.5 + (noise(px*.012)-.5)*1.3;
  float tri=abs(fract(ph)-.5)*2.; float jag=(noise(px*.35)-.5)*.22+(noise(px*.07)-.5)*.18;
  float t=clamp((lum-.16)/.62,0.,1.); float cut=smoothstep(0.,.10,t*1.12-(tri+jag)*1.0);
  if(t>.93) cut=1.; if(t<.04) cut=0.;
  // second crossing family for the lightest darks
  float fleck=step(.86,noise(px*.55))*step(.6,noise(px*.11+9.)); 
  vec3 paper=uPaper*(.965+.05*fbm(px*.09)); 
  vec3 ink=uInk; vec3 plate=mix(paper,c.rgb,c.a*(.90+.16*(fbm(px*.22)-.5)));
  float K=mask*(1.-cut); K=max(K,key); K*=1.-.55*fleck*(1.-key*.6);
  vec3 outc=mix(plate,ink,clamp(K,0.,1.));
  if(uMode==1){ outc=vec3(lum);} if(uMode==2){ outc=vec3(h);} 
  o=vec4(outc,1.);
}`;
export function printer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); const la = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n); const tex = [];
  const up = (i, cv) => { const t = tex[i] || (tex[i] = gl.createTexture()); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  return { load(P) { up(0, P.canvases.cc); up(1, P.canvases.rc); up(2, P.canvases.kc); up(3, P.canvases.gc); ['uCol', 'uRel', 'uKey', 'uGlo'].forEach((n, i) => gl.uniform1i(U(n), i)); gl.uniform2f(U('uRes'), P.w, P.h); },
    draw({ lamp = [.2, .1, .9], mode = 0, scale = 1, ink = [.09, .085, .12], paper = [.93, .885, .79] } = {}) { gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform3f(U('uLamp'), ...lamp); gl.uniform1i(U('uMode'), mode); gl.uniform1f(U('uScale'), scale); gl.uniform3f(U('uInk'), ...ink); gl.uniform3f(U('uPaper'), ...paper); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
}
