# -*- coding: utf-8 -*-
"""Raunsæ mynd af húsi úr „Hús og breytingar" (TurboPaint) með innréttingu úr 3d-safninu.

  blender -b --factory-startup --disable-autoexec -P teikna.py -- <verk> <mynd> [--br 1600] [--sm 64] [--ut mynd.png] [--mott A|B]
  verk = mappa undir ../verk með hus.json (rúmfræðin, metrar) og innrett.json (hvað stendur hvar, myndavélar)

Hnit: x = vestur→austur frá ás 1, y = suður→norður frá línu A, z = hæð yfir gólfi. Hlutir safnsins snúa framhlið í −y.
"""
import argparse, json, math, os, sys
import bpy, bmesh
from mathutils import Matrix, Vector

H = os.path.dirname(os.path.abspath(__file__)); ROT = os.path.dirname(H)
a = argparse.ArgumentParser(); a.add_argument('verk'); a.add_argument('mynd'); a.add_argument('--br', type=int, default=1600); a.add_argument('--sm', type=int, default=64)
a.add_argument('--ut'); a.add_argument('--mott', default='A'); a.add_argument('--vista'); A = a.parse_args(sys.argv[sys.argv.index('--') + 1:])
V = f'{ROT}/verk/{A.verk}'; HUS = json.load(open(V + '/hus.json', encoding='utf8'))['hlutir']; INN = json.load(open(V + '/innrett.json', encoding='utf8'))
MYND = INN['myndir'][A.mynd]; SNID = bool(MYND.get('snid'))      # snið = þak og framveggur tekin af svo sjáist inn
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene

# ---------------------------------------------------------------- efni
def _ny(n):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; return m, nt, nt.nodes['Principled BSDF']
def litur(n, rgb, grof=.5, malm=0., gler=0., ljos=0., alfa=1., coat=0.):
    m, nt, p = _ny(n); p.inputs['Base Color'].default_value = (*rgb, 1); p.inputs['Roughness'].default_value = grof; p.inputs['Metallic'].default_value = malm
    p.inputs['Transmission Weight'].default_value = gler; p.inputs['Alpha'].default_value = alfa; p.inputs['Coat Weight'].default_value = coat
    if ljos: p.inputs['Emission Color'].default_value = (*rgb, 1); p.inputs['Emission Strength'].default_value = ljos
    return m
def aferd(n, ph, m_, blanda=None, hlutf=0., grof=(0., 1.), bump=.25, hsv=None):
    """Áferð frá Poly Haven, lögð með kassavörpun í metrum. grof = (viðbót, margföldun) á hrjúfleikann."""
    m, nt, p = _ny(n); N = nt.nodes; L = nt.links; d = f'{ROT}/polyhaven/{ph}/textures/{ph}_'
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / m_,) * 3; L.new(tc.outputs['Object'], mp.inputs[0])
    def mynd(h, ekki_litur):
        t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(next(d + q + '_1k.jpg' for q in h.split('|') if os.path.exists(d + q + '_1k.jpg'))); t.projection = 'BOX'; t.projection_blend = .15
        if ekki_litur: t.image.colorspace_settings.name = 'Non-Color'
        L.new(mp.outputs[0], t.inputs[0]); return t.outputs[0]
    c = mynd('diff', 0)
    if hsv: q = N.new('ShaderNodeHueSaturation'); q.inputs['Saturation'].default_value, q.inputs['Value'].default_value = hsv; L.new(c, q.inputs['Color']); c_ = q.outputs[0]
    else: c_ = c
    if blanda: q = N.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.inputs[0].default_value = hlutf; q.inputs[7].default_value = (*blanda, 1); L.new(c_, q.inputs[6]); c_ = q.outputs[2]
    if n == 'malbik':
        nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .22; nz.inputs['Detail'].default_value = 7; nz.inputs['Roughness'].default_value = .62; L.new(tc.outputs['Object'], nz.inputs['Vector']); rp = N.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = .34; rp.color_ramp.elements[1].position = .66; rp.color_ramp.elements[0].color = (.80, .79, .78, 1); rp.color_ramp.elements[1].color = (1.08, 1.07, 1.04, 1)
        L.new(nz.outputs[0], rp.inputs[0]); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; L.new(c_, mx.inputs[6]); L.new(rp.outputs[0], mx.inputs[7]); c_ = mx.outputs[2]
    L.new(c_, p.inputs['Base Color'])
    s = N.new('ShaderNodeSeparateColor'); L.new(mynd('arm|rough', 1), s.inputs[0]); r = N.new('ShaderNodeMath'); r.operation = 'MULTIPLY_ADD'; r.inputs[1].default_value = grof[1]; r.inputs[2].default_value = grof[0]; r.use_clamp = True
    L.new(s.outputs[1], r.inputs[0]); L.new(r.outputs[0], p.inputs['Roughness'])
    b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = .02; L.new(c, b.inputs['Height']); L.new(b.outputs[0], p.inputs['Normal'])
    return m
def veggmalning(n, nedri, efri, rond, z0=1.2):
    """Málaður veggur: dekkri neðst, mjó rönd í z0, ljós fyrir ofan; örlítil ójafna svo flöturinn sé ekki plastlegur."""
    m, nt, p = _ny(n); N = nt.nodes; L = nt.links; g = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], s.inputs[0])
    r = N.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'; k = N.new('ShaderNodeMath'); k.operation = 'DIVIDE'; k.inputs[1].default_value = 10; L.new(s.outputs[2], k.inputs[0]); L.new(k.outputs[0], r.inputs[0])
    e = r.color_ramp.elements; e[0].position = 0; e[0].color = (*nedri, 1); e[1].position = z0 / 10; e[1].color = (*rond, 1); q = e.new((z0 + .05) / 10); q.color = (*efri, 1)
    t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1.3; t.inputs['Detail'].default_value = 6; L.new(g.outputs['Position'], t.inputs['Vector'])
    x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = .12; L.new(r.outputs[0], x.inputs[6]); L.new(t.outputs['Color'], x.inputs[7]); L.new(x.outputs[2], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = .55; t2 = N.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value = 160; L.new(g.outputs['Position'], t2.inputs['Vector']); b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .05; L.new(t2.outputs[0], b.inputs['Height']); L.new(b.outputs[0], p.inputs['Normal']); return m
def barujarn(n, rgb, bil=.105):
    """Lárétt bárujárn á útvegg: rifflur í hæð (z), ljósar á hrygg og dekkri í dal."""
    m, nt, p = _ny(n); N = nt.nodes; L = nt.links; g = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], s.inputs[0])
    k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 2 * math.pi / bil; L.new(s.outputs[2], k.inputs[0]); h = N.new('ShaderNodeMath'); h.operation = 'SINE'; L.new(k.outputs[0], h.inputs[0])
    r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .12; r.color_ramp.elements[1].position = .55; r.color_ramp.elements[0].color = (*[q * .42 for q in rgb], 1); r.color_ramp.elements[1].color = (*rgb, 1)
    a_ = N.new('ShaderNodeMath'); a_.operation = 'MULTIPLY_ADD'; a_.inputs[1].default_value = .5; a_.inputs[2].default_value = .5; L.new(h.outputs[0], a_.inputs[0]); L.new(a_.outputs[0], r.inputs[0])
    t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = .5; t.inputs['Detail'].default_value = 5; L.new(g.outputs['Position'], t.inputs['Vector']); x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = .22
    L.new(r.outputs[0], x.inputs[6]); L.new(t.outputs['Color'], x.inputs[7]); L.new(x.outputs[2], p.inputs['Base Color']); b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .9; b.inputs['Distance'].default_value = .03; L.new(a_.outputs[0], b.inputs['Height']); L.new(b.outputs[0], p.inputs['Normal'])
    p.inputs['Metallic'].default_value = .25; p.inputs['Roughness'].default_value = .48; return m
