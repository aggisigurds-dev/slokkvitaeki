# -*- coding: utf-8 -*-
"""Smíðatól fyrir vefhúsið: kassar, rör, rennd form, myndir, ljós og hlutir úr safninu. Metrar, x til hægri, y inn í húsið, z upp."""
import bpy, math, os, random
from mathutils import Vector, Matrix
V_=os.path.dirname(os.path.abspath(__file__)); ROT=os.path.dirname(os.path.dirname(V_)); MERKI=V_+'/merki/'
class St: koll='jord'; z=0.0; y=0.0
def haed(n,z): St.koll=n; St.z=z
def lin(h): return tuple((lambda c: c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4)(int(h[i:i+2],16)/255) for i in (1,3,5))
def koll(n):
    c=bpy.data.collections.get(n)
    if not c: c=bpy.data.collections.new(n); bpy.context.scene.collection.children.link(c)
    return c

# ------------------------------------------------------------------ efni
# litur, hrýfi, málmur, (áferð, stærð í m, litstyrkur), aukaatriði
E=dict(
 gifs=('#eceae4',.8,0,('painted_plaster_wall',2.4,.35),{}), skurdur=('#f4f5f5',.55,0,None,{}), steypa=('#b9bab8',.85,0,('concrete_wall_008',2.6,.9),{}), ljossteypa=('#d3d3cf',.7,0,('concrete_wall_008',3.1,.6),{}),
 golfsteypa=('#a9abac',.42,0,('smooth_concrete_floor',2.4,.9),{}), bilagolf=('#8c9196',.5,0,('garage_floor',2.2,.9),{}), parket=('#c9a376',.38,0,('laminate_floor_02',1.9,.95),{}), flis=('#d9d6cf',.16,0,None,{}), fuga=('#8e8d89',.9,0,None,{}), eldhusgolf=('#8b9298',.3,0,None,{}), veggflis=('#f3f4f2',.1,0,None,{'coat':.5}),
 eik=('#c08a52',.45,0,('plywood',1.1,.85),{}), dokkeik=('#7c5130',.42,0,('plywood',1.3,.85),{}), hurdvidur=('#8f5a36',.35,0,('plywood',1.7,.8),{'coat':.3}), teppi=('#39495a',.98,0,None,{'sheen':.4}), motta=('#c8bfae',.98,0,None,{'sheen':.5}),
 stal=('#c2c7cb',.28,.95,None,{'strik':1}), krom=('#dfe3e6',.08,1,None,{}), galv=('#b4bbc0',.38,.85,None,{'flekk':1}), al=('#ccd1d5',.3,.9,None,{}), svart=('#15181c',.45,0,None,{}), svartmalmur=('#1b2026',.35,.6,None,{}), dokkgra=('#33393f',.5,.1,None,{}), gra=('#7d858c',.5,.1,None,{}), ljosgra=('#c9ced2',.45,0,None,{}), hvitt=('#f2f3f3',.35,0,None,{}), hvittglans=('#f7f8f8',.18,0,None,{'coat':.6}),
 raudt=('#c20d12',.22,0,None,{'coat':.7}), raudror=('#b80f12',.3,0,None,{'coat':.45}), blattror=('#1e5b9c',.3,0,None,{'coat':.4}), graentror=('#2c7a50',.35,0,None,{'coat':.3}), messing=('#c89a45',.25,1,None,{}), grunnur=('#8a3d2a',.6,.1,None,{'flekk':1}), gult=('#f0b414',.4,0,None,{}), appels=('#f15a24',.4,0,None,{}),
 thetti=('#f3f1ea',.75,0,None,{'hnokr':1}), ull=('#b5a67e',.95,0,None,{'hnokr':1}), eldplata=('#e6dfcf',.8,0,None,{}), gummi=('#17191b',.7,0,None,{}), strigi=('#e9e6df',.95,0,None,{'sheen':.5}), koddi=('#fbfaf7',.95,0,None,{'sheen':.4}), blar_stoff=('#1f4260',.95,0,None,{'sheen':.6}), kopar=('#b8703f',.25,1,None,{}),
 k_hvitt=('#e9e9e6',.45,0,None,{}), k_svart=('#1a1b1d',.45,0,None,{}), k_raudt=('#c42a2a',.45,0,None,{}), k_gult=('#e5c21c',.45,0,None,{}), k_blatt=('#2a62b8',.45,0,None,{}), k_graent=('#3c9a52',.45,0,None,{}),
 thak=('#3a4047',.9,0,('rubber_tiles',3.0,.5),{}), klaedning=('#16283b',.38,.55,None,{}), sokkull=('#0c1c2c',.35,.2,None,{'coat':.4}), sola=('#0b1a33',.12,.2,None,{'coat':1}), solurond=('#c9d2da',.3,.9,None,{}),
 mold=('#5a4331',.98,0,None,{'mold':1}), mol=('#8a8680',.95,0,None,{'hnokr':1}), grjot=('#77756f',.9,0,None,{'hnokr':1}), gras=('#578a3a',.95,0,None,{}), stra=('#7fb049',.8,0,None,{}), hellur=('#a7adb2',.75,0,('concrete_wall_008',2.0,.6),{}), malbik=('#54585c',.9,0,('clean_asphalt',2.4,.9),{}),
 borkur=('#d9d4c9',.9,0,None,{'hnokr':1}), lauf1=('#8fbf45',.6,0,None,{'lauf':1}), lauf2=('#6aa33c',.6,0,None,{'lauf':1}), lauf3=('#b4d35c',.6,0,None,{'lauf':1}), matur1=('#c8402b',.4,0,None,{}), matur2=('#5d9a3a',.45,0,None,{}))
