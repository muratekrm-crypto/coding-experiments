# fronts, walls, doors and windows of Bay Area houses, modelled in metres and photographed straight on.
# python facade.py outdir size samples threads name...      x right, z up, towards the street is -y
import sys; sys.path.insert(0,'bake'); from lib import *
import random
out,size,spp,thr=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]); names=sys.argv[5:]; os.makedirs(out,exist_ok=True); s=fresh(spp,thr); s.cycles.pixel_filter_type='BLACKMAN_HARRIS'; R=random.Random(3)
WHITE=(.80,.79,.76); PAINT=(.80,.80,.80)
class M:   # what a surface is: colour, does it take the paint of the house, is it glass
    def __init__(s,col,paint=0,glass=0,tex=None,ts=1.,bump=0): s.col=col; s.paint=paint; s.glass=glass; s.tex=tex; s.ts=ts; s.mats={}
W_=M(PAINT,1); T_=M(WHITE); T2=M((.62,.61,.58)); DK=M((.035,.036,.04)); GL=M((.050,.058,.066),0,1); GL2=M((.075,.085,.095),0,1); CU=M((.42,.40,.36),0,.8); CU2=M((.30,.27,.22),0,.8); BL=M((.50,.50,.48),0,.8); BL2=M((.40,.405,.41),0,.8); ST=M((.40,.39,.37)); IR=M((.05,.05,.055)); WD=M((.20,.105,.05)); BRK=M((.30,.13,.085),0,0,'assets/ph/painted_brick/Diffuse.jpg',2.4); CON=M((.42,.41,.385)); SHG=M((.23,.16,.105)); STONE=M((.52,.49,.43)); MET=M((.50,.52,.53),1)
V={}
def reset(): V.clear(); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.type=='MESH']; [bpy.data.meshes.remove(m) for m in list(bpy.data.meshes)]
def add(m,vs,fs): a=V.setdefault(m,[[],[]]); b=len(a[0]); a[0]+=vs; a[1]+=[tuple(b+i for i in f) for f in fs]
wrap=[0.,0.]
def box(m,x0,x1,y0,y1,z0,z1,w=True):
    for dx in ((-wrap[0],0,wrap[0]) if w and wrap[0] else (0,)):
        for dz in ((-wrap[1],0,wrap[1]) if w and wrap[1] else (0,)):
            if x1+dx<-.6 or x0+dx>CW+.6 or z1+dz<-.6 or z0+dz>CH+.6: continue
            X0,X1,Z0,Z1=x0+dx,x1+dx,z0+dz,z1+dz; add(m,[(X0,y0,Z0),(X1,y0,Z0),(X1,y1,Z0),(X0,y1,Z0),(X0,y0,Z1),(X1,y0,Z1),(X1,y1,Z1),(X0,y1,Z1)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)])
def poly(m,pts,flip=False): add(m,pts,[tuple(range(len(pts)))[::-1] if flip else tuple(range(len(pts)))])
CW=CH=1
# ---- walls with holes: strips around the openings
def wall(m,x0,x1,z0,z1,holes,y=0.,kind='flat',t=.3):
    xs=sorted({x0,x1,*[v for h in holes for v in (h[0],h[1])]}); zs=sorted({z0,z1,*[v for h in holes for v in (h[2],h[3])]})
    xs=[v for v in xs if x0<=v<=x1]; zs=[v for v in zs if z0<=v<=z1]
    for i in range(len(xs)-1):
        for j in range(len(zs)-1):
            cx=(xs[i]+xs[i+1])/2; cz=(zs[j]+zs[j+1])/2
            if any(h[0]<cx<h[1] and h[2]<cz<h[3] for h in holes): continue
            a,b,c,d=xs[i],xs[i+1],zs[j],zs[j+1]
            if kind=='board':
                p=.145; k=math.floor(c/p)
                while k*p<d-1e-4:
                    lo=max(c,k*p); hi=min(d,(k+1)*p); f=lambda z: y-.022*(1-(z/p-k)); add(m,[(a,f(lo),lo),(b,f(lo),lo),(b,f(hi)-.0,hi),(a,f(hi),hi)],[(0,1,2,3)]); add(m,[(a,f(k*p),k*p),(b,f(k*p),k*p),(b,y,k*p),(a,y,k*p)],[(3,2,1,0)]) if lo==k*p else None; k+=1
            else: box(m,a,b,y,y+t,c,d,False)
    for h in holes: # the reveal
        a,b,c,d=h[:4]; dp=.16; poly(m,[(a,y,c),(a,y+dp,c),(a,y+dp,d),(a,y,d)]); poly(m,[(b,y+dp,c),(b,y,c),(b,y,d),(b,y+dp,d)]); poly(m,[(a,y,d),(a,y+dp,d),(b,y+dp,d),(b,y,d)]); poly(m,[(a,y+dp,c),(a,y,c),(b,y,c),(b,y+dp,c)])
