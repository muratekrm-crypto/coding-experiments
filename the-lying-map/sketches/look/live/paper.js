// Paper study: the left half, reading the very same field texture as the land.
import * as THREE from 'three';
export function makePaper({tF,NOISE,U,river,outer,bankLine,W,H,PAD,uCut,woodP}){
 const S=91,OX=92,OY=196,PW=842,PH=976;// sheet px
 const scene=new THREE.Scene();const cam=new THREE.OrthographicCamera(0,1920,0,1080,-10,10);// y down
 const g=new THREE.Group();g.position.set(30,44,0);g.rotation.z=-.012;scene.add(g);
 // drop shadow
 const sh=new THREE.Mesh(new THREE.PlaneGeometry(PW+160,PH+160),new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,side:THREE.DoubleSide,transparent:true,depthTest:false,vertexShader:`in vec3 position;in vec2 uv;uniform mat4 projectionMatrix,modelViewMatrix;out vec2 u;void main(){u=(uv-.5)*vec2(${PW+160}.,${PH+160}.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`precision highp float;in vec2 u;out vec4 o;float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}void main(){float d=box(u,vec2(${PW/2}.,${PH/2}.));float a=.42*smoothstep(46.,-30.,d);o=vec4(.22,.14,.06,a);}`}));sh.position.set(PW/2+16,PH/2+18,-1);sh.renderOrder=20;g.add(sh);
 const M=(x,y)=>[OX-30+x*S,OY-44+y*S];
 const sheet=new THREE.Mesh(new THREE.PlaneGeometry(PW,PH),new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,transparent:true,depthTest:false,side:THREE.DoubleSide,uniforms:U,vertexShader:`in vec3 position;uniform mat4 projectionMatrix,modelViewMatrix;out vec2 u;void main(){u=position.xy+vec2(${PW/2}.,${PH/2}.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`precision highp float;in vec2 u;out vec4 o;uniform sampler2D tF;uniform float uT,uC,uB;${NOISE}
 vec4 F(vec2 q){return texture(tF,(q+${PAD.toFixed(1)})/vec2(${(W+2*PAD).toFixed(1)},${(H+2*PAD).toFixed(1)}));}
 float height(vec2 q){float h=0.;for(int i=0;i<2;i++){float x=i==0?281.:562.;h+=3.2*exp(-abs(q.x-x)/9.)*(i==0?1.:-1.);}h+=2.2*exp(-abs(q.y-488.)/9.);h+=5.*fbm(q*.004)+.5*vn(q*.35)+.25*vn(q*.9);return h;}
 void main(){
  vec2 e=min(u,vec2(${PW}.,${PH}.)-u);float dk=min(e.x,e.y)-1.5-2.6*vn(vec2(e.x<e.y?u.y:u.x)*.09)-1.2*vn(vec2(e.x<e.y?u.y:u.x)*.6);if(dk<0.)discard;
  vec3 pc=hex(0xF8F0DB);pc=mix(pc,hex(0xE9D8B1),smoothstep(.45,.85,fbm(u*.0045+4.))*.45);pc*=.982+.03*vn(u*vec2(.9,.25))+.012*vn(u*1.7);
  pc=mix(pc,hex(0xD9C39A),(1.-smoothstep(0.,26.,dk))*.35);
  vec2 q=(u-vec2(${OX-30}.,${OY-44}.))/${S}.;vec3 col=pc;
  if(q.x>0.&&q.y>0.&&q.x<${W}.&&q.y<${H}.){
   vec2 wob=(vec2(vn(q*6.),vn(q*6.+31.))-.5)*.05;vec4 f=F(q+wob);float dA=f.r,dAB=f.g,arr=f.b,dW=f.a;float inA=step(0.,dA),inAB=step(0.,dAB),ch=inAB*(1.-inA);
   float fr=uT-arr+(fbm(q*7.)-.5)*.75;float wet=max(inA,ch*step(0.,fr));float t2=clamp(uT/2.5,0.,1.);float d=inA>.5?mix(dA,dAB,smoothstep(0.,1.,t2)):min(dAB,max(fr*.8,0.));
   if(wet>.5){float gr=fbm(q*9.);float pool=fbm(q*1.6+2.);vec3 w=mix(hex(0x9cc4d6),hex(0x5f9bbd),smoothstep(.25,.75,pool*.7+gr*.35));w=mix(w,hex(0x3b7aa3),(1.-smoothstep(.0,.055,d))*.75);w=mix(w,hex(0x4a86ad),(1.-smoothstep(.0,.22,d))*.25);col*=mix(vec3(1.),w*1.04,.92);
    float dd=d+(vn(q*8.)-.5)*.03;float lu=log(1.+dd*9.)*2.35;float th=.17-.012*lu;float ln=line(lu+.5,max(.05,th))*step(.5,lu)*(1.-smoothstep(4.,5.5,lu));col=mix(col,hex(0x1B4B8F),ln*.62*smoothstep(.25,.32,vn(q*3.+floor(lu+.5)*13.)));}
   float wo=dW+(fbm(q*7.)-.5)*.10;if(wo>0.){float gr=fbm(q*8.+7.);vec3 w=mix(hex(0xc3cc8c),hex(0x93a75a),smoothstep(.3,.75,gr*.5+.5*fbm(q*1.7)));w=mix(w,hex(0x6f8a42),(1.-smoothstep(0.,.05,wo))*.7);col*=mix(vec3(1.),w*1.05,.95);}
  }
  float hx=height(u+vec2(1.,0.))-height(u-vec2(1.,0.)),hy=height(u+vec2(0.,1.))-height(u-vec2(0.,1.));float li=1.-(hx*.55+hy*.55)*.16;col*=clamp(li,.86,1.10);
  o=vec4(col,1.);}`}));sheet.position.set(PW/2,PH/2,0);sheet.renderOrder=21;g.add(sheet);
 // canvas layer: everything printed or lettered
 const cv=document.createElement('canvas');cv.width=PW;cv.height=PH;const c=cv.getContext('2d');c.translate(-30,-44);c.save();setSeed(21);
 const x0=OX,y0=OY,x1=OX+W*S,y1=OY+H*S;for(const o of[0,9,13]){const w=o===9?4.2:1.5;const q=[[x0-o,y0-o],[x1+o,y0-o],[x1+o,y1+o],[x0-o,y1+o]];for(let i=0;i<4;i++)stroke(c,[q[i],q[(i+1)%4]],w,{prof:()=>1,wob:.4});}
 c.fillStyle='#2A2320';for(let i=0;i<W*2;i+=2){const x=x0+i*S/2;c.fillRect(x,y0-8,S/2,6);c.fillRect(x+S/2,y1+3,S/2,6);}for(let i=0;i<H*2;i+=2){const y=y0+i*S/2;c.fillRect(x0-8,y,6,S/2);c.fillRect(x1+3,y+S/2,6,S/2);}
 const mp=p=>p.map(a=>[OX+a[0]*S,OY+a[1]*S]);stroke(c,mp(outer),2.1,{prof:()=>1});
 const ins=(P,x,y)=>{let r=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])r=!r;}return r;};
 const dt=mp(resample(woodP,.05));for(let i=0;i<dt.length;i+=3)stroke(c,dt.slice(i,i+2),2.2,{prof:()=>1});
 for(let i=0;i<20;i++){let x,y,k=0;do{x=rr(.15,1.5);y=rr(4.2,5.9);}while(!ins(woodP,x,y)&&k++<50);tree(c,OX+x*S,OY+y*S,31);}
 caps(c,'LAKE',OX+4.45*S,OY+2.2*S,31,{sp:11,col:'#17396b'});caps(c,'WOOD',OX+.82*S,OY+5.15*S,24,{sp:7,col:'#33491f'});
 letterbox(c,OX+5.15*S,OY+5.15*S,40);cottage(c,OX+5.4*S,OY+5.0*S,46);
 {const q=[OX+1.2*S,OY+2.4*S];stroke(c,[[q[0],q[1]],[q[0],q[1]-34]],2.2,{prof:()=>1});const f=[[q[0],q[1]-35],[q[0]-58,q[1]-34],[q[0]-50,q[1]-25],[q[0]-58,q[1]-15],[q[0],q[1]-16]];c.fillStyle='#D6402B';poly(c,f);c.fill();for(let i=0;i<5;i++)stroke(c,[f[i],f[(i+1)%5]],1.3,{prof:full});caps(c,'HERE',q[0]-25,q[1]-20,11,{sp:2.5,col:'#fff7ea'});c.beginPath();c.arc(q[0],q[1],3.4,0,7);c.fillStyle='#2A2320';c.fill();}
 caps(c,'YOU NEVER COULD WAIT FOR A FERRY',300,806,13,{sp:2.6,col:'#6E6457'});c.restore();
 const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.NoColorSpace;tx.minFilter=THREE.LinearFilter;tx.generateMipmaps=false;tx.flipY=false;tx.premultiplyAlpha=true;
 const pr=new THREE.Mesh(new THREE.PlaneGeometry(PW,PH),new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,transparent:true,depthTest:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{t:{value:tx}},vertexShader:`in vec3 position;in vec2 uv;uniform mat4 projectionMatrix,modelViewMatrix;out vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`precision highp float;in vec2 u;out vec4 o;uniform sampler2D t;void main(){o=texture(t,u);}`}));pr.position.set(PW/2,PH/2,0);pr.renderOrder=23;g.add(pr);
 // fresh ink ribbons
 function ink(pts,hw,frag,extra,order){const P=resample(mp(pts).map(a=>[a[0]-30,a[1]-44]),3);const n=P.length,pos=new Float32Array(n*6),uv=new Float32Array(n*4),ix=[];let s=0;for(let i=0;i<n;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;if(i)s+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);for(let k=0;k<2;k++){const v=k?1:-1;pos.set([P[i][0]-dy*hw*v,P[i][1]+dx*hw*v,0],(i*2+k)*3);uv.set([s,v*hw],(i*2+k)*2);}if(i<n-1){const j=i*2;ix.push(j,j+1,j+2,j+1,j+3,j+2);}}
  const ge=new THREE.BufferGeometry();ge.setAttribute('position',new THREE.BufferAttribute(pos,3));ge.setAttribute('uv',new THREE.BufferAttribute(uv,2));ge.setIndex(ix);const m=new THREE.Mesh(ge,new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,transparent:true,depthTest:false,side:THREE.DoubleSide,uniforms:{...U,uL:{value:s},...extra},vertexShader:`in vec3 position;in vec2 uv;uniform mat4 projectionMatrix,modelViewMatrix;out vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`precision highp float;in vec2 u;out vec4 o;uniform float uT,uC,uB,uL;${NOISE}${frag}`}));m.renderOrder=order;m.frustumCulled=false;g.add(m);}
 const fresh=`uniform float uCut,uGa,uGb;void main(){float s=u.x,x=u.y;if(s>uGa&&s<uGb)discard;float ss=s/${S}.;
  float hw=5.4+1.1*(vn(vec2(s*.035,2.))-.5)*2.+.5*(vn(vec2(s*.2,5.))-.5);float en=min(min(s,uL-s),min(abs(s-uGa),abs(s-uGb)));hw*=smoothstep(-2.,9.,en);
  // beads where the pen paused at each point
  float a=abs(x)+ (vn(vec2(s*.3,x*.4))-.5)*.7;float k=1.-smoothstep(hw-.9,hw+.4,a);if(k<.01)discard;
  float fr=uCut-ss+(vn(vec2(s*.12,x*.5))-.5)*.25;float dry=step(.95,ss)*smoothstep(0.,.35,fr);
  vec3 c=mix(hex(0x1c4f9a),hex(0x133a75),smoothstep(hw*.35,hw,a));c=mix(c,hex(0x2a63b4),(1.-smoothstep(0.,hw*.6,abs(x+hw*.1)))*.45*vn(vec2(s*.05,9.)));
  float hl=(1.-smoothstep(.5,1.5,abs(x+hw*.38)))*smoothstep(.34,.55,vn(vec2(s*.045,1.)));c=mix(c,vec3(.80,.90,1.),hl*.85);
  // dry: the water has gone, the line goes pale and hollow
  float rim=smoothstep(hw-2.1,hw-1.0,a);vec4 dr=vec4(mix(hex(0xd9d9cf),hex(0x2f5f9e),rim),mix(.42,.95,rim));vec4 wt=vec4(c,1.);vec4 r=mix(wt,dr,dry);o=vec4(r.rgb,r.a*k);}`;
 const no={value:-99};ink(river.map(p=>[p[0],Math.min(6,Math.max(0,p[1]))]),9,fresh,{uCut,uGa:no,uGb:no},24);
 const gA={value:.72*S},gB={value:1.52*S};ink(bankLine,9,fresh.replace('uniform float uCut,uGa,uGb;','uniform float uCut,uGa,uGb;'),{uCut:{value:99},uGa:gA,uGb:gB},24);
 return {scene,cam,g};}
