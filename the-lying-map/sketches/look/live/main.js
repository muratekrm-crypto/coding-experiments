import * as THREE from 'three';
import {makePaper} from './paper.js';
const W=8,H=6,T=24,PAD=1.0,TW=Math.round((W+2*PAD)*T),TH=Math.round((H+2*PAD)*T);
const q=new URLSearchParams(location.search);const VW=1920,VH=1080;
const lakeA=smooth([[3.6,1.0],[4.4,.75],[5.35,.8],[5.5,1.5],[5.3,2.2],[5.5,3.0],[4.8,3.3],[4.0,3.15],[3.45,2.4],[3.4,1.6]],true);
const lakeB=smooth([[5.35,.8],[6.3,.7],[7.2,.95],[7.6,1.7],[7.35,2.7],[6.6,3.2],[5.5,3.0],[5.3,2.2],[5.5,1.5]],true);
const bankLine=smooth([[5.35,.8],[5.5,1.5],[5.3,2.2],[5.5,3.0]]);
const river=smooth([[2.1,-.1],[2.35,.7],[1.95,1.5],[2.3,2.3],[2.1,3.1],[2.4,3.9],[2.15,4.7],[2.45,5.4],[2.3,6.25]]);
const woodP=smooth([[-.1,3.9],[.6,3.7],[1.4,3.95],[1.7,4.8],[1.55,6.1],[-.1,6.1]],true);
// ---- raster + sdf
function mask(polys){const cv=document.createElement('canvas');cv.width=TW;cv.height=TH;const o=cv.getContext('2d',{willReadFrequently:true});o.setTransform(T,0,0,T,PAD*T,PAD*T);for(const p of polys){o.beginPath();p.forEach((a,i)=>i?o.lineTo(...a):o.moveTo(...a));o.closePath();o.fill();}const d=o.getImageData(0,0,TW,TH).data;const m=new Uint8Array(TW*TH);for(let i=0;i<m.length;i++)m[i]=d[i*4+3]>127?1:0;return m;}
function edt(m,v){// distance to nearest texel with value v
 const INF=1e6,N=TW*TH,g=new Float32Array(N);for(let i=0;i<N;i++)g[i]=m[i]===v?0:INF;const f=new Float32Array(Math.max(TW,TH)),d=new Float32Array(Math.max(TW,TH)),V=new Int32Array(Math.max(TW,TH)),Z=new Float32Array(Math.max(TW,TH)+1);
 const pass=n=>{let k=0;V[0]=0;Z[0]=-1e9;Z[1]=1e9;for(let q=1;q<n;q++){let s;do{const r=V[k];s=((f[q]+q*q)-(f[r]+r*r))/(2*q-2*r);}while(s<=Z[k]&&--k>-1);k++;V[k]=q;Z[k]=s;Z[k+1]=1e9;}k=0;for(let q=0;q<n;q++){while(Z[k+1]<q)k++;d[q]=(q-V[k])*(q-V[k])+f[V[k]];}};
 for(let x=0;x<TW;x++){for(let y=0;y<TH;y++)f[y]=g[y*TW+x];pass(TH);for(let y=0;y<TH;y++)g[y*TW+x]=d[y];}
 for(let y=0;y<TH;y++){for(let x=0;x<TW;x++)f[x]=g[y*TW+x];pass(TW);for(let x=0;x<TW;x++)g[y*TW+x]=d[x];}
 for(let i=0;i<N;i++)g[i]=Math.sqrt(g[i])/T;return g;}
function sdf(m){const a=edt(m,0),b=edt(m,1),o=new Float32Array(m.length);for(let i=0;i<o.length;i++)o[i]=m[i]?a[i]-.5/T:-(b[i]-.5/T);return o;}
function geo(m,src){const N=TW*TH,D=new Float32Array(N).fill(1e3);const Q=[];const sx=Math.round((src[0]+PAD)*T),sy=Math.round((src[1]+PAD)*T);let best=1e9,bi=0;for(let i=0;i<N;i++)if(m[i]){const x=i%TW,y=(i/TW)|0;const e=(x-sx)**2+(y-sy)**2;if(e<best){best=e;bi=i;}}
 // simple bucketed dijkstra
 const B=[];const put=(i,d)=>{const b=Math.round(d*4);(B[b]||(B[b]=[])).push(i);};D[bi]=0;put(bi,0);for(let b=0;b<B.length;b++){const L=B[b];if(!L)continue;for(let k=0;k<L.length;k++){const i=L[k];if(Math.round(D[i]*4)!==b)continue;const x=i%TW,y=(i/TW)|0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=TW||Y>=TH)continue;const j=Y*TW+X;if(!m[j])continue;const nd=D[i]+(dx&&dy?1.41421:1);if(nd<D[j]-1e-4){D[j]=nd;put(j,nd);}}}}
 for(let i=0;i<N;i++)D[i]=D[i]>=1e3?0:D[i]/T;return D;}