def limtre(n, sula=False):
    m, nt, p = _ny(n); N = nt.nodes; L = nt.links; g = N.new('ShaderNodeNewGeometry'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (5, 24, .45) if sula else (5, .45, 24); L.new(g.outputs['Position'], mp.inputs[0])
    w = N.new('ShaderNodeTexWave'); w.bands_direction = 'Y' if sula else 'Z'; w.inputs['Scale'].default_value = .16; w.inputs['Distortion'].default_value = .25; w.inputs['Detail'].default_value = 3; L.new(mp.outputs[0], w.inputs['Vector'])
    n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.2; n.inputs['Detail'].default_value = 8; L.new(mp.outputs[0], n.inputs['Vector'])
    r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (.40, .235, .11, 1); r.color_ramp.elements[1].color = (.62, .41, .21, 1); x = N.new('ShaderNodeMath'); x.operation = 'MULTIPLY_ADD'; x.inputs[1].default_value = .13; L.new(w.outputs[1], x.inputs[0]); L.new(n.outputs[0], x.inputs[2]); L.new(x.outputs[0], r.inputs[0]); L.new(r.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .5; return m

E = dict(
    golf=aferd('golf', 'concrete_floor_worn_001', 5., (.30, .31, .32), .55, (-.12, .62), .06, (.35, 1.)), steypa=aferd('steypa', 'concrete_wall_008', 2.7, (.46, .46, .45), .3),
    klaedning=barujarn('klæðning', (.50, .51, .52)), thak=aferd('thak', 'box_profile_metal_sheet', 2., (.20, .22, .24), .8, (.2, .7), .5, (.1, 1.)),
    loft=aferd('loft', 'box_profile_metal_sheet', 2., (.78, .79, .79), .85, (.2, .7), .35, (0., 1.)), malbik=aferd('malbik', 'clean_asphalt', 3.2, (.150, .143, .134), .30, (.3, .7), .6, (.5, 1.15)) if SNID else aferd('malbik', 'asphalt_02', 4.2, (.175, .165, .152), .35, (.25, .75), .8, (.45, 1.25)),
    parket=aferd('parket', 'laminate_floor_02', 1.7, None, 0, (0, .8), .05), eikarplata=aferd('eik', 'wood_table_001', 1.5), krossvidur=aferd('krossvidur', 'plywood', 1.2, (.72, .66, .56), .35),
    limtre=limtre('limtré'), sula=limtre('súla', True), veggur=veggmalning('veggur', (.105, .125, .15), (.74, .745, .74), (.85, .42, .02)), hvitt=litur('hvítt', (.78, .78, .76), .6), dokkt=litur('dökkt', (.02, .022, .025), .4), stal=litur('stál', (.35, .36, .37), .35, .9),
    galv=litur('galv', (.55, .56, .57), .42, .85), gult=litur('gult', (.80, .45, .02), .45), gler=litur('gler', (.93, .97, .96), .02, 0, 1.), rautt=litur('rauð súla', (.42, .012, .022), .4, 0, 0, 0, 1, .3), hvitmalm=litur('þakrönd', (.72, .73, .73), .45, .1), skiltarautt=litur('skiltarautt', (.50, .010, .022), .38, 0, 0, .06, 1, .3), talnablatt=litur('talnablátt', (.022, .035, .17), .45), skjablatt=litur('skjár', (.10, .32, .75), .3, 0, 0, 1.6), grahurd=litur('grá hurð', (.10, .115, .13), .5, .2), lyfturautt=litur('lyfturautt', (.50, .02, .015), .38, .1, 0, 0, 1, .4), gumm=litur('gúmmí', (.02, .02, .02), .8), eldrautt=litur('ei90', (.55, .015, .012), .5), hurdblatt=litur('brunahurð', (.12, .16, .20), .45),
    ljoseik=aferd('ljoseik', 'wood_table_001', 1.5, (.56, .37, .19), .80, (.12, .75), .08), spjaldrautt=litur('spjaldrautt', (.36, .012, .016), .38, 0, 0, 0, 1, .25), motta=litur('motta', (.055, .058, .062), .95), mottgolf=aferd('mottgolf', 'concrete_floor_worn_001', 3.4, (.36, .36, .355), .72, (.05, .50), .03, (.2, 1.1)),
    glaerplata=litur('glær plata', (.05, .45, .40), .6, 0, 0, 0, .06), ljos=litur('ljós', (1, .97, .92), .5, 0, 0, INN.get('ljosstyrkur', 14)), dagsljos=litur('dagsljós', (.86, .93, 1), .5, 0, 0, 5.), afgangur=litur('annað rými', (.50, .50, .49), .8), stafir=litur('stafir', (.95, .95, .93), .4, 0, 0, .8), kolgratt=litur('kolgrátt', (.055, .065, .075), .55))

# ---------------------------------------------------------------- rúmfræði: allt sama efnis fer í eitt net
NET = {}
def flotur(e, P, F):
    bm = NET.setdefault(e, bmesh.new()); v = [bm.verts.new(p) for p in P]
    for f in F: bm.faces.new([v[i] for i in f])
def kassi(e, x0, y0, z0, x1, y1, z1): strendingur(e, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], [z0] * 4, [z1] * 4)
def strendingur(e, P, z0, z1):
    n = len(P); flotur(e, [(*p, z) for p, z in zip(P, z0)] + [(*p, z) for p, z in zip(P, z1)], [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)])
def ljuka():
    for e, bm in NET.items():
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(e); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(e, me); me.materials.append(E[e]); SC.collection.objects.link(o)
hus = next(h for h in HUS if h['t'] == 'hus'); X0, Y0, X1, Y1 = hus['r']; YM = (Y0 + Y1) / 2; ZV, ZM, TH, BIL = hus['vegghaed'], hus['maenir'], hus['thak'], hus['bitabil']; BI = hus['bitar']
def thakh(y): return ZV + (ZM - ZV) * (1 - abs(y - YM) / (YM - Y0))          # neðri brún þakklæðningar
def bitih(y):
    y = min(y, Y1 - y); s = BI['sula']; return BI['vidVegg'] + (s['haed'] - BI['vidVegg']) * y / s['fra'] if y < s['fra'] else s['haed'] + (BI['iMaeni'] - s['haed']) * (y - s['fra']) / (YM - s['fra'])
holf = next(h for h in HUS if h['t'] == 'holf')['p']; SLEPPA = set(INN.get('sleppa_hurdum', [])); hurdir = [h for h in HUS if h['t'] == 'hurd' and round((h['l'][0] + h['l'][2]) / 2, 1) not in SLEPPA]; loft = [h for h in HUS if h['t'] == 'milliloft']; veggir = [h for h in HUS if h['t'] == 'veggur']
def inni(x, y):
    r = False
    for (ax, ay), (bx, by) in zip(holf, holf[1:] + holf[:1]):
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: r = not r
    return r
XA = max(p[0] for p in holf)                                                   # austurbrún rýmisins

# gólf, lóð, þak
kassi('malbik', X0 - 60, -60, -.6, X1 + 60, -.02, -.02); kassi('malbik', X0 - 60, -.02, -.6, X0 - .3, Y1 + 40, -.02); kassi('malbik', X1 + .3, -.02, -.6, X1 + 60, Y1 + 40, -.02); kassi('malbik', X0 - .3, Y1 + .3, -.6, X1 + .3, Y1 + 40, -.02)
strendingur('golf', holf, [-.3] * len(holf), [0] * len(holf)); kassi('afgangur', X0, 0, -.32, X1, Y1, -.012)
def thakflotur(x0, x1, y0, y1):
    for a_, b_ in ((y0, min(y1, YM)), (max(y0, YM), y1)):
        if b_ - a_ < .05: continue
        P = [(x0, a_), (x1, a_), (x1, b_), (x0, b_)]; z = [thakh(a_), thakh(a_), thakh(b_), thakh(b_)]
        strendingur('loft', P, z, [q + .05 for q in z]); strendingur('thak', P, [q + .05 for q in z], [q + TH for q in z])
nordan = min(v['l'][1] for v in veggir if v['l'][1] == v['l'][3] and v['l'][1] > 1); sudurbrun = MYND.get('thakopY', max((m['r'][3] for m in loft if m['stada'] == 'nytt'), default=nordan))
if SNID:                                                                      # þakið tekið af rýminu, situr áfram á hinum
    xv = min((m['r'][0] for m in loft if m['stada'] == 'nytt'), default=XA); thakflotur(X0 - .3, xv, nordan, Y1 + .3); thakflotur(xv, XA, sudurbrun, Y1 + .3); thakflotur(XA, X1 + .3, -.4, Y1 + .3)
else: thakflotur(X0 - .3, X1 + .3, -.4, Y1 + .3)
# útveggir: steypt 1 m, klæðning að utan, ljós plata að innan; suðurveggurinn með opum
SK = INN.get('steyptUpp', 1.); suður = sorted([h for h in hurdir if h['l'][1] == h['l'][3] == 0], key=lambda h: h['l'][0])
def suðurveggur(x0, x1, z1):
    z1 = min(z1, SK) if SNID and x1 <= XA + .1 else z1
    kassi('steypa', x0, -.24, 0, x1, 0, min(SK, z1))
    if z1 > SK: kassi('klaedning', x0, -.26, SK, x1, -.08, z1); kassi('veggur', x0, -.08, SK, x1, 0, z1)
def ljosflotur(x, y, z, b, l, w, lit=(1, .95, .88)):
    d = bpy.data.lights.new('l', 'AREA'); d.shape = 'RECTANGLE'; d.size = b; d.size_y = l; d.energy = w; d.color = lit; o = bpy.data.objects.new('l', d); o.location = (x, y, z); SC.collection.objects.link(o); o.visible_camera = False; return o
def gluggi(x0, x1, zt, dyr):
    """Eining við hlið hurðar eins og á húsinu: gluggar ofan við 2,1 m, gönguhurð og plata neðan."""
    for y0, y1, e in ((-.2, -.12, 'hvitmalm'),):
        for q in (x0 + .04, (x0 + x1) / 2, x1 - .04): kassi(e, q - .04, y0 - .004, 0, q + .04, y1 + .004, zt + .044)
        nz = max(1, round((zt - 2.1) / 1.1))
        for i in range(nz + 1): z = 2.1 + (zt - 2.1) * i / nz; kassi(e, x0 + .004, y0, z - .04, x1 - .004, y1, z + .04)
    if zt > 2.3: kassi('gler', x0 + .05, -.165, 2.14, x1 - .05, -.155, zt - .04)
    d0, d1 = dyr; kassi('grahurd' if zt > 3.2 else 'hvitmalm', x0, -.185, .02, x1, -.135, 2.06); kassi('hvitmalm', d0, -.215, .02, d1, -.18, 2.06); kassi('stal', d1 - .14, -.27, 1.0, d1 - .04, -.21, 1.03)
