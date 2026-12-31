"""Casas, árboles, palmas y gente con relieve real y sombra de contacto.

Uso:  python tools/kit.py PARTE    (0 a 5; cada una deja carros/models/kit-N.bin)
El juego estira cada casa a la medida del solar. Las piezas menudas (rejas,
varillas, barandas) van al final para no dibujarlas de lejos.
"""
import sys, json, math, random, struct, os; import numpy as np, bpy
from mathutils.bvhtree import BVHTree; from mathutils import Vector
CAPA={n:i for i,n in enumerate(['estuco','concreto','cortina','zinc','persiana','ventana','loseta','madera','acera','tierra','vitrina','metal','hierro','letrero'])}
class M:
    def __init__(s): s.v=[]; s.f=[]           # cara: (4 esquinas, uv4, capa, tinte, brillo)
    def q(s,P,capa,tinte=0,uv=None,t=.8,luz=0):
        a,b,c,d=[np.array(p,float) for p in P]; U=np.linalg.norm(b-a); V=np.linalg.norm(d-a)
        if U<1e-4 or V<1e-4: return
        e=2.4 if capa in ('estuco','concreto','loseta','metal','acera','tierra') else 2.0
        if uv is None:
            # anclada al mundo para que no se repita igual en cada pieza
            ox,oy=(a[0]+a[2]*.7),a[1] if abs(b[1]-a[1])<1e-6 and abs(d[1]-a[1])>1e-4 else a[2]; uv=[(ox/e,oy/e),((ox+U)/e,oy/e),((ox+U)/e,(oy+V)/e),(ox/e,(oy+V)/e)]
        n,m=max(1,int(np.ceil(U/t))),max(1,int(np.ceil(V/t)))
        L=lambda A,B,C,D,x,y:(np.array(A)*(1-x)+np.array(B)*x)*(1-y)+(np.array(D)*(1-x)+np.array(C)*x)*y
        for i in range(n):
            for j in range(m):
                k=[(i/n,j/m),((i+1)/n,j/m),((i+1)/n,(j+1)/m),(i/n,(j+1)/m)]; s.f.append(([L(a,b,c,d,*z) for z in k],[tuple(L(*uv,*z)) for z in k],CAPA[capa],tinte,luz))
    def caja(s,x0,x1,y0,y1,z0,z1,capa,tinte=0,t=.8,sin='',luz=0):
        if 'f' not in sin: s.q([(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)],capa,tinte,t=t,luz=luz)
        if 'b' not in sin: s.q([(x1,y0,z0),(x0,y0,z0),(x0,y1,z0),(x1,y1,z0)],capa,tinte,t=t)
        if 'r' not in sin: s.q([(x1,y0,z1),(x1,y0,z0),(x1,y1,z0),(x1,y1,z1)],capa,tinte,t=t)
        if 'l' not in sin: s.q([(x0,y0,z0),(x0,y0,z1),(x0,y1,z1),(x0,y1,z0)],capa,tinte,t=t)
        if 't' not in sin: s.q([(x0,y1,z1),(x1,y1,z1),(x1,y1,z0),(x0,y1,z0)],capa,tinte,t=t)
        if 'd' not in sin: s.q([(x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1)],capa,tinte,t=t)
    def cil(s,c,r,y0,y1,capa,tinte=0,n=14,r2=None,tapa=True):
        r2=r if r2 is None else r2
        for i in range(n):
            a,b=i/n*2*math.pi,(i+1)/n*2*math.pi; p=lambda q,R,y:(c[0]+math.sin(q)*R,y,c[1]+math.cos(q)*R)
            s.q([p(a,r,y0),p(b,r,y0),p(b,r2,y1),p(a,r2,y1)],capa,tinte,t=9)
            if tapa: s.q([p(a,r2,y1),p(b,r2,y1),p(b,.01,y1+r*.18),p(a,.01,y1+r*.18)],capa,tinte,t=9)
