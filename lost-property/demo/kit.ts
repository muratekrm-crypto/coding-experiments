/** Smallest possible proof of the kit: one plate, one lamp, the prototype shader. The real one lives in src/render. */
import { Kit, P, circle, ell, rect, type PlateData } from '../src/render/kit.ts';

function lady(k: Kit) {
  k.form(rect(-2, -2, 1004, 1104), { ink: '#33474a', cut: 'air', top: 1, bevel: 1, ang: 158 });
  k.form('M 90 1110 C 110 960 190 880 330 842 L 640 838 C 790 880 880 960 905 1110 Z', { ink: '#4d3340', cut: 'cloth', top: 34, bevel: 170, ang: 142, prof: 'dome' });
  k.form('M 300 850 C 260 900 300 1010 400 1110 L 560 1110 C 500 1010 440 920 420 842 Z', { ink: '#8a6a4a', cut: 'fur', base: 18, top: 42, bevel: 60, ang: 100, fn: (x, y) => Math.sin(x * .21 + Math.sin(y * .13) * 2.2) * Math.sin(y * .17) * 1.7 });
  k.form('M 690 846 C 730 900 690 1010 610 1110 L 500 1110 C 560 1010 600 920 590 842 Z', { ink: '#8a6a4a', cut: 'fur', base: 18, top: 42, bevel: 56, ang: 72, fn: (x, y) => Math.sin(x * .21 + Math.sin(y * .13) * 2.2) * Math.sin(y * .17) * 1.7 });
  k.form('M 432 690 C 430 780 420 840 440 880 L 540 930 L 600 870 C 612 820 604 760 600 690 Z', { ink: '#d6a988', cut: 'skin', base: 10, top: 36, bevel: 80, ang: 142, prof: 'dome' });
  k.form('M 300 470 C 270 320 360 200 520 196 C 640 194 706 260 712 360 L 700 470 C 640 420 420 430 380 620 C 330 610 305 560 300 470 Z', { ink: '#8d8a86', cut: 'hair', base: 7, top: 50, bevel: 120, ang: 107, prof: 'dome', fn: (x, y, t) => Math.sin((x * .55 + y * .9) * .12) * t });
  k.form(ell(316, 330, 86, 78, -23), { ink: '#8d8a86', cut: 'hair', base: 7, top: 40, bevel: 70, ang: 56, prof: 'dome', fn: (x, y, t) => Math.sin(Math.hypot(x - 316, y - 330) * .35) * t });
  const face = P('M 398 420 C 392 330 470 268 570 276 C 650 282 692 330 694 400 C 696 430 690 446 698 470 C 700 500 690 520 688 560 C 684 640 640 730 560 752 C 500 764 440 700 420 620 C 404 560 402 490 398 420 Z');
  k.form(face, { ink: '#e3b795', cut: 'skin', base: 17, top: 68, bevel: 150, ang: 133, prof: 'dome' });
  k.form('M 398 470 C 366 446 350 480 360 530 C 366 570 392 590 408 574 Z', { ink: '#d9a684', cut: 'skin', base: 20, top: 41, bevel: 22, ang: 113 });
  const b = (d: string, a: number, w: number) => k.bump(d, a * 34, w);
  b('M 586 420 C 604 470 622 520 634 566', .62, 64); b('M 610 584 C 626 594 642 590 652 576', .34, 34); b('M 470 556 C 500 590 520 620 528 660', .36, 96); b('M 664 552 C 668 580 664 600 658 620', .26, 46);
  b('M 470 424 C 510 398 548 402 572 424', .30, 44); b('M 640 420 C 660 402 680 404 692 420', .26, 34); b('M 470 486 C 500 474 540 476 566 494', -.42, 54); b('M 648 486 C 662 478 682 480 692 490', -.36, 40);
  b('M 560 712 C 584 726 610 722 626 706', .30, 60); b('M 566 664 C 590 658 630 656 648 662', -.16, 18); b('M 566 600 C 546 626 534 650 536 684', -.20, 16); b('M 452 660 C 480 720 530 742 560 744', -.16, 30);
  b('M 440 330 C 500 300 600 300 660 334', -.05, 8); b('M 440 356 C 500 330 600 330 670 360', -.05, 8);
  for (const [x, y, w] of [[520, 496, 31], [662, 492, 24]] as const) { k.ink(`M ${x - w} ${y} C ${x - w * .4} ${y - 15} ${x + w * .4} ${y - 15} ${x + w} ${y + 1} C ${x + w * .4} ${y + 11} ${x - w * .4} ${y + 11} ${x - w} ${y} Z`, '#efe6d2'); k.solid(circle(x + w * .28, y - 2, 9.5)); k.white(circle(x + w * .28 + 4, y - 6, 2.6)); k.line(`M ${x - w - 3} ${y + 2} C ${x - w * .4} ${y - 19} ${x + w * .4} ${y - 19} ${x + w + 4} ${y + 2}`, 5.5); k.line(`M ${x - w * .7} ${y + 17} C ${x - w * .2} ${y + 23} ${x + w * .4} ${y + 22} ${x + w * .8} ${y + 15}`, 2); }
  k.solid('M 462 446 C 494 420 536 418 568 438 C 536 430 500 434 466 456 Z').solid('M 640 436 C 658 420 678 420 694 434 C 678 429 660 431 642 444 Z');
  k.line('M 612 600 C 620 612 640 612 650 598', 5).line('M 654 580 C 660 566 654 552 646 540', 3).line('M 556 668 C 580 660 600 668 614 664 C 630 660 644 660 652 666', 6).line('M 584 690 C 600 697 622 696 636 688', 3).line('M 398 420 C 402 490 404 560 420 620 C 440 700 500 764 560 752 C 640 730 684 640 688 560', 4.5);
  for (const [x, w] of [[522, 62], [664, 44]] as const) { k.form(ell(x, 498, w, 46), { ink: '#b9b4a6', cut: 'metal', stroke: 7, base: 58, top: 78, bevel: 4 }); k.line(ell(x, 498, w + 4, 50), 1.8); k.white(`M ${x - w * .55} 472 L ${x - w * .2} 460`, 4); }
  k.region('face', face).region('spectacles', ell(590, 498, 130, 50)).region('hair', 'M 300 470 C 270 320 360 200 520 196 C 640 194 706 260 712 360 Z');
}
const VS = `#version 300 es
in vec2 a; out vec2 uv; void main(){ uv=a*.5+.5; uv.y=1.-uv.y; gl_Position=vec4(a,0,1);} `;
const FS = `#version 300 es
precision highp float; precision highp usampler2D; in vec2 uv; out vec4 o;
uniform sampler2D uCol,uKey,uH; uniform usampler2D uCut; uniform vec2 uRes; uniform vec3 uLamp; uniform float uPow,uAmb; 
const vec3 INK=vec3(.085,.08,.115), PAPER=vec3(.93,.885,.79);
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+17.1;a*=.5;}return s;}
void main(){ vec2 px=uv*uRes; vec2 wob=vec2(noise(px*.09),noise(px*.09+31.))-.5; vec2 u=uv+wob*1.5/uRes, e=1./uRes;
  float h=texture(uH,u).r; vec2 g=vec2(texture(uH,u+vec2(e.x,0)).r-texture(uH,u-vec2(e.x,0)).r,texture(uH,u+vec2(0,e.y)).r-texture(uH,u-vec2(0,e.y)).r)*.5; vec3 N=normalize(vec3(-g,1.));
  uvec2 m=texture(uCut,u).rg; float ang=(float(m.r)/255.-.5)*3.14159, gl=float(m.g&15u)/15.;
  vec3 L=uLamp-vec3(px,h); float d=length(L); L/=d; d/=uRes.y; float att=uPow/(1.+d*d*2.2); float lum=max(0.,dot(N,L))*att+pow(max(0.,dot(N,normalize(L+vec3(0,0,1)))),mix(6.,70.,gl))*gl*1.5*att+max(0.,dot(N,normalize(vec3(-.6,-.3,.5))))*uAmb;
  vec4 c=texture(uCol,u+vec2(1.4,-1.)/uRes); float mask=texture(uCol,u).a; vec4 k=texture(uKey,u);
  float ph=dot(px,vec2(-sin(ang),cos(ang)))*.15+h*.19+(noise(px*.010)-.5)*.9; float tri=abs(fract(ph)-.5)*2., jag=(noise(px*.33)-.5)*.20+(noise(px*.06)-.5)*.16, t=clamp((lum-.10)/.66,0.,1.), cut=smoothstep(-.08,.08,t*1.16-.06-(tri+jag)); if(t>.95)cut=1.; if(t<.03)cut=0.;
  float fleck=step(.88,noise(px*.6))*step(.62,noise(px*.12+9.)); vec3 plate=mix(PAPER*(.965+.05*fbm(px*.09)),c.rgb,c.a*(.92+.15*(fbm(px*.2)-.5))); float K=max(mask*(1.-cut),k.r); K*=1.-k.g; K*=1.-.5*fleck*(1.-k.r*.7); o=vec4(mix(plate,INK,clamp(K,0.,1.)),1.); }`;
