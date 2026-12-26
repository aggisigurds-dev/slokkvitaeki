# -*- coding: utf-8 -*-
"""Teiknar sena.json (úr sena.mjs) í Blender með fullri upplausn safnsins. Gengur fyrir hvaða hús sem er á borði í TurboPaint.
   blender -b --factory-startup --disable-autoexec -P sena.py -- <sena.json> <yfirlit|framhlid|salur|afgreidsla> <út.png> [--br 1000] [--sm 16] [--hlutfall 1.6] [--lysing 0]
   Hnit senunnar: x til hægri, y upp, z niður borðið. Í Blender: (x, -z, y)."""
import bpy, json, math, os, sys, argparse
from mathutils import Matrix, Vector
H = os.path.dirname(os.path.abspath(__file__)); ROT = os.path.dirname(H)
p = argparse.ArgumentParser(); p.add_argument('sena'); p.add_argument('horn'); p.add_argument('ut'); p.add_argument('--br', type=int, default=1000); p.add_argument('--sm', type=int, default=16); p.add_argument('--hlutfall', type=float, default=1.6); p.add_argument('--lysing', type=float); p.add_argument('--vista')
A = p.parse_args(sys.argv[sys.argv.index('--') + 1:]); S = json.load(open(A.sena, encoding='utf8')); SJ = next(q for q in S['sjonarhorn'] if q['id'] == A.horn)
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))); Ci = C.inverted(); B = lambda q: Vector((q[0], -q[2], q[1]))
def lin(h): return tuple((lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5))

# ---------------------------------------------------------------- efni
EFNI = dict(malbik=('#8d8c8a', .95, 0), golf=('#b9bcc0', .38, 0), parket=('#cdb48f', .45, 0), motta=('#2a2c2f', .95, 0), veggur=('#e9e7e1', .85, 0), klaedning=('#b4b8bc', .4, .5), sokkull=('#8f8f8c', .9, 0), thak=('#6d7379', .5, .4), loft=('#d6d8d8', .75, 0), hvitt=('#eeeeec', .4, 0),
  dokkt=('#26292d', .45, 0), gra=('#5d6369', .5, .2), ljosgra=('#c3c7ca', .45, .2), stal=('#b7bcc1', .25, .95), vidur=('#b39a78', .55, 0), gult=('#e5b51d', .5, 0), raudt=('#b3161d', .3, 0), blatt=('#1f57a8', .35, 0), hurd=('#6c757d', .4, .3), steypa=('#a5a5a1', .9, 0), rekki=('#3a4a63', .4, .4), litur=(S['litur'], .35, 0))
MYND = dict(malbik=('clean_asphalt', 'clean_asphalt', 4.2), golf=('concrete_floor_worn_001', None, 5.), parket=('laminate_floor_02', None, 1.7))
def skra(mappa, endi):
    for r, _, f in os.walk(f'{ROT}/polyhaven/{mappa}'):
        for n in f:
            if endi in n.lower() and n.lower().endswith(('.jpg', '.png')): return os.path.join(r, n)