def veggrudur(x0, x1, z0, z1):
    """Gluggi með syllu í suðurvegg."""
    suðurveggur(x0, x1, z0)
    kassi('klaedning', x0, -.26, z1, x1, -.08, ZV); kassi('veggur', x0, -.08, z1, x1, 0, ZV); kassi('gler', x0 + .04, -.165, z0 + .04, x1 - .04, -.155, z1 - .04)
    for q in (x0 + .03, x1 - .03): kassi('hvitmalm', q - .04, -.274, z0 - .014, q + .04, .014, z1 + .014)
    for z in (z0 + .03, z1 - .03): kassi('hvitmalm', x0 + .004, -.27, z - .04, x1 - .004, .01, z + .04)
def inngangur(x0, x1, zt, dyr):
    d0, d1 = dyr; hk = 'dokkt' if INN.get('raudrond') else 'talnablatt'; P = sorted([x0 + .04, d0, d1, x1 - .04] + [x0 + (d0 - x0) / 2] + [d1 + (x1 - d1) / 2])
    for q in P: kassi('hvitmalm', q - .04, -.224, 0, q + .04, -.116, zt + .014)      # stafir 4 mm dýpri en þverstykkin: samfallandi fletir verða svartir
    for z in (.06, 2.18, zt - .04): kassi('hvitmalm', x0 + .004, -.22, z - .05, d0 if z < 1 else x1 - .004, -.12, z + .05)
    kassi('hvitmalm', d1, -.22, .01, x1 - .004, -.12, .11); kassi('gler', x0 + .06, -.172, .1, d0 - .03, -.164, zt - .06); kassi('gler', d1 + .03, -.172, .1, x1 - .06, -.164, zt - .06); kassi('gler', d0, -.172, 2.22, d1, -.164, zt - .06)
    if d1 - d0 > 1.4:                                                         # tvöföld hurð: miðstafur og handföng beggja megin
        m = (d0 + d1) / 2; kassi(hk, m - .06, -.20, .03, m + .06, -.14, 2.12)
        for q in (m - .16, m + .16): kassi('stal', q - .015, -.26, .8, q + .015, -.23, 1.6)
    for q in (d0 + .08, d1 - .08): kassi(hk, q - .05, -.20, .03, q + .05, -.14, 2.12)
    kassi(hk, d0 + .05, -.196, .034, d1 - .05, -.144, .22); kassi(hk, d0 + .05, -.196, 2.02, d1 - .05, -.144, 2.116); kassi('gler', d0 + .1, -.174, .2, d1 - .1, -.166, 2.04); kassi('stal', d1 - .2, -.26, .9, d1 - .17, -.23, 1.5) if d1 - d0 <= 1.4 else None
x = X0 - .1; op = [(h['l'][0], h['l'][2], h, None) for h in suður] + ([(g['x'][0], g['x'][1], dict(h=SK, inn='snid'), g['dyr']) for g in INN.get('gluggar', []) if g.get('inn')] if SNID else [(g['x'][0], g['x'][1], dict(h=g['h'], inn=g.get('inn'), sylla=g.get('sylla')), g.get('dyr')) for g in INN.get('gluggar', [])])
if SNID: op = [q for q in op if q[0] < XA]                                     # hurðir nágrannans sjást ekki í sniði
for a_, b_, h, dyr in sorted(op, key=lambda q: q[0]):
    if a_ - x > .02: suðurveggur(x, a_, ZV)
    x = b_
    if h.get('inn') == 'snid':                                                 # inngangurinn á yfirlitsmyndinni: lágt gler með opi
        for q0, q1 in ((a_, dyr[0]), (dyr[1], b_)): kassi('gler', q0, -.17, .05, q1, -.16, SK); kassi('hvitmalm', q0, -.2, SK, q1, -.12, SK + .06); kassi('hvitmalm', q0, -.2, 0, q1, -.12, .08)
        for q in (a_, *dyr, b_): kassi('hvitmalm', q - .05, -.24, 0, q + .05, -.06, SK + .06)
        continue
    if h.get('sylla'): veggrudur(a_, b_, h['sylla'], h['h']); continue
    if dyr:
        (inngangur if h.get('inn') else gluggi)(a_, b_, h['h'], dyr); kassi('klaedning', a_, -.26, h['h'], b_, -.08, ZV); kassi('veggur', a_, -.08, h['h'], b_, 0, ZV); continue
    if not SNID: kassi('klaedning', a_, -.26, h['h'], b_, -.08, ZV); kassi('veggur', a_, -.08, h['h'], b_, 0, ZV)
    for q in (a_, b_): kassi('galv', q - .06, -.29, 0, q + .06, .02, h['h'] + .06)
    kassi('galv', a_ - .06, -.29, h['h'], b_ + .06, .02, h['h'] + .12)
if INN.get('raudrond'):                                                        # rauð rönd neðst á framhliðinni, á milli opa
    qx = X0 - .1
    for a_, b_, *_ in sorted(op, key=lambda q: q[0]):
        if a_ > XA: break
        if a_ - qx > .02: kassi('spjaldrautt', qx, -.275, 0, a_, -.235, .34)
        qx = b_
    kassi('spjaldrautt', qx, -.275, 0, XA + .1, -.235, .34)
if x < XA + .1: suðurveggur(x, XA + .1, ZV); suðurveggur(XA + .1, X1 + .2, ZV)
else: suðurveggur(x, X1 + .2, ZV)
# rauðu súlurnar á hverjum ás, hvít þakrönd og flóðljós yfir hurðum — eins og húsið er í dag (ja.is og Google, 2024)
for i in range(int((X1 - X0) / BIL) + 2):
    q = min(i * BIL, X1 + .05)
    if SNID and q <= XA + .2: continue
    kassi('rautt', q - .13, -.37, SK * .85, q + .13, -.24, ZV - .4); kassi('steypa', q - .17, -.40, 0, q + .17, -.24, SK * .85)
xr = XA + .1 if SNID else X0 - .5; kassi('hvitmalm', xr, -.62, ZV - .42, X1 + .5, -.42, ZV + TH + .06); kassi('hvitmalm', xr, -.62, ZV - .42, X1 + .5, -.26, ZV - .39)
if not SNID:
    for a_, b_ in ((-.41, YM), (YM, Y1 + .4)): P = [(X0 - .5, a_), (X0 - .3, a_), (X0 - .3, b_), (X0 - .5, b_)]; z = [thakh(max(q[1], 0) if q[1] < YM else min(q[1], Y1)) for q in P]; strendingur('hvitmalm', P, [q - .42 for q in z], [q + TH + .06 for q in z])
    for v_, w_ in ((-.16, .02),): kassi('rautt', X0 - .24, v_, SK * .85, X0 - .1, w_ + .1, ZV - .35)
    for h in suður: q = (h['l'][0] + h['l'][2]) / 2 + 1.35; z = max(h['h'] + .45, 4.75); kassi('dokkt', q - .14, -.62, z, q + .14, -.44, z + .2); kassi('dokkt', q - .02, -.46, z + .08, q + .02, -.26, z + .12)
def gafl(x0, x1, y0, y1, z0=0., z1=None):
    for a_, b_ in ((y0, min(y1, YM)), (max(y0, YM), y1)):
        if b_ - a_ < .02: continue
        P = [(x0, a_), (x1, a_), (x1, b_), (x0, b_)]; z00 = z0; t = [thakh(a_), thakh(a_), thakh(b_), thakh(b_)] if z1 is None else [z1] * 4
        ut = (x0, x0 + .16) if x0 < 10 else (x1 - .16, x1); inn = (x0 + .16, x1) if x0 < 10 else (x0, x1 - .16)
        for e, (p, q) in (('klaedning', ut), ('veggur', inn)): strendingur(e, [(p, a_), (q, a_), (q, b_), (p, b_)], [z0] * 4, t)
gh = next((h for h in hurdir if h['l'][0] == h['l'][2] and h['l'][0] < 1), None)
if gh: a_, b_ = sorted((gh['l'][1], gh['l'][3])); skera = SK if SNID else None; gafl(X0 - .1, X0 + .14, 0, a_, 0, skera); gafl(X0 - .1, X0 + .14, b_, nordan, 0, skera); gafl(X0 - .1, X0 + .14, nordan, Y1);
if gh and not SNID: gafl(X0 - .1, X0 + .14, a_, b_, gh['h'])
gafl(X1 - .1, X1 + .14, 0, Y1); kassi('klaedning', X0 - .1, Y1 - .14, 0, X1 + .14, Y1 + .1, ZV)
# brunaveggir; í sniði rauð brún efst
for v in veggir:
    ax, ay, bx, by = v['l']; t = .125; nd = v.get('fra', 0)
    bitar = [(ax, ay, bx, by)] if ax != bx or not min(ay, by) < YM < max(ay, by) else [(ax, ay, ax, YM), (ax, YM, bx, by)]
    for px, py, qx, qy in bitar:
        P = [(px, py - t), (qx, qy - t), (qx, qy + t), (px, py + t)] if py == qy else [(px - t, py), (px + t, py), (qx + t, qy), (qx - t, qy)]
        top = [v['upp']] * 4 if v.get('upp') else [thakh(q[1]) for q in P]; strendingur('veggur', P, [nd] * 4, top)
        if SNID and not v.get('upp'): strendingur('eldrautt', P, top, [q + .10 for q in top])