GLO=dict(band=('#f6f4ef',.95,'himinn'), ljosflotur=('#ffe9cc',6.5,'ljos'), led=('#ffd9a3',9,'ljos'), lampi=('#ffcf92',9,'ljos'), skjaljos=('#cfe6ff',1.4,'ljos'), bryggja=('#ffd08a',14,'uti'), stafir=('#fff3e4',5.5,'uti'), logi=('#ff6a1c',7,'uti'), blar_logi=('#3a7bff',9,'ljos'), graen_led=('#38ff8a',16,'neyd'), raud_led=('#ff2a1a',18,'neyd'), neydarljos=('#eaf6ff',4,'neyd'), gul_led=('#ffb52a',10,'ljos'))
_e={}
def skra(mappa,endi):
    for r,_,f in os.walk(f'{ROT}/polyhaven/{mappa}'):
        for n in f:
            if endi in n.lower(): return os.path.join(r,n)
def efni(n):
    if n in _e: return _e[n]
    m=_e[n]=bpy.data.materials.new(n); m.use_nodes=True; T=m.node_tree; N,L=T.nodes,T.links; b=N['Principled BSDF']; ut=N['Material Output']
    if n in GLO:
        c,s,g=GLO[n]; e=N.new('ShaderNodeEmission'); e.inputs[0].default_value=(*lin(c),1); e.inputs[1].default_value=s; L.new(e.outputs[0],ut.inputs[0]); return m
    if n in ('gler','rudagler'):
        t,g,f,x=N.new('ShaderNodeBsdfTransparent'),N.new('ShaderNodeBsdfGlossy'),N.new('ShaderNodeLayerWeight'),N.new('ShaderNodeMixShader'); t.inputs[0].default_value=(.90,.95,.97,1) if n=='gler' else (.97,.985,.985,1); g.inputs['Roughness'].default_value=.02
        w=_m(N,'ShaderNodeMath',dict(operation='POWER')); w.inputs[1].default_value=4; v=_m(N,'ShaderNodeMath',dict(operation='MULTIPLY_ADD')); v.inputs[1].default_value=.55; v.inputs[2].default_value=.05
        L.new(f.outputs['Facing'],w.inputs[0]); L.new(w.outputs[0],v.inputs[0]); L.new(v.outputs[0],x.inputs[0]); L.new(t.outputs[0],x.inputs[1]); L.new(g.outputs[0],x.inputs[2]); L.new(x.outputs[0],ut.inputs[0]); return m
    c,r,ma,ta,a=E[n]; b.inputs['Base Color'].default_value=(*lin(c),1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=ma
    if 'coat' in a: b.inputs['Coat Weight'].default_value=a['coat']; b.inputs['Coat Roughness'].default_value=.08
    if 'sheen' in a: b.inputs['Sheen Weight'].default_value=a['sheen']
    if 'lauf' in a: b.inputs['Subsurface Weight'].default_value=0; b.inputs['Transmission Weight'].default_value=.12
    tc=N.new('ShaderNodeTexCoord'); hnit=tc.outputs['Object']
    if ta:
        mappa,st,k=ta; mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/st,)*3; L.new(hnit,mp.inputs[0])
        def mynd_(endi,lit):
            p=skra(mappa,endi)
            if not p: return None
            i=N.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(p,check_existing=True); i.projection='BOX'; i.projection_blend=.15
            if not lit: i.image.colorspace_settings.name='Non-Color'
            L.new(mp.outputs[0],i.inputs[0]); return i
        d=mynd_('_diff',1)
        if d:                                               # birtan í áferðinni stýrir litnum, svo allt haldi litaspjaldi hússins
            bw=N.new('ShaderNodeRGBToBW'); L.new(d.outputs[0],bw.inputs[0]); mr=N.new('ShaderNodeMapRange'); px=_medal(d.image); mr.inputs['From Min'].default_value=px*.45; mr.inputs['From Max'].default_value=px*1.55; mr.inputs['To Min'].default_value=1-.55*k; mr.inputs['To Max'].default_value=1+.55*k; L.new(bw.outputs[0],mr.inputs[0])
            mx=_m(N,'ShaderNodeVectorMath',dict(operation='SCALE')); mx.inputs[0].default_value=lin(c); L.new(mr.outputs[0],mx.inputs['Scale']); L.new(mx.outputs[0],b.inputs['Base Color'])
        no=mynd_('_nor_gl',0)
        if no: nm=N.new('ShaderNodeNormalMap'); nm.inputs[0].default_value=.5; L.new(no.outputs[0],nm.inputs[1]); L.new(nm.outputs[0],b.inputs['Normal'])
    def suð(sk,det=6,teygja=None):
        q=N.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=sk; q.inputs['Detail'].default_value=det
        if teygja: mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=teygja; L.new(hnit,mp.inputs[0]); L.new(mp.outputs[0],q.inputs['Vector'])
        else: L.new(hnit,q.inputs['Vector'])
        return q
    if 'strik' in a: q=suð(3,4,(1,1,60)); mr=N.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=r*.7; mr.inputs['To Max'].default_value=r*1.5; L.new(q.outputs[0],mr.inputs[0]); L.new(mr.outputs[0],b.inputs['Roughness'])
    if 'flekk' in a: q=suð(14,5); mr=N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=.3; mr.inputs['From Max'].default_value=.7; mr.inputs['To Min'].default_value=.78; mr.inputs['To Max'].default_value=1.15; L.new(q.outputs[0],mr.inputs[0]); mx=_m(N,'ShaderNodeVectorMath',dict(operation='SCALE')); mx.inputs[0].default_value=lin(c); L.new(mr.outputs[0],mx.inputs['Scale']); L.new(mx.outputs[0],b.inputs['Base Color'])
    if 'hnokr' in a: q=suð(38,8); bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.6; bu.inputs['Distance'].default_value=.012; L.new(q.outputs[0],bu.inputs['Height']); L.new(bu.outputs[0],b.inputs['Normal'])
    if 'mold' in a:                                         # jarðlög: dekkri mold efst, ljósari neðar, steinar í bland
        q=suð(2.2,9,(1,1,2.4)); q2=suð(16,8); cr=N.new('ShaderNodeValToRGB'); R=cr.color_ramp; R.elements[0].position=.32; R.elements[0].color=(*lin('#4a382b'),1); R.elements[1].position=.68; R.elements[1].color=(*lin('#b08a63'),1); x=R.elements.new(.5); x.color=(*lin('#7c5d43'),1); ad=_m(N,'ShaderNodeMath',dict(operation='MULTIPLY_ADD')); ad.inputs[1].default_value=.35; L.new(q2.outputs[0],ad.inputs[0]); su=_m(N,'ShaderNodeMath',dict(operation='SUBTRACT')); su.inputs[1].default_value=.175; L.new(q.outputs[0],su.inputs[0]); L.new(su.outputs[0],ad.inputs[2]); L.new(ad.outputs[0],cr.inputs[0]); L.new(cr.outputs[0],b.inputs['Base Color'])
        bu=N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.9; bu.inputs['Distance'].default_value=.05; L.new(q2.outputs[0],bu.inputs['Height']); L.new(bu.outputs[0],b.inputs['Normal'])
    return m
