"""Materiales de la ciudad que se repiten sin costura, hechos con ruido periódico.

Uso:  python tools/texturas.py     -> carros/texturas/*.webp   (necesita `bpy`)
Cada uno son dos dibujos de 512: `c` el color y `n` relieve, aspereza y, en la
parte de abajo, dos máscaras (dónde manda la pintura y qué alumbra).
"""
import numpy as np, bpy, os, sys
DONDE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','carros','texturas'); os.makedirs(DONDE,exist_ok=True)
N=1024; rs=np.random.RandomState(4); fx=np.fft.fftfreq(N)*N; FX,FY=np.meshgrid(fx,fx); F=np.hypot(FX,FY); F[0,0]=1
def ruido(beta=2,lo=0,hi=1e9,ax=1,ay=1,s=0):
    r=np.random.RandomState(100+s); f=np.hypot(FX*ax,FY*ay); f[0,0]=1; a=f**(-beta/2)*(f>=lo)*(f<=hi); a[0,0]=0
    z=np.real(np.fft.ifft2(np.fft.fft2(r.randn(N,N))*a)); z-=z.mean(); return z/z.std()
def blur(a,sx,sy=None):
    sy=sx if sy is None else sy; g=np.exp(-2*np.pi**2*((FX/N*sx)**2+(FY/N*sy)**2)); return np.real(np.fft.ifft2(np.fft.fft2(a)*g))