for h in hurdir:                                                              # brunahurðir í brunaveggjum
    ax, ay, bx, by = h['l']
    if ay == by and ay > 1: kassi('dokkt', ax - .06, ay - .15, 0, bx + .06, ay + .15, h['h'] + .06); kassi('hurdblatt', ax, ay - .17, .01, bx, ay + .17, h['h']); kassi('stal', bx - .16, ay - .22, 1.0, bx - .04, ay - .16, 1.04)
    if ax == bx and ax > 1: kassi('hurdblatt', ax - .17, ay, .01, ax + .17, by, h['h'])
# burðarvirki: limtrésbitar á hverjum ás, súlur, langbönd
for i in range(1, int((X1 - X0) / BIL) + 1):
    x = i * BIL
    if not SNID:
        for a_, b_ in ((0, BI['sula']['fra']), (BI['sula']['fra'], YM)):
            strendingur('limtre', [(x - .1, a_), (x + .1, a_), (x + .1, b_), (x - .1, b_)], [bitih(a_)] * 2 + [bitih(b_)] * 2, [thakh(a_)] * 2 + [thakh(b_)] * 2)
        kassi('sula', x - .1, 0, 0, x + .1, .24, bitih(0) + .02)
    if inni(x + .3, BI['sula']['fra'] - .3) or inni(x - .3, BI['sula']['fra'] - .3): kassi('sula', x - .13, BI['sula']['fra'] - .16, 0, x + .13, BI['sula']['fra'] + .16, bitih(BI['sula']['fra']) + .02)
if not SNID:
    y = .9
    while y < YM: kassi('limtre', X0, y - .04, thakh(y) - .18, X1, y + .04, thakh(y)); y += 1.5
    for i in range(int(XA / BIL)):                                            # þakgluggar úr plasti í öðru hverju bili
        if i % 2 == 0: xm = (i + .5) * BIL; P = [(xm - .6, 4.2), (xm + .6, 4.2), (xm + .6, 6.6), (xm - .6, 6.6)]; z = [thakh(q[1]) - .012 for q in P]; strendingur('dagsljos', P, [q - .01 for q in z], z)
# milliloft og milligólf
for m in loft:
    x0, y0, x1, y1 = m['r']; z = m['z']; nz = z - m['plata']; opin = SNID and m['stada'] == 'nytt'
    mq = INN['mott'][A.mott]['r']; xs = mq[2] + .1 if opin and A.mott == 'A' and mq[1] < y1 and mq[3] > y0 else x0
    if xs > x0: kassi('glaerplata', x0, y0, nz, xs, y1, z); kassi('stal', x0, y0 - .03, nz, xs, y0, z)
    kassi('hvitt', xs, y0 + .02, nz, x1, y1, z - .025); kassi('krossvidur', xs, y0, z - .025, x1, y1, z); kassi('stal', xs, y0 - .03, nz, x1, y0 + .02, z + .004)
    n = max(1, round((x1 - x0) / 3.44))
    for i in range(n + 1): q = min(max(x0 + (x1 - x0) * i / n, x0 + .06), x1 - .06); kassi('stal', q - .05, y0 + .02, 0, q + .05, y0 + .12, nz)
def stigi(x0, y0, x1, y1, z, br):
    """Stálstigi frá (x0,y0) á gólfi upp að (x1,y1) í hæð z; br = breidd."""
    d = Vector((x1 - x0, y1 - y0)); L = d.length; d /= L; n = Vector((-d.y, d.x)) * br / 2; k = math.ceil(z / .18)
    def q(s, t): p = Vector((x0, y0)) + d * s + n * t; return (p.x, p.y)
    for i in range(k): s = L * i / k; strendingur('galv', [q(s, -1), q(s + L / k + .02, -1), q(s + L / k + .02, 1), q(s, 1)], [z * (i + 1) / k - .04] * 4, [z * (i + 1) / k] * 4)
    for t in (-1, 1):
        o = .04 * t / (br / 2); strendingur('dokkt', [q(0, t), q(L, t), q(L, t + o), q(0, t + o)], [0, z - .22, z - .22, 0], [.2, z + .02, z + .02, .2])
        for h in (.5, 1.0): strendingur('dokkt', [q(0, t), q(L, t), q(L, t + o), q(0, t + o)], [h, z + h, z + h, h], [h + .04, z + h + .04, z + h + .04, h + .04])
        for i in range(4): s = L * i / 3; b = z * i / 3; strendingur('dokkt', [q(max(0, s - .02), t), q(s + .02, t), q(s + .02, t + o), q(max(0, s - .02), t + o)], [b] * 4, [b + 1.04] * 4)
for s in INN.get('stigar', []): stigi(*s)
for e, *q in INN.get('kassar', []):
    if not (SNID and e.endswith('*')): kassi(e.rstrip('*'), *q)
for l in INN.get('linur', []): kassi('gult', l[0], l[1], 0, l[2], l[3], .003)

# ---------------------------------------------------------------- hlutir úr safninu
LISTI = [r for r in INN['hlutir'] if not (SNID and any(isinstance(q, str) and q.endswith('*') for q in r))]; BILAR = INN['bilar']
C = {}
with bpy.data.libraries.load(ROT + '/bokasafn/safn.blend', link=True) as (fra, til): til.collections = list(fra.collections)
for c in til.collections: C[c.name] = c
def setja(n, x, y, z=0., snua=0., st=1.):
    o = bpy.data.objects.new(n, None); o.instance_type = 'COLLECTION'; o.instance_collection = C[n]; o.location = (x, y, z); o.rotation_euler.z = math.radians(snua); o.scale = (st, st, st) if isinstance(st, (int, float)) else st; SC.collection.objects.link(o); return o
def afbrigdi(n, fra, sia, faera=lambda o: Matrix.Identity(4)):
    c = bpy.data.collections.new(n)
    for o in C[fra].objects:
        if sia(o.name): q = bpy.data.objects.new(n + o.name, o.data); q.matrix_world = faera(o) @ o.matrix_world; c.objects.link(q)
    C[n] = c
afbrigdi('dekk', 'dekkjarekki', lambda n: 'Upper' in n and n.endswith('01'), lambda o: Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Translation((.65, 0, -1.32)))   # eitt dekk, liggjandi
afbrigdi('felga_l', 'felga', lambda n: True, lambda o: Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Translation((0, 0, -.235)))                                            # felga, liggjandi, framhlið upp
def hjol(x, y, z=0., snua=0.): setja('dekk', x, y, z + .13); setja('felga_l', x, y, z + .13, snua, .98)
def stafli(x, y, n, z=0., felgur=True):
    for i in range(n): (hjol if felgur else lambda a_, b_, c_, d_: setja('dekk', a_, b_, c_ + .13))(x + .012 * ((i * 7) % 3 - 1), y + .012 * ((i * 5) % 3 - 1), z + i * .262, i * 23)
LYFT = 0
def lyfta(x, y, dz, bill=None, snua=0):
    global LYFT; n = f'lyfta_{round(dz * 100)}'
    if n not in C: afbrigdi(n, 'lyfta', lambda _: True, lambda o: Matrix.Translation((0, 0, dz)) if ('arm' in o.name or 'slide' in o.name) else Matrix.Identity(4))
    setja(n, x, y)
    if bill: setja(bill, x, y, .89 + dz - BILAR[bill], snua)