def _m(N,t,k):
    x=N.new(t)
    for a,v in k.items(): setattr(x,a,v)
    return x
_me={}
def _medal(im):
    if im.name not in _me:
        import numpy as np; p=np.empty(len(im.pixels),dtype=np.float32); im.pixels.foreach_get(p); q=p.reshape(-1,4)[::97,:3]; _me[im.name]=float((q@np.array([.2126,.7152,.0722])).mean())
    return _me[im.name]

# ------------------------------------------------------------------ net: safnað saman eftir hæð og efni
BUF={}; _t=[0]
def _b(m,sl): return BUF.setdefault((St.koll,m,sl),([],[]))
def K(m,x0,x1,y0,y1,z0,z1,M=None):
    """Kassi. M: fylki (Matrix) til að snúa honum."""
    _t[0]+=1; d=.0003*(1+_t[0]%5); x0+=d; x1-=d; y0+=d; y1-=d; z0+=d; z1-=d
    V,F=_b(m,0); n=len(V); P=[Vector((x,y,z)) for z in (z0,z1) for y in (y0,y1) for x in (x0,x1)]
    if M is not None: P=[M@p for p in P]
    V+=[(p.x,p.y+St.y,p.z+St.z) for p in P]; F+=[tuple(n+i for i in q) for q in ((0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5))]