def casa(sem,w,d,pisos,tipo):
    R=random.Random(sem); m=M(); W=w/2; H0=3.5 if tipo!='vivienda' else 3.1; H=[H0]+[3.05]*(pisos-1); Z=0.; n=max(2,round(w/(3.1 if tipo!='vivienda' else 2.9))); bw=w/n; y=0
    MURO,SEG,ACC=1,2,3
    hueco=.20
    for f in range(pisos):
        h=H[f]; pta=R.randrange(n)
        for i in range(n):
            x0,x1=-W+i*bw,-W+(i+1)*bw; cx=(x0+x1)/2
            if f==0 and tipo in('colmado','comercio'):
                k=R.choice(['cortina','vitrina','cortina','vitrina']) if n>2 else ['cortina','vitrina'][i%2]; ow,oy0,oy1=bw-.55,.16,2.75
            elif f==0 and i==pta: k,ow,oy0,oy1='madera',1.0,.12,2.25
            elif f==0: k,ow,oy0,oy1=R.choice(['persiana','ventana']),1.45,.95,2.2
            else: k,ow,oy0,oy1=R.choice(['persiana','ventana','persiana']),(1.5 if tipo!='moderno' else bw-.5),(.95 if tipo!='moderno' else .55),2.25
            balc=f>0 and tipo=='comercio' and i==pta
            if balc: k,ow,oy0='ventana',1.7,.05
            a,b=cx-ow/2,cx+ow/2; c,e=y+oy0,y+oy1; T=MURO
            zoc=y+.95 if f==0 else y
            def muro(xa,xb,ya,yb):
                if f==0 and ya<zoc<yb: muro(xa,xb,ya,zoc); muro(xa,xb,zoc,yb); return
                m.q([(xa,ya,Z),(xb,ya,Z),(xb,yb,Z),(xa,yb,Z)],'loseta' if tipo=='moderno' and f==0 else 'estuco',SEG if f==0 and yb<=zoc+1e-6 else T)
            muro(x0,a,y,y+h); muro(b,x1,y,y+h); muro(a,b,y,c); muro(a,b,e,y+h)
            zi=Z-hueco                        # mochetas
            m.q([(a,c,Z),(a,c,zi),(a,e,zi),(a,e,Z)],'estuco',T); m.q([(b,c,zi),(b,c,Z),(b,e,Z),(b,e,zi)],'estuco',T); m.q([(a,e,zi),(b,e,zi),(b,e,Z),(a,e,Z)],'estuco',T); m.q([(a,c,Z),(b,c,Z),(b,c,zi),(a,c,zi)],'concreto',0)
            luz=1 if R.random()<(.8 if k=='vitrina' else .5) else 0
            rep=max(1,round(ow/1.5)) if k in('persiana','ventana') else 1
            if k=='cortina': m.q([(a,c,zi),(b,c,zi),(b,e,zi),(a,e,zi)],k,ACC,uv=[(0,0),(ow/2.4,0),(ow/2.4,1),(0,1)]); m.caja(a,b,e-.26,e,zi,Z-.03,'metal',ACC,sin='b')
            else:
                for r in range(rep):
                    p0,p1=a+ow*r/rep,a+ow*(r+1)/rep; m.q([(p0,c,zi),(p1,c,zi),(p1,e,zi),(p0,e,zi)],k,0,uv=[(0,0),(1,0),(1,1),(0,1)],t=1.3,luz=luz)
            if k in('persiana','ventana') and not balc:
                m.caja(a-.10,b+.10,c-.09,c,Z-.02,Z+.10,'concreto',0,sin='b')            # alféizar
                if f==0 or R.random()<.35:                                                  # reja
                    for q in range(int(ow/.13)+1): xx=a+q*ow/int(ow/.13); m.caja(xx-.008,xx+.008,c+.02,e-.02,Z+.03,Z+.046,'hierro',0,t=9,sin='td')
                    for yy in (c+.05,(c+e)/2,e-.05): m.caja(a-.02,b+.02,yy-.012,yy+.012,Z+.022,Z+.032,'hierro',0,t=9)
                elif R.random()<.4:                                                         # aire acondicionado
                    m.caja(cx-.40,cx+.40,c-.62,c-.10,Z,Z+.30,'metal',0,sin='b'); m.cil((cx-.1,Z+.31),.01,c-.6,c-.59,'hierro',0,6)
                    for q in range(9): m.caja(cx-.34,cx+.18,c-.57+q*.05,c-.55+q*.05,Z+.30,Z+.305,'hierro',0,t=9,sin='btd')
            if balc or (f>0 and tipo=='vivienda' and i==pta):
                zb=Z+1.15; m.caja(x0+.08,x1-.08,y-.16,y+.02,Z,zb,'concreto',0,sin='b')
                for q in range(int((bw-.2)/.14)+1): xx=x0+.12+q*(bw-.24)/int((bw-.2)/.14); m.caja(xx-.011,xx+.011,y+.02,y+1.0,zb-.07,zb-.048,'hierro',0,t=9,sin='td')
                for s_ in (x0+.12,x1-.12):
                    for q in range(7): m.caja(s_-.011,s_+.011,y+.02,y+1.0,Z+.1+q*.155,Z+.122+q*.155,'hierro',0,t=9,sin='td')
                m.caja(x0+.09,x1-.09,y+.98,y+1.03,zb-.085,zb-.035,'hierro',0,t=9)
        if f<pisos-1: m.caja(-W-.02,W+.02,y+h-.14,y+h+.06,Z,Z+.09,'estuco',SEG,sin='b')
        y+=h
    # lados, fondo, pretil
    for lado in (-1,1):
        x=lado*W; P=[(x,0,-d),(x,0,Z),(x,y,Z),(x,y,-d)]; m.q(P if lado<0 else [P[1],P[0],P[3],P[2]],'estuco',1,t=1.2)
    m.q([(W,0,-d),(-W,0,-d),(-W,y,-d),(W,y,-d)],'concreto',0,t=2)
    if tipo=='zinc' or (tipo=='vivienda' and pisos==1 and R.random()<.6):
        r=1.25; o=.55; e=.04
        for g in (0,):
            m.q([(-W-o,y-.12,Z+1.9),(W+o,y-.12,Z+1.9),(W+o,y+r,-d/2),(-W-o,y+r,-d/2)],'zinc',3,t=1); m.q([(W+o,y-.12,Z+1.9),(-W-o,y-.12,Z+1.9),(-W-o,y+r-e,-d/2),(W+o,y+r-e,-d/2)],'madera',0,t=1); m.q([(W+o,y-.1,-d-o),(-W-o,y-.1,-d-o),(-W-o,y+r,-d/2),(W+o,y+r,-d/2)],'zinc',3,t=1)
        for x in (-W,W): m.q([(x,y,Z),(x,y,-d),(x,y+r-.05,-d/2),(x,y+r-.05,-d/2)][::(1 if x>0 else -1)],'estuco',1)
        for i in range(n+1): x=-W+.1+(w-.2)*i/n; m.caja(x-.09,x+.09,.12,y-.13,Z+1.55,Z+1.73,'estuco',2)
        m.caja(-W,W,0,.13,Z,Z+1.85,'loseta',0,sin='bd'); 
    else:
        pr=.75 if tipo!='moderno' else 1.1; m.caja(-W-.05,W+.05,y,y+pr,Z-.16,Z+.07,'estuco',2 if R.random()<.5 else 1,sin='d'); m.caja(-W-.09,W+.09,y+pr,y+pr+.07,Z-.20,Z+.11,'concreto',0)
        for x in (-W,W-.15): m.caja(x,x+.15,y,y+pr*.8,-d,Z-.16,'estuco',1,sin='df')
        m.q([(-W,y+.02,Z-.1),(W,y+.02,Z-.1),(W,y+.02,-d),(-W,y+.02,-d)],'concreto',0,t=2)
        tx,tz=R.uniform(-W+1.2,W-1.2),-R.uniform(2,min(4.5,d-1)); m.cil((tx,tz),.62,y+.5,y+1.75,'metal',R.choice([4,5]),16); 
        for a in (-.45,.45):
            for b in (-.45,.45): m.caja(tx+a-.05,tx+a+.05,y,y+.5,tz+b-.05,tz+b+.05,'concreto',0,t=9)
        for x in (-W+.2,0,W-.2):                      # varillas para el piso que vendrá
            if R.random()<.7:
                m.caja(x-.13,x+.13,y,y+pr+.35,Z-.46,Z-.2,'concreto',0)
                for a in (-.08,.08):
                    for b in (-.08,.08): m.caja(x+a-.009,x+a+.009,y+pr+.35,y+pr+1.0+R.random()*.35,Z-.33+b,Z-.312+b,'hierro',0,t=9)
    # toldo o alero sobre el comercio y su letrero
    if tipo in('colmado','comercio'):
        yy=2.98; zz=Z+1.45
        if tipo=='colmado': m.q([(-W+.1,yy-.42,zz),(W-.1,yy-.42,zz),(W-.1,yy,Z),(-W+.1,yy,Z)],'zinc',3,t=.7); m.q([(W-.1,yy-.44,zz),(-W+.1,yy-.44,zz),(-W+.1,yy-.02,Z),(W-.1,yy-.02,Z)],'zinc',0,t=.7); [m.caja(x-.03,x+.03,.14,yy-.43,zz-.09,zz-.03,'hierro',0,t=9) for x in (-W+.2,0,W-.2)]
        else: m.caja(-W,W,yy-.12,yy+.02,Z,Z+1.1,'concreto',0,sin='b')
        lw=min(w*.8,6.2); lh=lw/6.2; ly=yy+.10 if pisos>1 else yy+.12
        m.caja(-lw/2-.05,lw/2+.05,ly-.05,ly+lh+.05,Z,Z+.16,'metal',0,sin='bf'); m.q([(-lw/2-.05,ly-.05,Z+.16),(lw/2+.05,ly-.05,Z+.16),(lw/2+.05,ly+lh+.05,Z+.16),(-lw/2-.05,ly+lh+.05,Z+.16)],'letrero',0,uv=[(0,0),(1,0),(1,1),(0,1)],t=99,luz=1)
    # contador, tubo y bajante
    x=W-.32; m.caja(x-.13,x+.13,1.45,1.85,Z,Z+.13,'metal',0,sin='b'); m.caja(x-.018,x+.018,1.85,y+.9,Z,Z+.035,'metal',0,t=2,sin='b'); m.caja(-W+.10,-W+.18,.1,y,Z,Z+.08,'metal',0,t=1.5,sin='b')
    return m