def biti(e, p, q, b, h):
    """Bjálki milli tveggja punkta; b = breidd í x, h = þykkt þvert á."""
    p, q = Vector(p), Vector(q); d = (q - p).normalized(); sx = Vector((1, 0, 0)) * b / 2; n = d.cross(Vector((1, 0, 0))).normalized() * h / 2
    flotur(e, [tuple(c + i * sx + j * n) for c in (p, q) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [[3, 2, 1, 0], [4, 5, 6, 7]] + [[i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i] for i in range(4)])
def skaeralyfta(x, y, h, bill=None, snua=0, hlid=-1):
    """Skæralyfta undir sílsa, tvö sjálfstæð sett."""
    L = 1.0
    for s in (-1, 1):
        cx = x + s * .66; kassi('lyfturautt', cx - .3, y - L - .12, .01, cx + .3, y + L + .12, .09); kassi('lyfturautt', cx - .3, y - L, h - .1, cx + .3, y + L, h - .03); kassi('gumm', cx - .27, y - .85, h - .03, cx + .27, y - .45, h); kassi('gumm', cx - .27, y + .45, h - .03, cx + .27, y + .85, h)
        k = 2 if h > 1.15 else 1; dz = (h - .2) / k
        for i in range(k):
            for v in (-1, 1):
                for w in (-1, 1): biti('lyfturautt', (cx + v * .2 + w * .04, y - w * (L - .12), .12 + i * dz), (cx + v * .2 + w * .04, y + w * (L - .12), .12 + (i + 1) * dz), .06, .12)
            for w in (-1, 1): biti('stal', (cx - .27, y + w * (L - .12), .12 + (i + 1) * dz), (cx + .27, y + w * (L - .12), .12 + (i + 1) * dz), .54, .05)
            kassi('stal', cx - .27, y - .03, .12 + (i + .5) * dz - .03, cx + .27, y + .03, .12 + (i + .5) * dz + .03)
        biti('stal', (cx, y - .55, .14), (cx, y + .25, .12 + dz * .62), .07, .07)
    sx = x + hlid * 1.575; kassi('lyfturautt', sx - .175, y - 1.3, 0, sx + .175, y - 1.0, 1.15); kassi('dokkt', sx - .145, y - 1.315, .8, sx + .145, y - 1.3, 1.1)
    if bill: setja(bill, x, y, h - BILAR[bill], snua)
def stafir(texti, x, y, z, haed=None, breidd=None, snua=0, efni='talnablatt', dypt=.05, letur='ariblk.ttf', lina='CENTER'):
    """Upphleyptir stafir á vegg; z er neðri brún stafanna, framhlið snýr í −y við snúning 0. Skilar hástafahæð."""
    t = bpy.data.curves.new('stafir', 'FONT'); t.body = texti; t.font = bpy.data.fonts.load('C:/Windows/Fonts/' + letur, check_existing=True); t.align_x = lina; t.materials.append(E[efni]); o = bpy.data.objects.new('stafir', t); SC.collection.objects.link(o)
    bpy.context.view_layer.update(); k = breidd / o.dimensions.x if breidd else haed / .716; t.size = k; t.extrude = dypt / 2; t.bevel_depth = min(.006, .01 * k)
    r = math.radians(snua); o.location = (x + math.sin(r) * dypt / 2, y - math.cos(r) * dypt / 2, z); o.rotation_euler = (math.pi / 2, 0, r); return k * .716
def raudskilti(x, y, z, b, snua=0, dypt=.12):
    """Tvær jafnbreiðar línur: nafnið stórt og starfsemin undir; z er miðja skiltisins."""
    a, u = INN['skilti_texti']; hu = .36 * b / 5.6; bil = .16 * b / 5.6; ha = .90 * b / 5.6; z0 = z - (ha + hu + bil) / 2
    h2 = stafir(u, x, y, z0, breidd=b, snua=snua, efni='skiltarautt', dypt=dypt * .7); stafir(a, x, y, z0 + h2 + bil, breidd=b, snua=snua, efni='skiltarautt', dypt=dypt)
def hjolastilling(x, y, bill=None, h=.30):
    """Hjólastilling: akstursbrautir á fjórum súlum, rampar að sunnan, myndavélabiti og skápur að norðan. Bíllinn snýr nefi í norður."""
    L, V_ = 2.75, .82
    for v in (-1, 1):
        cx = x + v * V_; kassi('lyfturautt', cx - .31, y - L, h - .13, cx + .31, y + L, h); kassi('dokkt', cx - .27, y - L + .05, h, cx + .27, y + L - .05, h + .006); kassi('stal', cx - .24, y + 1.05, h + .004, cx + .24, y + 1.55, h + .022); kassi('stal', cx - .26, y - 1.75, h + .004, cx + .26, y - .75, h + .018)
        strendingur('lyfturautt', [(cx - .31, y - L - 1.25), (cx + .31, y - L - 1.25), (cx + .31, y - L), (cx - .31, y - L)], [0, 0, h - .13, h - .13], [.015, .015, h, h]); kassi('lyfturautt', cx - .31, y + L - .04, h, cx + .31, y + L, h + .14)
        for w in (-1, 1): sx = x + v * 1.52; sy = y + w * (L - .35); kassi('lyfturautt', sx - .09, sy - .11, 0, sx + .09, sy + .11, 1.95); kassi('dokkt', sx - .17, sy - .2, 0, sx + .17, sy + .2, .02)
    for w in (-1, 1): sy = y + w * (L - .35); kassi('lyfturautt', x - 1.45, sy - .08, h - .2, x + 1.45, sy + .08, h - .05)
    yb = y + L + 1.75; kassi('dokkt', x - .16, yb - .1, 0, x + .16, yb + .12, 2.35); kassi('lyfturautt', x - 1.45, yb - .2, 1.95, x + 1.45, yb - .06, 2.12)
    for v in (-1, 1): q = x + v * 1.28; kassi('dokkt', q - .17, yb - .33, 1.88, q + .17, yb - .08, 2.19); kassi('skjablatt', q - .07, yb - .336, 1.99, q + .07, yb - .33, 2.08)
    kx = x + 2.15; kassi('lyfturautt', kx - .38, yb - .35, .08, kx + .38, yb + .2, 1.02); kassi('dokkt', kx - .40, yb - .38, 1.02, kx + .40, yb + .22, 1.06); kassi('dokkt', kx - .36, yb - .02, 1.18, kx + .36, yb + .03, 1.62); kassi('skjablatt', kx - .335, yb - .026, 1.205, kx + .335, yb - .02, 1.595); kassi('dokkt', kx - .04, yb, 1.05, kx + .04, yb + .06, 1.2)
    if bill:
        setja(bill, x, y + .05, h + .01, 180)
        for w in (-1.36, 1.38):                                                # mæliplötur á hjólunum
            for v in (-1, 1): q = x + v * 1.06; kassi('dokkt', q - .02, y + w - .13, h + .22, q + .02, y + w + .13, h + .50); kassi('hvitmalm', q + v * .021 - .002, y + w - .1, h + .25, q + v * .021 + .002, y + w + .1, h + .47)
def kaffistofa_speglud(x0, y0, x1, y1, h=2.5):
    """Kaffistofa vestan við hurðirnar: setið snýr í austur."""
    global kassi, setja; k_, s_ = kassi, setja; m = x0 + x1
    kassi = lambda e, a_, b_, c_, d_, f_, g_: k_(e, m - d_, b_, c_, m - a_, f_, g_); setja = lambda n, x, y, z=0., snua=0., st=1.: s_(n, m - x, y, z, -snua, st)
    try: kaffistofa(x0, y0, x1, y1, h)
    finally: kassi, setja = k_, s_
def kaffistofa(x0, y0, x1, y1, h=2.5):
    """Lítil kaffistofa við suðurvegg: gler í vestur (hurðirnar) og austur (inngangurinn), dyr og vaskur að norðan."""
    t = .1; kassi('parket', x0, y0, 0, x1, y1, .012)
    for vx, br in ((x0, .9), (x1 - t, 1.08)):                                  # hálfveggir með gleri ofan á
        kassi('hvitt', vx, y0, 0, vx + t, y1, br); kassi('dokkt', vx - .01, y0, br, vx + t + .01, y1, br + .04); kassi('dokkt', vx, y0, h - .16, vx + t, y1, h - .06)
        kassi('gler', vx + .046, y0 + .03, br + .04, vx + .054, y1 - .03, h - .16)
        for q in (y0 + .03, (y0 + y1) / 2, y1 - .05): kassi('dokkt', vx + .01, q - .03, br, vx + t - .01, q + .03, h - .1)
    d0, d1 = x0 + t + .04, x0 + t + .94                                        # norðurveggur með glerhurð
    kassi('hvitt', d1, y1 - t, 0, x1, y1, h - .06); kassi('hvitt', x0, y1 - t, 2.12, d1, y1, h - .06)
    for q in (d0, d1): kassi('dokkt', q - .04, y1 - t - .01, 0, q + .04, y1 + .01, 2.12)
    kassi('dokkt', d0, y1 - t - .01, 2.06, d1, y1 + .01, 2.14); kassi('gler', d0 + .04, y1 - .055, .05, d1 - .04, y1 - .045, 2.06); kassi('stal', d1 - .16, y1 - .02, .95, d1 - .12, y1 + .05, 1.35)
    if not SNID: kassi('hvitt', x0 - .03, y0, h - .06, x1 + .03, y1 + .03, h)
    kassi('eikarplata', x0 + t, y0 + .25, 1.0, x0 + t + .42, y1 - 1.1, 1.04)   # borðplata við glerið, setið snýr að hurðunum
    for q in (y0 + .6, y1 - 1.45): kassi('dokkt', x0 + t, q - .02, .82, x0 + t + .36, q + .02, 1.0)
    for i in range(3): setja('vinnukollur', x0 + t + .72, y0 + .62 + i * .68, 0, 30 * i, 1.32)
    ex = x1 - t; ey0, ey1 = y1 - t - 1.9, y1 - t                               # eldhúsinnrétting með vaski
    kassi('hvitt', ex - .52, ey0, .1, ex, ey1, .88); kassi('dokkt', ex - .48, ey0, 0, ex, ey1, .1); kassi('eikarplata', ex - .55, ey0 - .02, .88, ex, ey1, .92)
    for i in range(3): kassi('dokkt', ex - .525, ey0 + .63 * i + .625, .1, ex - .519, ey0 + .63 * i + .635, .88)
    kassi('stal', ex - .44, ey0 + .72, .921, ex - .1, ey0 + 1.16, .926); kassi('dokkt', ex - .41, ey0 + .75, .925, ex - .13, ey0 + 1.13, .928); kassi('stal', ex - .09, ey0 + .92, .92, ex - .06, ey0 + .95, 1.16); kassi('stal', ex - .24, ey0 + .92, 1.13, ex - .06, ey0 + .95, 1.16)
    setja('kaffivel', ex - .28, ey0 + .32, .92, -90)
    if not SNID: kassi('ljos', (x0 + x1) / 2 - .3, y0 + 1.2, h - .07, (x0 + x1) / 2 + .3, y0 + 1.8, h - .062)
    ljosflotur((x0 + x1) / 2, y0 + 1.5, h - .09, .6, .6, INN.get('ljos_kaffi', 16))
SKILTI = bpy.data.images.load(V + '/skilti.png') if os.path.exists(V + '/skilti.png') else None
def skilti(x, y, z, b, snua=0, ljos=.0, thykkt=.16, bak=True):
    """Skiltakassi; (x, y) er veggflöturinn, framhlið snýr í −y við snúning 0."""
    h = b * SKILTI.size[1] / SKILTI.size[0]; m, nt, p = _ny('skilti'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = SKILTI; nt.links.new(t.outputs[0], p.inputs['Base Color']); nt.links.new(t.outputs[0], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = ljos; p.inputs['Roughness'].default_value = .35
    M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(snua), 4, 'Z')
    for n, X, Yf, Yb, e in (('kassi', b / 2 + .04, -thykkt, 0, 'dokkt'),):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', Vector((v.co.x * 2 * X, (Yf + Yb) / 2 + v.co.y * thykkt, v.co.z * (h + .08)))) for v in bm.verts]; me = bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); me.materials.append(E[e]); o = bpy.data.objects.new(n, me); o.matrix_world = M; SC.collection.objects.link(o)
    me = bpy.data.meshes.new('flotur'); me.from_pydata([(-b / 2, -thykkt - .004, -h / 2), (b / 2, -thykkt - .004, -h / 2), (b / 2, -thykkt - .004, h / 2), (-b / 2, -thykkt - .004, h / 2)], [], [(0, 1, 2, 3)]); u = me.uv_layers.new()
    for i, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): u.data[i].uv = q
    me.materials.append(m); o = bpy.data.objects.new('flotur', me); o.matrix_world = M; SC.collection.objects.link(o)
for q in INN.get('skilti', []):
    if SNID and q[2] > SK: continue
    raudskilti(*q) if INN.get('skilti_texti') else skilti(*q)
if not SNID:
    for t_, x_, z_, h_ in INN.get('veggtexti', []): stafir(t_, x_, -.285, z_, haed=h_, dypt=.03, efni='dokkt' if INN.get('raudrond') else 'talnablatt')
LEAF = ('.01', '.02', '.03', '.04', '.05', '.06')
afbrigdi('hurdarkarmur', 'bilhurd', lambda n: not n.startswith(tuple('bilhurd' + q for q in LEAF)))
afbrigdi('hurdarblad', 'bilhurd', lambda n: n.startswith(tuple('bilhurd' + q for q in LEAF)), lambda o: Matrix.Rotation(-math.pi / 2, 4, 'X') @ Matrix.Translation((0, -.49, 0)))
def lita(n, fra, e):
    c = bpy.data.collections.new(n)
    for o in C[fra].objects:
        q = bpy.data.objects.new(n + o.name, o.data); q.matrix_world = o.matrix_world.copy(); c.objects.link(q)
        for sl in q.material_slots:
            if sl.material and sl.material.name.startswith('01'): sl.link = 'OBJECT'; sl.material = E[e]
    C[n] = c
lita('bilhurd_gra', 'bilhurd', 'grahurd'); GRAAR = set(INN.get('graar', []))
OPNAR = set(MYND.get('opnar', INN.get('opnar', [])))
for h in suður + ([gh] if gh else []):
    if SNID: continue
    lodrett = h['l'][0] == h['l'][2]; w = abs(h['l'][2] - h['l'][0]) or abs(h['l'][3] - h['l'][1]); mx, my = (h['l'][0] + h['l'][2]) / 2, (h['l'][1] + h['l'][3]) / 2; s = (w / 3.02, 1., h['h'] / 3.04); r = 90 if lodrett else 180
    dx, dy = (.62, 0) if lodrett else (0, .56)
    if round(mx, 1) in OPNAR: setja('hurdarkarmur', mx + dx, my + dy, 0, r, s); o = setja('hurdarblad', mx + dx * .3 + (.3 if lodrett else 0), my + dy * .3 + (0 if lodrett else .3), h['h'] + .16, r + 180, (s[0], s[2], 1.))
    else: setja('bilhurd_gra' if round(mx, 1) in GRAAR else 'bilhurd', mx + dx, my + dy, 0, r, s)
def i_mott(x, y, z): q = INN['mott'][A.mott]; return z < q['z'] and q['r'][0] - .5 < x < q['r'][2] + .5 and q['r'][1] - .2 < y < q['r'][3] + .5
for r in LISTI:
    n, *v = [q.rstrip('*') if isinstance(q, str) else q for q in r]
    v = MYND.get('faera', {}).get(n, v)
    if v is None: continue
    if n == 'rod' and i_mott(v[1], v[2], v[3]): continue
    if n == 'lyfta': lyfta(*v)
    elif n == 'skaeralyfta': skaeralyfta(*v)
    elif n == 'hjolastilling': hjolastilling(*v)
    elif n == 'kaffistofa': kaffistofa(*v)
    elif n == 'kaffistofa_speglud': kaffistofa_speglud(*v)
    elif n == 'stafli': stafli(*v)
    elif n == 'rod': (m_, x, y, z, snua, fj, dx, dy) = v; [setja(m_, x + i * dx, y + i * dy, z, snua) for i in range(fj)]
    elif n == 'hjolavegg': (x, y, z, fj, dx) = v; [setja('felga', x + i * dx, y, z, 0, 1.15) for i in range(fj)]
    else: setja(n, *v)
for x0, x1, y, z in INN.get('handrid', []):
    k = round((x1 - x0) / 2)
    for i in range(k): setja('handrid', x0 + (x1 - x0) * (i + .5) / k, y, z, 0, ((x1 - x0) / k / 2, 1, 1))

# ---------------------------------------------------------------- afgreiðsla
def mottaka(x0, y0, x1, y1, zl):
    W, D = x1 - x0, y1 - y0; djup = D > 5; kassi('parket', x0, y0, 0, x1, y1, .012)
    if not (SNID and A.mott == 'A'): kassi('hvitt', x0, y0, zl - .03, x1, y1, zl - .005)
    framan = INN['mott'][A.mott].get('framan')
    if framan:
        yh = max(y0, INN['mott'][A.mott].get('hlid_fra', 0)); kassi('hvitt', x0 - .04, yh, 0, x0 + .04, y1, .95); kassi('dokkt', x0 - .05, yh, .95, x0 + .05, y1, 1.0); kassi('dokkt', x0 - .04, yh, zl - .1, x0 + .04, y1, zl); kassi('gler', x0 - .006, yh, 1.0, x0 + .006, y1, zl - .1)
        for i in range(4): q = yh + (y1 - yh) * i / 3; kassi('dokkt', x0 - .04, q - .03, .95, x0 + .04, q + .03, zl)
    else: kassi('hvitt', x0 - .02, y0, 0, x0 + .03, y1, zl)
    kassi('hvitt', x1 - .03, y0, 0, x1 + .05, y1, zl); kassi('hvitt' if INN.get('skilti_texti') else 'kolgratt', x0, y1 - .06, 0, x1, y1, zl); kassi('eikarplata', x0, y1 - .075, .92, x1, y1 - .06, 1.02)
    dyr = (x0 + W * .60, x0 + W * .60 + 1.25); P = [] if framan else [x0, x0 + W * .2, x0 + W * .4, *dyr, x1]                                        # glerveggur með dyraopi
    for i, p in enumerate(P):
        kassi('dokkt', p - .03, y0 - .04, 0, p + .03, y0 + .04, zl)
        if i + 1 < len(P) and p != dyr[0]: kassi('gler', p + .03, y0 - .008, .1, P[i + 1] - .03, y0 + .008, zl - .06); kassi('dokkt', p, y0 - .04, 0, P[i + 1], y0 + .04, .1); kassi('dokkt', p, y0 - .03, 1.0, P[i + 1], y0 + .03, 1.04)
    if not framan: kassi('dokkt', x0, y0 - .04, zl - .07, x1, y0 + .04, zl); kassi('dokkt', dyr[0], y0 - .04, 2.1, dyr[1], y0 + .04, 2.15)
    yb = y1 - (2.05 if djup else 1.45); xb = x0 + 1.35
    setja('afgreidslubord', xb, yb); setja('afgreidslubord', xb + 2.2, yb)
    for i, q in enumerate((xb - .35, xb + 1.95)): setja('skjar', q, yb + .1, .92, 180 + (-12, 14)[i], .92); setja('lyklabord', q + .02, yb + .24, .92, 180)
    setja('kvittanaprentari', xb + .55, yb + .05, .92, 180); setja('vinnukollur', xb - .3, yb + .85, 0, 20, 1.25); setja('vinnukollur', xb + 2.0, yb + .9, 0, -30, 1.25)
    if djup:                                                                  # starfsmannadyr í bakvegg: eina leiðin inn í norðurálmuna liggur hér í gegn
        dx0, dx1 = (x1 - 1.35, x1 - .25) if framan else (x1 - 1.5, x1 - .3); kassi('dokkt', dx0 - .07, y1 - .10, 0, dx1 + .07, y1 - .05, 2.17); kassi('hurdblatt', dx0, y1 - .125, .012, dx1, y1 - .09, 2.1); kassi('gler', dx0 + .5, y1 - .13, 1.1, dx1 - .5, y1 - .122, 1.8); kassi('stal', dx0 + .08, y1 - .18, 1.0, dx0 + .22, y1 - .12, 1.03)
    else: setja('drawer_cabinet', x1 - .75, y1 - .33)
    setja('prentari', x1 - 1.95, y1 - .32, .86); kassi('hvitt', x0 + W * .47, y1 - .58, 0, x1 - 1.45, y1 - .06, .84); kassi('dokkt', x0 + W * .47, y1 - .6, .84, x1 - 1.43, y1 - .06, .86); setja('kaffivel', x0 + W * .47 + .38, y1 - .34, .86)
    if INN.get('skilti_texti'): raudskilti(x0 + 1.95, y1 - .06, 1.86, 2.9 if djup else 2.2, 0, .05)
    elif SKILTI: skilti(x0 + 1.75, y1 - .06, 1.85, 2.3 if djup else 1.9, 0, .25, .05)
    if (zl > 2.45 or not djup) and not framan:
        t = bpy.data.curves.new('merki', 'FONT'); t.body = 'AFGREIÐSLA'; t.size = .19; t.extrude = .012; t.space_character = 1.15; t.align_x = 'CENTER'; t.materials.append(E['stafir']); o = bpy.data.objects.new('merki', t); o.location = (x0 + W * .70, y0 - .06, zl + .08); o.rotation_euler = (math.pi / 2, 0, 0); SC.collection.objects.link(o)
    setja('planta_har', x1 - .45, y0 + .5, 0, 30, 1.45)
    if djup:
        if INN.get('ledurstolar'):                                            # stakir leðurstólar í röð við vesturvegg, vatnsvélin við glervegginn
            sys.path.insert(0, H); import ledurstoll; C['ledurstoll'] = ledurstoll.ledurstoll(bpy)
            for i in range(INN['ledurstolar']): setja('ledurstoll', x0 + .50, y0 + 1.22 + i * .89, 0, 90 + (1.5, -2, 1, -1, 2)[i % 5])
            setja('vatnsvel', x0 + .32, y0 + .48, 0, 90, 1.12)
        else: setja('bidsaeti', x0 + .42, y0 + 1.35, 0, 90); setja('bidsaeti', x0 + .42, y0 + 3.25, 0, 90); setja('vatnsvel', x0 + .32, y0 + 4.75, 0, 90, 1.12); setja('planta', x0 + .35, y0 + .32, 0, 0, 1.1)
        setja('sjonvarp', x1 - .1, y0 + 2.9, 1.05, -90)
        for i in range(3):
            for j in range(2): setja('felga', x1 - .14, y0 + 4.2 + i * .62, .75 + j * .66, -90, 1.15)
        setja('dekkjarekki', x1 - .42, y0 + 1.35, 0, -90, .9) if not SNID else None
    for i in range(3):
        for j in range(3 if djup else 1):
            q = (x0 + W * (i + .5) / 3, y0 + D * (j + .5) / (3 if djup else 1))
            if not (SNID and A.mott == 'A'): kassi('ljos', q[0] - .3, q[1] - .3, zl - .04, q[0] + .3, q[1] + .3, zl - .032)
            ljosflotur(*q, zl - .06, .6, .6, INN.get('ljos_mott', 26))
afbrigdi('dekk_u', 'dekkjarekki', lambda n: 'Upper' in n and n.endswith('01'), lambda o: Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Translation((.65, 0, -1.32)))   # eitt dekk, upprétt, ás í y
def hringur(e, x, y, r, z0, z1, n=28): strendingur(e, [(x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n)) for i in range(n)], [z0] * n, [z1] * n)
def mottaka_v1(x0, y0, x1, y1, zl):
    """Afgreiðsla með rauðum merkisvegg, vörusýningarvegg, hvítu borði með eikarplötu, rauðum sófum og glervegg að verkstæðinu."""
    sys.path.insert(0, H); import ledurstoll; C['ledurstoll'] = ledurstoll.ledurstoll(bpy); C['sofi'] = ledurstoll.ledurstoll(bpy, 'sofi', 3, (.27, .010, .012), .61)
    kassi('mottgolf', x0, y0, 0, x1, y1, .012); t = .06
    # vesturveggur: glerhurð og stór gluggi svo sjáist inn á verkstæðið af biðstólum og úr borðinu
    d0, d1, hd = y0 + 1.30, y0 + 2.28, 2.16; g0, g1, hg = y0 + 2.62, y1 - .42, 2.78
    for a_, b_, z0, z1 in ((y0, d0, 0, zl), (d0, d1, hd, zl), (d1, g0, 0, zl), (g0, g1, hg, zl), (g1, y1, 0, zl)): kassi('hvitt', x0 - t, a_, z0, x0 + t, b_, z1)
    for q in (d0, d1): kassi('hvitmalm', x0 - t - .015, q - .04, 0, x0 + t + .015, q + .04, hd + .03)
    kassi('hvitmalm', x0 - t - .015, d0 - .04, hd - .05, x0 + t + .015, d1 + .04, hd + .03); kassi('gler', x0 - .006, d0 + .05, .05, x0 + .006, d1 - .05, hd - .05); kassi('stal', x0 + .03, d1 - .20, .98, x0 + .07, d1 - .07, 1.01); kassi('stal', x0 - .07, d1 - .20, .98, x0 - .03, d1 - .07, 1.01)
    n = 3
    for i in range(n + 1): q = g0 + (g1 - g0) * i / n; kassi('dokkt', x0 - .05, q - .025, 0, x0 + .05, q + .025, hg)
    for z0, z1 in ((0, .07), (hg - .06, hg)): kassi('dokkt', x0 - .05, g0, z0, x0 + .05, g1, z1)
    kassi('gler', x0 - .006, g0 + .025, .07, x0 + .006, g1 - .025, hg - .06)
    kassi('hvitt', x1 - .03, y0, 0, x1 + .05, y1, zl)
    # bakveggur: vörusýning, eikarhurð inn á lager, rauður merkisveggur
    kassi('hvitt', x0, y1 - .05, 0, x1, y1 + .05, zl); s0, s1 = x0 + .28, x0 + 3.12; h0, h1 = s1 + .16, s1 + 1.12; r0, r1 = h1 + .14, x1 - .16; v = y1 - .05
    kassi('hvitt', s0, v - .06, .42, s1, v, 2.42)
    for z in (.82, 1.22, 1.62, 2.02): kassi('ljoseik', s0, v - .064, z, s1, v - .03, z + .022)
    for z in (.62, 1.10): kassi('ljoseik', s0 + .06, v - .36, z, s1 - .06, v - .06, z + .03)
    for i in range(5): setja('felga', s0 + .32 + i * (s1 - s0 - .64) / 4, v - .16, 1.72, 0, 1.06)
    for i in range(9): setja('oliubrusi', s0 + .24 + i * .29, v - .20, 1.13, (4, -5, 2)[i % 3], .86)
    for i in range(5): setja('cardboard_box_01', s0 + .36 + i * .52, v - .22, .65, 90 + (3, -4, 2)[i % 3], (.62, .72, .9))
    for q in (h0, h1): kassi('hvitmalm', q - .05, v - .03, 0, q + .05, v + .001, 2.16)
    kassi('hvitmalm', h0 - .05, v - .03, 2.10, h1 + .05, v + .001, 2.17); kassi('ljoseik', h0 + .05, v - .025, .012, h1 - .05, v, 2.10); kassi('stal', h0 + .10, v - .09, 1.0, h0 + .24, v - .06, 1.025); kassi('stal', h0 + .10, v - .09, 1.0, h0 + .125, v - .02, 1.025)
    kassi('spjaldrautt', r0, v - .09, 0, r1, v, 2.78); m = (r0 + r1) / 2; kassi('hvitt', m - .84, v - .125, 1.62, m + .84, v - .09, 2.22); raudskilti(m, v - .125, 1.92, 1.36, 0, .035)
    # afgreiðsluborð
    c0, c1, f = x0 + 1.80, x1 - .92, y0 + 3.98
    kassi('hvitt', c0 + .05, f + .10, 0, c1 - .05, f + .40, 1.06); kassi('ljoseik', c0, f, 1.06, c1, f + .44, 1.12)
    kassi('dokkt', c0 + .20, f + .088, .80, c1 - .20, f + .10, .87); kassi('spjaldrautt', c0 + .20, f + .088, .12, c1 - .20, f + .10, .24)
    kassi('hvitt', c0 + .05, f + .40, 0, c0 + .72, f + 1.42, .86); kassi('ljoseik', c0 + .02, f + .40, .86, c0 + .76, f + 1.46, .90)
    kassi('ljoseik', c0 + .76, f + .40, .72, c1 - .03, f + 1.08, .755); kassi('hvitt', c1 - .11, f + .40, 0, c1 - .05, f + 1.06, .72)
    for i, q in enumerate((c0 + 1.45, c0 + 3.0)):
        kassi('dokkt', q - .16, f + .52, .755, q + .16, f + .74, .84); setja('skjar', q, f + .66, .84, 180 + (-8, 10)[i], .95); setja('lyklabord', q + .02, f + .92, .755, 180); setja('vinnukollur', q, f + 1.52, 0, (20, -30)[i], 1.3)
    setja('kvittanaprentari', c0 + 2.25, f + .72, .755, 180); setja('kaffivel', c0 + .40, f + .84, .90, -90, .9)
    for i in range(4):                                                         # hengiljós yfir borðinu
        q = c0 + .5 + i * (c1 - c0 - 1.0) / 3; hringur('dokkt', q, f + .30, .11, 2.02, 2.24); hringur('ljos', q, f + .30, .085, 2.012, 2.02); hringur('dokkt', q, f + .30, .006, 2.24, zl if not SNID else 2.9, 8)
        if not SNID: ljosflotur(q, f + .30, 2.0, .16, .16, 9, (1, .88, .72))
    # biðin: tveir leðurstólar horfa á bílinn, tveir rauðir sófar í horninu
    for i in range(2): setja('ledurstoll', x0 + 1.10, y0 + 2.95 + i * .92, 0, -90 + (2, -3)[i])
    hringur('ljoseik', x0 + 1.06, y0 + 4.72, .25, .47, .50); hringur('dokkt', x0 + 1.06, y0 + 4.72, .025, .03, .47); hringur('dokkt', x0 + 1.06, y0 + 4.72, .16, .012, .03)
    kassi('motta', x1 - 2.75, y0 + 1.05, .012, x1 - .55, y0 + 3.55, .022); setja('sofi', x1 - .50, y0 + 2.34, .0, -90); setja('sofi', x1 - 1.62, y0 + .56, .0, 180)
    q = x1 - 1.72; w = y0 + 2.28; kassi('ljoseik', q - .36, w - .60, .36, q + .36, w + .60, .40)
    for a_ in (-.30, .30):
        for b_ in (-.52, .52): kassi('dokkt', q + a_ - .02, w + b_ - .02, .02, q + a_ + .02, w + b_ + .02, .36)
    kassi('hvitt', q - .16, w - .30, .40, q + .06, w, .408); kassi('spjaldrautt', q - .10, w + .12, .40, q + .12, w + .42, .41)
    setja('sjonvarp', x1 - .08, y0 + 2.34, 1.18, -90); setja('planta_har', x1 - .30, y0 + .42, 0, 30, 1.2); setja('planta_har', x0 + .42, y0 + .98, 0, 200, 1.15) if False else None
    # dekkjasýning í glugganum
    a_, b_ = x0 + .24, x0 + 1.80
    for z in (.20, .98):
        for y in (y0 + .22, y0 + .62): kassi('dokkt', a_, y - .02, z - .04, b_, y + .02, z)
        for i in range(2): xx = a_ + .40 + i * .76; setja('dekk_u', xx, y0 + .42, z + .30); setja('felga', xx, y0 + .42, z + .30 - .235, 0, 1.0)
    for x in (a_, b_):
        for y in (y0 + .22, y0 + .62): kassi('dokkt', x - .02, y - .02, 0, x + .02, y + .02, 1.62)
    # loft og lýsing
    if not SNID:
        kassi('hvitt', x0, y0, zl - .03, x1, y1, zl)
        for i in range(17): q = c0 - .1 + i * (c1 - c0 + .2) / 16; kassi('ljoseik', q - .03, f - .5, zl - .15, q + .03, v - .02, zl - .03)
        for y in (y0 + 1.15, y0 + 2.75): kassi('dokkt', x0 + .7, y - .05, zl - .10, x1 - .7, y + .05, zl - .04); kassi('ljos', x0 + .72, y - .04, zl - .105, x1 - .72, y + .04, zl - .10)
    for y in (y0 + 1.15, y0 + 2.75, y0 + 4.6, y0 + 6.0):
        for q in (x0 + 1.7, x1 - 1.7): ljosflotur(q, y, zl - .18, 1.6, .25, INN.get('ljos_mott', 26) * 1.35)
    ljosflotur(m, v - .7, zl - .2, 1.4, .1, 22); ljosflotur((s0 + s1) / 2, v - .7, zl - .2, 2.4, .1, 22)
