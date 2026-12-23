import { SURFACE } from '../render/glsl.js';
import { GND_GLSL } from './ground.js';

// The surface of a runway, metre by metre: asphalt laid in strips, repairs, sealed cracks,
// rubber where aircraft touch down, and markings to the real dimensions in worn paint.
export const RUNWAY_VERT = SURFACE + /* glsl */`
in vec3 position; in vec2 aST; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vRel; out vec2 vST;
void main(){ vec3 r=(modelMatrix*vec4(position,1.)).xyz; r.y+=.02+length(r)*7e-4; vRel=r; vST=aST; gl_Position=projectionMatrix*viewMatrix*vec4(bend(r),1.); }`;

// how far a pixel w wide lies between a and b; the same for a row of dashes d long every p
export const SPAN_GLSL = /* glsl */`
float sp(float x,float a,float b,float w){ w=max(w,1e-3); return clamp((min(x+w*.5,b)-max(x-w*.5,a))/w,0.,1.); }
float pl(float x,float p,float d,float w){ x/=p; w=max(w/p,1e-4); d/=p; float a=x-w*.5,b=x+w*.5; return clamp((floor(b)*d+min(fract(b),d)-floor(a)*d-min(fract(a),d))/w,0.,1.); }
`;

export const RUNWAY_FRAG = SURFACE + GND_GLSL + SPAN_GLSL + /* glsl */`
in vec3 vRel; in vec2 vST; out vec4 o; uniform vec4 uR,uKind,uLL[2]; uniform vec3 uA,uB,uTone; uniform vec2 uDir; uniform sampler2D tGlyph;
float gl(float d,vec2 q){ if(d<0.||q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 0.; return textureGrad(tGlyph,vec2((d*78.+q.x*78.)/1024.,q.y),dFdx(q)*vec2(.076,1.),dFdy(q)*vec2(.076,1.)).r; }
float ends(float s,float t,vec3 id,vec2 w){ // s metres in from this threshold, t to the right when landing
  float W=uR.y,a=abs(t),m=0.; float hw=W*.5-1.2;
  m=max(m,sp(s,0.,3.,w.y)*step(a,hw)); float n=W>50.?8.:W>40.?6.:4., pitch=(hw-1.)/n; float k=(a-1.)/pitch; m=max(m,sp(s,6.,51.,w.y)*step(1.,a)*step(a,hw)*sp(fract(k)*pitch,0.,pitch*.56,w.x));
  float gh=W>30.?18.:12., gw=W>30.?6.:4.; float gy=(s-(id.z<0.?61.:61.+gh+6.))/gh; m=max(m,gl(id.x,vec2((t+gw+1.)/gw,gy))); m=max(m,gl(id.y,vec2((t-1.)/gw,gy))); if(id.z>=0.) m=max(m,gl(id.z,vec2((t+gw*.5)/gw,(s-61.)/gh)));
  if(uKind.x>.5){ m=max(m,sp(s,305.,350.,w.y)*sp(a,W*.16,W*.16+(W>50.?9.1:6.),w.x)); for(int i=0;i<5;i++){ float c=i==0?150.:i==1?457.:i==2?610.:i==3?762.:914.; float nb=i==0?3.:i<3?2.:1.; float b=(a-W*.16)/3.; m=max(m,sp(s,c,c+22.5,w.y)*step(0.,b)*step(b,nb)*sp(fract(b)*3.,0.,1.8,w.x)); } }
  return m;
}
void main(){
  float s=vST.x,t=vST.y,L=uR.x,W=uR.y,dist=length(vRel); vec2 p=vec2(s,t),dx=dFdx(p),dy=dFdy(p),w=vec2(max(abs(dx.y),abs(dy.y)),max(abs(dx.x),abs(dy.x)))*1.1; // width of a pixel across and along
  float fp=sqrt(length(dx)*length(dy)+1e-6),k=smoothstep(1.4,.22,fp)*uGnd; vec3 V=-vRel/dist;
  float n=texture(tNoise,p*vec2(.006,.021)).r,n2=texture(tNoise,p*.09).g; vec4 n3=texture(tNoise,p*.61);
  // strips one paver wide, each of its own shade, and here and there a piece cut out and filled again
  float lw=W>40.?7.62:3.81,li=floor(t/lw),ls=t-li*lw,ci=floor(s/47.); vec3 h=hash32(vec2(ci+L,li+W));
  vec3 a=uTone*(.80+.30*n+.12*(n2-.5))*(1.+.20*(hash11(li*7.3+L)-.5)*smoothstep(9.,2.,w.x))*(1.+.10*(hash12(vec2(floor(s/183.+hash11(li+3.)),li))-.5));
  if(h.x<.16){ float a0=3.+h.y*16.,b0=a0+5.+h.z*20.,x=s-ci*47.,in_=sp(x,a0,b0,w.y)*sp(ls,.35,lw-.35,w.x),rim=max(max(lineCov(x-a0,.05,w.y),lineCov(x-b0,.05,w.y))*step(.35,ls)*step(ls,lw-.35),max(lineCov(ls-.35,.05,w.x),lineCov(ls-lw+.35,.05,w.x))*step(a0,x)*step(x,b0)); a*=mix(1.,h.y>.35?.70:1.26,in_)*(1.-.45*rim); }
  // joints, and cracks somebody ran a line of tar along
  float jn=min(ls,lw-ls)+(texture(tNoise,vec2(s*.093,li*.37)).g-.5)*.06,js=(.5-abs(fract(s/91.4)-.5))*91.4; float jo=max(lineCov(jn,.035,w.x),lineCov(js,.03,w.y)*.8);
  { vec2 q=p*vec2(.0061,.031)+L*.001; float v=texture(tNoise,q).g,g=length(vec2(dFdx(v),dFdy(v)))/fp; jo=max(jo,lineCov((v-.5)/max(g,2e-3),.028,fp)*smoothstep(.50,.66,texture(tNoise,p*.0053+.21).r)*smoothstep(2.,.5,fp)*.85); }
  a*=1.-.5*jo;
  vec2 tl=vec2(0.); float gr=1.,hi=.5; if(k>0.){ vec4 g1=gnd(G_ASPHALT,p/6.5,dx/6.5,dy/6.5),g2=gnd(G_ASPHALT,p.yx/21.+.3,dx.yx/21.,dy.yx/21.); gr=g1.r*mix(1.,g2.r,.45); hi=g1.g; tl=(g1.ba*.55+g2.ab*.2)*k; a*=mix(1.,gr,.9*k); }
  // rubber: thousands of streaks to both sides of the middle line, thickest where the wheels first touch
  float rub=0.; if(uKind.x>.5){ float d=min(s,L-s),env=smoothstep(70.,330.,d)*smoothstep(1300.,560.,d),x=abs(t),sd=exp(-pow((x-4.4)/3.4,2.))+.45*exp(-pow(t/11.,2.)); float st=texture(tNoise,vec2(s*.0023,t*.37)).r*.6+texture(tNoise,vec2(s*.0061+.4,t*1.13)).g*.4; rub=clamp(env*sd*(.35+1.15*smoothstep(.36,.62,st)),0.,.92); }
  else rub=.35*exp(-pow((abs(t)-1.4)/1.6,2.))*(.4+.9*texture(tNoise,vec2(s*.004,t*.5)).r);
  a=mix(a,vec3(.026,.026,.028)*mix(1.,gr,.5*k),rub);
  // paint: edges a little ragged, chips gone from the high stones, dirt and rubber on top
  vec2 q=p+(n3.rg-.5)*.045*k; float m=ends(q.x,q.y,uA,w)+ends(L-q.x,-q.y,uB,w); m=max(m,sp(abs(abs(q.y)-W*.5+.6),-.1,W>40.?.45:.25,w.x)); float in0=uA.z>=0.?115.:92.; m=max(m,sp(abs(q.y),-.1,W>40.?.45:.3,w.x)*step(in0,s)*step(in0,L-s)*pl(q.x-in0,61.,36.6,w.y));
  float wear=mix(.95,.42+.58*smoothstep(.20,.40,n3.a*.36+texture(tNoise,p*.047).b*.30+hi*.40),k); m=clamp(m,0.,1.)*wear;
  a=mix(a,vec3(.70,.70,.665)*(.74+.34*n2)*mix(1.,gr,.45*k)*(1.-.2*jo),m*(1.-.62*rub));
  a*=mix(1.,.62,uWet);
  vec3 N=normalize(vec3(uDir.x*tl.x-uDir.y*tl.y,1.,uDir.y*tl.x+uDir.x*tl.y)),U=vec3(0.,1.,0.); float sh=sunShadow(vRel,U)*cloudShade(vRel); vec3 c=a*(uSunCol/PI*max(dot(N,uSunDir),0.)*sh+skyIrr(N)); float F=pow(1.-max(V.y,0.),5.); c+=skyMir(reflect(-V,normalize(mix(N,U,.6))))*F*(.10+uWet*.6);
  vec3 ll=vec3(0.); if(uLL[0].w>0.){ vec3 e=uLL[0].xyz-(uCam+vRel); float d=length(e); e/=d; ll=vec3(1.,.93,.8)*uLL[0].w*smoothstep(.93,.985,dot(-e,uLL[1].xyz))*max(dot(N,e),0.)/(d*d); } c+=a*(ll+vec3(1.,.8,.55)*uNight*.012);
  o=vec4(aerial(c,vRel),1.);
}`;
