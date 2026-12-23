// pictographs
const INK='#2A2320',HAIR='#5b4c3e';
function tree(c,x,y,h,o={}){const {green='#7f9a4e',dark='#4d6a35'}=o;const r=h*.36,cy=y-h*.62;
 // ground shadow
 for(let i=0;i<6;i++){const yy=y+1+i*2.0;stroke(c,[[x-1+i*1.2,yy],[x+h*.42-i*2+rr(-3,3),yy+rr(-.6,.6)]],1.1,{col:HAIR,alpha:.65,prof:taper});}
 const n=11,pts=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2-1.57;const k=1+rr(-.10,.10);pts.push([x+Math.cos(a)*r*k*.95,cy+Math.sin(a)*r*k*1.06]);}
 const out=smooth(pts,true);
 c.save();c.fillStyle='#F3EAD3';poly(c,out);c.fill();c.restore();
 wash(c,out,green,.85,[1,1.5]);
 c.save();poly(c,out);c.clip();wash(c,smooth(pts.map(p=>[p[0]+r*.42,p[1]+r*.35]),true),dark,.75,[0,0]);c.restore();
 // trunk
 stroke(c,[[x-h*.035,y],[x-h*.03,y-h*.14],[x-h*.05,y-h*.3]],1.8,{prof:full});stroke(c,[[x+h*.045,y],[x+h*.035,y-h*.14],[x+h*.05,y-h*.3]],2.2,{prof:full});
 for(let i=0;i<4;i++)stroke(c,[[x+h*.01+i*.8,y-1-i],[x+h*.012+i*.8,y-h*.24]],.9,{alpha:.8,prof:full});
 // scalloped outline
 for(let i=0;i<out.length-1;){const len=7+Math.floor(rr(0,5));const a=out[i],b=out[Math.min(out.length-1,i+len)];const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;let nx=mx-x,ny=my-cy;const l=Math.hypot(nx,ny)||1;const bul=h*.045;const right=(mx-x)/r;stroke(c,smooth([a,[mx+nx/l*bul,my+ny/l*bul],b]),1.3+Math.max(0,right)*1.2+Math.max(0,(my-cy)/r)*.8,{prof:swell,wob:.2});i+=len;}
 // leaves
 for(let i=0;i<70;i++){const a=rr(0,6.28),q=Math.sqrt(R())*r*.92;const lx=x+Math.cos(a)*q,ly=cy+Math.sin(a)*q;const s=((lx-x)*.8+(ly-cy)*.6)/r;if(R()>.25+.75*Math.max(0,s+.45))continue;const w=h*.045;stroke(c,smooth([[lx-w,ly],[lx,ly+w*.7],[lx+w,ly-w*.1]]),1.0+Math.max(0,s)*.9,{prof:swell,wob:.1,alpha:.85});}
}
function pine(c,x,y,h){for(let i=0;i<5;i++){const yy=y+1+i*1.9;stroke(c,[[x+i,yy],[x+h*.34-i*2,yy]],1.1,{col:HAIR,alpha:.65,prof:taper});}
 const pts=[[x,y-h]];const T=5;for(let i=1;i<=T;i++){const yy=y-h+i*h*.84/T,w=h*.045+i*h*.045;pts.push([x+w,yy+h*.02]);if(i<T)pts.push([x+w*.55,yy-h*.005]);}for(let i=T;i>=1;i--){const yy=y-h+i*h*.84/T,w=h*.045+i*h*.045;if(i<T)pts.push([x-w*.55,yy-h*.005]);pts.push([x-w,yy+h*.02]);}
 c.save();c.fillStyle='#F3EAD3';poly(c,pts);c.fill();c.restore();wash(c,pts,'#5f8257',.9,[1,1]);
 stroke(c,[[x,y],[x,y-h*.16]],3.2,{prof:full});
 for(let i=1;i<pts.length;i++)stroke(c,[pts[i-1],pts[i]],pts[i][0]>x?2.0:1.2,{prof:swell,wob:.4});stroke(c,[pts[pts.length-1],pts[0]],1.2,{});
 for(let i=0;i<34;i++){const v=R(),yy=y-h+h*.1+v*h*.7,w=(h*.04+v*h*.2);const xx=x+rr(-.35,.95)*w;stroke(c,[[xx,yy],[xx+h*.03,yy+h*.06]],1.2,{prof:taper,alpha:.85});}}