mr = INN['mott'][A.mott]; (mottaka_v1 if mr.get('utlit') == 'V1' else mottaka)(*mr['r'], mr['z'])

# ---------------------------------------------------------------- lýsing
if not SNID:
    for i in range(int(round(XA / BIL))):
        for dx in (.27, .73):
            x = (i + dx) * BIL
            for y in INN['ljosarod']:
                if any(m['r'][0] < x < m['r'][2] and m['r'][1] - .3 < y < m['r'][3] for m in loft if m['stada'] != 'nytt') or not inni(x, y): continue
                z = bitih(y) - .12; kassi('hvitt', x - .75, y - .11, z, x + .75, y + .11, z + .06); kassi('ljos', x - .73, y - .09, z - .012, x + .73, y + .09, z); kassi('dokkt', x - .5, y - .005, z + .06, x - .49, y + .005, thakh(y)); kassi('dokkt', x + .49, y - .005, z + .06, x + .5, y + .005, thakh(y)); ljosflotur(x, y, z - .03, 1.46, .18, INN.get('ljos_sal', 95), (1, .97, .93))
for m in loft:                                                                # ljós undir millilofti (utan afgreiðslu)
    if m['stada'] != 'nytt' and m['z'] > 2.5: continue
    x0, y0, x1, y1 = m['r']; x = x0 + 1.7
    while x < x1:
        y = y0 + 1.6
        while y < y1:
            if not (mr['r'][0] - .2 < x < mr['r'][2] + .2 and mr['r'][1] - .2 < y < mr['r'][3] + .2) and not (SNID and x < mr['r'][2]): kassi('ljos', x - .6, y - .05, m['z'] - m['plata'] - .05, x + .6, y + .05, m['z'] - m['plata'] - .005); ljosflotur(x, y, m['z'] - m['plata'] - .07, 1.2, .1, INN.get('ljos_mott', 26))
            y += 2.6
        x += 3.44