def KR(m,cx,cy,z0,b,d,h,sn=0): K(m,-b/2,b/2,-d/2,d/2,0,h,Matrix.Translation((cx,cy,z0))@Matrix.Rotation(sn,4,'Z'))
def _as(a):
    a=Vector(a).normalized(); u=a.cross(Vector((0,0,1)) if abs(a.z)<.9 else Vector((1,0,0))).normalized(); return a,u,a.cross(u)
def R(m,prof,pos,as_=(0,0,1),n=32):
    """Rennt form: prof = [(radíus, hæð eftir ási)]."""
    a,u,v=_as(as_); p=Vector(pos); V,F=_b(m,1); s=len(V)
    for r,h in prof:
        for i in range(n): t=2*math.pi*i/n; q=p+a*h+(u*math.cos(t)+v*math.sin(t))*max(r,1e-4); V.append((q.x,q.y+St.y,q.z+St.z))
    for j in range(len(prof)-1):
        for i in range(n): k=(i+1)%n; F.append((s+j*n+i,s+j*n+k,s+(j+1)*n+k,s+(j+1)*n+i))
    F.append(tuple(s+i for i in reversed(range(n)))); F.append(tuple(s+(len(prof)-1)*n+i for i in range(n)))
def S(m,p,q,r,r2=None,n=24): p,q=Vector(p),Vector(q); R(m,[(r,0),(r if r2 is None else r2,(q-p).length)],p,q-p,n)
def ROR(m,P,r,fl=None,n=18):
    """Rör gegnum punkta, ávalt í hornum."""
    P=[Vector(p) for p in P]; fl=fl if fl is not None else r*2.2; L=[P[0]]
    for i in range(1,len(P)-1):
        a,b,c=P[i-1],P[i],P[i+1]; d1,d2=(a-b),(c-b); f=min(fl,d1.length*.49,d2.length*.49); s,e=b+d1.normalized()*f,b+d2.normalized()*f
        L+=[(s*(1-t)**2+b*2*t*(1-t)+e*t*t) for t in [k/7 for k in range(8)]]
    L.append(P[-1]); V,F=_b(m,1); s0=len(V); a,u,v=_as(L[1]-L[0])
    for i,p in enumerate(L):
        t=(L[min(i+1,len(L)-1)]-L[max(i-1,0)]).normalized(); u=(u-t*u.dot(t)).normalized(); v=t.cross(u)
        for k in range(n): w=2*math.pi*k/n; q=p+(u*math.cos(w)+v*math.sin(w))*r; V.append((q.x,q.y+St.y,q.z+St.z))
    for j in range(len(L)-1):
        for i in range(n): k=(i+1)%n; F.append((s0+j*n+i,s0+j*n+k,s0+(j+1)*n+k,s0+(j+1)*n+i))
    F.append(tuple(s0+i for i in reversed(range(n)))); F.append(tuple(s0+(len(L)-1)*n+i for i in range(n)))
def HR(m,pos,as_,RR,r,n=36,k=10):
    """Hringur (torus)."""
    a,u,v=_as(as_); p=Vector(pos); V,F=_b(m,1); s=len(V)
    for i in range(n):
        t=2*math.pi*i/n; d=u*math.cos(t)+v*math.sin(t)
        for j in range(k): w=2*math.pi*j/k; q=p+d*(RR+r*math.cos(w))+a*r*math.sin(w); V.append((q.x,q.y+St.y,q.z+St.z))
    for i in range(n):
        for j in range(k): i2,j2=(i+1)%n,(j+1)%k; F.append((s+i*k+j,s+i2*k+j,s+i2*k+j2,s+i*k+j2))
