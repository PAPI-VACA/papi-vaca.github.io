"""Modela los cuatro carros en Blender y los deja en carros/models/<nombre>.bin

Uso:  python tools/coche.py NOMBRE           (necesita el paquete `bpy`)
      python tools/coche.py NOMBRE --foto    (además saca fotos en tmp/)

La chapa sale de curvas (altura, hombro, ancho) y todo lo demás se recorta de
esa misma chapa: vidrios, faros, juntas, rayas y aletas. Coordenadas del juego:
x lado, y arriba, z adelante, en metros. Diseños propios, sin marcas.
"""
import bpy, bmesh, json, math, os, struct, sys
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
B = lambda p: Vector((p[0], -p[2], p[1]))
if __name__ == '__main__': bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(n):
    m = bpy.data.materials.get(n) or bpy.data.materials.new(n); return m
def objeto(name, vs, fs, m, liso=True):
    me = bpy.data.meshes.new(name); me.from_pydata([B(v) for v in vs], [], fs); me.materials.append(mat(m)); me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = liso
    return ob
def curva(tabla):                       # interpolación suave que no se pasa (PCHIP)
    x = np.array([t[0] for t in tabla], float); y = np.array([t[1] for t in tabla], float); h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x))
    for i in range(1, len(x) - 1): m[i] = 0 if d[i-1]*d[i] <= 0 else 3*(h[i-1]+h[i]) / ((2*h[i]+h[i-1])/d[i-1] + (h[i]+2*h[i-1])/d[i])
    m[0], m[-1] = d[0], d[-1]
    def f(q):
        i = int(np.clip(np.searchsorted(x, q) - 1, 0, len(h) - 1)); t = (np.clip(q, x[0], x[-1]) - x[i]) / h[i]
        return float((2*t**3-3*t*t+1)*y[i] + (t**3-2*t*t+t)*h[i]*m[i] + (-2*t**3+3*t*t)*y[i+1] + (t**3-t*t)*h[i]*m[i+1])
    return f