_e = {}
def efni(n):
    if n in _e: return _e[n]
    m = _e[n] = bpy.data.materials.new(n); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; ut = N['Material Output']
    if n == 'ljos':
        e = N.new('ShaderNodeEmission'); e.inputs[0].default_value = (1, .97, .92, 1); e.inputs[1].default_value = 9; L.new(e.outputs[0], ut.inputs[0]); return m
    if n == 'gler':
        t, g, f, x = N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeBsdfGlossy'), N.new('ShaderNodeLayerWeight'), N.new('ShaderNodeMixShader'); t.inputs[0].default_value = (.93, .96, .96, 1); g.inputs['Roughness'].default_value = .01; f.inputs['Blend'].default_value = .5
        w = N.new('ShaderNodeMath'); w.operation = 'POWER'; w.inputs[1].default_value = 4; v = N.new('ShaderNodeMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = .6; v.inputs[2].default_value = .05      # ekki Fresnel: á bakfleti kassans speglar það öllu og rúðan verður svört
        L.new(f.outputs['Facing'], w.inputs[0]); L.new(w.outputs[0], v.inputs[0]); L.new(v.outputs[0], x.inputs[0]); L.new(t.outputs[0], x.inputs[1]); L.new(g.outputs[0], x.inputs[2]); L.new(x.outputs[0], ut.inputs[0]); return m
    c, r, ma = EFNI[n]; b.inputs['Base Color'].default_value = (*lin(c), 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = ma
    if n in MYND:
        mappa, _, flis = MYND[n]; uv, mp = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / flis,) * 3; L.new(uv.outputs['UV'], mp.inputs[0])
        lit = skra(mappa, '_diff'); nor = skra(mappa, '_nor_gl')
        if lit:
            i = N.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(lit); L.new(mp.outputs[0], i.inputs[0])
            q = N.new('ShaderNodeHueSaturation'); q.inputs['Value'].default_value = dict(malbik=1.25, golf=1.5, parket=1.35)[n]; q.inputs['Saturation'].default_value = .6 if n == 'golf' else 1; L.new(i.outputs[0], q.inputs['Color']); L.new(q.outputs[0], b.inputs['Base Color'])
        if nor and n != 'golf': i = N.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(nor); i.image.colorspace_settings.name = 'Non-Color'; q = N.new('ShaderNodeNormalMap'); q.inputs[0].default_value = .7; L.new(mp.outputs[0], i.inputs[0]); L.new(i.outputs[0], q.inputs[1]); L.new(q.outputs[0], b.inputs['Normal'])
    if n in ('klaedning', 'thak'):                                                # bárujárn: bylgja eftir hæðinni í uv
        uv, s, k, w, bu = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeMath'), N.new('ShaderNodeMath'), N.new('ShaderNodeBump'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 2 * math.pi / (.15 if n == 'klaedning' else .3); w.operation = 'COSINE'
        bu.inputs['Distance'].default_value = .018; bu.inputs['Strength'].default_value = 1; L.new(uv.outputs['UV'], s.inputs[0]); L.new(s.outputs[1], k.inputs[0]); L.new(k.outputs[0], w.inputs[0]); L.new(w.outputs[0], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
    return m

# ---------------------------------------------------------------- hvað sést
auga, mark = Vector(SJ['auga']), Vector(SJ['mark'])                               # í hnitum senunnar
def sest(q):
    h = q['hluti']
    if h == 'lok': return SJ['lok']
    if h == 'alltaf': return True
    w = S['veggir'][q['veggur']]; lagt = not SJ['lok'] and (auga.x - w['x']) * w['nx'] + (auga.z - w['z']) * w['nz'] > 0
    return lagt if h == 'lagt' else not lagt

# ---------------------------------------------------------------- myndavél: sama regla og í vafranum, allt í `passa` er í mynd og fyllir hana
hl = A.hlutfall; fov = SJ['fov']; th = math.tan(math.radians(fov) / 2)
if not SJ.get('passa') and hl < 1.45: th = min(math.tan(math.radians(48)), th * min(2.1, (1.45 / hl) ** .85))
def asar():
    f = (mark - auga).normalized(); r = f.cross(Vector((0, 1, 0))).normalized(); return f, r, r.cross(f)
def rammi():
    f, r, u = asar(); X, Y = [], []
    for q in PASSA:
        d = q - auga; z = d.dot(f)
        if z < .5: return None
        X.append(d.dot(r) / z / th / hl); Y.append(d.dot(u) / z / th)
    return min(X), max(X), min(Y), max(Y)
linsa = 0
if SJ.get('passa'):
    PASSA = [Vector(q) for q in (SJ.get('passaMjo') if hl < 1 and SJ.get('passaMjo') else SJ['passa'])]
    for _ in range(5):
        fra, hr = auga - mark, mark.copy(); lo, hi = .15, 4
        for _ in range(16):
            k = (lo + hi) / 2; auga = hr + fra * k; r = rammi()
            if r and r[1] - r[0] < 1.86 and r[3] - r[2] < 1.78 and (SJ['lok'] or (r[2] > -1.6 and r[3] < 1.6)): hi = k
            else: lo = k
        auga = hr + fra * hi; r = rammi()
        if not r: break
        f, til, upp = asar(); l = (mark - auga).length * th; dx, dy = (r[0] + r[1]) / 2 * l * hl, (r[2] + r[3]) / 2 * l
        if SJ['lok']: mark = mark + til * dx
        else: inn = Vector((til.z, 0, -til.x)); d = til * dx + inn * (dy / max(.35, abs(upp.x * inn.x + upp.z * inn.z))); auga += d; mark += d
    if SJ['lok']: auga.y = min(2.6, max(1.5, auga.y)); r = rammi(); linsa = -((r[2] + r[3]) / 2 + .24) / 2 if r else 0
k = bpy.data.cameras.new('k'); kam = bpy.data.objects.new('k', k); SC.collection.objects.link(kam); SC.camera = kam; kam.location = B(auga); kam.rotation_euler = (B(mark) - B(auga)).to_track_quat('-Z', 'Y').to_euler(); k.sensor_fit = 'VERTICAL'; k.angle_y = 2 * math.atan(th); k.clip_end = 900; k.shift_y = -linsa

# ---------------------------------------------------------------- kassar og net
def fylki(x, y, z, sn, sx=1, sy=1, sz=1, halli=0, velta=0): return C @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(sn, 4, 'Y') @ Matrix.Rotation(halli, 4, 'X') @ Matrix.Rotation(velta, 4, 'Z') @ Matrix.Diagonal((sx, sy, sz, 1))
KUB = [Vector((x, y, z)) for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]; FL = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
hopar = {}
_n = [0]
def kassi(e, *f):
    f = list(f); _n[0] += 1; d = .0004 * (1 + _n[0] % 9); f[4] = max(.002, f[4] - d); f[5] = max(.002, f[5] - d); f[6] = max(.002, f[6] - d)      # fletir sem falla nákvæmlega saman verða svartir í Cycles
    V, F, U = hopar.setdefault(e, ([], [], [])); n = len(V); M = fylki(*f); V += [M @ q for q in KUB]; F += [tuple(n + i for i in l) for l in FL]
    for l in FL:                                                                  # uv í metrum svo bylgja og áferð haldi stærð
        q = [Vector((KUB[i].x * f[4], KUB[i].y * f[5], KUB[i].z * f[6])) for i in l]; d = [max(v[a] for v in q) - min(v[a] for v in q) for a in range(3)]; s = d.index(min(d)); U += [(v.z, v.y) if s == 0 else (v.x, v.z) if s == 1 else (v.x, v.y) for v in q]
for q in S['kassar']:
    if sest(q): kassi(q['efni'], q['x'], q['y'], q['z'], q['sn'], q['b'], q['h'], q['d'])
for q in S['net']:
    if not sest(q): continue
    V, F, U = hopar.setdefault(q['efni'], ([], [], [])); P = q['punktar']; n = len(V); V += [B(P[i:i + 3]) for i in range(0, len(P), 3)]; F += [(n + i, n + i + 1, n + i + 2) for i in range(0, len(P) // 3, 3)]; U += [tuple(q['uv'][i:i + 2]) for i in range(0, len(q['uv']), 2)]
def setja_net():
    for e, (V, F, U) in hopar.items():
        me = bpy.data.meshes.new(e); me.from_pydata(V, [], F); uv = me.uv_layers.new(); uv.data.foreach_set('uv', [t for q in U for t in q]); me.materials.append(efni(e)); me.validate(); SC.collection.objects.link(bpy.data.objects.new(e, me))

# ---------------------------------------------------------------- hlutir úr safninu
MAPPA = ROT + ('/hagaeda/' if os.path.isdir(ROT + '/hagaeda') else '/_vinna/vefhra/'); safn = {}
def saekja(n):
    if n not in safn:
        fyrir = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{MAPPA}{n}.glb'); bpy.context.view_layer.update(); nyir = [o for o in bpy.data.objects if o not in fyrir]
        safn[n] = [(o.data, o.matrix_world.copy()) for o in nyir if o.type == 'MESH']
        for o in nyir: bpy.data.objects.remove(o, do_unlink=True)
    return safn[n]
def lakka(me, litur):                                                             # hver bíll fær sinn lit á lakkið
    u = me.copy()
    for i, m in enumerate(u.materials):
        if m and m.name.lower().startswith('lakk'):
            m = m.copy(); b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
            for l in list(b.inputs['Base Color'].links): m.node_tree.links.remove(l)
            b.inputs['Base Color'].default_value = (*lin(litur), 1); b.inputs['Roughness'].default_value = .25; b.inputs['Metallic'].default_value = .1; b.inputs['Coat Weight'].default_value = .7; b.inputs['Coat Roughness'].default_value = .04; u.materials[i] = m
    return u
for q in S['likon']:
    if not sest(q): continue
    n, s = q['nafn'], q.get('skali') or [1, 1, 1]
    if n in ('armur', 'rampur'): kassi('raudt', q['x'], q['y'], q['z'], q['sn'], s[0], .1 if n == 'armur' else .05, s[2], s[1]); continue
    M = fylki(q['x'], q['y'], q['z'], q['sn'], velta=math.pi / 2) if n == 'dekkjaliggjandi' else fylki(q['x'], q['y'], q['z'], q['sn'], *s)
    for me, o in saekja('dekk' if n == 'dekkjaliggjandi' else n): u = bpy.data.objects.new(n, lakka(me, q['litur']) if q.get('litur') else me); u.matrix_world = M @ Ci @ o; SC.collection.objects.link(u)

# ---------------------------------------------------------------- skilti
LET = bpy.data.fonts.load('C:/Windows/Fonts/ariblk.ttf') if os.path.exists('C:/Windows/Fonts/ariblk.ttf') else None
def texti(t, e, q, bmax, hmax, dy, ut=.02):
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = .012; c.materials.append(efni(e))
    if LET: c.font = LET
    o = bpy.data.objects.new('t', c); SC.collection.objects.link(o); bpy.context.view_layer.update(); k = min(bmax / max(.01, o.dimensions.x), hmax / max(.01, o.dimensions.y))
    o.matrix_world = fylki(q['x'] + math.sin(q['sn']) * ut, q['y'] + dy, q['z'] + math.cos(q['sn']) * ut, q['sn'], k, k, 1)
for q in S['skilti']:
    if not sest(q): continue
    if q['gerd'] in ('litur', 'ljost'):
        a, b = ('litur', 'hvitt') if q['gerd'] == 'litur' else ('hvitt', 'dokkt'); kassi(a, q['x'], q['y'], q['z'], q['sn'], q['b'], q['h'], .07)
        texti(q['texti'], b, q, q['b'] * .86, q['h'] * (.42 if q.get('undir') else .5), q['h'] * (.12 if q.get('undir') else 0), .045)
        if q.get('undir'): texti(q['undir'], b, q, q['b'] * .8, q['h'] * .15, -q['h'] * .28, .045)
    else: texti(q['texti'], 'dokkt', q, q['b'], q['h'], 0, .025)
setja_net()

# ---------------------------------------------------------------- ljós og himinn
inni = SJ['id'] in ('salur', 'afgreidsla')
for l in S['ljos']:
    d = bpy.data.lights.new('l', 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = 1.3, .3; d.energy = (70 if inni else 45) * l['afl']; d.color = (1, .96, .9); o = bpy.data.objects.new('l', d); o.location = B((l['x'], l['y'] - .08, l['z'])); o.visible_camera = False; SC.collection.objects.link(o)
w = bpy.data.worlds.new('w'); SC.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links; bg = N['Background']; e = N.new('ShaderNodeTexEnvironment'); n_ = 'kloofendal_48d_partly_cloudy_puresky'; e.image = im = bpy.data.images.load(f'{ROT}/polyhaven/{n_}/{n_}.hdr')
import numpy as np
px = np.empty(im.size[0] * im.size[1] * 4, dtype=np.float32); im.pixels.foreach_get(px); i = int(np.argmax(px.reshape(-1, 4)[:, :3].sum(1))); solf = -((i % im.size[0] + .5) / im.size[0] - .5) * 2 * math.pi
f = B((S['fram']['x'], 0, S['fram']['z'])); vill = math.atan2(f.y, f.x) + math.radians(38)      # sólin á ská framan á húsið, svo klæðningin sýni bylgjuna
tc, mp = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value[2] = solf - vill; L.new(tc.outputs['Generated'], mp.inputs[0]); L.new(mp.outputs[0], e.inputs[0]); L.new(e.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.15

R = SC.render; R.resolution_x = A.br; R.resolution_y = int(A.br / hl); R.engine = 'CYCLES'; cy = SC.cycles; cy.device = 'CPU'; cy.samples = A.sm; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .03; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
cy.max_bounces = 7; cy.diffuse_bounces = 4; cy.glossy_bounces = 3; cy.transmission_bounces = 6; cy.transparent_max_bounces = 10; cy.sample_clamp_indirect = 4; cy.caustics_reflective = cy.caustics_refractive = False; cy.use_light_tree = True
SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'; SC.view_settings.exposure = A.lysing if A.lysing is not None else (1. if inni else .35)
if A.vista: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(A.vista), compress=True)
R.filepath = os.path.abspath(A.ut); R.image_settings.file_format = 'JPEG' if A.ut.lower().endswith('.jpg') else 'PNG'; R.image_settings.quality = 92; bpy.ops.render.render(write_still=True); print('TILBUIN', A.ut)