const mA=mask([lakeA]),mAB=mask([lakeA,lakeB]);const mB=mAB.map((v,i)=>v&&!mA[i]?1:0);
const sA=sdf(mA),sAB=sdf(mAB),arr=geo(mB,[5.4,1.85]),sW=sdf(mask([woodP]));
const tex=(...ch)=>{const d=new Float32Array(TW*TH*4);for(let i=0;i<TW*TH;i++)for(let k=0;k<4;k++)d[i*4+k]=ch[k]?ch[k][i]:0;const h=new Uint16Array(d.length);for(let i=0;i<d.length;i++)h[i]=THREE.DataUtils.toHalfFloat(d[i]);const t=new THREE.DataTexture(h,TW,TH,THREE.RGBAFormat,THREE.HalfFloatType);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;};
const tF=tex(sA,sAB,arr,sW);
const NOISE=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=0.,s=.5;for(int i=0;i<4;i++){a+=s*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;s*=.5;}return a;}
vec3 hex(int c){return vec3(float((c>>16)&255),float((c>>8)&255),float(c&255))/255.;}
float line(float u,float th){float w=fwidth(u);float d=abs(fract(u-.5)-.5);return 1.-smoothstep(th*.5-w*.6,th*.5+w*.6,d);}
`;
const U={tF:{value:tF},uT:{value:-1},uC:{value:0},uB:{value:0}};
const ground=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,uniforms:U,vertexShader:`precision highp float;in vec3 position;uniform mat4 projectionMatrix,modelViewMatrix;out vec2 p;void main(){p=vec2((position.x+.5)*${(W+5).toFixed(1)}-2.5,(.5-position.y)*${(H+4).toFixed(1)}-2.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x-${W/2}.,0.,p.y-${H/2}.,1.);}`,
fragmentShader:`precision highp float;in vec2 p;out vec4 o;uniform sampler2D tF;uniform float uT,uC,uB;${NOISE}
vec4 F(vec2 q){return texture(tF,(q+${PAD.toFixed(1)})/vec2(${(W+2*PAD).toFixed(1)},${(H+2*PAD).toFixed(1)}));}
void main(){
 vec2 wob=vec2(vn(p*7.+uB*3.1),vn(p*7.+40.+uB*2.7))-.5;vec2 q=p+wob*.018;
 vec4 f=F(q);float dA=f.r,dAB=f.g,arr=f.b,dW=f.a;
 vec3 paper=hex(0xF3EAD3);
 // meadow
 float g1=fbm(p*.9+3.),g2=fbm(p*2.6+9.),g3=vn(p*26.);
 vec3 mead=mix(hex(0xd6d59c),hex(0xb9c47c),smoothstep(.35,.7,g1));mead=mix(mead,hex(0xe6dba6),smoothstep(.55,.8,g2)*.6);mead*=.985+.03*g3;
 // pencil hatching in the darker patches
 float ha=line((p.x*.45+p.y)*13.+vn(p*3.)*.6,.10+.05*g2);mead=mix(mead,hex(0x7f8a4a),ha*smoothstep(.56,.72,g1)*.38*step(.35,vn(p*vec2(2.,9.)+7.)));
 // edge of the coloured sheet
 float ed=min(min(p.x+.62,${W}.62-p.x),min(p.y+.55,${H}.62-p.y))+ (fbm(p*1.7)-.5)*.55;
 float cov=smoothstep(0.,.05,ed);vec3 col=mix(paper,mead,cov*.95);col=mix(col,mead*.86,(smoothstep(0.,.03,ed)-smoothstep(.03,.14,ed))*.55);
 // --- water with a travelling front
 float inA=step(0.,dA),inAB=step(0.,dAB);float ch=inAB*(1.-inA);
 float fr=(uT-arr)*1.; fr+= (vn(p*5.)-.5)*.22;
 float wet=max(inA,ch*step(0.,fr));
 float t2=clamp(uT/2.5,0.,1.);
 float d=inA>.5?mix(dA,dAB,smoothstep(0.,1.,t2)):min(dAB,max(fr,0.));
 // damp ground just ahead of the front
 float damp=ch*(1.-wet)*smoothstep(-.35,0.,fr);col=mix(col,hex(0x9a8a58),damp*.55);
 if(wet>.5){
  float dd=d+(vn(p*8.)-.5)*.035;
  vec3 w=mix(hex(0x86b7cf),hex(0x4b8bb0),smoothstep(.05,.75,d));w=mix(w,hex(0x3a769d),smoothstep(.5,1.1,d)*.7);w*=.96+.09*fbm(p*4.);
  w=mix(w,hex(0x2f6a94),(1.-smoothstep(0.,.05,d))*.5);
  float u=log(1.+dd*9.)*2.35-uC*.10;float i=floor(u);float th=.21-.02*max(0.,log(1.+dd*9.)*2.35);
  float ln=line(u+.5,max(.05,th));float br=vn(p*vec2(2.6,3.4)+floor(u+.5)*17.3);ln*=smoothstep(.30,.36,br+.12-.03*log(1.+dd*9.));
  w=mix(w,hex(0x1B4B8F),ln*.88);
  // glints
  vec2 c=p*vec2(3.2,8.5);vec2 ci=floor(c),cf=fract(c);float r=h21(ci+3.);float ph=fract(uC*.35+r*7.);float gl=step(.72,h21(ci+9.))*smoothstep(0.,.25,ph)*smoothstep(1.,.6,ph);float dash=smoothstep(.16,.05,abs(cf.y-.5+.12*sin(cf.x*6.)))*smoothstep(.0,.2,cf.x)*smoothstep(1.,.75,cf.x);w=mix(w,vec3(.97,.98,.96),gl*dash*.85*smoothstep(.18,.4,d));
  // foam at the front
  if(ch>.5){float fo=1.-smoothstep(0.,.32,fr);float sp=step(.42,vn(p*vec2(16.,16.)+uC*3.));w=mix(w,vec3(.98,.99,.97),fo*sp);w=mix(w,hex(0x1B4B8F),(1.-smoothstep(0.,.03,abs(fr-.10)))*.8);}
  col=w;}
 // wood floor
 float wo=smoothstep(-.02,.03,dW+(vn(p*6.)-.5)*.12);col=mix(col,hex(0x93a45c),wo*.8);
 o=vec4(col,1.);}`}));
ground.frustumCulled=false;ground.renderOrder=0;
// ---- ribbons (strokes in the land)
function ribbon(pts,hw,frag,extra={},order=2){const P=resample(pts,.04);const n=P.length,pos=new Float32Array(n*2*3),uv=new Float32Array(n*2*2),ix=[];let s=0;for(let i=0;i<n;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;if(i)s+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);for(let k=0;k<2;k++){const v=k?1:-1;pos.set([P[i][0]-dy*hw*v-W/2,0,P[i][1]+dx*hw*v-H/2],(i*2+k)*3);uv.set([s,v],(i*2+k)*2);}if(i<n-1){const j=i*2;ix.push(j,j+1,j+2,j+1,j+3,j+2);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(ix);
 const m=new THREE.Mesh(g,new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,uniforms:{...U,uHW:{value:hw},uL:{value:s},...extra},vertexShader:`precision highp float;in vec3 position;in vec2 uv;uniform mat4 projectionMatrix,modelViewMatrix;out vec2 vUv;out vec2 p;void main(){vUv=uv;p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`precision highp float;in vec2 vUv;in vec2 p;out vec4 o;uniform float uT,uC,uB,uHW,uL;uniform sampler2D tF;${NOISE}${frag}`}));m.renderOrder=order;m.frustumCulled=false;return m;}