EJE, RR, RA = 1.34, .345, .39           # eje, radio de rueda y del hueco
NOMBRE = sys.argv[1] if len(sys.argv) > 1 else 'relampago'
C = {
 # Cupé de calle: morro largo y cola corta.
 'relampago': dict(L0=-2.22, L1=2.24, W=.915, nariz=2.7, cola=3.4,
  capo=[(0,.86),(.08,.98),(.22,1.03),(.62,1.03),(1.22,1.0),(2.22,.97),(2.92,.955),(3.22,.915),(3.62,.85),(4.02,.765),(4.27,.69),(4.40,.615),(4.46,.54)],
  hombro=[(0,.84),(.12,.94),(.42,.985),(.92,.985),(1.42,.94),(2.22,.905),(2.92,.885),(3.32,.875),(3.62,.84),(4.02,.74),(4.27,.655),(4.40,.58),(4.46,.52)],
  bajo=[(0,.42),(.12,.30),(.42,.20),(1.2,.17),(3.2,.17),(4.1,.17),(4.34,.19),(4.46,.27)],
  techo=[(-1.86,1.015),(-1.5,1.10),(-1.1,1.215),(-.7,1.30),(-.25,1.335),(.1,1.325),(.4,1.245),(.75,1.09),(1.02,.93)], base=.80, recoge=.27,
  lado=[(.70,.985),(.36,1.165),(.06,1.268),(-.30,1.288),(-.66,1.262),(-1.02,1.155),(-1.28,1.045),(-1.22,1.012),(-.5,.968),(.2,.958)],
  marco=[(.80,.955),(.40,1.182),(.07,1.286),(-.30,1.304),(-.68,1.278),(-1.05,1.170),(-1.42,1.035),(-1.30,.985),(-.5,.945),(.2,.935)],
  pilar=[(-.575,.93),(-.535,.93),(-.60,1.31),(-.64,1.31)], para=[(-.76,1.0),(.76,1.0),(.555,.20),(-.555,.20)], luneta=[(-.555,-.86),(.555,-.86),(.66,-1.80),(-.66,-1.80)],
  boca=[(-.56,.235),(.56,.235),(.47,.43),(-.47,.43)], toma=[(.63,.25),(.80,.29),(.78,.46),(.68,.44)], faro=[(.44,.545),(.60,.525),(.83,.60),(.845,.675),(.70,.665),(.50,.612)],
  led=[(.47,.578),(.56,.553),(.66,.566),(.76,.600),(.828,.632)], lupas=[(.595,.585),(.715,.618)],
  piloto=[(.20,.80),(.83,.775),(.86,.865),(.60,.895),(.20,.872)], rojo=[[(-.60,.853),(.60,.853),(.60,.866),(-.60,.866)],[(-.60,.806),(.60,.806),(.60,.817),(-.60,.817)]], rojo2=[[(.60,.853),(.835,.842),(.838,.852),(.60,.866)],[(.60,.806),(.822,.790),(.824,.800),(.60,.817)]], barra=True,
  placa=(.52,.70), difu=[(-.62,.25),(.62,.25),(.54,.42),(-.54,.42)], escape=[(.46,.335,.046)], puerta=[[(.72,.90),(.80,.70),(.82,.45),(.76,.23)],[(-.60,.94),(-.66,.75),(-.74,.55),(-.80,.40),(-.80,.23)],[(-.80,.235),(-.2,.215),(.4,.215),(.76,.235)]], tirador=(-.40,-.20,.80), tapa=(-1.10,-1.22,.86,.93), espejo=(.985,1.032,.60)),
 # Compacto de dos volúmenes: cortito, alto y con cara de travieso.
 'cometa': dict(L0=-1.98, L1=2.04, W=.885, nariz=2.9, cola=4.2,
  capo=[(0,.84),(.05,.99),(.13,1.05),(.5,1.07),(1.1,1.05),(1.98,1.02),(2.72,1.0),(3.05,.965),(3.4,.90),(3.7,.82),(3.88,.73),(3.98,.64),(4.02,.56)],
  hombro=[(0,.82),(.08,.95),(.25,1.0),(.8,1.0),(1.3,.975),(1.98,.955),(2.72,.94),(3.05,.925),(3.4,.875),(3.7,.785),(3.88,.695),(3.98,.61),(4.02,.54)],
  bajo=[(0,.40),(.1,.27),(.35,.20),(1.0,.18),(3.0,.18),(3.7,.18),(3.92,.20),(4.02,.28)],
  techo=[(-1.93,1.04),(-1.86,1.13),(-1.72,1.29),(-1.5,1.385),(-1.0,1.435),(-.4,1.455),(.1,1.435),(.45,1.335),(.8,1.17),(1.10,.98)], base=.795, recoge=.21,
  lado=[(.80,1.035),(.46,1.225),(.14,1.355),(-.3,1.392),(-.9,1.378),(-1.36,1.315),(-1.50,1.20),(-1.42,1.055),(-.6,1.022),(.2,1.012)],
  marco=[(.90,1.005),(.49,1.245),(.15,1.375),(-.3,1.410),(-.92,1.396),(-1.42,1.332),(-1.60,1.20),(-1.50,1.03),(-.6,1.0),(.2,.99)],
  pilar=[(-.52,.98),(-.46,.98),(-.51,1.42),(-.57,1.42)], para=[(-.75,1.07),(.75,1.07),(.60,.24),(-.60,.24)], luneta=[(-.58,-1.55),(.58,-1.55),(.63,-1.90),(-.63,-1.90)],
  boca=[(-.60,.25),(.60,.25),(.55,.41),(-.55,.41)], toma=[(.64,.30),(.77,.33),(.76,.45),(.66,.44)], faro=[(.47,.60),(.74,.57),(.83,.66),(.80,.765),(.62,.755),(.49,.70)],
  led=[(.50,.625),(.62,.602),(.74,.608),(.79,.665),(.77,.73)], lupas=[(.60,.68),(.71,.685)],
  piloto=[(.52,.80),(.82,.78),(.84,.93),(.72,.985),(.54,.94)], rojo=[], rojo2=[[(.55,.915),(.72,.955),(.815,.915),(.805,.90),(.715,.935),(.56,.898)],[(.55,.83),(.80,.812),(.803,.828),(.55,.846)]], barra=False,
  placa=(.60,.77), difu=[(-.55,.26),(.55,.26),(.48,.40),(-.48,.40)], escape=[(.0,.31,.05)], puerta=[[(.82,.97),(.86,.75),(.86,.48),(.78,.24)],[(-.50,1.0),(-.55,.8),(-.62,.58),(-.68,.42),(-.68,.24)],[(-.68,.245),(-.1,.225),(.4,.225),(.78,.245)]], tirador=(-.36,-.17,.85), tapa=(-1.18,-1.30,.86,.93), espejo=(.955,1.10,.70)),
 # Superdeportivo de motor central: bajo, ancho y afilado.
 'vortice': dict(L0=-2.18, L1=2.26, W=.965, nariz=2.3, cola=4.0,
  capo=[(0,.86),(.06,1.0),(.2,1.04),(.7,1.04),(1.3,.985),(2.18,.90),(2.9,.855),(3.3,.80),(3.7,.715),(4.1,.62),(4.3,.555),(4.40,.50),(4.44,.44)],
  hombro=[(0,.85),(.1,.96),(.4,1.0),(.9,.995),(1.45,.925),(2.18,.845),(2.9,.83),(3.35,.835),(3.7,.765),(4.1,.60),(4.3,.525),(4.40,.47),(4.44,.42)],
  bajo=[(0,.44),(.1,.32),(.35,.19),(1.0,.14),(3.2,.14),(4.1,.14),(4.32,.155),(4.44,.22)],
  techo=[(-1.62,1.035),(-1.2,1.085),(-.8,1.135),(-.4,1.165),(-.05,1.17),(.25,1.135),(.6,1.04),(.95,.93),(1.30,.80)], base=.79, recoge=.29,
  lado=[(.92,.90),(.55,1.02),(.2,1.105),(-.1,1.125),(-.42,1.115),(-.72,1.06),(-.86,.985),(-.70,.938),(-.2,.905),(.4,.885)],
  marco=[(1.04,.872),(.58,1.035),(.21,1.120),(-.1,1.140),(-.44,1.130),(-.78,1.07),(-.98,.975),(-.74,.918),(-.2,.888),(.4,.868)],
  pilar=None, para=[(-.74,1.24),(.74,1.24),(.52,.18),(-.52,.18)], luneta=[(-.46,-.62),(.46,-.62),(.50,-1.52),(-.50,-1.52)],
  boca=[(-.30,.205),(.30,.205),(.24,.315),(-.24,.315)], toma=[(.42,.20),(.84,.25),(.83,.43),(.52,.36)], faro=[(.50,.475),(.68,.475),(.87,.585),(.86,.63),(.72,.585),(.53,.515)],
  led=[(.53,.493),(.66,.500),(.77,.545),(.852,.600)], lupas=[(.665,.522),(.755,.560)],
  piloto=[(.18,.80),(.88,.785),(.90,.885),(.18,.885)], rojo=[[(-.50,.838),(.50,.838),(.50,.847),(-.50,.847)]], rojo2=[[(.50,.838),(.70,.838),(.82,.872),(.875,.868),(.87,.855),(.82,.858),(.70,.822),(.50,.829)]], barra=True,
  placa=(.60,.75), difu=[(-.72,.24),(.72,.24),(.62,.47),(-.62,.47)], escape=[(.16,.53,.052)], puerta=[[(.95,.86),(1.0,.66),(.96,.44),(.86,.20)],[(-.42,.90),(-.50,.72),(-.46,.50),(-.40,.36),(-.42,.19)],[(-.42,.195),(0,.18),(.4,.18),(.86,.20)]], tirador=(-.27,-.09,.76), tapa=None, espejo=(1.015,.965,.86), entrada=[(-.54,.44),(-.76,.42),(-.86,.76),(-.64,.72)]),
 # Muscle: capó eterno, cintura alta y mirada de pocos amigos.
 'trueno': dict(L0=-2.36, L1=2.38, W=.955, nariz=4.2, cola=5.0,
  capo=[(0,.92),(.05,1.03),(.16,1.075),(.7,1.085),(1.4,1.06),(2.36,1.03),(3.1,1.02),(3.5,1.0),(3.9,.965),(4.3,.91),(4.55,.86),(4.68,.79),(4.74,.68)],
  hombro=[(0,.90),(.08,1.0),(.35,1.04),(.95,1.045),(1.5,1.005),(2.36,.975),(3.1,.965),(3.5,.96),(3.9,.93),(4.3,.875),(4.55,.825),(4.68,.755),(4.74,.65)],
  bajo=[(0,.42),(.08,.31),(.4,.21),(1.2,.18),(3.4,.18),(4.4,.18),(4.62,.20),(4.74,.30)],
  techo=[(-1.98,1.06),(-1.6,1.15),(-1.2,1.255),(-.8,1.345),(-.4,1.38),(-.05,1.37),(.22,1.295),(.52,1.165),(.80,1.0)], base=.815, recoge=.22,
  lado=[(.50,1.045),(.22,1.205),(-.05,1.310),(-.38,1.325),(-.74,1.295),(-1.06,1.205),(-1.26,1.105),(-1.18,1.075),(-.5,1.035),(.1,1.025)],
  marco=[(.60,1.015),(.26,1.222),(-.04,1.328),(-.38,1.343),(-.76,1.313),(-1.10,1.222),(-1.38,1.095),(-1.26,1.05),(-.5,1.012),(.1,1.0)],
  pilar=[(-.60,1.0),(-.55,1.0),(-.62,1.34),(-.67,1.34)], para=[(-.77,.78),(.77,.78),(.60,.10),(-.60,.10)], luneta=[(-.58,-.98),(.58,-.98),(.66,-1.90),(-.66,-1.90)],
  boca=[(-.82,.555),(.82,.555),(.80,.755),(-.80,.755)], toma=[(.30,.25),(.78,.27),(.76,.42),(.34,.40)], faro=[(.50,.575),(.80,.575),(.79,.735),(.50,.735)],
  led=[(.53,.720),(.655,.722),(.77,.718)], lupas=[(.595,.650),(.715,.650)],
  piloto=[(.24,.80),(.88,.79),(.89,.945),(.24,.955)], rojo=[], rojo2=[[(.30+i*.19,.82),(.42+i*.19,.818),(.43+i*.19,.925),(.31+i*.19,.928)] for i in range(3)], barra=False,
  placa=(.52,.69), difu=[(-.60,.26),(.60,.26),(.54,.40),(-.54,.40)], escape=[(.44,.33,.05),(.58,.33,.05)], puerta=[[(.56,1.0),(.64,.80),(.66,.50),(.60,.24)],[(-.70,1.03),(-.76,.8),(-.82,.58),(-.86,.42),(-.86,.25)],[(-.86,.255),(-.2,.235),(.3,.235),(.60,.255)]], tirador=(-.52,-.32,.87), tapa=(-1.16,-1.29,.93,1.0), espejo=(1.03,1.115,.42)),
}[NOMBRE]
L0, L1, ANCHO = C['L0'], C['L1'], C['W']
FINO = '--lejos' not in sys.argv
# ------------------------------------------------------------------ chapa
desde_cola = lambda t: curva([(L0 + z, y) for z, y in t])
capo, hombro, bajo = desde_cola(C['capo']), desde_cola(C['hombro']), desde_cola(C['bajo'])
def planta(z):                          # media anchura vista desde arriba
    w, n, c = ANCHO, C['nariz'], C['cola']
    if z > 1.25: w *= max(0, 1 - ((z-1.25)/(L1-1.25+.004))**n)**(1/n)
    if z < -1.35: w *= max(0, 1 - ((-1.35-z)/(-1.35-L0+.004))**c)**(1/c)
    return w