def palma(sem,alto):
    R=random.Random(sem); m=M(); inc=R.uniform(.4,1.3); rum=R.uniform(0,6.3); eje=lambda t:(math.sin(rum)*inc*t*t,alto*t,math.cos(rum)*inc*t*t); n=16; seg=12
    for i in range(n):
        for j in range(seg):
            a,b=j/seg*2*math.pi,(j+1)/seg*2*math.pi; rr=lambda t:.135+.10*(1-t)**5+.012*math.sin(t*alto*22); P=[]
            for t,q in ((i/n,a),(i/n,b),((i+1)/n,b),((i+1)/n,a)): e=eje(t); P.append((e[0]+math.sin(q)*rr(t),e[1],e[2]+math.cos(q)*rr(t)))
            m.q(P,'concreto',6,t=9)
    hojas=[]; top=np.array(eje(1)); N=19
    for k in range(N):
        az=k*2.399+R.uniform(-.2,.2); el=1.15-1.75*(k/N)+R.uniform(-.08,.08); L=R.uniform(2.9,3.6)*(1 if k>4 else .8); p=top.copy(); dirh=np.array([math.sin(az),0,math.cos(az)]); lat=np.array([math.cos(az),0,-math.sin(az)]); P=[]; ang=el; pasos=22
        for s in range(pasos+1): P.append(p.copy()); ang-=(.030+.055*(s/pasos)); p=p+(dirh*math.cos(ang)+np.array([0,math.sin(ang),0]))*L/pasos
        for s in range(1,pasos+1):
            t=s/pasos; d=P[s]-P[s-1]; d/=np.linalg.norm(d); up=np.cross(lat,d); up*=np.sign(up[1]) if up[1] else 1
            for lado in (-1,1):
                for z in (0,.5):
                    b=P[s-1]*(1-z)+P[s]*z; ll=.62*math.sin(math.pi*(.10+.86*t))**.6*R.uniform(.85,1.1); v=lat*lado*.80+d*.50-up*(.10+.34*R.random()); v/=np.linalg.norm(v); w_=d*.026; pt=b+v*ll-np.array([0,.10*ll,0]); hojas.append((b-w_,b+w_,b+v*ll*.6+w_*.8,pt,t))
    return m,hojas