const scene=new THREE.Scene();scene.add(ground);
const riverFrag=`uniform float uCut;void main(){float s=vUv.x;float x=vUv.y*uHW;// cells across
 float hw=.17+.02*sin(s*3.1)+.012*(vn(vec2(s*5.,1.))-.5);float a=abs(x);float side=sign(x);
 // bank hatching outside
 float hs=s*15.+vn(vec2(s*4.,side*9.))*1.2;float len=.05+.10*vn(vec2(floor(hs)*3.7,side*5.));float hat=line(hs,.26)*step(hw,a)*smoothstep(hw+len,hw+len*.55,a)*step(.22,h21(vec2(floor(hs+.5),side)));
 float edge=1.-smoothstep(.012,.020,abs(a-hw)-(.006*vn(vec2(s*9.,side))));
 vec3 col=vec3(0.);float al=0.;
 float fr=uCut-s*1.;// dry when the emptying has passed: uCut grows
 fr+=(vn(vec2(s*6.,x*20.))-.5)*.12;
 float dry=step(uCut0(),s)*step(0.,fr+0.);
 if(a<hw){al=1.;vec3 bed=mix(hex(0xd9c690),hex(0xb8965a),smoothstep(0.,1.,vn(vec2(s*7.,x*26.))));bed=mix(bed,hex(0x7a6038),line(x*16.+vn(vec2(s*2.,x*9.)),.12)*.5*step(.45,vn(vec2(s*5.,x*30.))));bed*=mix(.80,1.,smoothstep(hw,hw*.4,a));
  vec3 w=mix(hex(0x77abc9),hex(0x4f8fb8),smoothstep(hw,0.,a));w*=.96+.08*vn(vec2(s*8.-uC*2.,x*30.));
  float u=x*24.+(vn(vec2(s*1.6-uC*.5,x*5.))-.5)*2.;float br=vn(vec2(s*2.6-uC*1.5,floor(u+.5)*7.1));w=mix(w,hex(0x1B4B8F),line(u+.5,.30)*smoothstep(.36,.42,br)*.9);float gl=vn(vec2(s*5.-uC*2.2,floor(u)*3.3+5.));w=mix(w,vec3(.96,.98,.97),smoothstep(.80,.86,gl)*(1.-line(u+.5,.6))*.8);
  col=mix(w,bed,dry);float f2=smoothstep(.22,0.,abs(fr))*step(uCut0(),s);col=mix(col,vec3(.97,.98,.95),f2*step(.5,vn(vec2(s*18.,x*40.)+uC*4.)));}
 vec3 ink=hex(0x2A2320);float k=max(edge,hat*.85);col=mix(col,ink,k);al=max(al,k);if(al<.01)discard;o=vec4(col,al);}`.replace(/uCut0\(\)/g,'.95');