def room(a,b,c,d,y): # what one sees through the pane
    q=R.random()
    if q<.30: # blind, pulled down some way
        k=c+(d-c)*(0 if R.random()<.5 else R.uniform(.2,.6)); m=R.choice((BL,BL2)); n=max(3,int((d-k)/.07)); [box(m,a,b,y+.02+.012*(i%2),y+.04,k+(d-k)*i/n,k+(d-k)*(i+1)/n,False) for i in range(n)]; box(GL,a,b,y+.05,y+.06,c,d,False)
    elif q<.66: # curtains
        m=R.choice((CU,CU2,CU)); w=(b-a)*R.uniform(.18,.5)
        for x0,x1 in ((a,a+w),(b-w,b)):
            n=max(3,int((x1-x0)/.06)); [box(m,x0+(x1-x0)*i/n,x0+(x1-x0)*(i+1)/n,y+.02+.015*(i%2),y+.05,c,d,False) for i in range(n)]
        box(R.choice((GL,GL2)),a,b,y+.06,y+.07,c,d,False)
    else: box(R.choice((GL,GL2)),a,b,y+.05,y+.06,c,d,False)
def sash(a,b,c,d,y,kind='hung',f=T_):   # frame and glazing in an opening
    t=.055; g=y+.06
    box(f,a,a+t,g-.03,g+.05,c,d,False); box(f,b-t,b,g-.03,g+.05,c,d,False); box(f,a+t,b-t,g-.03,g+.05,d-t,d,False); box(f,a+t,b-t,g-.03,g+.05,c,c+t*1.3,False)
    if kind=='hung': m=(c+d)/2; box(f,a+t,b-t,g-.02,g+.05,m-.03,m+.03,False)
    elif kind=='slide': m=(a+b)/2; box(f,m-.03,m+.03,g-.02,g+.05,c+t,d-t,False)
    elif kind=='pic': m=a+(b-a)*.25; n=b-(b-a)*.25; [box(f,q-.03,q+.03,g-.02,g+.05,c+t,d-t,False) for q in (m,n)]
    elif kind=='grid':
        for i in range(1,3): x=a+(b-a)*i/3; box(f,x-.015,x+.015,g,g+.04,c+t,d-t,False)
        for i in range(1,4): z=c+(d-c)*i/4; box(f,a+t,b-t,g,g+.04,z-.015,z+.015,False)
    elif kind=='bars':
        n=max(2,round((b-a)/.9)); [box(f,a+(b-a)*i/n-.03,a+(b-a)*i/n+.03,g-.02,g+.05,c+t,d-t,False) for i in range(1,n)]; box(f,a+t,b-t,g-.02,g+.05,d-(d-c)*.28-.025,d-(d-c)*.28+.025,False)
    room(a+t,b-t,c+t,d-t,g+.03)
def trim(a,b,c,d,y,f=T_,w=.11,hood=0):
    box(f,a-w,a,y-.045,y+.01,c-.02,d+w,False); box(f,b,b+w,y-.045,y+.01,c-.02,d+w,False); box(f,a,b,y-.045,y+.01,d,d+w,False); box(f,a-w-.04,b+w+.04,y-.11,y+.01,c-.09,c-.02,False)
    if hood: box(f,a-w-.08,b+w+.08,y-.20,y+.01,d+w+.02,d+w+.10,False); box(f,a-w-.03,b+w+.03,y-.13,y+.01,d+w-.04,d+w+.02,False)
def win(a,b,c,d,y=0.,kind='hung',f=T_,tr=1,hood=0): sash(a,b,c,d,y+.03,kind,f); trim(a,b,c,d,y,f,hood=hood) if tr else box(f,a-.05,b+.05,y-.07,y+.01,c-.07,c,False)
# a wall that turns: the same things drawn on a plane set at an angle
def turned(fn,x,y,ang):
    keep=dict(V); V.clear(); fn(); new=dict(V); V.clear(); V.update(keep); ca,sa=math.cos(ang),math.sin(ang)
    for m,(vs,fs) in new.items(): add(m,[(x+px*ca-py*sa,y+px*sa+py*ca,pz) for px,py,pz in vs],fs)