function hill(c,x,y,w,h,o={}){const pts=smooth([[x-w*.5,y],[x-w*.32,y-h*.35],[x-w*.1,y-h*.92],[x+w*.06,y-h],[x+w*.2,y-h*.7],[x+w*.38,y-h*.25],[x+w*.55,y]]);
 const po=pts.concat([[x-w*.5,y]]);c.save();c.fillStyle='#F3EAD3';poly(c,po);c.fill();c.restore();wash(c,po,o.col||'#d7b26a',.75);
 c.save();poly(c,po);c.clip();const N=Math.floor(w/5);for(let i=0;i<N;i++){const t=i/N;const sx=x-w*.02+t*w*.5;const top=y-h*(1.02-Math.pow(t,1.15)*1.0);const L=h*rr(.28,.62)*(1-t*.35);stroke(c,smooth([[sx,top],[sx+L*.18,top+L*.5],[sx+L*.5,top+L]]),1.9*(1-t*.3),{prof:taper,wob:.3});}
 for(let i=0;i<N*.5;i++){const t=i/(N*.5);const sx=x-w*.08-t*w*.33;const top=y-h*(.95-t*.72);const L=h*rr(.08,.2);stroke(c,[[sx,top],[sx-L*.35,top+L]],1.1,{prof:taper,alpha:.7});}c.restore();
 stroke(c,pts,2.2,{prof:t=>.35+.65*Math.min(1,t*1.4)*Math.min(1,(1-t)*8+.2),wob:.5});}
function cottage(c,x,y,s,o={}){// front wall + side wall, thatch roof
 const w=s*.62,d=s*.42,h=s*.36,rh=s*.38;const A=[x,y],B=[x+w,y],C=[x+w+d*.75,y-d*.45],D=[x+w+d*.75,y-d*.45-h],E=[x+w,y-h],F=[x,y-h],G=[x+w*.5,y-h-rh],H=[x+w*.5+d*.75,y-h-rh-d*.45];
 for(let i=0;i<7;i++)stroke(c,[[x+w+i*3,y+1+i*1.7-2],[x+w+d*.75+s*.42-i*3,y-d*.45+4+i*2.4]],1.1,{col:HAIR,alpha:.6,prof:taper});
 const front=[A,B,E,G,F],side=[B,C,D,E],roof=[E,D,H,G];
 for(const p of[front,side,roof]){c.save();c.fillStyle='#F7EFDB';poly(c,p);c.fill();c.restore();}
 wash(c,front,'#efe0bd',.6,[0,0]);wash(c,side,'#cdb78c',.8,[0,0]);wash(c,roof,o.roof||'#b8793f',.95,[1,1]);
 hatch(c,side,1.35,4,1.1,{alpha:.75});hatch(c,side,-.35,6,.8,{alpha:.5});
 // thatch lines
 const n=12;for(let i=0;i<=n;i++){const t=i/n;const a=[G[0]+(H[0]-G[0])*t,G[1]+(H[1]-G[1])*t],b=[E[0]+(D[0]-E[0])*t,E[1]+(D[1]-E[1])*t];const f=rr(0,.25),g=rr(.7,1);stroke(c,[[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f],[a[0]+(b[0]-a[0])*g,a[1]+(b[1]-a[1])*g]],1.2,{prof:swell,alpha:.85});}
 const seg=[[A,B],[B,E],[F,A],[B,C],[C,D],[F,G],[G,E],[G,H],[H,D],[E,D]];for(const [a,b] of seg)stroke(c,[a,b],(a===B&&b===C)||(a===C)||(a===E&&b===D)||(a===G&&b===E)?2.6:1.8,{prof:full,wob:.5});
 // door + window
 const dx=x+w*.36,dw=w*.24,dh=h*.72;const door=[[dx,y],[dx+dw,y],[dx+dw,y-dh],[dx,y-dh]];wash(c,door,'#4a6a80',.95,[0,0]);for(let i=0;i<4;i++)stroke(c,[door[i],door[(i+1)%4]],1.4,{prof:full});stroke(c,[[dx+dw*.5,y],[dx+dw*.5,y-dh]],.9,{prof:full});
 const wx=x+w*.7,wy=y-h*.75,ws=w*.17;const win=[[wx,wy],[wx+ws,wy],[wx+ws,wy+ws],[wx,wy+ws]];c.save();c.fillStyle='#3a322c';poly(c,win);c.fill();c.restore();
 // chimney + smoke
 const q=[G[0]+(H[0]-G[0])*.7,G[1]+(H[1]-G[1])*.7];const ch=[[q[0]-4,q[1]+4],[q[0]+6,q[1]+2],[q[0]+6,q[1]-s*.17],[q[0]-4,q[1]-s*.17]];c.save();c.fillStyle='#F3EAD3';poly(c,ch);c.fill();c.restore();wash(c,ch,'#a5532e',.9,[0,0]);for(let i=0;i<4;i++)stroke(c,[ch[i],ch[(i+1)%4]],i===1?2.2:1.4,{prof:full});
 let sx=q[0]+1,sy=q[1]-s*.19;const sm=[[sx,sy]];for(let i=1;i<9;i++)sm.push([sx+Math.sin(i*1.25)*(3+i*1.5)+i*2.2,sy-i*s*.07]);stroke(c,smooth(sm),1.6,{prof:taper,col:HAIR,alpha:.8});stroke(c,smooth(sm.map((p,i)=>[p[0]+3+i*1.3,p[1]+2])),1.1,{prof:taper,col:HAIR,alpha:.6});}