if not SNID:
    for x, y, z in INN.get('loftljos', []): kassi('ljos', x - .6, y - .05, z - .045, x + .6, y + .05, z); ljosflotur(x, y, z - .06, 1.2, .1, INN.get('ljos_mott', 26))
if SNID:
    for v in INN.get('fyllir', []): ljosflotur(*v)
ljuka()
w = bpy.data.worlds.new('w'); SC.world = w; w.use_nodes = True; N = w.node_tree.nodes; bg = N['Background']; e = N.new('ShaderNodeTexEnvironment'); h = MYND.get('himinn', INN['himinn']); e.image = bpy.data.images.load(f'{ROT}/polyhaven/{h}/{h}.hdr'); mp = N.new('ShaderNodeMapping'); tc = N.new('ShaderNodeTexCoord'); mp.inputs['Rotation'].default_value[2] = math.radians(MYND.get('himinsnua', 0))
w.node_tree.links.new(tc.outputs['Generated'], mp.inputs[0]); w.node_tree.links.new(mp.outputs[0], e.inputs[0]); w.node_tree.links.new(e.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = MYND.get('himinljos', 1.)
if MYND.get('sol'): d = bpy.data.lights.new('sol', 'SUN'); d.energy = MYND['sol'][0]; d.angle = .03; d.color = (1, .94, .85); o = bpy.data.objects.new('sol', d); o.rotation_euler = [math.radians(q) for q in MYND['sol'][1:]]; SC.collection.objects.link(o)

# ---------------------------------------------------------------- myndavél og teiknun
k = bpy.data.cameras.new('k'); o = bpy.data.objects.new('k', k); SC.collection.objects.link(o); SC.camera = o; o.location = MYND['fra']; o.rotation_euler = (Vector(MYND['a']) - Vector(MYND['fra'])).to_track_quat('-Z', 'Y').to_euler(); k.lens = MYND.get('linsa', 22); k.clip_end = 600
if MYND.get('beint'): o.rotation_euler.x = math.pi / 2; k.shift_y = MYND['beint'] if not isinstance(MYND['beint'], bool) else 0      # lóðréttar línur beinar
hl = MYND.get('hlutfall', 16 / 9); R = SC.render; R.resolution_x = A.br; R.resolution_y = int(A.br / hl); R.engine = 'CYCLES'; cy = SC.cycles; cy.device = 'CPU'; cy.samples = A.sm; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
cy.max_bounces = 7; cy.diffuse_bounces = 4; cy.glossy_bounces = 3; cy.transmission_bounces = 6; cy.transparent_max_bounces = 8; cy.sample_clamp_indirect = 4; cy.caustics_reflective = cy.caustics_refractive = False; cy.use_light_tree = True; R.use_persistent_data = False
SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'; SC.view_settings.exposure = MYND.get('lysing', 0.)
if MYND.get('merki'):
    from bpy_extras.object_utils import world_to_camera_view as wcv
    bpy.context.view_layer.update(); ut_ = [dict(t=t, x=round(c.x, 4), y=round(1 - c.y, 4), dx=dx, dy=dy) for t, q, dx, dy in MYND['merki'] for c in [wcv(SC, SC.camera, Vector(q))]]; json.dump(ut_, open(f'{V}/{A.mynd}-merki.json', 'w', encoding='utf8'), ensure_ascii=False)
if A.vista: bpy.ops.wm.save_as_mainfile(filepath=A.vista, compress=True)
R.filepath = A.ut or f'{V}/{A.mynd}-{A.mott}.png'; bpy.ops.render.render(write_still=True); print('TILBUIN', R.filepath)
