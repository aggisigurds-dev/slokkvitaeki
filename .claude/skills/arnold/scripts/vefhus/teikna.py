# -*- coding: utf-8 -*-
"""blender -b --factory-startup --disable-autoexec -P teikna.py -- <ut.png> [--b 1000] [--s 16] [--yaw .38] [--sjon allt|h0|h1|h2|h3] [--nal skra.json]"""
import sys,os,time,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,math,ctypes
A=sys.argv[sys.argv.index('--')+1:]; val=lambda n,d: type(d)(A[A.index(n)+1]) if n in A else d
if os.name=='nt': ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(),0x4000)      # undir venjulegum forgangi: tölvan er líka heimilistölva
bpy.ops.wm.read_factory_settings(use_empty=True); SC=bpy.context.scene; t0=time.time()
import hus; from verkfaeri import *
VL=SC.view_layers[0]; [VL.lightgroups.add(name=n) for n in ('ljos','uti','neyd','himinn')]
hus.byggja(); print('SMIDI',round(time.time()-t0,1),'s, hlutir',len(bpy.data.objects))
# himinn: blátt rökkur, ljósara við sjóndeildarhring
w=bpy.data.worlds.new('w'); SC.world=w; w.use_nodes=True; w.lightgroup='himinn'; N,L=w.node_tree.nodes,w.node_tree.links; tc=N.new('ShaderNodeTexCoord'); sx=N.new('ShaderNodeSeparateXYZ'); cr=N.new('ShaderNodeValToRGB'); mr=N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=-.3; L.new(tc.outputs['Generated'],sx.inputs[0]); L.new(sx.outputs[2],mr.inputs[0]); L.new(mr.outputs[0],cr.inputs[0]); R_=cr.color_ramp; R_.elements[0].color=(*lin('#33475f'),1); R_.elements[1].color=(*lin('#4f79b8'),1); e=R_.elements.new(.27); e.color=(*lin('#8fa6c6'),1); bg=N['Background']; L.new(cr.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=val('--himinn',.9)
def sol(W_,lit,att,mjukt):
    d=bpy.data.lights.new('s','SUN'); d.energy=W_; d.color=lin(lit); d.angle=mjukt; o=bpy.data.objects.new('s',d); o.rotation_euler=Vector(att).to_track_quat('-Z','Y').to_euler(); o.lightgroup='himinn'; SC.collection.objects.link(o)
sol(1.5,'#d5e2ff',(.55,.75,-.62),.5); sol(.8,'#ffc59a',(-.9,.25,-.35),.25)
# myndavél
SJON=dict(allt=((9.0,2.9,3.24),.15,26.2,1.25),h0=((9.0,2.6,-2.1),.56,20.8,1.72),h1=((9.0,2.6,1.35),.56,20.8,1.72),h2=((9.0,2.6,4.85),.56,20.8,1.72),h3=((9.0,2.6,8.35),.56,20.8,1.72))
c=bpy.data.cameras.new('k'); KAM=bpy.data.objects.new('k',c); SC.collection.objects.link(KAM); SC.camera=KAM; c.sensor_width=36; c.clip_end=300
def stilla(sjon,yaw,zoom=1.0,mark=None,breidd=None,halli_=None,d=58):
    m,halli,br,hlut=SJON[sjon]; m=Vector(mark or m); halli=halli if halli_ is None else halli_; v=Vector((math.sin(yaw)*math.cos(halli),-math.cos(yaw)*math.cos(halli),math.sin(halli))); KAM.location=m+v*d; KAM.rotation_euler=(-v).to_track_quat('-Z','Y').to_euler(); c.lens=36*d/((breidd or br)/zoom)
    for k in bpy.data.collections:
        syna=sjon=='allt' or k.name.rstrip('l')==sjon and not k.name.endswith('l'); k.hide_render=not syna
    return hlut
X=SC.render; X.engine='CYCLES'; C=SC.cycles; C.device='CPU'; C.samples=val('--s',16); C.use_adaptive_sampling=True; C.adaptive_threshold=.03; C.use_denoising=True; C.denoiser='OPENIMAGEDENOISE'; C.max_bounces=7; C.diffuse_bounces=4; C.glossy_bounces=3; C.transmission_bounces=6; C.transparent_max_bounces=10; C.sample_clamp_indirect=4; C.caustics_reflective=C.caustics_refractive=False; C.use_light_tree=True
X.film_transparent=True; X.use_persistent_data=True; X.image_settings.file_format='PNG'; X.image_settings.color_mode='RGBA'; SC.view_settings.view_transform='AgX'; SC.view_settings.look='AgX - Medium High Contrast'; SC.view_settings.exposure=val('--ljos',.35)
def staerd(b,hlut): X.resolution_x=b; X.resolution_y=round(b/hlut/2)*2; X.resolution_percentage=100
if __name__=='__main__' and '--runa' not in A:
    sj=val('--sjon','allt'); staerd(val('--b',1000),stilla(sj,val('--yaw',.38))); X.filepath=A[0]; t=time.time(); bpy.ops.render.render(write_still=True); print('MYND',round(time.time()-t,1),'s')