function letterbox(c,x,y,s){for(let i=0;i<4;i++)stroke(c,[[x+i,y+i*1.6],[x+s*.6-i*2,y+i*1.6+1]],1.1,{col:HAIR,alpha:.6,prof:taper});
 stroke(c,[[x-2,y],[x-2,y-s*.55]],2.2,{prof:full});stroke(c,[[x+3,y],[x+3,y-s*.55]],2.8,{prof:full});
 const w=s*.62,h=s*.34,ty=y-s*.55;const front=smooth([[x-w*.3,ty],[x-w*.3,ty-h*.6],[x-w*.16,ty-h],[x+w*.02,ty-h],[x+w*.14,ty-h*.6],[x+w*.14,ty]]);const f=front.concat([[x-w*.3,ty]]);const d=w*.55;
 const side=[[x+w*.14,ty],[x+w*.14+d,ty-d*.35],[x+w*.14+d,ty-d*.35-h*.6],[x+w*.05+d,ty-d*.35-h*.98],[x-w*.04,ty-h],[x+w*.14,ty-h*.6]];
 for(const p of[side,f]){c.save();c.fillStyle='#F3EAD3';poly(c,p);c.fill();c.restore();}
 wash(c,side,'#B0301F',1.3,[0,0]);wash(c,side,'#D6402B',1,[0,0]);wash(c,f,'#D6402B',1.35,[0,0]);
 hatch(c,side,-.35,3.4,1.1,{alpha:.7});for(let i=0;i<side.length;i++)stroke(c,[side[i],side[(i+1)%side.length]],i<3?2.2:1.6,{prof:full});stroke(c,f,2,{prof:full});
 stroke(c,[[x-w*.2,ty-h*.55],[x+w*.05,ty-h*.55]],2.6,{prof:full});
 stroke(c,[[x+w*.35,ty-h*.5],[x+w*.35,ty-h*1.7]],2,{prof:full});const fl=[[x+w*.35,ty-h*1.7],[x+w*.72,ty-h*1.62],[x+w*.35,ty-h*1.3]];wash(c,fl,'#D6402B',1.4,[0,0]);for(let i=0;i<3;i++)stroke(c,[fl[i],fl[(i+1)%3]],1.5,{prof:full});}
function sheep(c,x,y,s,flip=1){for(let i=0;i<3;i++)stroke(c,[[x+i-s*.2,y+i*1.4],[x+s*.6-i*2,y+i*1.4+.5]],1,{col:HAIR,alpha:.55,prof:taper});for(const q of[-.24,-.1,.14,.27])stroke(c,[[x+q*s,y-s*.22],[x+q*s+1,y]],2,{prof:full});
 const pts=[];for(let i=0;i<10;i++){const a=i/10*6.283;pts.push([x+Math.cos(a)*s*.42,y-s*.4+Math.sin(a)*s*.24]);}const o=smooth(pts,true);c.save();c.fillStyle='#fbf6e8';poly(c,o);c.fill();c.restore();
 for(let i=0;i<o.length-1;i+=8){const a=o[i],b=o[Math.min(o.length-1,i+8)];const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;const nx=mx-x,ny=my-(y-s*.4),l=Math.hypot(nx,ny);stroke(c,smooth([a,[mx+nx/l*s*.07,my+ny/l*s*.07],b]),1.5+(my>y-s*.4?1:0),{prof:swell,wob:.1});}
 for(let i=0;i<9;i++){const a=rr(-.4,2.2);const q=rr(.1,.75);const px=x+Math.cos(a)*s*.42*q,py=y-s*.4+Math.sin(a)*s*.24*q;stroke(c,smooth([[px-3,py],[px,py+2.4],[px+3,py]]),1.1,{prof:swell,wob:.1});}
 const hx=x-flip*s*.5,hy=y-s*.5;const hp=smooth([[hx-flip*s*.12,hy+s*.12],[hx-flip*s*.1,hy-s*.04],[hx+flip*s*.02,hy-s*.1],[hx+flip*s*.1,hy],[hx+flip*s*.02,hy+s*.12]],true);c.save();c.fillStyle='#3a312b';poly(c,hp);c.fill();c.restore();stroke(c,[[hx+flip*s*.02,hy-s*.06],[hx+flip*s*.14,hy-s*.02]],2,{prof:taper});}
