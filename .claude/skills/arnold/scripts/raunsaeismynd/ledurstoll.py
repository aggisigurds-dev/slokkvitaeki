# -*- coding: utf-8 -*-
"""Svartur leður-sófastóll fyrir einn (0,82 × 0,80 × 0,79 m), smíðaður hér: ekkert módel sótt. Framhlið snýr í −y eins og safnið.
   ledurstoll(bpy) skilar collection sem setja() getur notað. Prófun: blender -b --factory-startup -P ledurstoll.py -- <mynd.png>"""
import math


def ledur(bpy, rgb=(.012, .0115, .011)):
    m = bpy.data.materials.new('leður'); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; p = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    hr = N.new('ShaderNodeTexNoise'); hr.inputs['Scale'].default_value = 7; hr.inputs['Detail'].default_value = 5; L.new(tc.outputs['Object'], hr.inputs['Vector'])      # slitið leður glansar misjafnt
    rp = N.new('ShaderNodeMapRange'); rp.inputs[3].default_value = .30; rp.inputs[4].default_value = .50; L.new(hr.outputs[0], rp.inputs[0]); L.new(rp.outputs[0], p.inputs['Roughness'])
    p.inputs['Base Color'].default_value = (*rgb, 1); p.inputs['Specular IOR Level'].default_value = .55
    vo = N.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = 260; L.new(tc.outputs['Object'], vo.inputs['Vector'])            # leðurkorn
    kr = N.new('ShaderNodeTexNoise'); kr.inputs['Scale'].default_value = 11; kr.inputs['Detail'].default_value = 3; kr.inputs['Distortion'].default_value = 1.4; L.new(tc.outputs['Object'], kr.inputs['Vector'])   # mjúkar krumpur
    b1 = N.new('ShaderNodeBump'); b1.inputs['Strength'].default_value = .35; b1.inputs['Distance'].default_value = .012; L.new(kr.outputs[0], b1.inputs['Height'])
    b2 = N.new('ShaderNodeBump'); b2.inputs['Strength'].default_value = .16; b2.inputs['Distance'].default_value = .0012; L.new(vo.outputs[0], b2.inputs['Height']); L.new(b1.outputs[0], b2.inputs['Normal']); L.new(b2.outputs[0], p.inputs['Normal'])
    return m