const uCut={value:-1};scene.add(ribbon(river,.36,riverFrag,{uCut}));
// shore: outline + bank hatching, a broken piece (gap) in the middle bank
const shoreFrag=`uniform float uGa,uGb;void main(){float s=vUv.x,x=vUv.y*uHW;if(s>uGa&&s<uGb&&uT>-.5)discard;float th=.017+.010*vn(vec2(s*4.,3.));float edge=1.-smoothstep(th,th+.010,abs(x+(vn(vec2(s*6.,2.))-.5)*.018));float hs=s*17.+vn(vec2(s*4.,9.))*1.3;float len=.04+.11*vn(vec2(floor(hs)*3.7,5.));float hat=line(hs,.26)*step(0.,-x)*smoothstep(len,len*.55,-x)*step(.25,h21(vec2(floor(hs+.5),2.)));float k=max(edge,hat*.85);if(k<.01)discard;o=vec4(hex(0x2A2320),k);}`;
const outer=(()=>{// outer contour of A∪B
 const a=[[3.6,1.0],[4.4,.75],[5.35,.8],[6.3,.7],[7.2,.95],[7.6,1.7],[7.35,2.7],[6.6,3.2],[5.5,3.0],[4.8,3.3],[4.0,3.15],[3.45,2.4],[3.4,1.6]];return smooth(a,true);})();