def aleta(z, y):                        # ensanche sobre cada rueda
    s = 0
    for e, k in ((EJE,.028),(-EJE,.05)):
        d = math.hypot(z-e, (y-RR)*.9); s += k*math.exp(-((d-.42)/.17)**2) if d > .42 else k
    return s
def seccion(z, n=30):
    w, yb, ys, yc = planta(z), bajo(z), hombro(z), capo(z); esc = w/ANCHO
    P = [(0,yb),(w*.55,yb),(w*.86,yb+.004),(w*.955,yb+.05),(w*.985,yb+.14)]
    ym = yb + (ys-yb)*.56
    P += [(w*.975, yb+(ys-yb)*.38),(w*.992,ym),(w*1.0,ym+(ys-ym)*.40),(w*.985,ym+(ys-ym)*.52),(w*.968,ym+(ys-ym)*.76),(w*.93,ys-.012*esc),(w*.86,ys+(yc-ys)*.30),(w*.70,ys+(yc-ys)*.62),(w*.45,ys+(yc-ys)*.88),(w*.2,ys+(yc-ys)*.985),(0,yc)]
    # Catmull centrípeta por la sección
    P = [np.array(p) for p in P]; out = []
    Q = [np.array((-P[1][0],P[1][1]))]+P+[np.array((-P[-2][0],P[-2][1]))]
    for i in range(1, len(Q)-2):
        k = 4 if 4 <= i <= 12 else 2
        for t in np.arange(k)/k:
            a,b,c,d = Q[i-1:i+3]; tj=[0]
            for u,v in ((a,b),(b,c),(c,d)): tj.append(tj[-1]+max(1e-5,np.linalg.norm(v-u))**.5)
            T=tj[1]+(tj[2]-tj[1])*t
            A1=(tj[1]-T)/(tj[1]-tj[0])*a+(T-tj[0])/(tj[1]-tj[0])*b; A2=(tj[2]-T)/(tj[2]-tj[1])*b+(T-tj[1])/(tj[2]-tj[1])*c; A3=(tj[3]-T)/(tj[3]-tj[2])*c+(T-tj[2])/(tj[3]-tj[2])*d
            B1=(tj[2]-T)/(tj[2]-tj[0])*A1+(T-tj[0])/(tj[2]-tj[0])*A2; B2=(tj[3]-T)/(tj[3]-tj[1])*A2+(T-tj[1])/(tj[3]-tj[1])*A3
            out.append((tj[2]-T)/(tj[2]-tj[1])*B1+(T-tj[1])/(tj[2]-tj[1])*B2)
    out.append(P[-1])
    return [(p[0]+(aleta(z,p[1])*min(1,max(0,(p[0]-.6*w)/(.3*w+1e-6)))*esc if p[0]>0 else 0), p[1]) for p in out]
def loft(name, zs, sec, m):
    vs, fs, n = [], [], None
    for z in zs:
        h = sec(z); r = [(x,y,z) for x,y in h] + [(-x,y,z) for x,y in reversed(h[1:-1])]; n = len(r); vs += r
    for i in range(len(zs)-1):
        for k in range(n): fs.append((i*n+k, i*n+(k+1)%n, (i+1)*n+(k+1)%n, (i+1)*n+k))
    fs += [tuple(range(n))[::-1], tuple(range((len(zs)-1)*n, len(zs)*n))]
    return objeto(name, vs, fs, m)
paso = lambda a,b,n,g0=1,g1=1: [a+(b-a)*(.5-.5*math.cos(math.pi*i/n)) for i in range(n+1)]
# ---------------------------------------------------------------- cabina
techo = curva(C['techo']); Z0, Z1 = C['techo'][0][0], C['techo'][-1][0]; Y0 = C['techo'][-1][1]; ALTO = max(y for _, y in C['techo'])
def cabina(z):
    yt, yb = techo(z), min(hombro(z), capo(z))-.05
    k = np.clip((yt-Y0)/(ALTO-Y0),0,1)
    wb = C['base'] - .10*max(0,(-z-.9))**1.2 - .03*max(0,z-.4); wt = wb - C['recoge']*k**.9 - .02
    P=[(0,yb),(wb*1.0,yb),(wb-.012,yb+(yt-yb)*.12)]
    for t in np.linspace(.2,.86,9): P.append((wb+(wt-wb)*t**1.15-.0, yb+(yt-yb-.012)*t))
    for a in np.linspace(.25,1,6): P.append((wt*(1-.16*a)-.0*a, yb+(yt-yb)*(.86+.09*math.sin(a*math.pi/2))))
    for a in np.linspace(.2,1,7): P.append((wt*.84*(1-a), yb+(yt-yb)*(.95+.05*math.sin(a*math.pi/2))))
    return P
body = loft('chapa', paso(L0,L1,104), seccion, 'pintura')
cab = loft('cabina', paso(Z0,Z1,56), cabina, 'pintura')
# ------------------------------------------------------- recortar piezas
def redondo(pts, r=.03, k=5):
    out=[]; n=len(pts)
    for i in range(n):
        p,a,b=Vector(pts[i]),Vector(pts[i-1]),Vector(pts[(i+1)%n]); c=min(r,(a-p).length*.45,(b-p).length*.45); q0=p+(a-p).normalized()*c; q1=p+(b-p).normalized()*c
        for j in range(k+1):
            t=j/k; out.append(tuple((1-t)**2*q0+2*(1-t)*t*p+t*t*q1))
    return out
