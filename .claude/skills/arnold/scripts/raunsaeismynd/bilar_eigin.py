# -*- coding: utf-8 -*-
"""Eigin bílar (engin leyfi, ekkert bílamerki): fólksbíll, jeppi, breyttur jeppi, sendibíll. Nef í −y, miðja á gólfi í (0,0,0), metrar.
   blender -b --factory-startup -P bilar_eigin.py -- <úttaksmappa> [--mynd yfirlit.png]"""
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:]; UT = A[0]; MYND = A[A.index('--mynd') + 1] if '--mynd' in A else None
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
def efni(n, rgb, r=.4, m=0., coat=0., ljos=0.):
    e = bpy.data.materials.new(n); e.use_nodes = True; p = e.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*rgb, 1); p.inputs['Roughness'].default_value = r; p.inputs['Metallic'].default_value = m; p.inputs['Coat Weight'].default_value = coat
    if ljos: p.inputs['Emission Color'].default_value = (*rgb, 1); p.inputs['Emission Strength'].default_value = ljos
    return e
E = dict(lakk=efni('lakk', (.35, .02, .02), .28, .3, 1.), ruda=efni('ruda', (.012, .016, .02), .05, .0, 0), plast=efni('plast', (.018, .019, .021), .6), krom=efni('krom', (.55, .56, .58), .25, 1.), dekk=efni('dekk', (.014, .014, .015), .85), felga=efni('felga', (.42, .43, .45), .3, .9), ljosker=efni('ljosker', (.85, .88, .9), .08, .3), aftur=efni('aftur', (.35, .008, .01), .2, 0, .5), numer=efni('numer', (.8, .8, .78), .5))
# stöð: (y, hæð undir, breidd sílsa, z hurðarmitti, hálfbreidd mitti, z belti, hálfbreidd belti, z toppur, hálfbreidd topps)
# á vélarhlíf og skotti er toppurinn = beltið; yfir farþegarýminu rís hann
TEG = {
 'folksbill': dict(L=4.55, B=1.82, hjol=(-1.36, 1.32), r=.325, br=.21, st=[
   (-2.27, .34, .62, .50, .66, .60, .60, .62, .30), (-2.20, .24, .76, .50, .80, .69, .74, .72, .40), (-1.85, .19, .84, .52, .895, .78, .85, .835, .45), (-1.10, .18, .86, .55, .91, .87, .86, .935, .48),
   (-.72, .18, .865, .56, .91, .91, .865, .985, .50), (.02, .18, .87, .57, .91, .935, .865, 1.415, .55), (.55, .18, .87, .57, .91, .945, .865, 1.46, .56), (1.20, .18, .87, .58, .91, .965, .86, 1.42, .54),
   (1.86, .20, .86, .60, .895, .99, .83, 1.08, .52), (2.16, .26, .80, .60, .84, .97, .78, 1.03, .48), (2.27, .36, .70, .60, .74, .90, .70, .93, .42)], rudur=(4, 8)),
 'jeppi': dict(L=4.75, B=1.94, hjol=(-1.42, 1.40), r=.385, br=.25, st=[
   (-2.37, .44, .68, .66, .74, .84, .70, .87, .36), (-2.31, .33, .82, .66, .88, .95, .83, .99, .45), (-1.95, .27, .91, .68, .955, 1.03, .915, 1.085, .50), (-1.20, .26, .93, .70, .97, 1.08, .92, 1.15, .52),
   (-.86, .26, .935, .71, .97, 1.10, .92, 1.18, .54), (-.22, .26, .935, .72, .97, 1.12, .92, 1.70, .62), (.40, .26, .935, .72, .97, 1.13, .92, 1.76, .64), (1.35, .26, .935, .73, .97, 1.15, .915, 1.74, .63),
   (1.98, .28, .925, .75, .955, 1.17, .895, 1.66, .60), (2.26, .34, .86, .75, .90, 1.14, .845, 1.24, .56), (2.36, .46, .76, .74, .80, 1.05, .76, 1.09, .48)], rudur=(4, 9)),
 'sendibill': dict(L=5.75, B=2.0, hjol=(-1.88, 1.62), r=.35, br=.24, st=[
   (-2.87, .40, .72, .62, .78, .84, .74, .88, .40), (-2.80, .28, .86, .62, .92, .98, .87, 1.03, .50), (-2.42, .22, .94, .64, .985, 1.10, .93, 1.19, .56), (-1.96, .21, .96, .68, 1.0, 1.17, .94, 1.33, .60),
   (-1.72, .21, .96, .70, 1.0, 1.20, .945, 1.48, .62), (-1.02, .21, .96, .72, 1.0, 1.24, .95, 2.36, .70), (-.45, .21, .96, .74, 1.0, 1.26, .955, 2.55, .74), (1.20, .21, .96, .76, 1.0, 1.28, .955, 2.58, .75),
   (2.55, .23, .95, .78, .995, 1.28, .95, 2.56, .74), (2.80, .28, .93, .78, .975, 1.28, .935, 2.50, .72), (2.87, .38, .88, .78, .93, 1.27, .89, 2.40, .68)], rudur=(4, 6)),
}
def smida(nafn, t, haekka=0., rst=None):
    st = t['st']; r = rst or t['r']; bm = bmesh.new(); grid = []
    for y, z0, bs, zm, bm_, zb, bb, zt, bt in st:
        ris = zt - zb > .15; g0 = (bb - .035, zb + .045) if ris else (bb - .10, zb + (zt - zb) * .55); g1 = (bt + .055, zt - .055) if ris else (bt + .12, zt - .012)
        half = [(0, z0), (bs * .75, z0), (bs, z0 + .05), (bm_, zm), (bb, zb), g0, g1, (bt * .6, zt), (0, zt + .012)]
        ring = half + [(-x, z) for x, z in half[-2:0:-1]]; grid.append([bm.verts.new((x, y, z + haekka)) for x, z in ring])
    n = len(grid[0]); rud = bm.faces.layers.int.new('m')
    lo, hi = t['rudur']
    for i in range(len(grid) - 1):
        for j in range(n):
            f = bm.faces.new((grid[i][j], grid[i][(j + 1) % n], grid[i + 1][(j + 1) % n], grid[i + 1][j])); k = min(j, n - 1 - j)
            if lo <= i < hi and k == 5: f[rud] = 1                      # hliðarrúður
            if i == lo and k >= 6: f[rud] = 1                           # framrúða
            if nafn != 'sendibill' and i == hi - 1 and k >= 6: f[rud] = 1       # afturrúða
            if k in (0,): f[rud] = 2
    for g in (grid[0], grid[-1][::-1]): bm.faces.new(g[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); cr = bm.edges.layers.float.new('crease_edge')
    for e in bm.edges:
        m = {f[rud] for f in e.link_faces}
        if 1 in m and len(m) > 1: e[cr] = .55
        if 2 in m and len(m) > 1: e[cr] = .7
        ys = [v.co.y for v in e.verts]
        if len({round(q, 3) for q in ys}) == 2 and any(abs(abs(v.co.x) - q[6]) < .002 and abs(v.co.z - haekka - q[5]) < .002 for v in e.verts for q in st): e[cr] = max(e[cr], .28)
    me = bpy.data.meshes.new(nafn); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(nafn, me); SC.collection.objects.link(o)
    for q in ('lakk', 'ruda', 'plast'): me.materials.append(E[q])
    a = me.attributes['m']
    for i, p in enumerate(me.polygons): p.material_index = a.data[i].value; p.use_smooth = True
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 2
    # hjólskálar
    for y in t['hjol']:
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=r + .055, depth=t['B'] + .4, location=(0, y, r), rotation=(0, math.pi / 2, 0)); c = bpy.context.object; c.data.materials.append(E['plast']); c.hide_render = True
        b = o.modifiers.new('b', 'BOOLEAN'); b.object = c; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; b.material_mode = 'TRANSFER'
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); ny = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = ny
    for q in [q for q in bpy.data.objects if q.name.startswith('Cylinder')]: bpy.data.objects.remove(q)
    hlutar = [o]; dgy = lambda x, y, z, st_=st: None
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get())
    def kassi(e, x0, y0, z0, x1, y1, z1, bev=.012):
        bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); q = bpy.context.object; q.scale = (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)); bpy.ops.object.transform_apply(location=True, scale=True); q.data.materials.append(E[e])
        if bev: b = q.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 2; bpy.ops.object.modifier_apply(modifier='b')
        hlutar.append(q); return q
    def plastur(e, fra, att, lx, lz, ut=.006, nx=10, nz=5):
        """Flötur sem leggst utan á yfirbygginguna: geislum er varpað að henni og netið situr örlítið utar."""
        fra, att = Vector(fra), Vector(att).normalized(); u = att.cross(Vector((0, 0, 1))).normalized(); w = Vector((0, 0, 1)); P = []; M = bmesh.new()
        for a_ in range(nx + 1):
            rod = []
            for b_ in range(nz + 1):
                s = fra + u * lx * (a_ / nx - .5) + w * lz * (b_ / nz - .5); h = bvh.ray_cast(s, att, 3.); rod.append(M.verts.new(h[0] - att * ut) if h[0] else None)
            P.append(rod)
        for a_ in range(nx):
            for b_ in range(nz):
                q = [P[a_][b_], P[a_ + 1][b_], P[a_ + 1][b_ + 1], P[a_][b_ + 1]]
                if all(q): M.faces.new(q)
        me = bpy.data.meshes.new('p'); bmesh.ops.recalc_face_normals(M, faces=M.faces)
        if M.faces and sum((f.normal.dot(att) for f in M.faces)) > 0: bmesh.ops.reverse_faces(M, faces=M.faces)
        M.to_mesh(me); M.free(); me.materials.append(E[e]); q = bpy.data.objects.new('p', me); SC.collection.objects.link(q); [setattr(f, 'use_smooth', True) for f in me.polygons]; hlutar.append(q)
    y0, y1 = st[0][0], st[-1][0]; H = haekka; zb = st[1][5] + H; za = st[-2][5] + H; b1 = st[1][6]; b2 = st[-2][6]
    for v in (-1, 1):
        plastur('plast', (v * b1 * .74, y0 - .6, zb - .085), (0, 1, 0), b1 * .44, .135, .005); plastur('ljosker', (v * b1 * .78, y0 - .6, zb - .080), (0, 1, 0), b1 * .24, .075, .012, 6, 4)
        plastur('aftur', (v * b2 * .80, y1 + .6, za - .11), (0, -1, 0), b2 * .34, .20 if nafn != 'sendibill' else .42); plastur('aftur', (v * (b2 + .6), y1 - .24, za - .11), (-v, 0, 0), .20, .16)
        for yy, k in (([.02, .98] if nafn == 'folksbill' else [-.12, .86] if nafn == 'jeppi' else [-.95]) and [(q, 0) for q in ([.02, .98] if nafn == 'folksbill' else [-.12, .86] if nafn == 'jeppi' else [-.95])]):
            zd = st[5][5] + H - .10; plastur('krom', (v * 1.6, yy + .02, zd), (-v, 0, 0), .15, .022, .022, 4, 1)
        for yy in ({'folksbill': (-.78, .22, 1.18), 'jeppi': (-.90, .08, 1.06), 'sendibill': (-1.72, -.80, .45)}[nafn]):      # hurðafúgur
            plastur('plast', (v * 1.6, yy, (st[5][5] + st[5][1]) / 2 + H + .05), (-v, 0, 0), .010, (st[5][5] - st[5][1]) - .12, .003, 1, 12)
        s = st[4]; sp = kassi('lakk', v * (s[6] + .015), s[0] + .16, s[5] + H + .03, v * (s[6] + .20), s[0] + .28, s[5] + H + .17, .035); kassi('ruda', v * (s[6] + .04), s[0] + .279, s[5] + H + .05, v * (s[6] + .18), s[0] + .284, s[5] + H + .15, 0)
        plastur('plast', (v * 1.6, (t['hjol'][0] + t['hjol'][1]) / 2, st[5][1] + H + .085), (-v, 0, 0), t['hjol'][1] - t['hjol'][0] - 2 * r - .2, .10, .008, 14, 2)
    plastur('plast', (0, y0 - .6, zb - .20), (0, 1, 0), b1 * 1.02, .13, .006, 12, 4); plastur('plast', (0, y0 - .6, st[1][1] + H + .13), (0, 1, 0), b1 * 1.5, .12, .006, 14, 3); plastur('numer', (0, y0 - .6, zb - .32), (0, 1, 0), .52, .11, .014, 4, 1)
    plastur('numer', (0, y1 + .6, za - .20), (0, -1, 0), .52, .11, .012, 4, 1); plastur('plast', (0, y1 + .6, st[-2][1] + H + .13), (0, -1, 0), b2 * 1.55, .15, .006, 14, 3)
    if nafn == 'jeppi':
        for v in (-1, 1): zr = bvh.ray_cast(Vector((v * .56, (st[5][0] + st[8][0]) / 2, 4)), Vector((0, 0, -1)), 4)[0].z; kassi('plast', v * .56 - .018, st[5][0] + .35, zr + .012, v * .56 + .018, st[8][0] - .25, zr + .045, .012); kassi('plast', v * .56 - .018, st[5][0] + .35, zr - .06, v * .56 + .018, st[5][0] + .45, zr + .04, 0); kassi('plast', v * .56 - .018, st[8][0] - .35, zr - .08, v * .56 + .018, st[8][0] - .25, zr + .04, 0)
    # hjól: dekk rennt eftir sniði, felga með tíu örmum
    def rennt(e, snid, n=36):
        M = bmesh.new(); R = [[M.verts.new((x, q * math.cos(2 * math.pi * i / n), q * math.sin(2 * math.pi * i / n))) for x, q in snid] for i in range(n)]
        for i in range(n):
            for j in range(len(snid) - 1): M.faces.new((R[i][j], R[(i + 1) % n][j], R[(i + 1) % n][j + 1], R[i][j + 1]))
        bmesh.ops.recalc_face_normals(M, faces=M.faces); me = bpy.data.meshes.new('h'); M.to_mesh(me); M.free(); me.materials.append(E[e]); [setattr(f, 'use_smooth', True) for f in me.polygons]; return me
    w = t['br'] * (1.32 if rst else 1.); f = r * .66
    dk = rennt('dekk', [(-w / 2 + .012, f), (-w / 2, f + .02), (-w / 2 - .006, (f + r) / 2), (-w / 2 + .012, r - .018), (-w / 2 + .035, r), (-w * .16, r), (-w * .155, r - .010), (-w * .13, r - .010), (-w * .125, r), (w * .125, r), (w * .13, r - .010), (w * .155, r - .010), (w * .16, r), (w / 2 - .035, r), (w / 2 - .012, r - .018), (w / 2 + .006, (f + r) / 2), (w / 2, f + .02), (w / 2 - .012, f)])
    tn = rennt('felga', [(w / 2 - .012, f + .004), (w / 2 - .004, f - .006), (w / 2 - .03, f - .02), (-w / 2 + .03, f - .03)]); ds = rennt('plast', [(w * .02, f - .02), (w * .02, .001)], 24)
    arm = bmesh.new()
    for i in range(10):
        a_ = 2 * math.pi * i / 10; M = Matrix.Rotation(a_, 4, 'X')
        v_ = [arm.verts.new(M @ Vector(q)) for q in ((w * .36, -.026, .03), (w * .36, .026, .03), (w * .44, .016, f - .012), (w * .44, -.016, f - .012), (w * .18, -.030, .03), (w * .18, .030, .03), (w * .26, .022, f - .012), (w * .26, -.022, f - .012))]
        for q in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (2, 6, 7, 3), (1, 5, 6, 2), (0, 3, 7, 4)): arm.faces.new([v_[k] for k in q])
    bmesh.ops.recalc_face_normals(arm, faces=arm.faces); am = bpy.data.meshes.new('a'); arm.to_mesh(am); arm.free(); am.materials.append(E['felga']); nf = rennt('felga', [(w * .18, .055), (w * .39, .055), (w * .41, .045), (w * .41, .001)], 20)
    sx = t['B'] / 2 - w / 2 - .035 + (.07 if rst else 0)
    for y in t['hjol']:
        for v in (-1, 1):
            for me in (dk, tn, ds, am, nf): q = bpy.data.objects.new('hjol', me.copy()); q.matrix_world = Matrix.Translation((v * sx, y, r)) @ (Matrix.Rotation(math.pi, 4, 'Z') if v < 0 else Matrix.Identity(4)); SC.collection.objects.link(q); hlutar.append(q)
    if rst:                                                                    # brettakantar á breyttum jeppa
        for y in t['hjol']:
            for v in (-1, 1):
                M = bmesh.new(); n = 22; R = []
                for i in range(n + 1):
                    a_ = math.radians(-8 + 196 * i / n); R.append([M.verts.new((v * x, y + q * math.cos(a_), r + q * math.sin(a_))) for x, q in ((.86, r + .06), (1.115, r + .06), (1.12, r + .085), (.93, r + .15))])
                for i in range(n):
                    for j in range(3): M.faces.new((R[i][j], R[i + 1][j], R[i + 1][j + 1], R[i][j + 1]))
                bmesh.ops.recalc_face_normals(M, faces=M.faces); me = bpy.data.meshes.new('k'); M.to_mesh(me); M.free(); me.materials.append(E['plast']); [setattr(f_, 'use_smooth', True) for f_ in me.polygons]; q = bpy.data.objects.new('k', me); SC.collection.objects.link(q); hlutar.append(q)
    bpy.ops.object.select_all(action='DESELECT'); [q.select_set(True) for q in hlutar]; bpy.context.view_layer.objects.active = o; bpy.ops.object.join(); o = bpy.context.object; o.name = nafn if not rst else 'breyttur'; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o
