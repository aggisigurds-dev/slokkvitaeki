# blender -b --factory-startup --disable-autoexec -P bua_til_safn.py -- <út.blend>
# Setur alla hluti safnsins í eina skrá: hver hlutur er safn (collection) „flokkur/nafn" í metrum, miðja á gólfi í (0,0,0).
import bpy, json, os, sys, math, uuid
from mathutils import Matrix, Vector
H = os.path.dirname(os.path.abspath(__file__)); ROT = os.path.dirname(H); UT = sys.argv[sys.argv.index('--') + 1]
F = json.load(open(H + '/flokkar.json', encoding='utf8')); S = {r['id'].split('/')[1]: r for r in json.load(open(ROT + '/safn.json', encoding='utf8'))}
bpy.ops.wm.read_factory_settings(use_empty=True)
cat = {f: str(uuid.uuid5(uuid.NAMESPACE_URL, '3d-safn/' + f)) for f in F}
open(os.path.dirname(UT) + '/blender_assets.cats.txt', 'w', encoding='utf8').write('VERSION 1\n\n' + '\n'.join(f'{u}:{f}:{f}' for f, u in cat.items()) + '\n')
mal = {}
def mork(obs):
    P = [o.matrix_world @ v.co for o in obs for v in o.data.vertices]
    return Vector(min(p[i] for p in P) for i in range(3)), Vector(max(p[i] for p in P) for i in range(3))
for fl, listi in F.items():
    for n in listi:
        if n not in S: print('VANTAR', n); continue
        fyrir = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f"{ROT}/{S[n]['skra']}")
        nyir = [o for o in bpy.data.objects if o not in fyrir]; bpy.context.view_layer.update()
        net = [o for o in nyir if o.type == 'MESH' and len(o.data.vertices) and not any(c.name.startswith('glTF_not_exported') for c in o.users_collection)]
        for o in net:                                   # hreyfingar og foreldrar bakaðir í rúmfræðina
            if o.data.users > 1: o.data = o.data.copy()
            mw = o.matrix_world.copy(); o.parent = None; o.animation_data_clear(); o.data.transform(mw); o.matrix_world = Matrix.Identity(4)
            if mw.determinant() < 0: o.data.flip_normals()
        for o in nyir:
            if o not in net: bpy.data.objects.remove(o, do_unlink=True)
        if n in ('breyttur_laust',):                     # laus brot langt frá bílnum (höfundurinn skildi þau eftir) tekin burt
            md = [(sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices), len(o.data.vertices), o) for o in net]
            mid = Vector(sorted((m[i] for m, k, o in md for _ in range(1 + k // 200)))[sum(1 + k // 200 for _, k, _ in md) // 2] for i in range(3))
            r = sorted((m - mid).length for m, k, o in md for _ in range(1 + k // 200)); r90 = r[int(len(r) * .8)]
            burt = [o for m, k, o in md if (m - mid).length > 3.2 * r90]
            if burt: print('LAUST', n, len(burt), 'af', len(net))
            for o in burt: net.remove(o); bpy.data.objects.remove(o, do_unlink=True)
        lo, hi = mork(net); d = hi - lo; M = Matrix.Identity(4)
        if isinstance(listi, dict):                     # bíll: lengdin í y, nefið í −y, rétt lengd í metrum
            L, snua = listi[n]
            if d.x > d.y: M = Matrix.Rotation(math.pi / 2, 4, 'Z')
            M = Matrix.Rotation(math.radians(snua), 4, 'Z') @ Matrix.Scale(L / max(d.x, d.y), 4) @ M
        for o in net: o.data.transform(M)
        lo, hi = mork(net); T = Matrix.Translation((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))
        c = bpy.data.collections.new(n)
        for o in net:
            o.data.transform(T)
            for u in list(o.users_collection): u.objects.unlink(o)
            c.objects.link(o); o.name = n + '.' + o.name[:30]
        c.asset_mark(); c.asset_data.catalog_id = cat[fl]; c.asset_data.author = S[n]['hofundur']; c.asset_data.license = S[n]['leyfi']; c.asset_data.description = S[n]['slod']; c.use_fake_user = True
        d = hi - lo; mal[n] = [fl, round(d.x, 2), round(d.y, 2), round(d.z, 2), sum(len(o.data.polygons) for o in net), len(net)]; print('HLUTUR', n, *mal[n])
json.dump(mal, open(os.path.dirname(UT) + '/mal.json', 'w', encoding='utf8'), indent=0)
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=UT, compress=True); print('VISTAD', UT)
