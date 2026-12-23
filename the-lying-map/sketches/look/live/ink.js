// Quick look study: pen strokes, hatching, washes. Throwaway.
function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;}}
var R=rng(7);function setSeed(n){R=rng(n);}var rr=(a,b)=>a+(b-a)*R();
function n1(seed){const v=Array.from({length:64},()=>R()*2-1);return x=>{const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return v[i&63]*(1-u)+v[(i+1)&63]*u;}}
function resample(p,step){const o=[p[0]];let d=0;for(let i=1;i<p.length;i++){let a=p[i-1],b=p[i];let L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L===0)continue;let t=step-d;while(t<=L){o.push([a[0]+(b[0]-a[0])*t/L,a[1]+(b[1]-a[1])*t/L]);t+=step;}d=L-(t-step);}o.push(p[p.length-1]);return o;}
function smooth(pts,closed){// catmull-rom
 const o=[];const n=pts.length;const g=i=>closed?pts[(i+n)%n]:pts[Math.max(0,Math.min(n-1,i))];
 for(let i=0;i<(closed?n:n-1);i++){const a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);for(let k=0;k<8;k++){const t=k/8,t2=t*t,t3=t2*t;o.push([0.5*((2*b[0])+(-a[0]+c[0])*t+(2*a[0]-5*b[0]+4*c[0]-d[0])*t2+(-a[0]+3*b[0]-3*c[0]+d[0])*t3),0.5*((2*b[1])+(-a[1]+c[1])*t+(2*a[1]-5*b[1]+4*c[1]-d[1])*t2+(-a[1]+3*b[1]-3*c[1]+d[1])*t3)]);}}
 o.push(closed?o[0]:pts[n-1]);return o;}
// stroke with nib: w = max width, prof(t)->0..1
function stroke(c,pts,w,opt={}){const {col='#2A2320',alpha=.92,wob=.35,prof=t=>Math.min(1,Math.min(t,1-t)*6+.15),step=2}=opt;
 let p=resample(pts,step);if(p.length<2)return;const nx=n1(),ny=n1(),nw=n1();const N=p.length;
 const L=[],Q=[];for(let i=0;i<N;i++){const a=p[Math.max(0,i-1)],b=p[Math.min(N-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;const t=i/(N-1);
  const x=p[i][0]+nx(i*.13)*wob,y=p[i][1]+ny(i*.13)*wob;const hw=.5*w*prof(t)*(1+.22*nw(i*.21));L.push([x-dy*hw,y+dx*hw]);Q.push([x+dy*hw,y-dx*hw]);}
 c.save();c.globalAlpha=alpha;c.fillStyle=col;c.beginPath();c.moveTo(...L[0]);for(const q of L)c.lineTo(...q);for(let i=N-1;i>=0;i--)c.lineTo(...Q[i]);c.closePath();c.fill();c.restore();}
var swell=t=>Math.pow(Math.sin(Math.PI*Math.min(1,t*1.02)),.6)*.9+.1; var taper=t=>Math.min(1,t*8)*(1-t*.85); var full=t=>Math.min(1,Math.min(t,1-t)*12+.35);
function poly(c,pts){c.beginPath();c.moveTo(...pts[0]);for(const p of pts)c.lineTo(...p);c.closePath();}
// watercolour wash: several translucent offset layers, darker edge
function wash(c,pts,col,a=.55,off=[1.5,1]){const p=resample(pts.concat([pts[0]]),6);c.save();c.globalCompositeOperation='multiply';
 for(let k=0;k<3;k++){const nx=n1(),ny=n1();c.globalAlpha=a*.38;c.fillStyle=col;poly(c,p.map((q,i)=>[q[0]+off[0]+nx(i*.17)*2.2,q[1]+off[1]+ny(i*.17)*2.2]));c.fill();}
 c.globalAlpha=a*.55;c.strokeStyle=col;c.lineWidth=1.6;c.lineJoin='round';const nx=n1(),ny=n1();poly(c,p.map((q,i)=>[q[0]+off[0]+nx(i*.17)*1.6,q[1]+off[1]+ny(i*.17)*1.6]));c.stroke();c.restore();}
function hatch(c,pts,ang,sp,w,o={}){const {col='#2A2320',alpha=.8,from=0,to=1,jit=.25,brk=0}=o;c.save();poly(c,pts);c.clip();const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);const cx=(x0+x1)/2,cy=(y0+y1)/2,D=Math.hypot(x1-x0,y1-y0)/2;const dx=Math.cos(ang),dy=Math.sin(ang);
 for(let s=-D;s<=D;s+=sp*(1+rr(-jit,jit))){const f=(s+D)/(2*D);if(f<from||f>to)continue;const a=[cx-dy*s-dx*D,cy+dx*s-dy*D],b=[cx-dy*s+dx*D,cy+dx*s+dy*D];stroke(c,[a,b],w,{col,alpha,wob:.5,prof:full});}
 c.restore();}