def arbol(sem,alto,copa):
    """Tronco con ramas y la copa a base de hojas sueltas, con la luz de una bola."""
    R=random.Random(sem); m=M(); hojas=[]
    def rama(p,d,l,r,niv):
        q=[a+b*l for a,b in zip(p,d)]; n=7
        u=np.cross(d,[0,1,.01]) if abs(d[1])<.95 else np.array([1.,0,0]); u/=np.linalg.norm(u); v=np.cross(d,u)
        for j in range(n):
            a_,b_=j/n*6.2832,(j+1)/n*6.2832; f=lambda c,t,rr:np.array(c)+u*math.cos(t)*rr+v*math.sin(t)*rr
            m.q([f(p,a_,r),f(p,b_,r),f(q,b_,r*.62),f(q,a_,r*.62)],'concreto',7,t=9)
        if niv:
            for k in range(3):
                e=np.array(d)*.55+np.array([math.cos(k*2.1+R.random()),.55+R.random()*.3,math.sin(k*2.1+R.random())])*.62; e/=np.linalg.norm(e); rama(q,e,l*.62,r*.60,niv-1)
    rama((0,0,0),np.array([R.uniform(-.08,.08),1,R.uniform(-.08,.08)]),alto*.42,.19,2)
    bolas=[(np.array([math.cos(k*2.4)*copa*.52*(k>0),alto*.72+R.uniform(-.1,.25)*copa,math.sin(k*2.4)*copa*.52*(k>0)]),copa*R.uniform(.52,.72)) for k in range(6)]; cen=np.array([0,alto*.70,0])
    for i in range(760):
        c,r=bolas[i%6]; d=np.array([R.gauss(0,1),R.gauss(.15,1),R.gauss(0,1)]); d/=np.linalg.norm(d); p=c+d*r*(.72+.32*R.random()); w=d+np.array([R.gauss(0,.5),R.gauss(0,.5),R.gauss(0,.5)]); w/=np.linalg.norm(w); u=np.cross(w,[.3,1,.2]); u/=np.linalg.norm(u); v=np.cross(w,u); s_=.25*R.uniform(.8,1.35)*(1 if i%4 else 1.0); n=p-cen; n/=np.linalg.norm(n)
        hojas.append((p-u*s_*.55,p-v*s_,p+u*s_*.55,p+v*s_*1.1,min(1,max(.05,.35+.65*(p[1]-alto*.45)/(copa*1.4))),n))
    return m,hojas
