# -*- coding: utf-8 -*-
"""Teiknar röð sjónarhorna í einni Blender-lotu; sleppir þeim sem eru til. Skilar líka myrkvaðri útgáfu (rafmagnið fer af).
blender -b --factory-startup --disable-autoexec -P rodun.py -- x --runa --verk "allt:16,0-20;h1:0-7" [--b 1500] [--s 24] [--mappa r]   |   --nal = aðeins merkin"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from teikna import *
YAW=dict(allt=[-.42+.05*i for i in range(21)]); [YAW.__setitem__(h,[-.42+.14*i for i in range(8)]) for h in ('h0','h1','h2','h3')]
UT=os.path.join(V_,'ut',val('--mappa','r')); os.makedirs(UT,exist_ok=True)
# nærmyndir: merki → (miðja, snúningur, halli, breidd í m, fjarlægð)
NAER={1:((9.15,1.9,9.15),.80,.10,3.1,7),2:((11.1,.7,9.32),.35,.04,1.5,5),3:((6.5,2.2,4.72),.25,.03,3.1,7),4:((13.4,1.85,5.75),.2,-.02,2.7,6),5:((17.3,.25,4.78),-.12,.05,1.7,5),6:((.98,2.2,1.15),.2,.03,2.4,6),7:((3.17,2.2,1.37),.2,.02,1.6,5),8:((11.35,3.3,1.72),.2,-.02,4.1,8),9:((16.1,2.6,11.1),.6,.35,5.0,14),10:((9.3,.6,-1.1),.3,-.03,3.0,6),11:((3.05,.4,10.08),.3,-.25,.95,3.2),12:((2.1,1.7,-1.95),.3,.05,3.5,7),13:((10.15,5.2,5.15),.12,.02,5.2,11),14:((7.95,2.25,4.95),.2,.02,1.7,5)}
def verk():
    for v in val('--verk','allt:19').split(';'):
        s,l=v.split(':')
        for q in l.split(','): a,_,b=q.partition('-'); yield from ((s,i) for i in range(int(a),int(b or a)+1))
if '--nal' in A:
    from itertools import product
    from bpy_extras.object_utils import world_to_camera_view as w2c
    J=[]
    for yaw in YAW['allt']:
        staerd(1000,stilla('allt',yaw)); bpy.context.view_layer.update(); q=[w2c(SC,KAM,Vector(p)) for p in list(product((-2.8,20.8),(-.05,7.5),(-4.62,0)))+[(-3.1,2.2,4),(21.3,4.4,4),(-3.1,5.7,3),(21.1,1,2),(18.4,0,10.9),(-.4,0,12.6),(17,1.6,13)]]; J.append((round(yaw,2),round(min(a.x for a in q),3),round(max(a.x for a in q),3),round(min(a.y for a in q),3),round(max(a.y for a in q),3)))
    print('NAL rammi',J)
    from bpy_extras.object_utils import world_to_camera_view as w2c
    N_={}
    for s in YAW:
        N_[s]=[]
        for yaw in YAW[s]:
            hl=stilla(s,yaw); staerd(1000,hl); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); d={}
            for n,(k,x,y,z) in hus.MERKI_P.items():
                if s!='allt' and k!=s and not (s=='h3' and k=='thak'): continue
                if s=='h3' and k=='thak': continue
                p=Vector((x,y,z)); q=w2c(SC,KAM,p); o=KAM.location.copy(); r=(p-o); L_=r.length; r.normalize(); f=o.copy(); falid=False
                for _ in range(40):                                  # gler stöðvar ekki sjón
                    h,hp,_n,_i,ob,_m=SC.ray_cast(dg,f,r)
                    if not h or (hp-o).length>L_-.35: break
                    m=ob.data.materials[0].name if getattr(ob.data,'materials',None) and ob.data.materials else ''
                    if m in('gler','rudagler') or ob.hide_render or any(c_.hide_render for c_ in ob.users_collection) or m.startswith(('lauf','svartmalmur')): f=hp+r*.01; continue
                    falid=True; break
                d[n]=[round(q.x,4),round(1-q.y,4),0 if falid else 1]
            N_[s].append(dict(yaw=round(yaw,3),p=d))
    json.dump(N_,open(os.path.join(V_,'ut','nal.json'),'w')); print('NAL',{s:{n:sum(1 for f in N_[s] if f['p'].get(n,[0,0,0])[2]) for n in hus.MERKI_P} for s in N_}); sys.exit()
# ---- myrkvun: ljósahóparnir settir saman upp á nýtt, suðið hreinsað og vistað sem önnur mynd
VL.cycles.denoising_store_passes=True
g=bpy.data.node_groups.new('m','CompositorNodeTree'); SC.compositing_node_group=g; X.use_compositing=True; n=g.nodes; l=g.links; g.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor'); go=n.new('NodeGroupOutput'); rl=n.new('CompositorNodeRLayers'); l.new(rl.outputs['Image'],go.inputs[0])
def marg(s,k): q=n.new('ShaderNodeMix'); q.data_type='RGBA'; q.blend_type='MULTIPLY'; q.inputs[0].default_value=1; l.new(s,q.inputs[6]); q.inputs[7].default_value=(k[0],k[1],k[2],1); return q.outputs[2]
def saman(a,b): q=n.new('ShaderNodeMix'); q.data_type='RGBA'; q.blend_type='ADD'; q.inputs[0].default_value=1; l.new(a,q.inputs[6]); l.new(b,q.inputs[7]); return q.outputs[2]
h=saman(saman(marg(rl.outputs['Combined_himinn'],(.11,.14,.22)),marg(rl.outputs['Combined_neyd'],(1.35,1.35,1.35))),marg(rl.outputs['Combined_uti'],(.5,.5,.55)))
dn=n.new('CompositorNodeDenoise'); l.new(h,dn.inputs['Image']); [l.new(rl.outputs[a],dn.inputs[b]) for a,b in (('Denoising Normal','Normal'),('Denoising Albedo','Albedo'))]
al=n.new('CompositorNodeSetAlpha'); al.inputs['Type'].default_value='Replace Alpha'; l.new(dn.outputs[0],al.inputs['Image']); l.new(rl.outputs['Alpha'],al.inputs['Alpha'])
fo=n.new('CompositorNodeOutputFile'); fo.directory=UT; fo.format.media_type='IMAGE'; fo.format.file_format='PNG'; fo.format.color_mode='RGBA'; fo.file_output_items.new('RGBA','m'); l.new(al.outputs[0],fo.inputs[0])
for s,i in verk():
    nafn=f'{s}_{i:02d}'; p=os.path.join(UT,nafn+'.png')
    if os.path.exists(p): continue
    if s=='naer': m,y_,h_,br_,d_=NAER[i]; stilla('allt',y_,mark=m,breidd=br_,halli_=h_,d=d_); staerd(val('--bn',1200),1.25)
    else: staerd(val('--b',1400) if s=='allt' else val('--bh',1400),stilla(s,YAW[s][i]))
    fo.file_name=nafn+'_m'; fo.file_output_items[0].name=''; X.filepath=p; t=time.time(); bpy.ops.render.render(write_still=True); print('RAMMI',nafn,round(time.time()-t,1),'s',flush=True)