def bay(x0,x1,z0,z1,wins,dep=.85,cut=.75,kind='board',f=T_,wk='hung',hood=0): # angled bay window
    c,d=wins; L=math.hypot(cut,dep); a=math.atan2(dep,cut)
    mid=x1-x0-2*cut; wall(W_,x0+cut,x1-cut,z0,z1,[(x0+cut+.22,x1-cut-.22,c,d)],-dep,kind); win(x0+cut+.22,x1-cut-.22,c,d,-dep,wk,f,1,hood)
    def side(): wall(W_,0,L,z0,z1,[(.24,L-.24,c,d)],0,kind); win(.24,L-.24,c,d,0,wk,f,1,hood)
    turned(side,x0,0,-a); turned(side,x1-cut,-dep,a)
    for x,y in ((x0+cut,-dep),(x1-cut,-dep)): box(f,x-.05,x+.05,y-.05,y+.05,z0,z1,False)
def belt(z,h=.16,d=.12,f=T_,x0=-.1,x1=None): box(f,x0,x1 if x1 is not None else CW+.1,-d,.02,z,z+h,False)
def bracket(x,z,h=.35,d=.28,f=T_,y=0.): box(f,x-.06,x+.06,y-d,y,z-h*.45,z,False); box(f,x-.05,x+.05,y-d*.55,y,z-h,z-h*.45,False)
def door(a,b,z,h,col=None,glass=False,rec=.5,steps=0):
    m=M(col or R.choice(((.16,.05,.035),(.05,.09,.13),(.12,.075,.04),(.045,.045,.05),(.06,.11,.075)))); box(DK,a-.02,b+.02,rec+.09,rec+.1,z,z+h,False); box(m,a,b,rec,rec+.05,z,z+h,False)
    n=2 if not glass else 1; [box(m,a+.12+(b-a-.12)/n*i,a+(b-a-.12)/n*(i+1),rec-.02,rec+.01,z+.15,z+h*.42,False) for i in range(n)]; box(GL if glass else m,a+.12,b-.12,rec-.02 if not glass else rec-.005,rec+.01,z+h*.5,z+h-.18,False); box(M((.55,.42,.15)),b-.1,b-.06,rec-.05,rec,z+h*.45,z+h*.48,False)
def garage(a,b,z0,z1,col=None,rec=.18,lites=False,m=None):
    m=m or M(col or R.choice(((.78,.77,.74),(.70,.68,.62),(.78,.77,.74),(.22,.13,.07),(.45,.46,.47)))); n=4; h=(z1-z0)/n
    for i in range(n):
        box(m,a,b,rec,rec+.05,z0+h*i+.012,z0+h*(i+1)-.006,False)
        k=max(3,round((b-a)/.75)); w=(b-a)/k
        for j in range(k): box(GL if lites and i==n-1 else m,a+w*j+.07,a+w*(j+1)-.07,rec-.022,rec+.01,z0+h*i+.09,z0+h*(i+1)-.09,False)
    box(DK,a-.02,b+.02,rec+.06,rec+.08,z0,z1,False)
def recess(a,b,z0,z1,dp,m=W_): # side walls and ceiling of a porch
    poly(m,[(a,0,z0),(a,dp,z0),(a,dp,z1),(a,0,z1)]); poly(m,[(b,dp,z0),(b,0,z0),(b,0,z1),(b,dp,z1)]); poly(m,[(a,0,z1),(a,dp,z1),(b,dp,z1),(b,0,z1)]); box(ST,a,b,0,dp+.1,z0-.1,z0,False); box(m,a,b,dp+.1,dp+.15,z0,z1,False)