DONDE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','carros','models')
def exporta(kits,ruta):
    cab=[]; blob=bytearray()
    def pon(a):
        while len(blob)%4: blob.append(0)
        o=len(blob); blob.extend(a.tobytes()); return o
    for nom,(m,hojas) in kits.items():
        V=[];Fz=[]
        for f in m.f: k=len(V); V+=[tuple(p) for p in f[0]]; Fz.append((k,k+1,k+2,k+3))
        S=60; V2=V+[(-S,0,-S),(S,0,-S),(S,0,S),(-S,0,S)]; T=BVHTree.FromPolygons(V2,Fz+[(len(V),len(V)+3,len(V)+2,len(V)+1)])
        r=np.random.RandomState(1); nR=40; U=r.rand(nR,2); ph=2*np.pi*U[:,0]; rd=np.sqrt(U[:,1]); loc=np.stack([rd*np.cos(ph),rd*np.sin(ph),np.sqrt(1-U[:,1])],1); cache={}
        quads=[]
        for c,u,capa,tin,luz in m.f:
            n=np.cross(c[1]-c[0],c[2]-c[0])
            if np.linalg.norm(n)<1e-9: n=np.cross(c[2]-c[0],c[3]-c[0])
            n/=np.linalg.norm(n)+1e-12; t=np.cross(n,[0,1,0]) if abs(n[1])<.9 else np.array([1.,0,0]); t/=np.linalg.norm(t); b=np.cross(n,t); D=loc@np.stack([t,b,n]); cen=sum(c)/4; ao=[]
            for p in c:
                key=(round(p[0],2),round(p[1],2),round(p[2],2),round(n[0],1),round(n[1],1),round(n[2],1))
                if key not in cache:
                    o=Vector(p*.93+cen*.07+n*.012); s=0
                    for dd in D: h=T.ray_cast(o,Vector(dd),5.0); s+=1 if h[0] is None else min(1,h[3]/5)**.8*.75
                    cache[key]=s/nR
                ao.append(int(255*min(1,cache[key]*1.12)))
            area=np.linalg.norm(c[1]-c[0])*np.linalg.norm(c[3]-c[0]); menudo=capa==CAPA['hierro'] or area<.035
            quads.append((menudo,c,n,u,capa,tin,ao,luz))
        quads.sort(key=lambda q:q[0]); base=sum(1 for q in quads if not q[0]); hq=[]
        for h in hojas:
            a,b_,c,d,t=h[:5]
            if len(h)>5: n=h[5]
            else: n=np.cross(b_-a,d-a); n/=np.linalg.norm(n)+1e-9; n=n if n[1]>0 else -n
            hq.append((True,[a,b_,c,d],n,[(t,0)]*4,15,0,[int(255*(.35+.65*min(1,t*1.3)))]*4,0))
        if hojas: base=len(quads)
        todo=quads+hq; P=np.array([p for q in todo for p in q[1]]); Nn=np.array([q[2] for q in todo for _ in range(4)]); UV=np.array([w for q in todo for w in q[3]]); DT=np.array([(q[4],q[5],a,q[7]) for q in todo for a in q[6]])
        ancho=max(p[0] for p in V)-min(p[0] for p in V)
        cab.append(dict(n=nom,quads=len(todo),base=base,w=MED.get(nom,(0,0,0,''))[0],d=MED.get(nom,(0,0,0,''))[1],p=MED.get(nom,(0,0,0,''))[2],t=MED.get(nom,(0,0,0,''))[3],pos=pon(np.round(P*1000).astype('<i2')),nor=pon(np.round(Nn*127).astype('i1')),uv=pon(np.round(UV*1500).astype('<i2')),dat=pon(DT.astype('u1')))); print(nom,len(todo)*2,'tri, de lejos',base*2)
    while len(blob)%4: blob.append(0)
    h=json.dumps(cab,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); open(ruta,'wb').write(struct.pack('<I',len(h))+h+blob); print(ruta[-9:],len(blob)//1024,'KB')
MED={}
def C_(nom,sem,w,d,p,t): MED[nom]=(w,d,p,t); return {nom:(casa(sem,w,d,p,t),[])}
CASAS=[('col1',3,8.4,9,1,'colmado'),('col0',41,5.8,7,1,'colmado'),('zin0',43,5.6,7,1,'zinc'),('com2',11,10.5,10,2,'comercio'),('com0',47,6.4,9,2,'comercio'),('mod3',7,11,10,3,'moderno'),('com3',24,8.6,10,3,'comercio'),('viv2',5,8.2,9,2,'vivienda'),('zin1',9,8.6,8,1,'zinc'),('viv1',53,9.6,9,1,'vivienda'),('viv3',17,9.4,9,2,'vivienda'),('mod2',59,8.0,9,2,'moderno'),('col2',31,9.6,9,2,'colmado'),('com1',61,10.6,10,1,'comercio')]
parte=int(sys.argv[-1])
K={}
for i,(n,*r) in enumerate(CASAS):
    if i%5==parte: K.update(C_(n,*r))
if parte==5: K={'palma1':palma(1,6.4),'palma2':palma(2,7.6),'arbol1':arbol(4,6.6,2.5),'arbol2':arbol(9,5.4,2.9)}
exporta(K,os.path.join(DONDE,f'kit-{parte}.bin'))