def ledurstoll(bpy, nafn='ledurstoll', saeti=1, rgb=(.012, .0115, .011), br=.474):
    """saeti > 1 gefur sófa; br = breidd hvers sætis. Heildarbreidd = saeti × br + 0,346 m."""
    from mathutils import Matrix, Vector
    hb = saeti * br / 2 - .237
    L = ledur(bpy, rgb); K = bpy.data.materials.new('króm'); K.use_nodes = True; q = K.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (.62, .63, .64, 1); q.inputs['Metallic'].default_value = 1; q.inputs['Roughness'].default_value = .16
    S = bpy.data.collections.new(nafn)

    def pudi(n, midja, mal, r, bolga=(0, 0, 0), halli=0., saumur=None):
        """Rúnnaður púði: mal = (b, d, h), r = rúnnun, bolga = útbungun í x, y, z. saumur = 'z'|'y': saumlisti á báðum brúnum þess áss."""
        h = [v / 2 for v in mal]; F = 22; t = [(-1 + 2 * i / F) for i in range(F + 1)]; t = [math.copysign(1 - (1 - abs(v)) ** 1.7, v) for v in t]
        V, P, nr = [], [], {}
        def vx(p):
            k = tuple(round(c, 6) for c in p)
            if k not in nr:
                c = [max(-(a_ - r), min(a_ - r, w * a_)) for w, a_ in zip(p, h)]; d = Vector([w * a_ - c_ for w, a_, c_ in zip(p, h, c)]); d = d.normalized() * r if d.length > 1e-9 else d; o = Vector(c) + d
                for i in range(3): u, w = [p[j] for j in range(3) if j != i]; o[i] += math.copysign(1, p[i]) * abs(p[i]) ** 3 * bolga[i] * (1 - u * u) * (1 - w * w)
                nr[k] = len(V); V.append(o)
            return nr[k]
        for i in range(3):
            for s in (-1, 1):
                for a_ in range(F):
                    for b_ in range(F):
                        f = []
                        for da, db in ((0, 0), (1, 0), (1, 1), (0, 1)):
                            p = [0, 0, 0]; p[i] = s; p[(i + 1) % 3] = t[a_ + da]; p[(i + 2) % 3] = t[b_ + db]; f.append(vx(p))
                        P.append(f if s > 0 else f[::-1])
        T = Matrix.Translation(midja) @ Matrix.Rotation(halli, 4, 'X'); me = bpy.data.meshes.new(n); me.from_pydata([T @ v for v in V], [], P); me.polygons.foreach_set('use_smooth', [True] * len(P)); me.materials.append(L); me.update(); S.objects.link(bpy.data.objects.new(n, me))
        if saumur:                                                             # saumlisti þar sem hliðin mætir fletinum
            i = 'xyz'.index(saumur); j, k_ = [q_ for q_ in range(3) if q_ != i]
            for s in (-1, 1):
                cu = bpy.data.curves.new(n + 'saumur', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0042; cu.bevel_resolution = 3; cu.materials.append(L); sp = cu.splines.new('POLY'); Q = []; rr = r * 1.15; e = .3 * r
                for (sx, sy), a0 in (((1, 1), 0), ((-1, 1), 90), ((-1, -1), 180), ((1, -1), 270)):
                    for g in range(0, 91, 15):
                        w = math.radians(a0 + g); o = [0, 0, 0]; o[j] = sx * (h[j] - e - rr) + rr * math.cos(w); o[k_] = sy * (h[k_] - e - rr) + rr * math.sin(w); o[i] = s * (h[i] - e); Q.append(T @ Vector(o))
                sp.points.add(len(Q) - 1); sp.use_cyclic_u = True
                for z_, o in zip(sp.points, Q): z_.co = (*o, 1)
                S.objects.link(bpy.data.objects.new(n + 'saumur', cu))

    pudi('grind', (0, .02, .195), (.80 + 2 * hb, .74, .19), .025)
    for s in (-1, 1): pudi('armur', (s * (.325 + hb), -.005, .335), (.17, .79, .50), .055, (.010, .006, .014), 0, 'x')
    pudi('bak', (0, .315, .43), (.56 + 2 * hb, .17, .70), .06, (0, .012, .014), math.radians(-5), 'y')
    for i in range(saeti):
        x = (i - (saeti - 1) / 2) * br
        pudi('seta', (x, -.075, .385), (br, .62, .17), .05, (.004, .012, .030), math.radians(2), 'z')
        pudi('bakpudi', (x, .175, .60), (br - .006, .16, .37), .06, (.004, .035, .010), math.radians(-13), 'y')
    for x in (-.33 - hb, .33 + hb):
        for y in (-.31, .33):
            me = bpy.data.meshes.new('fotur'); R, H = .02, .1; n = 24; V = [(x + R * math.cos(2 * math.pi * i / n), y + R * math.sin(2 * math.pi * i / n), z) for z in (0, H) for i in range(n)]
            me.from_pydata(V, [], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1]]); me.polygons.foreach_set('use_smooth', [True] * n + [False]); me.materials.append(K); S.objects.link(bpy.data.objects.new('fotur', me))
    return S


if __name__ == '__main__':
    import sys, bpy
    from mathutils import Vector
    bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; c = ledurstoll(bpy)
    for x, r in ((-.55, 25), (.55, -35)):
        o = bpy.data.objects.new('s', None); o.instance_type = 'COLLECTION'; o.instance_collection = c; o.location.x = x; o.rotation_euler.z = math.radians(r); SC.collection.objects.link(o)
    me = bpy.data.meshes.new('g'); me.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)]); SC.collection.objects.link(bpy.data.objects.new('g', me))
    W = bpy.data.worlds.new('w'); W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.8, .85, .9, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .5; SC.world = W
    for l, e, s in (((-2, -2.5, 2.6), 120, 1.4), ((2.5, -1, 2.4), 60, 1.)):
        d = bpy.data.lights.new('l', 'AREA'); d.energy = e; d.size = s; o = bpy.data.objects.new('l', d); o.location = l; o.rotation_euler = (Vector((0, 0, .4)) - Vector(l)).to_track_quat('-Z', 'Y').to_euler(); SC.collection.objects.link(o)
    k = bpy.data.cameras.new('k'); k.lens = 45; o = bpy.data.objects.new('k', k); o.location = (0, -3.6, 1.45); o.rotation_euler = (Vector((0, 0, .38)) - o.location).to_track_quat('-Z', 'Y').to_euler(); SC.collection.objects.link(o); SC.camera = o
    SC.render.engine = 'CYCLES'; SC.cycles.samples = 40; SC.cycles.use_denoising = True; SC.render.resolution_x, SC.render.resolution_y = 1100, 620; SC.view_settings.view_transform = 'AgX'; SC.render.filepath = sys.argv[-1]; bpy.ops.render.render(write_still=True)