def stair(a,b,z,n=5,rise=.17): [box(ST,a,b,-.0+(i-n)*.24*.4,.4,z-rise*(n-i),z-rise*(n-i-1),False) for i in range(n)]
def rail(a,b,z,y,h=1.,m=IR,st=.13): box(m,a,b,y-.02,y+.02,z+h-.05,z+h,False); box(m,a,b,y-.015,y+.015,z+.05,z+.09,False); n=int((b-a)/st); [box(m,a+(b-a)*i/n-.011,a+(b-a)*i/n+.011,y-.01,y+.01,z+.05,z+h,False) for i in range(n+1)]
# ---- the pictures
def siding():
    global CW,CH; CW,CH=6.8,5.8; H=[]
    for i in range(2):
        for j in range(2): a=.95+3.4*i+R.uniform(-.0,.0); H.append((a,a+1.05,j*2.9+.85,j*2.9+2.4))
    wall(W_,-.5,CW+.5,0,CH,H,0,'board'); [win(*h,0,'hung',T_,1,0) for h in H]; [box(W_,x-.05,x+.05,-.03,.02,0,CH,False) for x in (0,CW)]
def stucco():
    global CW,CH; CW,CH=7.2,5.8; H=[(.9,2.5,.95,2.2),(4.65,5.65,1.0,2.25),(.9,2.5,3.85,5.1),(4.65,5.65,3.9,5.15)]; wall(W_,-.5,CW+.5,0,CH,H); [win(*h,0,'slide' if h[1]-h[0]>1.3 else 'hung',M((.72,.72,.70)) if i%2 else M((.16,.15,.14)),0) for i,h in enumerate(H)]
def shingle():
    global CW,CH; CW,CH=6.8,5.8; H=[(1.05,2.2,.9,2.35),(4.5,5.6,.9,2.35),(1.05,2.2,3.8,5.25),(4.5,5.6,3.8,5.25)]; wall(SHG,0,CW,0,CH,H,.02)
    r=0; z=0
    while z<CH-.01:
        x=-.3
        while x<CW+.3:
            w=R.uniform(.09,.2); cx=x+w/2
            if not any(h[0]-.02<cx<h[1]+.02 and h[2]-.12<z<h[3] for h in H): g=R.uniform(.7,1.25); m=SH[R.randrange(len(SH))]; dy=R.uniform(0,.008); add(m,[(x+.004,-.02-dy,z),(x+w-.004,-.02-dy,z),(x+w-.004,.012,z+.19),(x+.004,.012,z+.19),(x+.004,.02,z),(x+w-.004,.02,z)],[(0,1,2,3),(1,0,4,5)])
            x+=w
        z+=CH/40
    [win(*h,0,'hung',T_,1) for h in H]
SH=[M((.23*k,.165*k,.11*k)) for k in (.72,.85,.95,1.05,1.15,1.3)]
def boards(): 
    global CW,CH; CW,CH=4.06,4.06; wall(W_,-.3,CW+.3,-.29,CH+.29,[],0,'board')
def plaster():
    global CW,CH; CW,CH=6,6; wall(W_,-.3,CW+.3,-.3,CH+.3,[])
def victorian():
    global CW,CH; CW,CH=7.6,6.4
    for j in range(2):
        z=j*3.2; wall(W_,-.1,CW+.1,z,z+3.2,[(5.55,6.55,z+.75,z+2.55)],0,'board'); win(5.55,6.55,z+.75,z+2.55,0,'hung',T_,1,1); bay(.55,4.45,z,z+3.2,(z+.75,z+2.55),.85,.85,'board',T_,'hung',0)
        belt(z+2.98,.14,.16); box(T_,1.35,3.65,-1.0,-.8,z+2.98,z+3.12,False); box(T_,.5,4.5,-.2,.0,z+2.98,z+3.12,False); [bracket(x,z+2.98,.25,.16,T_,-.85) for x in (1.45,2.1,2.9,3.55)]; box(T2,1.6,3.4,-.88,-.8,z+.12,z+.5,False); box(T_,1.66,3.34,-.90,-.8,z+.18,z+.44,False)
    [box(T_,x-.09,x+.09,-.06,.02,0,CH,False) for x in (.09,CW-.09)]
def edwardian():
    global CW,CH; CW,CH=7.6,6.2
    for j in range(2):
        z=j*3.1; wall(W_,-.1,CW+.1,z,z+3.1,[(3.35,4.25,z+.85,z+2.45)],0,'flat'); win(3.35,4.25,z+.85,z+2.45,0,'hung'); bay(.35,3.0,z,z+3.1,(z+.8,z+2.45),.7,.6,'flat'); bay(4.6,7.25,z,z+3.1,(z+.8,z+2.45),.7,.6,'flat'); [box(T_,a,b,-.82,-.68,z+2.86,z+3.0,False) for a,b in ((.9,2.45),(5.15,6.7))]; belt(z+2.9,.1,.08)
