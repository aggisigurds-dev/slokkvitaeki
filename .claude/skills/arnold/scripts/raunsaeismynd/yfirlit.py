# blender -b --factory-startup -P yfirlit.py -- <flokkur> <bil í x> <dálkar> <út.png> : hver hlutur með 1,8 m viðmiðunarstöng
import bpy, sys, os, json, math
from mathutils import Vector
H = os.path.dirname(os.path.abspath(__file__)); B = H + '/../bokasafn/safn.blend'; fl, bil, dalk, ut = sys.argv[sys.argv.index('--') + 1:][:4]; bil = float(bil); dalk = int(dalk)
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
F = json.load(open(H + '/flokkar.json', encoding='utf8')); N = [n for f in fl.split(',') for n in F[f]]
with bpy.data.libraries.load(B, link=True) as (a, b): b.collections = [n for n in N if n in a.collections]
C = {c.name: c for c in b.collections}
def efni(n, r, g, b_, e=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (r, g, b_, 1); p.inputs['Roughness'].default_value = .7; return m
rautt, golf = efni('v', .8, .05, .03), efni('g', .55, .55, .55)
for i, n in enumerate(N):
    if n not in C: continue
    x, y = (i % dalk) * bil, -(i // dalk) * bil * 1.25; o = bpy.data.objects.new(n, None); o.instance_type = 'COLLECTION'; o.instance_collection = C[n]; o.location = (x, y, 0); s.collection.objects.link(o)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x - bil * .44, y, .9)); q = bpy.context.object; q.scale = (.05, .05, 1.8); q.data.materials.append(rautt)
    t = bpy.data.curves.new(n, 'FONT'); t.body = n; t.size = bil * .1; t.align_x = 'CENTER'; q = bpy.data.objects.new('t' + n, t); q.location = (x, y - bil * .56, .01); s.collection.objects.link(q); t.materials.append(rautt)
r = math.ceil(len(N) / dalk); cx, cy = (dalk - 1) * bil / 2, -(r - 1) * bil * 1.25 / 2
bpy.ops.mesh.primitive_plane_add(size=400, location=(cx, cy, 0)); bpy.context.object.data.materials.append(golf)
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.9, .95, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9
L = bpy.data.lights.new('s', 'SUN'); L.energy = 2.5; L.angle = .3; q = bpy.data.objects.new('s', L); q.rotation_euler = (.6, .3, .5); s.collection.objects.link(q)
k = bpy.data.cameras.new('k'); k.type = 'ORTHO'; q = bpy.data.objects.new('k', k); d = Vector((-.45, -1, .75)).normalized(); q.location = Vector((cx, cy, .6)) + d * 100; q.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(q); s.camera = q
W, HH = dalk * bil * 1.12, r * bil * 1.02 + bil * .3; k.ortho_scale = max(W, HH); s.render.resolution_x = 1500; s.render.resolution_y = int(1500 * HH / W); k.sensor_fit = 'HORIZONTAL'; k.ortho_scale = W
s.render.engine = 'CYCLES'; s.cycles.samples = 16; s.cycles.use_denoising = True; s.cycles.max_bounces = 4; s.view_settings.view_transform = 'AgX'; s.render.filepath = ut; bpy.ops.render.render(write_still=True)