const cv = document.createElement('canvas'); cv.width = 1000; cv.height = 1100; document.body.style.margin = '0'; document.body.append(cv);
const gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false })!; const sh = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)!); return x; };
const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
function load(p: PlateData) {
  const w = Math.round(p.w * p.scale), h = Math.round(p.h * p.scale); const t = (i: number, name: string, near: boolean, up: () => void) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); const f = near ? gl.NEAREST : gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); up(); gl.uniform1i(gl.getUniformLocation(pr, name), i); };
  t(0, 'uCol', false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.col as TexImageSource)); t(1, 'uKey', false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.key as TexImageSource));
  t(2, 'uCut', true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8UI, w, h, 0, gl.RG_INTEGER, gl.UNSIGNED_BYTE, p.cut)); t(3, 'uH', false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.HALF_FLOAT, p.height)); gl.uniform2f(gl.getUniformLocation(pr, 'uRes'), p.w, p.h);
}
const shot = (l: number[], pow = 2.2, amb = .12) => { gl.uniform3f(gl.getUniformLocation(pr, 'uLamp'), l[0]!, l[1]!, l[2]!); gl.uniform1f(gl.getUniformLocation(pr, 'uPow'), pow); gl.uniform1f(gl.getUniformLocation(pr, 'uAmb'), amb); gl.drawArrays(gl.TRIANGLES, 0, 3); };
const t0 = performance.now(); const k = new Kit(1000, 1100, 1); lady(k); const t1 = performance.now(); const data = k.finish(); const t2 = performance.now(); load(data); shot([1100, 1045, 605]);
const r = data.regions, at = (x: number, y: number) => r.names[r.map[(y >> 1) * r.w + (x >> 1)]!]; console.log(`draw ${Math.round(t1 - t0)} ms, finish ${Math.round(t2 - t1)} ms, regions: ${at(560, 650)}, ${at(520, 498)}, ${at(420, 250)}`);
Object.assign(window, { shot });