def marina():
    global CW,CH; CW,CH=7.6,6.2
    for j in range(2):
        z=j*3.1; h=[(5.7,6.6,z+.95,z+2.3)]; wall(W_,-.1,CW+.1,z,z+3.1,h); win(*h[0],0,'grid',T_,0); f=M((.10,.10,.10)) if j else T_; dep=.55; wall(W_,.9,4.7,z,z+3.1,[(1.2,4.4,z+.8,z+2.35)],-dep); win(1.2,4.4,z+.8,z+2.35,-dep,'pic',f,0); [poly(W_,[(x,-dep,z),(x,0,z),(x,0,z+3.1),(x,-dep,z+3.1)],x>2) for x in (.9,4.7)]
        if j==0: [box(M((.30,.13,.07)),.85+i*.24,.85+i*.24+.17,-dep-.16,-dep+.02,z+2.72,z+2.82,False) for i in range(17)]
def midcent():
    global CW,CH; CW,CH=7.6,6.2
    for j in range(2):
        z=j*3.1; h=[(.7,3.4,z+.85,z+2.3),(4.6,6.8,z+.85,z+2.3)]; wall(W_,-.1,CW+.1,z,z+3.1,h); [win(*q,0,'pic' if q[1]-q[0]>2.5 else 'slide',M((.60,.61,.61)),0) for q in h]; box(T2,.7,6.8,-.03,.02,z+.25,z+.78,False); belt(z+2.95,.15,.05,T2)
def ground():
    global CW,CH; CW,CH=15.2,12.0
    for k in range(8):
        i,j=k%2,k//2; x=i*7.6; z=j*3.0; kind=k; L=[]
        wd=M(R.choice(((.78,.77,.74),(.60,.57,.50),(.24,.14,.075),(.42,.43,.44))))
        if k in (0,3,5): # wide garage, stairs beside it
            g=(x+.6,x+3.5 if k!=3 else x+3.3,z,z+2.25); p=(x+5.0,x+6.5,z+.6,z+2.85); wall(W_,x,x+7.6,z,z+3.0,[g,p],0,'board' if k==0 else 'flat'); garage(*g,None,.18,k==0,wd); trim(g[0],g[1],z+.0,g[3],0,T_,.1); recess(*p,1.0); door(p[0]+.25,p[1]-.25,z+.6,2.05,None,k!=3,.95); stair(p[0],p[1],z+.6,4,.15); [box(T_,q-.09,q+.09,-.16,.0,z+.5,z+2.95,False) for q in (p[0]-.1,p[1]+.1)] if k==0 else None
            if k==3: win(x+3.9,x+4.5,z+1.1,z+2.1,0,'grid',T_,0)
        elif k in (1,6): # tunnel entrance and one garage door
            g=(x+3.9,x+6.9,z,z+2.3); p=(x+.8,x+2.3,z,z+2.5); wall(W_,x,x+7.6,z,z+3.0,[g,p]); garage(*g,None,.25,k==6,wd); recess(*p,1.6); rail(p[0],p[1],z,.12,2.45,IR,.12); belt(z+2.75,.12,.07,T2,x,x+7.6)
        elif k==2: # shop with awning
            g=(x+.4,x+4.6,z+.45,z+2.5); p=(x+5.2,x+6.3,z,z+2.4); wall(M((.30,.31,.30)),x,x+7.6,z,z+3.0,[g,p]); sash(*g,.03,'bars',M((.12,.12,.12))); sash(*p,.2,'none',M((.12,.12,.12))); aw=M(R.choice(((.28,.05,.04),(.05,.16,.10),(.06,.09,.2)))); poly(aw,[(x+.3,-1.,z+2.2),(x+6.5,-1.,z+2.2),(x+6.5,0,z+2.85),(x+.3,0,z+2.85)])
        elif k==4: # two garages
            g=(x+.5,x+3.0,z,z+2.25); q=(x+3.4,x+5.9,z,z+2.25); p=(x+6.3,x+7.25,z,z+2.3); wall(W_,x,x+7.6,z,z+3.0,[g,q,p]); garage(*g,None,.18,False,wd); garage(*q,None,.18,False,wd); door(p[0],p[1],z,2.3,None,True,.3)
        else: # raised ground floor with windows
            g=(x+.6,x+2.9,z,z+2.1); h=(x+3.6,x+4.6,z+1.0,z+2.3); p=(x+5.4,x+6.7,z+.9,z+2.95); wall(W_,x,x+7.6,z,z+3.0,[g,h,p],0,'board'); garage(*g,None,.15,True,wd); win(*h,0,'hung'); recess(*p,.9); door(p[0]+.15,p[1]-.15,z+.9,2.0,None,True,.85); stair(p[0]-.1,p[1]+.1,z+.9,6,.15)