def prisma(pts, plano, a, b):
    f={'lado':lambda p,h:(h,p[1],p[0]),'frente':lambda p,h:(p[0],p[1],h),'arriba':lambda p,h:(p[0],h,p[1])}[plano]; n=len(pts)
    vs=[f(p,a) for p in pts]+[f(p,b) for p in pts]
    return objeto('prisma',vs,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(n,2*n))],'negro',False)
def boole(ob, corte, op, borra=True, usa=None):
    m=ob.modifiers.new('b','BOOLEAN'); m.operation,m.object,m.solver=op,corte,'EXACT'
    if usa: corte.data.materials.clear(); corte.data.materials.append(mat(usa)); m.material_mode='TRANSFER'
    antes=ob.data.copy(); n0=len(antes.polygons); a0=sum(p.area for p in antes.polygons)
    bpy.context.view_layer.objects.active=ob; bpy.ops.object.modifier_apply(modifier=m.name)
    # Si el corte se come la pieza entera, se repite avisando de que se cruza sola
    # y, si no, corriendo la herramienta un pelo.
    for intento in range(1,6):
        if op!='DIFFERENCE' or sum(p.area for p in ob.data.polygons) > a0*.6: break
        ob.data=antes.copy(); corte.location=(.0007*intento,.0011*intento,.0005*intento); m=ob.modifiers.new('b','BOOLEAN'); m.operation,m.object,m.solver=op,corte,'EXACT' if intento<4 else 'FLOAT'; m.use_self=intento%2==1 and intento<4; m.use_hole_tolerant=intento<4
        if usa and intento<4: m.material_mode='TRANSFER'
        bpy.context.view_layer.update(); bpy.ops.object.modifier_apply(modifier='b'); print('corte repetido',intento,len(ob.data.polygons))
    if borra: bpy.data.objects.remove(corte)
def hinchado(ob, d):
    c=ob.copy(); c.data=ob.data.copy(); bpy.context.collection.objects.link(c)
    ns=[v.normal.copy() for v in c.data.vertices]
    for v,n in zip(c.data.vertices,ns): v.co+=n*d
    return c
BASE={}
def calco(sobre, pts, plano, a, b, m, d=.002, espejo=False):
    """La misma chapa, un pelo por encima, recortada con la forma dada."""
    out=[]
    for s in ((1,-1) if espejo else (1,)):
        k=(sobre.name,d)
        if k not in BASE: BASE[k]=hinchado(sobre,d); BASE[k].hide_render=True
        c=BASE[k].copy(); c.data=BASE[k].data.copy(); c.hide_render=False; bpy.context.collection.objects.link(c)
        q=[(p[0]*(s if plano!='lado' else 1),p[1]) for p in pts]
        boole(c, prisma(q,plano,*( (a,b) if plano!='lado' else (a*s,b*s))),'INTERSECT')
        bm=bmesh.new(); bm.from_mesh(c.data)          # solo la piel de fuera
        eje={'lado':Vector((s,0,0)),'frente':Vector((0,-1 if b>0 else 1,0)),'arriba':Vector((0,0,1))}[plano]
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.dot(eje)<.06],context='FACES'); bm.to_mesh(c.data); bm.free()
        c.data.materials.clear(); c.data.materials.append(mat(m))
        for p in c.data.polygons: p.use_smooth=True; p.material_index=0
        c.name=m; out.append(c)
    return out
entera=hinchado(body,0); entera.name='entera'; entera.hide_render=True
# huecos de las ruedas
for z in (EJE,-EJE):
    for s in (1,-1):
        n=64; pts=[(z+RA*math.cos(i/n*2*math.pi), RR+.015+RA*math.sin(i/n*2*math.pi)) for i in range(n)]
        boole(body, prisma(pts,'lado',s*.52,s*1.3),'DIFFERENCE',usa='negro')
# boca, tomas y salida de atrás, con fondo
def hueco(pts, z0, z1, espejo=False):
    for s in ((1,-1) if espejo else (1,)): boole(body, prisma([(p[0]*s,p[1]) for p in pts],'frente',z0,z1),'DIFFERENCE',usa='negro')
frente = lambda pts, r: redondo(pts, r)
boca = redondo(C['boca'], .03); hueco(boca, L1 - .26, L1 + .3)
toma = redondo(C['toma'], .025); hueco(toma, L1 - .52, L1 + .3, True)
faro = redondo(C['faro'], .018); hueco(faro, L1 - .52, L1 + .3, True)
difu = redondo(C['difu'], .03); hueco(difu, L0 - .4, L0 + .20)
p0, p1 = C['placa']; piloto = redondo(C['piloto'], .016)
placa = redondo([(-.30, p0), (.30, p0), (.27, p1), (-.27, p1)], .022); hueco(placa, L0 - .4, L0 + .055)
if C.get('entrada'):
    e = redondo(C['entrada'], .04)
    for s_ in (1, -1): boole(body, prisma(e, 'lado', s_*.72, s_*1.3), 'DIFFERENCE', usa='negro')
# Dónde queda la chapa mirando de frente, de atrás o desde arriba.
_t = BVHTree.FromPolygons([v.co.copy() for v in entera.data.vertices], [list(p.vertices) for p in entera.data.polygons])
def toca(x, y, desde='frente'):
    o, d = {'frente': ((x, y, 9), (0, 0, -1)), 'atras': ((x, y, -9), (0, 0, 1)), 'arriba': ((x, 9, y), (0, -1, 0)), 'lado': ((math.copysign(9, x or 1), y, x), (-math.copysign(1, x or 1), 0, 0))}[desde]
    h = _t.ray_cast(B(o), B(d))[0]
    return (h.x, h.z, -h.y) if h else None
for o in (body,):
    m=o.modifiers.new('wn','WEIGHTED_NORMAL'); m.keep_sharp=True
# parrilla de panal, barras
def tubo(a,b,r,m,seg=8):
    a,b=Vector(a),Vector(b); d=(b-a); q=Vector((0,0,1)).rotation_difference(d); vs=[];fs=[]
    for i in range(seg):
        t=i/seg*2*math.pi; o=q@Vector((math.cos(t)*r,math.sin(t)*r,0)); vs+=[tuple(a+o),tuple(b+o)]
    for i in range(seg): j=(i+1)%seg; fs.append((2*i,2*j,2*j+1,2*i+1))
    fs+=[tuple(range(0,2*seg,2)),tuple(range(1,2*seg,2))[::-1]]; return objeto('tubo',vs,fs,m)
