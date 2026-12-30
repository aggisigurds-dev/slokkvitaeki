# -*- coding: utf-8 -*-
"""Vefútgáfa safnsins fyrir TurboPaint: hver hlutur einfaldaður og settur í eitt net. AÐEINS CC0-hlutir (repóið er opinbert).
   blender -b --factory-startup --disable-autoexec -P vefsafn.py -- <úttaksmappa> [nafn …]"""
import bpy, json, math, os, sys
from mathutils import Matrix
H = os.path.dirname(os.path.abspath(__file__)); ROT = os.path.dirname(H); A = sys.argv[sys.argv.index('--') + 1:]; UT = A[0]; VAL = A[1:]; GAEDI = float(os.environ.get('GAEDI', 1))      # GAEDI=12 gefur fulla upplausn í hagaeda/ fyrir sena.py
LEYFI = {r['id'].split('/')[1]: r['leyfi'] for r in json.load(open(ROT + '/safn.json', encoding='utf8'))}
SN = lambda *q: q[0] if len(q) == 1 else SN(*q[1:]) @ q[0]; R = lambda g, a: Matrix.Rotation(math.radians(g), 4, a); T = lambda *q: Matrix.Translation(q); I = Matrix.Identity(4)
LEAF = tuple('bilhurd.0' + str(i) for i in range(1, 7)); arm = lambda n: 'arm' in n or 'slide' in n
# nafn: (safn, þríhyrningar, sía á heiti, færsla)
V = dict(lyfta_sula=('lyfta', 6500, lambda n: not arm(n), I), lyfta_armar=('lyfta', 4500, arm, I), dekkjarekki=('dekkjarekki', 2600, None, I), umfelgunarvel=('umfelgunarvel', 8000, None, I), jafnvaegisvel=('jafnvaegisvel', 6500, None, I),
  hurdarkarmur=('bilhurd', 3500, lambda n: not n.startswith(LEAF), I), hurdarblad=('bilhurd', 3500, lambda n: n.startswith(LEAF), I), dekk=('dekkjarekki', 900, lambda n: 'Upper' in n and n.endswith('01'), T(.65, 0, -1.32)), felga=('felga', 2600, None, T(0, 0, -.235)),
  loftpressa=('loftpressa', 6000, None, I), vinnubord=('vinnubord', 7000, None, I), verkfaeraskapur=('verkfaeraskapur', 6500, None, I), oliuvagn=('oliuvagn', 5000, None, I), lyftari=('lyftari', 11000, None, I), brettarekki=('brettarekki', 4500, None, I),
  bretti=('bretti', 1200, None, I), hillur=('hillur', 5000, None, I), sorptunna=('sorptunna', 2500, None, I), polli=('polli', 900, None, I), slokkvitaeki=('korean_fire_extinguisher_01', 4000, None, I), skjar=('skjar', 2500, None, I), kaffivel=('kaffivel', 5000, None, I),
  vatnsvel=('vatnsvel', 5000, None, I), planta=('planta_har', 14000, None, I), sjonvarp=('sjonvarp', 2500, None, I), kollur=('vinnukollur', 4000, None, I), oliubrusi=('oliubrusi', 900, None, I), kassi=('cardboard_box_01', 900, None, I), verkfaeraveggur=('verkfaeraveggur', 7000, None, I), handrid=('handrid', 900, None, I))
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
with bpy.data.libraries.load(ROT + '/bokasafn/safn.blend', link=False) as (fra, til): til.collections = sorted({V[n][0] for n in (VAL or V) if n in V})
C = {c.name.split('.0')[0]: c for c in til.collections}
def ut(o, n):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.export_scene.gltf(filepath=f'{UT}/{n}.glb', use_selection=True, export_format='GLB', export_yup=True, export_apply=True, export_animations=False)
    print('VEF', n, [round(q, 2) for q in o.dimensions], 'thrih', sum(len(p.vertices) - 2 for p in o.data.polygons), 'efni', len({p.material_index for p in o.data.polygons}))
for n in (VAL or V):
    if n not in V: continue
    s, mark, sia, M = V[n]; mark *= GAEDI; assert LEYFI[s] == 'CC0', (n, LEYFI[s])
    L = []
    for o in C[s].objects:
        if o.type != 'MESH' or (sia and not sia(o.name)): continue
        q = bpy.data.objects.new('v', o.data.copy()); q.matrix_world = M @ o.matrix_world; SC.collection.objects.link(q); L.append(q)
    fj = sum(len(p.vertices) - 2 for q in L for p in q.data.polygons); bpy.ops.object.select_all(action='DESELECT'); [q.select_set(True) for q in L]; bpy.context.view_layer.objects.active = L[0]
    if len(L) > 1: bpy.ops.object.join()
    o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if fj > mark * 1.1: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = mark / fj; bpy.ops.object.modifier_apply(modifier='d')
    ut(o, n); bpy.data.objects.remove(o, do_unlink=True)
if not VAL or 'sofi' in VAL:                                                     # eigin sófi og stóll
    sys.path.insert(0, H); import ledurstoll
    for n, c in (('stoll', ledurstoll.ledurstoll(bpy)), ('sofi', ledurstoll.ledurstoll(bpy, 'sofi', 3, (.27, .010, .012), .61))):
        L = [bpy.data.objects.new('v', q.data.copy()) for q in c.objects]
        for a_, q in zip(L, c.objects): a_.matrix_world = q.matrix_world; [a_.modifiers.new(m.name, m.type) for m in ()]; SC.collection.objects.link(a_)
        dg = bpy.context.evaluated_depsgraph_get()
        for a_, q in zip(L, c.objects):
            for m in q.modifiers:
                k = a_.modifiers.new(m.name, m.type)
                for p in m.bl_rna.properties:
                    if not p.is_readonly and p.identifier not in ('name',):
                        try: setattr(k, p.identifier, getattr(m, p.identifier))
                        except Exception: pass
        bpy.context.view_layer.update(); bpy.ops.object.select_all(action='DESELECT'); [q.select_set(True) for q in L]; bpy.context.view_layer.objects.active = L[0]; bpy.ops.object.convert(target='MESH')
        if len(L) > 1: bpy.ops.object.join()
        o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); fj = sum(len(p.vertices) - 2 for p in o.data.polygons); mark = GAEDI * (5000 if n == 'stoll' else 9000)
        if fj > mark: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = mark / fj; bpy.ops.object.modifier_apply(modifier='d')
        ut(o, n); bpy.data.objects.remove(o, do_unlink=True)