B = [smida('folksbill', TEG['folksbill']), smida('jeppi', TEG['jeppi'])]
b = smida('jeppi', TEG['jeppi'], .26, .52); B.append(b); B.append(smida('sendibill', TEG['sendibill']))
for o in B:
    d = o.dimensions; print('BILL', o.name, [round(q, 2) for q in d], 'thrih', sum(len(p.vertices) - 2 for p in o.data.polygons), 'efni', len(o.data.materials))
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.export_scene.gltf(filepath=f'{UT}/{o.name}.glb', use_selection=True, export_format='GLB', export_yup=True, export_apply=True)
if MYND:
    for i, o in enumerate(B): o.location = ((i % 2) * 3.6, (i // 2) * 7.2, 0); o.rotation_euler.z = math.radians(28)
    bpy.ops.mesh.primitive_plane_add(size=80); bpy.context.object.data.materials.append(efni('g', (.32, .32, .33), .7))
    w = bpy.data.worlds.new('w'); SC.world = w; w.use_nodes = True; N = w.node_tree.nodes; e = N.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load('C:/projects/3d-safn/polyhaven/kloofendal_overcast_puresky/kloofendal_overcast_puresky.hdr'); w.node_tree.links.new(e.outputs[0], N['Background'].inputs[0])
    k = bpy.data.cameras.new('k'); o = bpy.data.objects.new('k', k); SC.collection.objects.link(o); SC.camera = o; o.location = (-7.5, -10.5, 5.2); o.rotation_euler = (Vector((1.6, 3.0, .7)) - o.location).to_track_quat('-Z', 'Y').to_euler(); k.lens = 42
    R = SC.render; R.resolution_x, R.resolution_y = 1300, 800; R.engine = 'CYCLES'; SC.cycles.samples = 16; SC.cycles.use_denoising = True; R.filepath = MYND; bpy.ops.render.render(write_still=True); print('MYND', MYND)