(bx0, by0), (bx1, _), (bx2, by1), _x = C['boca']; zb = L1 - .15
n = max(3, round((by1 - by0) / .032))
for i in range(1, n): y = by0 + (by1 - by0)*i/n; w = bx1 + (bx2 - bx1)*i/n - .008; tubo((-w, y, zb), (w, y, zb), .0052, 'negro', 6)
n = round(bx1*2 / .06)
for i in range(1, n): x = -bx1 + 2*bx1*i/n; tubo((x, by0 + .004, zb - .005), (x*bx2/bx1, by1 - .004, zb - .005), .0042, 'negro', 5)
# faros: carcasa, dos lupas, tira led y tapa
def esfera(c,r,m,esc=(1,1,1),seg=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2,location=B(c),radius=r); o=bpy.context.active_object; o.scale=(esc[0],esc[2],esc[1]); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(mat(m)); bpy.ops.object.shade_smooth(); return o
def aro(c,r,g,m,eje='z',seg=40):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=g,major_segments=seg,minor_segments=10,location=B(c),rotation=(math.pi/2,0,0) if eje=='z' else (0,math.pi/2,0)); o=bpy.context.active_object; o.data.materials.append(mat(m)); bpy.ops.object.shade_smooth(); return o
for s in (1,-1):
    for x,y in C['lupas']:
        z = toca(x,y)[2] - .055; esfera((s*x,y,z),.030,'lupa',seg=16); aro((s*x,y,z+.012),.034,.005,'cromo',seg=24)
    pts = [(x,y,toca(x,y)[2]-.022) for x,y in C['led']]
    for a_,b_ in zip(pts,pts[1:]): tubo((s*a_[0],a_[1],a_[2]),(s*b_[0],b_[1],b_[2]),.0072,'led',6)
calco(entera,faro,'frente',.8,L1+.3,'cristal_faro',.001,True)
# pilotos: fondo oscuro y las tiras encendidas
calco(entera,piloto,'frente',-1.3,L0-.4,'brillo_negro',.002,True)
if C['barra']:
    y0,y1 = C['piloto'][0][1]+.005, C['piloto'][-1][1]-.004; calco(entera,redondo([(-.21,y0),(.21,y0),(.21,y1),(-.21,y1)],.004),'frente',-1.3,L0-.4,'brillo_negro',.002)
for q in C['rojo']: calco(entera,redondo(q,.003),'frente',-1.3,L0-.4,'rojo_luz',.005)
for q in C['rojo2']: calco(entera,redondo(q,.003),'frente',-1.3,L0-.4,'rojo_luz',.005,True)
# placa y difusor
zp = max(toca(0,(p0+p1)/2,'atras')[2], L0) + .044; ym = (p0+p1)/2
vs=[(-.21,ym-.065,zp),(.21,ym-.065,zp),(.21,ym+.065,zp),(-.21,ym+.065,zp)]; pl=objeto('placa',vs,[(0,1,2,3)],'placa',False)
dy0, dy1 = C['difu'][0][1], C['difu'][2][1]
for i in range(-3,4):
    x=i*.15; objeto('ale',[(x-.006,dy0-.05,L0+.02),(x+.006,dy0-.05,L0+.02),(x+.006,dy1-.02,L0+.12),(x-.006,dy1-.02,L0+.12),(x-.006,dy0-.07,L0+.32),(x+.006,dy0-.07,L0+.32),(x+.006,dy1-.02,L0+.32),(x-.006,dy1-.02,L0+.32)],[(0,1,2,3),(4,7,6,5),(0,4,5,1),(3,2,6,7),(0,3,7,4),(1,5,6,2)],'negro',False)
def girado(name,perf,c,m,seg,eje='x'):
    vs,fs=[],[]
    for i in range(seg):
        a=i/seg*2*math.pi
        for h,r in perf: vs.append((c[0]+h,c[1]+r*math.cos(a),c[2]+r*math.sin(a)) if eje=='x' else (c[0]+r*math.cos(a),c[1]+r*math.sin(a),c[2]+h))
    n=len(perf)
    for i in range(seg):
        for k in range(n-1): j=(i+1)%seg; fs.append((i*n+k,i*n+k+1,j*n+k+1,j*n+k))
    return objeto(name,vs,fs,m)
for x,y,r in C['escape']:
    for s in ((1,-1) if x else (1,)):
        girado('escape',[(.12,r*.87),(-.02,r),(-.03,r*1.09),(-.02,r*1.17),(.12,r*1.17)],(s*x,y,L0+.05),'cromo',24,'z'); girado('dentro',[(.05,r*.89),(.05,.001)],(s*x,y,L0+.05),'negro',16,'z')
# labio pegado al morro y faldones
yl = C['bajo'][-2][1] - .02
borde = [(x, (toca(min(abs(x), ANCHO*.93), C['bajo'][-1][1]+.05) or (0,0,1.6))[2] + .02) for x in np.linspace(-ANCHO*.95, ANCHO*.95, 13)]
objeto('labio',sum([[(x,yl,z),(x,yl+.022,z)] for x,z in borde],[])+[(-.7,yl+.01,1.5),(.7,yl+.01,1.5)],[(2*i,2*i+2,2*i+3,2*i+1) for i in range(12)]+[tuple(range(1,26,2))+(27,26),(26,27)+tuple(range(24,-1,-2))],'negro',False)
for s in (1,-1): objeto('faldon',[(s*(ANCHO-.015),yl,.92),(s*(ANCHO+.035),yl,.88),(s*(ANCHO+.035),yl+.035,.88),(s*(ANCHO-.035),yl+.05,.92),(s*(ANCHO-.015),yl,-.90),(s*(ANCHO+.045),yl,-.88),(s*(ANCHO+.045),yl+.035,-.88),(s*(ANCHO-.035),yl+.05,-.90)],[(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3)],'negro',False)
# ---------------------------------------------------------------- vidrios
calco(cab,redondo(C['para'],.05),'arriba',.7,1.7,'vidrio',.0025)
calco(cab,redondo(C['luneta'],.05),'arriba',.7,1.7,'vidrio',.0025)
calco(cab,redondo(C['marco'],.03),'lado',.2,1.2,'brillo_negro',.0015,True)
calco(cab,redondo(C['lado'],.03),'lado',.2,1.2,'vidrio',.004,True)
if C['pilar']: calco(cab,C['pilar'],'lado',.2,1.2,'brillo_negro',.0065,True)
# ---------------------------------------------------------------- juntas
def linea(pts,g=.0032):
    P=[Vector(p) for p in pts]; iz,de=[],[]
    for i,p in enumerate(P):
        t=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized(); n=Vector((-t.y,t.x))*g; iz.append(tuple(p+n)); de.append(tuple(p-n))
    return iz+de[::-1]
def suave(pts,k=8):
    f=[]; Q=[pts[0]]+pts+[pts[-1]]
    for i in range(1,len(Q)-2):
        for t in np.arange(k)/k: f.append(tuple(.5*((2*Q[i][j])+(-Q[i-1][j]+Q[i+1][j])*t+(2*Q[i-1][j]-5*Q[i][j]+4*Q[i+1][j]-Q[i+2][j])*t*t+(-Q[i-1][j]+3*Q[i][j]-3*Q[i+1][j]+Q[i+2][j])*t**3) for j in (0,1)))
    return f+[pts[-1]]