def aptbay():
    global CW,CH; CW,CH=9.2,6.2
    for j in range(2):
        z=j*3.1; h=[(3.35,4.15,z+1.0,z+2.3),(4.95,5.85,z+1.,z+2.35)]; wall(W_,-.6,CW+.6,z,z+3.1,h); [win(*q,0,'hung',T_,0) for q in h]; [bay(a,b,z,z+3.1,(z+.8,z+2.4),.75,.65,'flat',T_) for a,b in ((.2,2.9),(6.3,9.0))]; belt(z+2.92,.1,.06,T_)
def aptbrick():
    global CW,CH; CW,CH=9.0,6.4; H=[(a,a+1.1,j*3.2+.85,j*3.2+2.6) for j in range(2) for a in (.55,2.45,5.45,7.35)]; wall(BRK,-.5,CW+.5,0,CH,H)
    for h in H: sash(*h,.05,'hung',M((.70,.69,.64)) if h[2]<3 else M((.10,.12,.11))); box(STONE,h[0]-.08,h[1]+.08,-.08,.02,h[2]-.14,h[2],False); box(STONE,h[0]-.12,h[1]+.12,-.05,.02,h[3],h[3]+.24,False)
    for j in range(2):
        z=j*3.2+.70; [box(IR,3.85,5.05+.0,-1.05+i*.1,-1.0+i*.1,z-.05,z,False) for i in range(10)]; box(IR,3.8,5.1,-1.05,-.98,z-.08,z,False); rail(3.8,5.1,z,-1.05,.95,IR,.16); [box(IR,x-.02,x+.02,-1.05,0,z-.05,z-.01,False) for x in (3.8,5.1)]
        for i in range(11): t=i/10; x=4.0+.7*t; box(IR,x-.16,x+.16,-.75,-.35,z+3.2*t-.02,z+3.2*t+.02,False)
def aptmodern():
    global CW,CH; CW,CH=8.4,6.2; fr=M((.13,.13,.14))
    for j in range(2):
        z=j*3.1; h=[(.5,3.7,z+.12,z+2.55),(4.9,6.0,z+.9,z+2.5),(6.5,7.6,z+.9,z+2.5)]; wall(W_,-.5,CW+.5,z,z+3.1,h); sash(*h[0],.05,'bars',fr); [sash(*q,.05,'slide',fr) for q in h[1:]]; box(M((.62,.62,.60)),.25,3.95,-1.25,.0,z-.12,z+.06,True)
        gls=M((.16,.20,.21),0,.7); box(gls,.3,3.9,-1.24,-1.22,z+.1,z+1.0,False); box(M((.55,.56,.57)),.25,3.95,-1.26,-1.2,z+1.0,z+1.05,False); [box(M((.55,.56,.57)),x-.02,x+.02,-1.26,-1.2,z+.05,z+1.0,False) for x in (.27,1.5,2.7,3.93)]; box(M((.36,.24,.14)),4.6,7.9,-.035,.02,z+.15,z+.72,False)
def shops():
    global CW,CH; CW,CH=16.,16.; fr=M((.10,.10,.105))
    for j in range(4):
        z=j*4.; x=0
        while x<15.9:
            w=4. if j%2 else (5.333); c=R.choice(((.52,.49,.43),(.32,.33,.33),(.42,.18,.12),(.62,.61,.58),(.14,.16,.18),(.46,.40,.30))); mw=M(c); dx=x+w-1.5; g=(x+.35,dx-.25,z+.5,z+2.75); p=(dx,dx+1.05,z+.02,z+2.6); wall(mw,x,x+w,z,z+4.,[g,p]); sash(*g,.05,'bars',fr); sash(*p,.35,'none',fr); box(mw,x+.35,dx-.25,-.04,.02,z,z+.45,False)
            if R.random()<.55:
                aw=M(R.choice(((.30,.045,.035),(.045,.15,.09),(.05,.08,.20),(.55,.52,.45),(.08,.08,.085),(.45,.22,.05)))); poly(aw,[(x+.2,-1.1,z+2.45),(x+w-.2,-1.1,z+2.45),(x+w-.2,0,z+3.1),(x+.2,0,z+3.1)]); poly(aw,[(x+.2,-1.1,z+2.22),(x+w-.2,-1.1,z+2.22),(x+w-.2,-1.1,z+2.45),(x+.2,-1.1,z+2.45)])
            sg=M(R.choice(((.70,.68,.62),(.07,.07,.08),(.40,.06,.04),(.05,.15,.28),(.60,.48,.16)))); box(sg,x+.5,x+w-.5,-.1,.02,z+3.18,z+3.72,False); box(T2,x,x+w,-.14,.02,z+3.85,z+4.,False); x+=w