def FL(m,punktar,hlidar,slett=0):
    V,F=_b(m,slett); n=len(V); V+=[(p[0],p[1]+St.y,p[2]+St.z) for p in punktar]; F+=[tuple(n+i for i in q) for q in hlidar]
RUND=dict(skurdur=.006,gifs=.006,steypa=.01,ljossteypa=.01,flis=.004,veggflis=.004,eik=.005,dokkeik=.005,hvitt=.008,hvittglans=.01,stal=.006,raudt=.008,svart=.004,svartmalmur=.005,ljosgra=.008,dokkgra=.006,gra=.006,strigi=.05,koddi=.07,blar_stoff=.05,band=.012,sokkull=.03,eldplata=.006,hellur=.008,hurdvidur=.005,thetti=.008,galv=.005,al=.004,klaedning=.006,bilagolf=.004,golfsteypa=.004,eldhusgolf=.003)
def klara():
    for (k,m,sl),(V,F) in BUF.items():
        me=bpy.data.meshes.new(f'{k}_{m}_{sl}'); me.from_pydata(V,[],F); me.validate(); me.materials.append(efni(m)); o=bpy.data.objects.new(me.name,me); koll(k).objects.link(o)
        if sl: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38))
        elif m in RUND:
            md=o.modifiers.new('b','BEVEL'); md.width=RUND[m]; md.segments=3 if RUND[m]>.03 else 2; md.limit_method='ANGLE'; md.angle_limit=math.radians(50); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(40)); md.harden_normals=False
        if m in GLO: o.lightgroup=GLO[m][2]
    BUF.clear()