s01=lambda x,a,b: np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
mix=lambda a,b,t: a*(1-t[...,None])+b*t[...,None]
C=lambda r,g,b: np.array([r,g,b],float)
lleno=lambda c: np.ones((N,N,3))*c
Y,X=np.mgrid[0:N,0:N]/N                         # Y hacia abajo en el arreglo; se voltea al guardar
def normal(h,k):                               # h en metros-de-textura relativos
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k; l=np.sqrt(dx*dx+dy*dy+1); return -dx/l*.5+.5, dy/l*.5+.5
def guarda(n,alb,h,k,rug,mask=None,extra=None):
    a=np.ones((N,N,4)); a[...,:3]=np.clip(alb,0,1); a[...,3]=1 if mask is None else np.clip(mask,0,1)
    nx,ny=normal(h,k); o=np.ones((N,N,4)); o[...,0]=nx; o[...,1]=ny; o[...,2]=np.clip(rug,0.02,1); o[...,3]=1 if extra is None else np.clip(extra,0,1)
    m=np.zeros((N,N,4)); m[...,0]=a[...,3]; m[...,1]=0 if extra is None else o[...,3]; m[...,2]=np.clip(.5+.5*h/(np.abs(h).max()+1e-9),0,1); m[...,3]=1; a[...,3]=1; o[...,3]=1
    mitad=lambda q: q.reshape(N//2,2,N//2,2,4).mean((1,3))
    for suf,d in (('c',mitad(a)),('n',np.concatenate([mitad(o),mitad(m)],0))):
        alto,anc=d.shape[:2]; im=bpy.data.images.new(n+suf,anc,alto,alpha=False); im.colorspace_settings.name='Non-Color' if suf=='n' else 'sRGB'; im.pixels.foreach_set(d[::-1].astype(np.float32).ravel()); im.file_format='WEBP'; im.filepath_raw=os.path.join(DONDE,f'{n}{suf}.webp'); im.save(quality=80 if suf=='c' else 74); bpy.data.images.remove(im)
g=ruido(1.0,8,400,s=1); grande=ruido(2.6,1,40,s=2); fino=ruido(.4,120,512,s=3); medio=ruido(1.8,4,120,s=4)
def grietas(s,n=7,ancho=.0016):
    r=np.random.RandomState(s); d=np.ones((N,N))*9; wx=ruido(2.4,2,60,s=s+50)*.02; wy=ruido(2.4,2,60,s=s+51)*.02
    P=r.rand(n,2); D=[]
    for px,py in P:
        ex=np.abs((X+wx-px+.5)%1-.5); ey=np.abs((Y+wy-py+.5)%1-.5); D.append(np.hypot(ex,ey))
    D=np.sort(np.array(D),0); return 1-s01(D[1]-D[0],0,ancho*3)
def chorros(s,fuerza=1): return np.clip(blur(np.clip(ruido(.6,3,200,1,.02,s=s),0,3)**1.5,1.5,30)*.8,0,1)*fuerza
# 0 estuco pintado (blanco: el color lo pone cada casa)
gr=grietas(7,6)*s01(medio,-.2,1.2); des=s01(ruido(2.2,3,200,s=9),1.35,1.75)            # pintura caída
suc=chorros(12)*.55+s01(grande,.4,2)*.18
alb=lleno(C(.90,.89,.87))*(1+.03*grande+.018*g+.02*fino)[...,None]; alb=mix(alb,lleno(C(.42,.38,.33)),np.clip(suc,0,.6)); alb=mix(alb,lleno(C(.52,.50,.47))*(1+.08*g)[...,None],des); alb*=(1-.55*gr)[...,None]
guarda('estuco',alb,g*.35+fino*.22+medio*.4-des*1.6-gr*1.5,.55,.86+.05*g-.0*des,1-.9*des)
# 1 concreto
b=ruido(1.3,3,300,s=20); poro=s01(ruido(.2,60,220,s=21),2.1,2.7); alb=lleno(C(.50,.485,.46))*(1+.09*grande+.05*b+.03*fino)[...,None]; alb=mix(alb,lleno(C(.20,.19,.17)),np.clip(chorros(22)*.6+s01(ruido(2.5,1,30,s=23),.6,2.2)*.4,0,.75)); alb*=(1-.5*poro)[...,None]
guarda('concreto',alb,b*.5+fino*.25-poro*2,.7,.9+.04*b,np.zeros((N,N)))
# 2 cortina metálica: 14 lamas
t=(Y*14)%1; perfil=np.sin(t*np.pi)**.6; ox=s01(ruido(1.9,3,250,s=31)+1.2*(t<.12),1.25,2.1); alb=lleno(C(.80,.80,.79))*(1+.03*grande)[...,None]*(0.72+.28*np.clip(perfil*1.6,0,1))[...,None]; alb=mix(alb,lleno(C(.26,.23,.20)),np.clip(chorros(32)*.7+s01(grande,.5,2.4)*.25,0,.7)); alb=mix(alb,lleno(C(.33,.14,.06))*(1+.2*g)[...,None],ox)
guarda('cortina',alb,perfil*22+g*.12-ox*.6,.42,.42+.4*ox+.12*s01(grande,0,2),1-ox)
# 3 zinc: ondas verticales y óxido
t=np.sin(X*2*np.pi*13); ox=s01(ruido(2.3,2,300,1,.35,s=41)+.35*b,.35,1.7); alb=lleno(C(.62,.64,.66))*(1+.05*g+.04*grande)[...,None]; alb=mix(alb,mix(lleno(C(.36,.15,.06)),lleno(C(.20,.085,.04)),s01(medio,-1,1)),ox)
jun=(np.abs((Y*2)%1-.5)>.492)*1.; alb*=(1-.5*jun)[...,None]; guarda('zinc',alb,t*13+g*.15-jun*3,.5,.38+.5*ox,(1-ox)*.8)
# 4 persiana de aluminio en su marco, una ventana entera
m=.045; dentro=((X>m)&(X<1-m)&(Y>m)&(Y<1-m)&(np.abs(X-.5)>.018)); t=((Y-m)/(1-2*m)*17)%1; alb=np.where(dentro[...,None],lleno(C(.80,.81,.80))*(.36+.64*t**.7)[...,None],lleno(C(.74,.74,.73))); alb*=(1+.03*g)[...,None]; alb=mix(alb,lleno(C(.30,.27,.23)),np.clip(chorros(52)*.5+s01(grande,.3,2)*.15,0,.5))
guarda('persiana',alb,np.where(dentro,t*24-18,8)+g*.1,.5,np.where(dentro,.38,.32)+.1*s01(grande,0,2),np.zeros((N,N)))
# 5 ventana corrediza de vidrio con reja por dentro del vano; extra = brilla de noche
m=.04; marco=(X<m)|(X>1-m)|(Y<m)|(Y>1-m)|(np.abs(X-.5)<.02); cort=.5+.5*np.sin(X*2*np.pi*19+medio*.7); tela=s01(np.abs(X-.5),.20,.24)
vid=mix(lleno(C(.020,.026,.030)),lleno(C(.30,.27,.22))*(.45+.55*cort)[...,None],tela*.55); alb=np.where(marco[...,None],lleno(C(.62,.62,.61)),vid); alb=mix(alb,lleno(C(.35,.31,.26)),np.clip(chorros(62)*.30,0,.3)*(~marco))
guarda('ventana',alb,marco*9.+0,.6,np.where(marco,.35,.07+.10*np.clip(chorros(62),0,1)),np.zeros((N,N)),np.where(marco,0,.35+.65*tela*cort))
# 6 loseta 30x30
q=8; a=np.abs((X*q)%1-.5); bb=np.abs((Y*q)%1-.5); jun=1-s01(.5-np.maximum(a,bb),.012,.026); cel=(np.floor(X*q)*7+np.floor(Y*q)*13).astype(int)%64; v=np.random.RandomState(8).randn(64)[cel]; alb=lleno(C(.70,.60,.49))*(1+.055*v+.03*g)[...,None]; alb=mix(alb,lleno(C(.33,.30,.27)),jun); alb=mix(alb,lleno(C(.25,.21,.17)),np.clip(s01(grande,.5,2.5)*.4,0,1))
guarda('loseta',alb,-jun*8+g*.06,.5,.22+.6*jun+.15*s01(grande,0,2),np.zeros((N,N)))
# 7 puerta de madera con tableros
def tab(x0,x1,y0,y1): d=np.minimum(np.minimum(X-x0,x1-X),np.minimum(Y-y0,y1-Y)); return s01(d,0,.02)-s01(d,.03,.055)
veta=ruido(1.7,4,500,1,.045,s=71); alb=lleno(C(.30,.155,.075))*(1+.20*veta+.05*g)[...,None]; h=sum(tab(*r) for r in ((.12,.46,.08,.44),(.54,.88,.08,.44),(.12,.46,.54,.92),(.54,.88,.54,.92)))
guarda('madera',alb*(1-.35*h)[...,None],-h*14+veta*.5,.5,.42+.08*veta,np.ones((N,N))*.0)
# 8 acera de concreto en losas de 1 m (2x2)
q=2; a=np.abs((X*q)%1-.5); bb=np.abs((Y*q)%1-.5); jun=1-s01(.5-np.maximum(a,bb),.004,.012); chi=s01(ruido(1.2,20,120,s=81),2.4,2.9); alb=lleno(C(.47,.455,.43))*(1+.07*grande+.05*b+.05*fino)[...,None]; alb=mix(alb,lleno(C(.17,.16,.145)),np.clip(s01(ruido(2.4,2,60,s=82),.4,2)*.45+chi*.8+grietas(83,5)*.6,0,.85)); alb*=(1-.6*jun)[...,None]
guarda('acera',alb,-jun*5+b*.4+fino*.3-grietas(83,5)*2,.6,.88+.05*b,np.zeros((N,N)))
# 9 tierra con yerba
hy=ruido(1.0,30,500,s=91); y=s01(ruido(2.0,2,120,s=92)+.3*hy,-.3,.5); alb=mix(lleno(C(.33,.25,.17))*(1+.15*b+.1*fino)[...,None],mix(lleno(C(.10,.15,.035)),lleno(C(.25,.28,.09)),s01(hy,-1,1.6)),y); guarda('tierra',alb,b*.6+y*hy*1.2,.8,np.ones((N,N))*.95,np.zeros((N,N)))
# 10 vitrina: estantes con latas, cajas, botellas y sacos; extra = luz
r=np.random.RandomState(5); vit=np.zeros((N,N,3)); vit[:]=C(.40,.34,.26)*(1-.35*Y)[...,None]
paleta=[C(.62,.10,.07),C(.72,.55,.14),C(.10,.26,.44),C(.70,.66,.56),C(.16,.33,.16),C(.42,.23,.12),C(.74,.72,.68),C(.55,.30,.08),C(.13,.13,.15)]
for f in range(4):
    base=int((.265+f*.215)*N); vit[base:base+9]=C(.20,.17,.14); vit[base-int(.20*N):base-int(.165*N)]*=.55; x=int(.05*N)
    while x<.93*N:
        t=r.randint(4); w=[r.randint(18,28),r.randint(46,96),r.randint(13,18),r.randint(70,120)][t]; hh=[r.randint(30,44),r.randint(40,120),r.randint(80,125),r.randint(60,95)][t]; c=paleta[r.randint(9)]*r.uniform(.7,1.1); c2=paleta[r.randint(9)]
        for _ in range([r.randint(4,9),r.randint(1,3),r.randint(4,9),r.randint(1,3)][t]):
            if x+w>=.95*N: break
            pilas=2 if t==0 and r.rand()<.6 else 1
            for q in range(pilas):
                y1=base-q*(hh+2); som=(.55+.55*np.sin(np.linspace(.25,2.9,w-2)))[None,:,None] if t!=1 else np.ones((1,w-2,1))*r.uniform(.8,1.05); vit[y1-hh:y1,x:x+w-2]=c*som; ya,yb=y1-int(hh*.68),y1-int(hh*.30); vit[ya:yb,x:x+w-2]=c2*som
                if t==2: vit[y1-hh:y1-int(hh*.72),x:x+w//3]=C(.12,.10,.08); vit[y1-hh:y1-int(hh*.72),x+2*w//3:x+w-2]=C(.12,.10,.08)
            x+=w
        x+=r.randint(6,30)
m=.03; marco=(X<m)|(X>1-m)|(Y<m)|(Y>1-m)|(np.abs(X-.5)<.012); vit=np.stack([blur(vit[...,i],2.2) for i in range(3)],-1); alb=np.where(marco[...,None],lleno(C(.10,.10,.105)),vit*.42); guarda('vitrina',alb,marco*9.,.6,np.where(marco,.3,.06),np.zeros((N,N)),np.where(marco,0,.3+vit.mean(-1)))
# 11 metal pintado liso
alb=lleno(C(.88,.88,.87))*(1+.02*g+.02*grande)[...,None]; ox=s01(ruido(2,4,200,s=111),1.7,2.2); alb=mix(alb,lleno(C(.30,.13,.06)),ox); alb=mix(alb,lleno(C(.35,.31,.27)),np.clip(chorros(112)*.4,0,.4)); guarda('metal',alb,g*.12-ox,.5,.38+.4*ox,1-ox)
# 12 asfalto: piedra menuda, betún, remiendos y grietas selladas (4 m)
V=np.full((N,N),9.); r=np.random.RandomState(3); val=np.zeros((N,N))
q=150; jx=(r.rand(q,q)*.9); jy=(r.rand(q,q)*.9); jv=r.rand(q,q); cx=np.floor(X*q).astype(int); cy=np.floor(Y*q).astype(int)
for i in (-1,0,1):
    for j in (-1,0,1):
        gx,gy=(cx+i)%q,(cy+j)%q; d=np.hypot(cx+i+jx[gy,gx]-X*q,cy+j+jy[gy,gx]-Y*q); k=d<V; val=np.where(k,jv[gy,gx],val); V=np.minimum(V,d)
pie=1-s01(V,.25,.52); gri=np.clip(grietas(121,8,.0011)*s01(medio,-.6,.8),0,1); sello=np.clip(blur(grietas(124,4,.002)*1.,2.2)*2.0,0,1)*s01(ruido(2.4,1,8,s=125),-.3,.4)
alb=lleno(C(.085,.085,.088))*(1+.12*grande+.10*b)[...,None]; alb=mix(alb,lleno(C(.155,.150,.146))*(.45+1.0*val)[...,None],pie*.55); alb*=(1-.75*gri)[...,None]; alb=mix(alb,lleno(C(.022,.022,.024)),sello*.85)
guarda('asfalto',np.clip(alb,0,1)**(1/2.2),pie*.55+fino*.25+b*.2-gri*3+sello*.4,.50,np.clip(.80+.06*b-.12*pie*val-.45*sello,0,1),np.zeros((N,N)),np.clip(.5+.22*grande+.10*medio,0,1))
print('texturas listas')