def office():
    global CW,CH; CW,CH=12.,7.4; fr=M((.20,.21,.22))
    for j in range(2):
        z=j*3.7; H=[(i*3.+.22,i*3.+2.78,z+.95,z+2.95) for i in range(4)]; wall(W_,0,CW,z,z+3.7,H); [sash(*h,.12,'bars',fr) for h in H]; box(W_,-.1,CW+.1,-.12,.02,z+3.35,z+3.7,False)
def school():
    global CW,CH; CW,CH=12.8,8.; fr=M((.72,.72,.68))
    for j in range(2):
        z=j*4.; H=[(i*3.2+.3,i*3.2+2.9,z+.95,z+3.25) for i in range(4)]; wall(W_,0,CW,z,z+4.,H); [sash(*h,.06,'grid',fr) for h in H]; [box(T2,h[0]-.1,h[1]+.1,-.08,.02,h[2]-.12,h[2],False) for h in H]; box(T2,-.1,CW+.1,-.1,.02,z+3.75,z+4.,False)
def metal():
    global CW,CH; CW,CH=9.,9.
    for x in range(30): a=x*.3; add(MET,[(a,0,0),(a+.10,0,0),(a+.13,-.045,0),(a+.27,-.045,0),(a+.3,0,0),(a,0,CH),(a+.10,0,CH),(a+.13,-.045,CH),(a+.27,-.045,CH),(a+.3,0,CH)],[(0,1,6,5),(1,2,7,6),(2,3,8,7),(3,4,9,8)])
    box(M((.40,.41,.42)),-.1,9.1,-.055,-.04,4.47,4.53,False)
def docks():
    global CW,CH; CW,CH=16.,8.; H=[(1.,4.2,0,4.),(5.4,8.6,0,4.),(13.6,14.7,0,2.3)]; wall(W_,0,CW,0,CH,H); garage(1.,4.2,0,4.,(.55,.56,.57),.3); garage(5.4,8.6,0,4.,(.55,.56,.57),.3); door(13.6,14.7,0,2.3,(.30,.32,.33),False,.2); [box(M((.62,.45,.05)),x-.12,x+.12,-.25,-.02,0,1.,False) for x in (.85,4.35,5.25,8.75)]
    [box(DK,x-.02,x+.02,-.004,.02,0,CH,False) for x in (0,8.,16.)]; [box(GL,10.+i*1.,10.8+i*1.,-.01,.02,5.6,6.6,False) for i in range(5)]; box(T2,9.8,15.1,-.03,.02,5.45,5.55,False)