# ------------------------------------------------------------------ myndir, letur, ljós, hlutir
def _myndefni(n,glod,gagn,hryfi,hopur):
    nafn=f'mynd_{n}_{glod}'
    if nafn in _e: return _e[nafn]
    m=_e[nafn]=bpy.data.materials.new(nafn); m.use_nodes=True; N,L=m.node_tree.nodes,m.node_tree.links; b=N['Principled BSDF']; i=N.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(MERKI+n if '.' in n else MERKI+n+'.png',check_existing=True); i.extension='EXTEND'
    L.new(i.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=hryfi
    if gagn: L.new(i.outputs[1],b.inputs['Alpha'])
    if glod: L.new(i.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=glod; b.inputs['Base Color'].default_value=(0,0,0,1); [m.node_tree.links.remove(l) for l in list(b.inputs['Base Color'].links)]
    return m
def MYND(n,pos,b,h,sn=0,halli=0,glod=0,gagn=False,hryfi=.3,uv=(0,0,1,1),hopur='ljos'):
    """Mynd á fleti sem snýr fram (-y); sn snýr um z."""
    M=Matrix.Translation((pos[0],pos[1]+St.y,pos[2]+St.z))@Matrix.Rotation(sn,4,'Z')@Matrix.Rotation(halli,4,'X'); me=bpy.data.meshes.new('m_'+n); me.from_pydata([M@Vector(p) for p in ((-b/2,0,-h/2),(b/2,0,-h/2),(b/2,0,h/2),(-b/2,0,h/2))],[],[(0,1,2,3)])
    u=me.uv_layers.new(); u.data.foreach_set('uv',[uv[0],uv[1],uv[2],uv[1],uv[2],uv[3],uv[0],uv[3]]); me.materials.append(_myndefni(n,glod,gagn,hryfi,hopur)); o=bpy.data.objects.new('m_'+n,me); koll(St.koll).objects.link(o)
    if glod: o.lightgroup=hopur
    return o
def SIVALMYND(n,pos,r,h,horn0,horn1,k=20):
    """Miði utan um sívalning, pos = miðja botns."""
    P,F,U=[],[],[]
    for i in range(k+1):
        t=horn0+(horn1-horn0)*i/k
        for j in (0,1): P.append((pos[0]+r*math.cos(t),pos[1]+St.y+r*math.sin(t),pos[2]+St.z+h*j))
    for i in range(k): F.append((2*i,2*i+2,2*i+3,2*i+1)); U+=[(i/k,0),((i+1)/k,0),((i+1)/k,1),(i/k,1)]
    me=bpy.data.meshes.new('s_'+n); me.from_pydata(P,[],F); u=me.uv_layers.new(); u.data.foreach_set('uv',[q for p in U for q in p]); me.materials.append(_myndefni(n,0,False,.3,'')); me.shade_smooth(); koll(St.koll).objects.link(bpy.data.objects.new('s_'+n,me))
_let={}
def TEXTI(t,m,pos,h,sn=0,dypt=.02,letur='C:/Windows/Fonts/Inter-SemiBold.ttf',jofnun='CENTER'):
    c=bpy.data.curves.new('t','FONT'); c.body=t; c.align_x=jofnun; c.align_y='BOTTOM_BASELINE'; c.extrude=dypt; c.size=h/.727; c.font=_let.setdefault(letur,bpy.data.fonts.load(letur)); c.materials.append(efni(m)); o=bpy.data.objects.new('t',c); koll(St.koll).objects.link(o); o.matrix_world=Matrix.Translation((pos[0],pos[1]+St.y,pos[2]+St.z))@Matrix.Rotation(sn,4,'Z')@Matrix.Rotation(math.pi/2,4,'X')
    if m in GLO: o.lightgroup=GLO[m][2]
    return o
def LJOS(x,y,z,sx,sy,W,lit='#ffe2bf',hopur='ljos',stefna=None,dreif=math.pi,sest=False):
    d=bpy.data.lights.new('l','AREA'); d.shape='RECTANGLE'; d.size=sx; d.size_y=sy; d.energy=W; d.color=lin(lit); d.spread=dreif; o=bpy.data.objects.new('l_'+hopur,d); o.location=(x,y+St.y,z+St.z); o.visible_camera=sest; o.lightgroup=hopur; koll(St.koll).objects.link(o)
    if stefna: o.rotation_euler=Vector(stefna).to_track_quat('-Z','Y').to_euler()
    return o
def PUNKT(x,y,z,W,lit='#ffcf92',r=.05,hopur='ljos'):
    d=bpy.data.lights.new('p','POINT'); d.energy=W; d.color=lin(lit); d.shadow_soft_size=r; o=bpy.data.objects.new('p_'+hopur,d); o.location=(x,y+St.y,z+St.z); o.visible_camera=False; o.lightgroup=hopur; koll(St.koll).objects.link(o)
_s={}
def HLUT(n,x,y,z=0,sn=0,k=1,litur=None):
    """Hlutur úr safninu (allt CC0 eða eigin smíði)."""
    if n not in _s:
        fyrir=set(bpy.data.objects); p=f'{ROT}/hagaeda/{n}.glb'; p=p if os.path.exists(p) else f'{ROT}/horrd/{n}.glb'; bpy.ops.import_scene.gltf(filepath=p); bpy.context.view_layer.update(); ny=[o for o in bpy.data.objects if o not in fyrir]
        ms=[o for o in ny if o.type=='MESH']; P=[o.matrix_world@Vector(c) for o in ms for c in o.bound_box]; mx,my=[(min(q[i] for q in P)+max(q[i] for q in P))/2 for i in (0,1)]; mz=min(q.z for q in P); T=Matrix.Translation((-mx,-my,-mz)); _s[n]=[(o.data,T@o.matrix_world.copy()) for o in ms]; print('HLUTUR',n,[round(max(q[i] for q in P)-min(q[i] for q in P),2) for i in range(3)])
        for o in ny: bpy.data.objects.remove(o,do_unlink=True)
    for me,M in _s[n]:
        if litur:
            me=me.copy()
            for i,m in enumerate(me.materials):
                m=m.copy(); b=next((q for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED'),None); me.materials[i]=m
                if b and (not m.name.lower().startswith(('gler','dekk','svart','krom','ljos','felg')) ) and (n not in('folksbill','jeppi') or m.name.lower().startswith('lakk')):
                    [m.node_tree.links.remove(l) for l in list(b.inputs['Base Color'].links)]; b.inputs['Base Color'].default_value=(*lin(litur),1)
                    if n in('folksbill','jeppi'): b.inputs['Roughness'].default_value=.22; b.inputs['Coat Weight'].default_value=.8; b.inputs['Metallic'].default_value=.35
        o=bpy.data.objects.new(n,me); o.matrix_world=Matrix.Translation((x,y+St.y,z+St.z))@Matrix.Rotation(sn,4,'Z')@Matrix.Scale(k,4)@M; koll(St.koll).objects.link(o)