for p in C['puerta']: calco(entera,linea(suave(p,5)),'lado',.4,1.3,'junta',.0012,True)
zc = L1 - .26; wc = ANCHO - .20
calco(entera,linea(suave([(wc,Z1-.28),(wc+.01,(Z1+zc)/2),(wc-.03,zc-.28),(wc-.18,zc)],5)),'arriba',.4,1.3,'junta',.0012,True)
calco(entera,linea(suave([(-wc+.18,zc),(-.3,zc+.07),(0,zc+.09),(.3,zc+.07),(wc-.18,zc)],5)),'arriba',.35,1.3,'junta',.0012)
calco(entera,linea(suave([(.67,Z0+.20),(.71,Z0+.02),(.70,L0+.17)],5)),'arriba',.6,1.4,'junta',.0012,True)
t0,t1,ty = C['tirador']
calco(entera,redondo([(t0,ty),(t1,ty-.004),(t1,ty+.026),(t0,ty+.032)],.012),'lado',.4,1.3,'junta',.0012,True)
for s in (1,-1):
    q = [toca(s*1e-9 + 0, 0, 'arriba')]
    h0,h1 = [_t.ray_cast(B((s*9,ty+.013,z)),B((-s,0,0)))[0] for z in (t0+.015,t1-.015)]
    tubo((h0.x+s*.012,ty+.014,t0+.015),(h1.x+s*.012,ty+.012,t1-.015),.0085,'pintura',8)
if C['tapa']: a_,b_,c_,d_ = C['tapa']; calco(entera,redondo([(a_,c_),(b_,c_),(b_,d_),(a_,d_)],.03),'lado',.4,1.3,'junta',.0010)
# espejos
ex,ey,ez = C['espejo']
for s in (1,-1):
    vs=[];sg=20
    for h,k in ((-.045,.92),(-.040,1.0),(.0,1.02),(.045,.93),(.080,.70),(.098,.36)):
        for i in range(sg):
            a=i/sg*2*math.pi; ca,sa=math.cos(a),math.sin(a); e=.62; vs.append((s*(ex+.020+.118*k*math.copysign(abs(ca)**e,ca)),ey+.068*k*math.copysign(abs(sa)**e,sa),ez+h-.03*ca))
    objeto('retro',vs,[(j*sg+i,j*sg+(i+1)%sg,(j+1)*sg+(i+1)%sg,(j+1)*sg+i) for j in range(5) for i in range(sg)]+[tuple(range(5*sg,6*sg))],'pintura'); objeto('luna',[(v[0]*1,v[1],v[2]+.004) for v in vs[:sg]],[tuple(range(sg))],'espejo',False)
    objeto('pata',[(s*(ex-.20),ey-.10,ez+.02),(s*(ex-.20),ey-.10,ez-.06),(s*(ex-.03),ey-.045,ez+.04),(s*(ex-.03),ey-.045,ez-.03),(s*(ex-.20),ey-.08,ez+.02),(s*(ex-.20),ey-.08,ez-.06),(s*(ex-.03),ey-.025,ez+.04),(s*(ex-.03),ey-.025,ez-.03)],[(0,2,3,1),(4,5,7,6),(0,4,6,2),(1,3,7,5)],'brillo_negro',False)
SERIE = [o for o in bpy.context.collection.objects if o.type == 'MESH' and not o.hide_render]
# ------------------------------------------------------- piezas del taller
def grupo(f):
    antes = set(bpy.context.collection.objects); f(); return [o for o in bpy.context.collection.objects if o not in antes and not o.hide_render]
def caja(name, m, size, at, rot=(0,0,0), r=.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0,0,0)); o=bpy.context.active_object; o.data.materials.append(mat(m))
    o.data.transform(Matrix.Diagonal((size[0],size[2],size[1],1)))
    if r: b=o.modifiers.new('b','BEVEL'); b.width,b.segments=r,2; bpy.ops.object.modifier_apply(modifier='b'); bpy.ops.object.shade_smooth(); w=o.modifiers.new('w','WEIGHTED_NORMAL'); bpy.ops.object.modifier_apply(modifier='w')
    o.data.transform(Matrix.Translation(B(at)) @ Matrix.Rotation(rot[0],4,'X') @ Matrix.Rotation(rot[2],4,'Y')); return o
def ala(ancho, y, z, cuerda, m, arco=.0, grueso=.035, ataque=-.12, n=25):
    pf=[(0,0),(.10,.55),(.35,1),(.7,.75),(1,.12),(.98,0),(.6,.25),(.25,.12)]; vs=[]
    for i in range(n):
        u=2*i/(n-1)-1; x=u*ancho/2
        for a,b in pf: zz=(.5-a)*cuerda; yy=(b-.4)*grueso; vs.append((x,y+yy*math.cos(ataque)-zz*math.sin(-ataque)*-1*1.0-arco*u*u,z+zz))
    k=len(pf); return objeto('ala',vs,[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(n-1) for j in range(k)]+[tuple(range(k)),tuple(range((n-1)*k,n*k))[::-1]],m)