scene.add(ribbon(outer,.17,shoreFrag,{uGa:{value:99},uGb:{value:99}}));
const bl=resample(bankLine,.04);scene.add(ribbon(bankLine,.17,shoreFrag,{uGa:{value:.72},uGb:{value:1.52}},3));
// ---- sprites from pen drawings, three boil frames
const CS=300;const names=['tree0','tree1','tree2','pine0','sheep','cottage','box','tuft0','tuft1','tuft2','postie','snowpine'];const at=document.createElement('canvas');at.width=CS*names.length;at.height=CS*3;const ac=at.getContext('2d');
const G=globalThis;function tuft(c,x,y,s){for(let k=-2;k<=2;k++)stroke(c,smooth([[x+k*s*.16,y],[x+k*s*.24,y-s*.4],[x+k*s*.42+s*.06,y-s*(.95-Math.abs(k)*.2)]]),s*.07,{col:'#66743b',alpha:.9,prof:taper,wob:.1});}
for(let b=0;b<3;b++)names.forEach((n,i)=>{ac.save();ac.beginPath();ac.rect(i*CS,b*CS,CS,CS);ac.clip();const x=i*CS+CS*.42,y=b*CS+CS*.88;setSeed(100+i);if(n.startsWith('tree'))tree(ac,x,y,CS*.80);else if(n==='pine0')pine(ac,x,y,CS*.82);else if(n==='sheep')sheep(ac,x,y,CS*.62);else if(n==='cottage')cottage(ac,x-CS*.32,y,CS*.62);else if(n==='box')letterbox(ac,x-CS*.05,y,CS*.62);else if(n.startsWith('tuft'))tuft(ac,x,y,CS*.5);ac.restore();});
const aT=new THREE.CanvasTexture(at);aT.generateMipmaps=true;aT.minFilter=THREE.LinearMipmapLinearFilter;aT.anisotropy=4;aT.premultiplyAlpha=true;aT.colorSpace=THREE.NoColorSpace;
const inst=[];const add=(n,x,y,s,sway=.0)=>inst.push([names.indexOf(n),x,y,s,sway,Math.random()]);
setSeed(5);const ins=(P,x,y)=>{let r=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])r=!r;}return r;};
for(let i=0;i<900;i++){const x=rr(-.5,W+.5),y=rr(-.4,H+.45);if(ins(outer,x,y))continue;let m=9;for(const p of river)m=Math.min(m,Math.hypot(p[0]-x,p[1]-y));if(m<.3||ins(woodP,x,y))continue;add('tuft'+(i%3),x,y,rr(.10,.19),1);}
for(let i=0;i<44;i++){let x,y,g=0;do{x=rr(-.1,1.7);y=rr(3.9,6.1);}while(!ins(woodP,x,y)&&g++<60);add(rr(0,1)<.25?'pine0':'tree'+(i%3),x,y,rr(.85,1.15),1);}
for(const [x,y] of[[.4,.3],[1.2,.1],[3.0,.2],[2.95,4.7],[7.9,4.2],[7.6,5.9],[4.6,.15],[5.2,5.7]])add('tree'+(Math.round(x*7)%3),x,y,rr(.9,1.05),1);
add('cottage',5.9,4.9,1.75);add('box',5.15,5.15,1.0);for(const [x,y] of[[.9,1.5],[1.3,1.9],[.5,2.2],[3.6,4.2],[4.1,4.5]])add('sheep',x,y,.62);
inst.sort((a,b)=>a[2]-b[2]);
const ig=new THREE.InstancedBufferGeometry();ig.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,0,0,1,0,0,1,1,0,0,1,0]),3));ig.setIndex([0,1,2,0,2,3]);const A=new Float32Array(inst.length*4),B2=new Float32Array(inst.length*2);inst.forEach((v,i)=>{A.set([v[1]-W/2,v[2]-H/2,v[3],v[0]],i*4);B2.set([v[4],v[5]],i*2);});ig.setAttribute('a',new THREE.InstancedBufferAttribute(A,4));ig.setAttribute('b',new THREE.InstancedBufferAttribute(B2,2));ig.instanceCount=inst.length;
const sp=new THREE.Mesh(ig,new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,transparent:true,depthTest:false,depthWrite:false,premultipliedAlpha:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{...U,tA:{value:aT}},vertexShader:`precision highp float;in vec3 position;in vec4 a;in vec2 b;uniform mat4 projectionMatrix,modelViewMatrix;uniform float uC,uB;out vec2 u;void main(){vec4 v=modelViewMatrix*vec4(a.x,0.,a.y,1.);vec2 o=(position.xy-vec2(.42,.12))*a.z;o.x+=b.x*max(0.,position.y-.12)*a.z*.045*sin(uC*1.7+a.x*1.3+a.y*.7+b.y*2.);v.xy+=o;gl_Position=projectionMatrix*v;u=vec2((a.w+position.x)/${names.length}.,(mod(uB+floor(b.y*3.),3.)+1.-position.y)/3.);u.y=1.-u.y;}`,fragmentShader:`precision highp float;in vec2 u;out vec4 o;uniform sampler2D tA;void main(){o=texture(tA,u);if(o.a<.01)discard;}`}));sp.renderOrder=10;sp.frustumCulled=false;scene.add(sp);
const cv=document.getElementById('c');const ren=new THREE.WebGLRenderer({canvas:cv,antialias:true,preserveDrawingBuffer:true});ren.setPixelRatio(1);ren.setSize(VW,VH,false);ren.outputColorSpace=THREE.LinearSRGBColorSpace;ren.setClearColor(0xF3EAD3);
const f=1830;const cam=new THREE.PerspectiveCamera(2*Math.atan(VH/2/f)*180/Math.PI,VW/VH,.1,100);cam.position.set(0,10.4,10.9-H/2);cam.rotation.x=-.98;cam.setViewOffset(VW,VH,-432,-20,VW,VH);
const pap=makePaper({tF,NOISE,U,river,outer,bankLine,W,H,PAD,uCut,woodP});ren.autoClear=false;
window.draw=(clock,t,cut)=>{U.uC.value=clock;U.uB.value=Math.floor(clock*5)%3;U.uT.value=t;uCut.value=cut;ren.clear();ren.render(scene,cam);ren.render(pap.scene,pap.cam);};
window.draw(+(q.get('c')||1),+(q.get('t')||-1),+(q.get('d')||-1));document.title='ok';
