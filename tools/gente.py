"""La gente de la acera: cuerpos con forma, ropa y pose.

Uso:  python tools/gente.py      -> carros/models/gente.bin   (necesita `bpy`)
"""
import bpy, json, math, os, struct
import numpy as np
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
B = lambda p: Vector((p[0], -p[2], p[1]))
PIEL = [(.23,.12,.07),(.36,.20,.12),(.15,.08,.05),(.45,.27,.17)]
# Cada quien: camisa, pantalón, zapato, si lleva falda, pelo largo, y los brazos.
QUIEN = [
 dict(piel=0, camisa=(.55,.08,.07), pant=(.05,.07,.13), zap=(.75,.75,.72), brazos=('alto','cuelga'), alto=1.0, ancho=1.0, pelo=0),
 dict(piel=1, camisa=(.80,.78,.70), pant=(.20,.16,.11), zap=(.06,.05,.05), brazos=('cintura','cuelga'), alto=1.02, ancho=1.12, pelo=0),
 dict(piel=3, camisa=(.70,.42,.05), pant=(.08,.11,.22), zap=(.6,.1,.1), brazos=('celular','cuelga'), alto=.93, ancho=.88, pelo=1),
 dict(piel=2, camisa=(.06,.30,.27), pant=(.45,.41,.33), zap=(.05,.05,.05), brazos=('alto','alto'), alto=.97, ancho=.94, pelo=1),
]
def cuerpo(q):
    a, w = q['alto'], q['ancho']; V, E, R = [], [], []
    def v(p, r, r2=None): V.append(B((p[0]*w, p[1]*a, p[2]))); R.append((r, r2 or r)); return len(V)-1
    def e(i, j): E.append((i, j)); return j
    pel = v((0,.95,0), .125, .095); cin = e(pel, v((0,1.08,.005), .115, .085)); pec = e(cin, v((0,1.30,.0), .145, .10)); cue = e(pec, v((0,1.47,-.005), .052)); men = e(cue, v((0,1.555,.01), .062)); fre = e(men, v((0,1.665,.008), .088, .098)); e(fre, v((0,1.755,0), .060))
    for s in (1,-1):
        cad = e(pel, v((s*.095,.88,0), .088)); rod = e(cad, v((s*.105,.49,.012), .055)); tob = e(rod, v((s*.112,.10,-.015), .036)); tal = e(tob, v((s*.115,.045,-.01), .040, .035)); e(tal, v((s*.125,.035,.145), .036, .026))
        hom = e(pec, v((s*.185,1.385,0), .056)); modo = q['brazos'][0 if s > 0 else 1]
        cod, mun, man = {'cuelga':((s*.245,1.12,-.01),(s*.262,.88,.05),(s*.265,.80,.07)), 'alto':((s*.33,1.50,.06),(s*.30,1.76,.12),(s*.29,1.85,.13)), 'cintura':((s*.36,1.17,-.05),(s*.20,1.02,.07),(s*.15,1.0,.10)), 'celular':((s*.25,1.13,.05),(s*.13,1.27,.22),(s*.09,1.31,.25))}[modo]
        c = e(hom, v(cod, .040)); m = e(c, v(mun, .029)); e(m, v(man, .034, .022))
    me = bpy.data.meshes.new('g'); me.from_pydata(V, E, []); ob = bpy.data.objects.new('g', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
    ob.modifiers.new('piel', 'SKIN'); ob.modifiers['piel'].use_smooth_shade = True
    for d, r in zip(me.skin_vertices[0].data, R): d.radius = r
    me.skin_vertices[0].data[0].use_root = True
    s = ob.modifiers.new('suave', 'SUBSURF'); s.levels = 1
    dg = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); bpy.data.objects.remove(ob)
    n = len(m.vertices); co = np.empty(n*3, np.float32); m.vertices.foreach_get('co', co); co = co.reshape(-1,3); no = np.empty(n*3, np.float32); m.vertices.foreach_get('normal', no); no = no.reshape(-1,3)
    P = np.stack([co[:,0], co[:,2], -co[:,1]], 1); N = np.stack([no[:,0], no[:,2], -no[:,1]], 1); m.calc_loop_triangles(); I = np.array([t.vertices for t in m.loop_triangles]).ravel()
    C = np.zeros((n,3)); y = P[:,1]/a; x = np.abs(P[:,0])/w; pi = np.array(PIEL[q['piel']])
    for i in range(n):
        manga = x[i] > .20 and y[i] > 1.0; antebrazo = manga and (np.hypot(x[i]-.185, y[i]-1.385) > .20)
        if y[i] > 1.485: c = (.02,.015,.012) if (y[i] > 1.70 or P[i,2] < -.045 + .02*(q['pelo'] == 0) and y[i] > 1.50) else pi
        elif antebrazo or (x[i] > .19 and y[i] < 1.0): c = pi
        elif y[i] > .97: c = q['camisa']
        elif y[i] < .085: c = q['zap']
        else: c = q['pant']
        C[i] = np.array(c)*(.72+.28*min(1, y[i]/.9))
    return P, N, C, I
cab, blob = [], bytearray()
def pon(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
srgb = lambda c: np.where(c <= .0031308, c*12.92, 1.055*np.clip(c,1e-9,1)**(1/2.4)-.055)
for k, q in enumerate(QUIEN):
    P, N, C, I = cuerpo(q); cab.append(dict(group=f'gente{k+1}', mat='solid', verts=len(P), tris=len(I)//3, pos=pon(np.round(P*8000).astype('<i2')), nor=pon(np.round(N*127).astype('i1')), col=pon(np.round(srgb(C)*255).astype('u1')), idx=pon(I.astype('<u2')))); print(k+1, len(I)//3, 'tri')
while len(blob) % 4: blob.append(0)
h = json.dumps({'parts':cab,'scale':8000}, separators=(',',':')).encode(); h += b' '*(-len(h)%4)
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','carros','models','gente.bin'),'wb').write(struct.pack('<I',len(h))+h+blob)