zt = L0 + .20; yt = toca(0, zt, 'arriba')[1]; yl_ = toca(.55, zt, 'arriba')[1]
if NOMBRE == 'cometa': zt = Z0 + .30; yt = techo(zt); yl_ = yt - .03
def pata(x, h, z, ancho=.022, cuerda=.13, lean=.06):
    for s in (1,-1): objeto('pata',[(s*x+dx,yl_-.03 if not up else yl_+h,z+zz+(lean if not up else 0)) for up in (0,1) for dx,zz in ((-ancho/2,cuerda/2),(ancho/2,cuerda/2),(ancho/2,-cuerda/2),(-ancho/2,-cuerda/2))],[(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],'brillo_negro',False)
def alto():
    ala(1.56,yt+.20,zt-.02,.27,'pintura',arco=.02); pata(.52,.19,zt-.01)
    for s in (1,-1): caja('oreja','pintura',(.018,.12,.30),(s*.785,yt+.175,zt-.02),r=.006)
def cola():
    n=33; vs=[]
    if NOMBRE == 'cometa': W_=.60; z0=lambda u: Z0+.36-.05*u*u; y0=lambda u,z: techo(z)-.055*u*u-.004; k_=(0,.03),(-.16,.050),(-.30,.035),(-.31,.012),(-.16,-.01)
    else: W_=ANCHO*.86; z0=lambda u: L0+.30+.09*u*u; y0=lambda u,z: (toca(u*W_,min(z,1),'arriba') or (0,1,0))[1]; k_=(0,-.004),(-.13,.030),(-.23,.085),(-.25,.080),(-.20,.0)
    for i in range(n):
        u=2*i/(n-1)-1; e=(1-abs(u)**5)
        for dz,dy in k_: z=z0(u)+dz; vs.append((u*W_,y0(u,max(z,L0+.10) if NOMBRE!='cometa' else max(z,Z0+.02))+dy*(.25+.75*e),z))
    k=len(k_); objeto('cola',vs,[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(n-1) for j in range(k)]+[tuple(range(k)),tuple(range((n-1)*k,n*k))[::-1]],'pintura')
def doble():
    ala(1.62,yt+.16,zt-.02,.24,'brillo_negro'); ala(1.52,yt+.32,zt-.05,.20,'pintura'); pata(.50,.15,zt-.01)
    for s in (1,-1): caja('oreja','pintura',(.020,.30,.32),(s*.80,yt+.22,zt-.03),r=.008)
def gt():
    ala(1.78,yt+.40,zt-.08,.31,'brillo_negro',grueso=.042); pata(.40,.42,zt-.04,.020,.16,.12)
    for s in (1,-1): caja('oreja','brillo_negro',(.016,.24,.38),(s*.895,yt+.36,zt-.08),r=.006)
def raya():
    for x0 in (.07,-.29):
        zf=L1-.17; q=[(x0,zf),(x0+.22,zf),(x0+.22,Z1-.20),(x0,Z1-.20)]; calco(entera,q,'arriba',.3,1.4,'raya',.0022)
        q=[(x0,Z0+.12),(x0+.22,Z0+.12),(x0+.22,L0-.1),(x0,L0-.1)]; calco(entera,q,'arriba',.5,1.4,'raya',.0022)
        zr0, zr1 = C['para'][2][1]-.02, C['luneta'][0][1]+.02; calco(cab,[(x0,zr0),(x0+.22,zr0),(x0+.22,zr1),(x0,zr1)],'arriba',.8,1.7,'raya',.0022)
def faldones(d, h, m, sale):
    for s in (1,-1): caja('faldon',m,(.07,h,1.70),(s*(ANCHO+sale),yl+h/2,0),r=.014)
def labio(sale, h, m, z0=-.16):
    pts=[(x,(toca(min(abs(x),ANCHO*.93),C['bajo'][-1][1]+.05) or (0,0,1.6))[2]) for x in np.linspace(-ANCHO*.97,ANCHO*.97,17)]
    vs=[]
    for x,z in pts: vs+=[(x*1.01,yl-.015,z+sale),(x*1.01,yl-.015+h,z+sale*.9),(x*.99,yl+h*1.2,z-.02),(x*.98,yl-.015,z+z0)]
    objeto('labio2',vs,[(i*4+j,i*4+(j+1)%4,(i+1)*4+(j+1)%4,(i+1)*4+j) for i in range(16) for j in range(4)]+[(0,1,2,3),(67,66,65,64)],m)
def zaga(m, sale, h):
    pts=[(x,(toca(min(abs(x),ANCHO*.90),C['bajo'][0][1]+.03,'atras') or (0,0,-1.6))[2]) for x in np.linspace(-ANCHO*.94,ANCHO*.94,13)]; vs=[]; y_=C['bajo'][1][1]
    for x,z in pts: vs+=[(x,y_-h,z-sale*.5),(x,y_+.03,z-sale),(x,y_+.07,z+.01),(x,y_-h,z+.10)]
    objeto('zaga',vs,[(i*4+j,i*4+(j+1)%4,(i+1)*4+(j+1)%4,(i+1)*4+j) for i in range(12) for j in range(4)]+[(0,1,2,3),(51,50,49,48)],m)
def calle(): labio(.045,.040,'brillo_negro'); faldones(0,.075,'pintura',.012); zaga('brillo_negro',.03,.05)
def ancho():
    labio(.11,.022,'brillo_negro'); labio(.03,.075,'pintura'); faldones(0,.10,'pintura',.040); zaga('pintura',.05,.07)
    for s in (1,-1): caja('canard','brillo_negro',(.16,.010,.18),(s*(ANCHO-.02),yl+.20,1.94),rot=(.22,0,0),r=.003)
    # aletas: la misma chapa, hinchada, solo alrededor de cada rueda
    for z in (EJE,-EJE):
        n=36; arc=[(z+.52*math.cos(t),RR+.015+.50*math.sin(t)) for t in np.linspace(-.25,math.pi+.25,n)]+[(z+(RA-.002)*math.cos(t),RR+.015+(RA-.002)*math.sin(t)) for t in np.linspace(math.pi+.25,-.25,n)]
        calco(entera,arc,'lado',.4,1.5,'pintura',.050,True)
        for s in (1,-1):                       # canto de la aleta hacia dentro
            vs=[]
            for t in np.linspace(-.25,math.pi+.25,n):
                for r_ in (.52,RA-.002):
                    zz,yy=z+r_*math.cos(t),RR+.015+(.50 if r_>.5 else r_)*math.sin(t); h=_t.ray_cast(B((s*9,yy,zz)),B((-s,0,0)))[0]; x=abs(h.x) if h else ANCHO
                    vs+=[(s*(x+.050),yy,zz),(s*(x-.02),yy,zz)]
            fs=[]
            for i in range(n-1):
                for q in (0,2): a_=i*4+q; fs.append((a_,a_+4,a_+5,a_+1))
            objeto('canto',vs,fs,'pintura')
def toma_(x, z, w, d, h, y):
    n=9; vs=[]; 
    for i in range(n):
        t=i/(n-1); zz=z-d/2+d*t; hh=h*math.sin(min(1,t*1.15)*math.pi/2)**1.3; ww=w/2*(.72+.28*t); yb=y(zz)
        vs+=[(x-ww-.03,yb-.02,zz),(x-ww,yb+hh*.82,zz),(x-ww*.80,yb+hh,zz),(x+ww*.80,yb+hh,zz),(x+ww,yb+hh*.82,zz),(x+ww+.03,yb-.02,zz)]
    objeto('toma',vs,[(i*6+j,i*6+j+1,(i+1)*6+j+1,(i+1)*6+j) for i in range(n-1) for j in range(5)],'pintura')
    e=(n-1)*6; v=[Vector(q) for q in vs[e:e+6]]; c=sum(v,Vector())/6; objeto('bocatoma',[tuple(c+(q-c)*.90-Vector((0,0,.035))) for q in v],[(0,1,2,3,4,5)],'negro',False); objeto('canto',[tuple(q) for q in v]+[tuple(c+(q-c)*.90-Vector((0,0,.035))) for q in v],[(i,(i+1)%6,(i+1)%6+6,i+6) for i in range(6)],'pintura',False)
G = {'body': SERIE}
G['stripe'] = grupo(raya); G['spoiler'] = grupo(alto); G['spoiler_cola'] = grupo(cola); G['spoiler_doble'] = grupo(doble); G['spoiler_gt'] = grupo(gt); G['kit_calle'] = grupo(calle); G['kit_ancho'] = grupo(ancho)
zh = (Z1 + L1) / 2 - .10; G['toma_capo'] = grupo(lambda: toma_(0, zh, .46, .56, .085, lambda z: toca(0, z, 'arriba')[1]))
G['toma_techo'] = grupo(lambda: toma_(0, C['para'][2][1] - .34, .34, .50, .085, techo))
for k in list(BASE.values()) + [entera]: bpy.data.objects.remove(k)
# ---------------------------------------------------------------- ruedas
def ruedas():
    R,W,out=RR,.125,{}; seg=56
    t=[(-W*.96,R*.74),(-W*1.04,R*.82),(-W*1.02,R*.92),(-W*.92,R*.975),(-W*.80,R*.995)]
    for x in (-.45,0,.45): t+=[(W*(x-.055),R),(W*(x-.045),R-.008),(W*(x+.045),R-.008),(W*(x+.055),R)]
    t+=[(W*.80,R*.995),(W*.92,R*.975),(W*1.02,R*.92),(W*1.04,R*.82),(W*.96,R*.74)]
    out['tyre']=[girado('goma',t,(0,0,0),'goma',seg)]
    out['disc']=[girado('disco',[(-.012,R*.30),(-.012,R*.60),(.012,R*.60),(.012,R*.30)],(0,0,0),'disco',40),girado('campana',[(.012,R*.31),(.035,R*.29),(.035,.001)],(0,0,0),'negro',24)]
    vs=[]
    for i in range(9):
        a=math.radians(60+i*7.5)
        for x,r in ((-.045,.40),(-.045,.66),(.050,.66),(.058,.60),(.058,.42),(.050,.40)): vs.append((x,R*r*math.cos(a),R*r*math.sin(a)))
    out['caliper']=[objeto('pinza',vs,[(i*6+k,i*6+(k+1)%6,(i+1)*6+(k+1)%6,(i+1)*6+k) for i in range(8) for k in range(6)]+[tuple(range(6)),tuple(range(48,54))[::-1]],'pinza')]
    for est,(num,ancho_,giro,par,hueco_) in {'calle':(5,.034,0,.19,0),'radios':(10,.017,0,0,0),'turbina':(9,.034,.55,0,0),'estrella':(5,.060,0,0,0),'malla':(10,.013,0,.33,0),'aspa':(3,.060,.35,0,0)}.items():
        o=[girado('llanta',[(-W*.9,R*.735),(-W*.2,R*.69),(W*.55,R*.695),(W*.80,R*.725),(W*.95,R*.755),(W*1.0,R*.75),(W*.99,R*.725),(W*.86,R*.705)],(0,0,0),'rin',seg),girado('maza',[(W*.52,R*.17),(W*.66,R*.155),(W*.70,R*.10),(W*.69,.001)],(0,0,0),'rin',28)]
        for i in range(num):
            for off in ((-par,par) if par else (0,)):
                a0=i/num*2*math.pi+off*.55; vs,fs=[],[]
                for t_,x,w in ((0,W*.62,1.15),(.35,W*.68,.80),(.75,W*.80,.85),(1,W*.90,1.2)):
                    a=a0+(giro*t_)+(off*.9*t_ if est=='malla' else -off*.25*t_); r=R*(.13+.595*t_); rad=Vector((0,math.cos(a),math.sin(a))); tan=Vector((0,-math.sin(a),math.cos(a))); c=rad*r; w*=ancho_*(1 if est!='aspa' else .7+.9*t_)
                    for dx,q in ((0,.72),(-.008,1),(-.034,.9),(-.034,-.9),(-.008,-1),(0,-.72)): vs.append(tuple(c+tan*w*q+Vector((x+dx,0,0))))
                for s in range(3):
                    for k in range(6): fs.append((s*6+k,s*6+(k+1)%6,(s+1)*6+(k+1)%6,(s+1)*6+k))
                o.append(objeto('radio',vs,fs,'rin',False))
        out['rim_'+est]=o
    return out
G.update(ruedas())
NOM = {'pintura':'paint','vidrio':'glass','negro':'dark','junta':'dark','brillo_negro':'gloss','cromo':'chrome','espejo':'chrome','rin':'chrome','goma':'rubber','disco':'steel','pinza':'caliper','lupa':'lupa','led':'head','rojo_luz':'tail','cristal_faro':'lens','placa':'white','raya':'stripe'}
# ---------------------------------------------------------------- exportar
def sale(ruta, ratio=None):
    ESC, cab_, blob = 8000, [], bytearray()
    def pon(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return o
    for g, obs in G.items():
        J = {}
        for ob in obs:
            me = ob.data
            if ratio and g not in ('stripe',):
                if ob.name.startswith(('tubo','junta','aro','ale','dentro','Torus')) or me.materials[0].name == 'junta': continue
                r_ = 1 if len(me.polygons) < 60 else ratio*(2.0 if 'vidrio' in me.materials[0].name else 1)
                if r_ < 1: ob = ob.copy(); ob.data = me.copy(); bpy.context.collection.objects.link(ob); m=ob.modifiers.new('d','DECIMATE'); m.ratio=r_; m.use_symmetry=False; bpy.context.view_layer.objects.active=ob; bpy.ops.object.modifier_apply(modifier='d'); me = ob.data
            me.calc_loop_triangles(); nt = len(me.loop_triangles)
            if not nt: continue
            li = np.empty(nt*3,np.int32); me.loop_triangles.foreach_get('loops',li); mi = np.empty(nt,np.int32); me.loop_triangles.foreach_get('material_index',mi); vi = np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',vi)
            co = np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co = co.reshape(-1,3); M4 = np.array(ob.matrix_world); co = co@M4[:3,:3].T+M4[:3,3]; cn = np.empty(len(me.loops)*3,np.float32); me.corner_normals.foreach_get('vector',cn); cn = cn.reshape(-1,3)
            gj = lambda a: np.stack([a[:,0],a[:,2],-a[:,1]],1)
            for k,m in enumerate(me.materials):
                t = li.reshape(-1,3)[mi==k].ravel()
                if len(t): J.setdefault(NOM[m.name.split('.')[0]],[]).append(np.concatenate([np.round(gj(co[vi[t]])*ESC),np.round(gj(cn[t])*127)],1).astype(np.int32))
        for m, L in J.items():
            A = np.concatenate(L); q, inv = np.unique(A,axis=0,return_inverse=True); inv = inv.ravel()
            # en el orden en que se usan: se comprime mejor
            _, prim = np.unique(inv,return_index=True); orden = np.argsort(prim); rk = np.empty_like(orden); rk[orden] = np.arange(len(orden)); q = q[orden]; inv = rk[inv]
            assert len(q) < 65536, (g,m,len(q))
            cab_.append(dict(group=g,mat=m,verts=len(q),tris=len(inv)//3,pos=pon(q[:,:3].astype('<i2')),nor=pon(q[:,3:].astype('i1')),idx=pon(inv.astype('<u2'))))
    while len(blob) % 4: blob.append(0)
    h = json.dumps({'parts':cab_,'scale':ESC},separators=(',',':')).encode(); h += b' '*(-len(h)%4)
    open(ruta,'wb').write(struct.pack('<I',len(h))+h+blob); serie = lambda c: c['group'] in ('body','spoiler','stripe') or c['group'] in ('tyre','disc','caliper','rim_calle')
    print(os.path.basename(ruta), sum(c['tris']*(4 if c['group'] in ('tyre','disc','caliper','rim_calle') else 1) for c in cab_ if serie(c)), 'triángulos puestos,', os.path.getsize(ruta)//1024, 'KB')
if __name__ == '__main__':
    d = os.path.join(ROOT,'carros','models')
    if '--foto' not in sys.argv: sale(os.path.join(d,NOMBRE+'.bin')); sale(os.path.join(d,NOMBRE+'-lejos.bin'), .13)