def windows(): # sixteen single windows, 2 x 2.2 m each, for the houses near the eye
    global CW,CH; CW,CH=8.,8.8; k=['hung','hung','hung','grid','slide','slide','pic','pic','hung','hung','grid','bars','slide','hung','hung','bars']
    for q in range(16):
        x=(q%4)*2.; z=(q//4)*2.2; w=.5 if k[q]=='hung' else .78; f=M((.12,.12,.125)) if q in (5,11,12,15) else M((.55,.50,.42)) if q==9 else T_; h=(x+1-w,x+1+w,z+.32,z+1.92); box(W_,x-.0,x+2.,.0,.05,z,z+.32-.0,False); wall(W_,x,x+2.,z,z+2.2,[h],0); win(*h,0,k[q],f,1 if q<12 and q not in(5,11) else 0,1 if q in (8,9) else 0)
def doors(): # doors, garages, shop windows: 4 x 4 cells of 3 x 3 m
    global CW,CH; CW,CH=12.,12.; cols=[(.78,.77,.74),(.24,.14,.075),(.60,.57,.50),(.42,.43,.44)]
    for q in range(16):
        x=(q%4)*3.; z=(q//4)*3.
        if q<8: g=(x+.2,x+2.8,z+.0,z+2.55); wall(W_,x,x+3.,z,z+3.,[g]); garage(*g,cols[q%4],.16,q>=4); trim(g[0],g[1],z,g[3],0,T_,.09)
        elif q<12: p=(x+.8,x+2.2,z,z+2.6); wall(W_,x,x+3.,z,z+3.,[p]); recess(*p,.7); door(p[0]+.18,p[1]-.18,z,2.2,None,q%2==1,.65); trim(p[0],p[1],z,p[3],0,T_,.12)
        else: g=(x+.12,x+2.88,z+.35,z+2.75); mw=M(R.choice(((.52,.49,.43),(.32,.33,.33),(.14,.16,.18),(.46,.40,.30)))); wall(mw,x,x+3.,z,z+3.,[g]); sash(*g,.05,'bars',M((.10,.10,.105)))
ALL=dict(siding=siding,stucco=stucco,shingle=shingle,boards=boards,plaster=plaster,victorian=victorian,edwardian=edwardian,marina=marina,midcent=midcent,ground=ground,aptbay=aptbay,aptbrick=aptbrick,aptmodern=aptmodern,shops=shops,office=office,school=school,metal=metal,docks=docks,windows=windows,doors=doors)
def mat(m,mode):
    n=bpy.data.materials.new('f'); n.use_nodes=True; t=n.node_tree; t.nodes.clear(); N=t.nodes.new; L=t.links.new; o=N('ShaderNodeOutputMaterial'); e=N('ShaderNodeEmission'); L(e.outputs[0],o.inputs[0])
    if mode=='albedo':
        e.inputs[0].default_value=(*m.col,1)
        if m.tex:
            g=N('ShaderNodeNewGeometry'); x=N('ShaderNodeSeparateXYZ'); c=N('ShaderNodeCombineXYZ'); k=N('ShaderNodeVectorMath'); k.operation='SCALE'; k.inputs['Scale'].default_value=1/m.ts; q=N('ShaderNodeTexImage'); q.image=bpy.data.images.load(os.path.abspath(m.tex),check_existing=True); L(g.outputs['Position'],x.inputs[0]); L(x.outputs[0],c.inputs[0]); L(x.outputs[2],c.inputs[1]); L(c.outputs[0],k.inputs[0]); L(k.outputs[0],q.inputs[0]); L(q.outputs[0],e.inputs[0])
    elif mode=='mask': e.inputs[0].default_value=(m.paint,m.glass,0,1)
    elif mode=='normal':
        g=N('ShaderNodeNewGeometry'); mul=N('ShaderNodeVectorMath'); mul.operation='MULTIPLY_ADD'; mul.inputs[1].default_value=(.5,.5,.5); mul.inputs[2].default_value=(.5,.5,.5); L(g.outputs['Normal'],mul.inputs[0]); L(mul.outputs[0],e.inputs[0])
    else: a=N('ShaderNodeAmbientOcclusion'); a.samples=12; a.inputs['Distance'].default_value=1.1; L(a.outputs['Color'],e.inputs[0])
    return n
for name in names:
    t0=time.time(); reset(); R.seed(sum(map(ord,name))); ALL[name](); obs=[]
    for m,(vs,fs) in V.items():
        me=bpy.data.meshes.new('m'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('m',me); s.collection.objects.link(o); obs.append((me,m))
    c=camera(1,(CW/2,0,CH/2),0,0,30); c.data.ortho_scale=max(CW,CH); s.render.resolution_x=s.render.resolution_y=size
    for mode in ('albedo','normal','ao','mask'):
        for me,m in obs: me.materials.clear(); me.materials.append(mat(m,mode))
        s.render.pixel_aspect_x=1; s.render.pixel_aspect_y=1; k=CW/CH  # stretch so the piece of wall fills the square
        c.data.ortho_scale=CW if k>=1 else CH; s.render.resolution_x=size if k>=1 else round(size*k); s.render.resolution_y=round(size/k) if k>=1 else size; s.render.filepath=os.path.abspath(f'{out}/{name}_{mode}.png'); bpy.ops.render.render(write_still=True)
    print('FAC',name,CW,CH,sum(len(v[1]) for v in V.values()),round(time.time()-t0,1),flush=True)
