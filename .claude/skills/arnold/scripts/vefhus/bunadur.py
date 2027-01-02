# -*- coding: utf-8 -*-
"""Búnaður og innrétting, allt smíðað hér. Hlutir snúa fram (-y) nema annað sé tekið fram."""
from verkfaeri import *
rnd=random.Random(11)
def kula(m,p,r,n=14):
    R(m,[(r*math.sin(math.pi*i/8),-r*math.cos(math.pi*i/8)) for i in range(9)],p,(0,0,1),n)
# ---------------------------------------------------------------- brunavarnir
def slokkvitaeki(x,y,z=.22,skilti=True,k=1):
    """Veggtæki, y = veggflötur, handfang undir 90 cm."""
    c=(x,y-.11,z); R('raudt',[(.0,0),(.06,0),(.082,.02),(.085,.05),(.085,.40),(.078,.45),(.05,.485),(.026,.50),(.026,.52)],c,(0,0,1),40); R('svart',[(.088,0),(.088,.03)],c,n=40)
    SIVALMYND('taekjamidi',(x,y-.11,z+.12),.0865,.23,math.radians(-150),math.radians(-30)); S('messing',(x,y-.11,z+.515),(x,y-.11,z+.56),.02); S('krom',(x,y-.13,z+.545),(x,y-.155,z+.545),.016)
    K('svart',x-.014,x+.014,y-.2,y-.07,z+.575,z+.59); K('svart',x-.014,x+.014,y-.19,y-.08,z+.555,z+.565)
    ROR('svart',[(x+.02,y-.11,z+.545),(x+.12,y-.12,z+.53),(x+.125,y-.125,z+.3),(x+.112,y-.125,z+.14)],.011,.05); S('svart',(x+.112,y-.125,z+.17),(x+.11,y-.125,z+.06),.014,.02); K('krom',x-.05,x+.05,y-.03,y,z+.38,z+.42)
    if skilti: MYND('f001',(x,y-.012,z+1.22),.24,.24)
def slongukefli(x,y,z=1.25):
    """Slöngukefli á vegg, miðja z."""
    a=(0,-1,0); K('raudt',x-.05,x+.05,y-.06,y,z-.34,z+.1); S('krom',(x,y,z),(x,y-.34,z),.03)
    for h in (.07,.27): R('raudt',[(.0,0),(.285,0),(.3,.008),(.3,.022),(.285,.03),(0,.03)],(x,y-h,z),a,56)
    for k in range(5):
        for j in range(2): HR('gummi',(x,y-.12-.036*k,z),a,.235-.034*j,.0165,48,8)
    R('raudt',[(.10,0),(.09,.02),(0,.022)],(x,y-.30,z),a,40); R('krom',[(.03,0),(.03,.03),(0,.032)],(x,y-.32,z),a)
    ROR('raudror',[(x-.42,y-.05,z+1.6),(x-.42,y-.05,z-.1),(x-.05,y-.05,z-.1)],.022,.08); S('messing',(x-.42,y-.05,z+.16),(x-.42,y-.05,z+.28),.036); HR('raudt',(x-.42,y-.13,z+.22),a,.05,.008); S('krom',(x-.42,y-.05,z+.22),(x-.42,y-.13,z+.22),.008)
    ROR('gummi',[(x+.235,y-.2,z),(x+.25,y-.2,z-.3),(x+.36,y-.14,z-.38),(x+.38,y-.1,z-.16)],.0165,.1); S('raudt',(x+.38,y-.1,z-.17),(x+.38,y-.1,z+.02),.022,.014); MYND('f002',(x+.02,y-.012,z+.62),.26,.26)
def handbodi(x,y,z=1.25): K('raudt',x-.055,x+.055,y-.05,y,z-.055,z+.055); K('hvitt',x-.036,x+.036,y-.054,y-.04,z-.036,z+.036); R('svart',[(.012,0),(.012,.004)],(x,y-.054,z),(0,-1,0)); MYND('f005',(x,y-.012,z+.27),.19,.19)
def sirena(x,y,z): R('raudt',[(.055,0),(.06,.02),(.06,.05),(.045,.075),(.045,.08)],(x,y,z),(0,-1,0),30); R('hvittglans',[(.04,0),(.036,.03),(.015,.045),(0,.046)],(x,y-.08,z),(0,-1,0),24); kula('raud_led',(x,y-.12,z),.012,8)
def skynjari(x,y,z,led='raud_led',k=1.25):
    R('hvittglans',[(.055*k,0),(.055*k,-.012),(.05*k,-.022),(.05*k,-.03),(.042*k,-.046),(.02*k,-.052),(0,-.052)],(x,y,z),(0,0,1),36); R('svart',[(.0465*k,-.024),(.0465*k,-.03)],(x,y,z),(0,0,1),36); kula(led,(x+.03*k,y-.036*k,z-.032),.008,8)
def uthaus(x,y,z,nidur=.12,ror='raudror'):
    """Úðahaus neðan á lögn."""
    S(ror,(x,y,z),(x,y,z-nidur),.014); S('messing',(x,y,z-nidur),(x,y,z-nidur-.035),.017); t=z-nidur-.035
    for s in (-1,1): ROR('messing',[(x+s*.013,y,t),(x+s*.022,y,t-.025),(x,y,t-.05)],.0035,.012,8)
    S('raudt',(x,y,t),(x,y,t-.04),.005); R('messing',[(.006,0),(.03,-.002),(.03,-.006),(.004,-.006)],(x,y,t-.05),(0,0,1),16)
def utljos(x,y,z,b=.5,sn=0,hengt=.0,hvolf=1):
    d=.05; M=Matrix.Translation((x,y,z))@Matrix.Rotation(sn,4,'Z'); K('hvittglans',-b/2-.015,b/2+.015,-d/2,d/2,-b/4-.015,b/4+.015,M)
    f=M@Vector((0,-d/2-.004,0)); MYND('utljos',f,b,b/2,sn,glod=1.1,hopur='neyd',uv=(0,0,1,1) if hvolf>0 else (1,0,0,1)); g=M@Vector((0,d/2+.004,0)); MYND('utljos',g,b,b/2,sn+math.pi,glod=1.1,hopur='neyd',uv=(1,0,0,1))
    if hengt:
        for s in (-.18,.18): q=M@Vector((s,0,0)); S('krom',(q.x,q.y,z+b/4),(q.x,q.y,z+b/4+hengt),.004)
    PUNKT(f[0],f[1]-.25,f[2],4,'#5dffa4',.1,'neyd')
def neydarljos(x,y,z,W=10):
    K('hvittglans',x-.17,x+.17,y-.05,y+.05,z-.04,z); K('neydarljos',x-.15,x+.15,y-.035,y+.035,z-.046,z-.038); kula('graen_led',(x+.16,y-.05,z-.03),.008,8); LJOS(x,y,z-.06,.3,.08,W*2.4,'#e6f2ff','neyd')
def maelir(x,y,z,r=.05): R('svart',[(r,0),(r,.02)],(x,y,z),(0,-1,0),28); R('hvitt',[(r*.88,0),(r*.88,.003)],(x,y-.02,z),(0,-1,0),28); K('raudt',x-.003,x+.003,y-.027,y-.023,z,z+r*.7)
def hjol(x,y,z,as_=(0,-1,0),r=.07,m='raudt'):
    a=Vector(as_).normalized(); HR(m,(x,y,z),as_,r,.009); u=a.cross(Vector((0,0,1)) if abs(a.z)<.9 else Vector((1,0,0))).normalized(); v=a.cross(u)
    for k in range(3): d=u*math.cos(k*1.047)+v*math.sin(k*1.047); S(m,Vector((x,y,z))-d*r,Vector((x,y,z))+d*r,.006,n=8)
def flans(p,as_,r,m='raudror'):
    a=Vector(as_).normalized(); p=Vector(p); S(m,p-a*.02,p+a*.02,r*1.55); u=a.cross(Vector((0,0,1)) if abs(a.z)<.9 else Vector((1,0,0))).normalized(); v=a.cross(u)
    for k in range(8): q=p+(u*math.cos(k*.785)+v*math.sin(k*.785))*r*1.33; S('galv',q-a*.03,q+a*.03,.008,n=6)
def stigloki(x,y,z,sk=True):
    """Úttak stigleiðslu, lögn lóðrétt í (x,y)."""
    S('raudror',(x,y,z-.08),(x,y,z+.08),.075); S('messing',(x,y,z),(x-.02,y-.16,z),.04); S('messing',(x-.02,y-.15,z),(x-.03,y-.24,z-.06),.045); S('krom',(x-.03,y-.24,z-.06),(x-.035,y-.29,z-.095),.058); S('krom',(x-.035,y-.29,z-.095),(x-.037,y-.31,z-.11),.048); S('messing',(x-.02,y-.15,z),(x-.02,y-.15,z+.12),.016); hjol(x-.02,y-.15,z+.13,(0,0,1),.07)
    if sk: MYND('stigleidsla',(x-.02,y-.1,z+.42),.34,.1275)
# ---------------------------------------------------------------- innrétting
def skjar(x,y,z,mynd,b=.62,h=.37,sn=0,fotur=True,glod=1.1):
    M=Matrix.Translation((x,y,z))@Matrix.Rotation(sn,4,'Z'); K('svart',-b/2-.012,b/2+.012,0,.03,-h/2-.012,h/2+.012,M); f=M@Vector((0,-.004,0)); MYND(mynd,f,b,h,sn,glod=glod)
    if fotur: K('dokkgra',-.03,.03,.03,.05,-h/2-.16,0,M); K('dokkgra',-.11,.11,-.06,.1,-h/2-.17,-h/2-.155,M)
def stoll(x,y,sn=0,m='blar_stoff'):
    M=Matrix.Translation((x,y,0))@Matrix.Rotation(sn,4,'Z'); K(m,-.24,.24,-.23,.23,.43,.51,M); K(m,-.22,.22,.2,.26,.55,1.02,M); K('dokkgra',-.03,.03,.22,.25,.4,.7,M); S('krom',(x,y,.1),(x,y,.43),.025)
    for k in range(5): a=sn+k*1.2566; S('dokkgra',(x,y,.1),(x+.27*math.cos(a),y+.27*math.sin(a),.07),.018,.012,10); kula('svart',(x+.27*math.cos(a),y+.27*math.sin(a),.032),.03,8)
def bord(x0,x1,y0,y1,z=.74,m='eik'):
    K(m,x0,x1,y0,y1,z-.035,z)
    for a in (x0+.06,x1-.06):
        for b in (y0+.06,y1-.06): K('svartmalmur',a-.02,a+.02,b-.02,b+.02,0,z-.035)
def ljosaspjald(x0,x1,y0,y1,z,W,lit='#ffe3bf',vis='ljosflotur'):
    K('hvitt',x0-.02,x1+.02,y0-.02,y1+.02,z-.02,z); K(vis,x0,x1,y0,y1,z-.026,z-.019); LJOS((x0+x1)/2,(y0+y1)/2,z-.05,x1-x0,y1-y0,W,lit)
def hengiljos(x,y,z,l,W=14): S('svart',(x,y,z),(x,y,z-l),.004,n=6); R('svartmalmur',[(.03,0),(.035,-.03),(.12,-.16),(.125,-.17),(.115,-.17),(.03,-.04)],(x,y,z-l),(0,0,1),30); kula('lampi',(x,y,z-l-.12),.045,12); PUNKT(x,y,z-l-.22,W,r=.06)
def rimlar(m,x0,x1,y,z0,z1,bil=.09,br=.05,d=.04):
    n=int((x1-x0)/bil)
    for k in range(n): a=x0+(x1-x0)*(k+.5)/n; K(m,a-br/2,a+br/2,y-d,y,z0,z1)
def hurd(x0,x1,y,h=2.1,m='hurdvidur',gler=True,opin=0,karmur='dokkgra',skilti='hurd_lokud'):
    """Eldvarnarhurð í vegg (y = framhlið veggjar) með dælu, rúðu, sparkplötu og merkingu."""
    K(karmur,x0-.07,x0,y-.03,y+.16,0,h+.07); K(karmur,x1,x1+.07,y-.03,y+.16,0,h+.07); K(karmur,x0-.07,x1+.07,y-.03,y+.16,h,h+.07)
    M=Matrix.Translation((x0,y+.02,0))@Matrix.Rotation(-opin,4,'Z'); b=x1-x0; g0,g1=b-.34,b-.16
    if gler: [K(m,*q,M) for q in ((0.005,g0,0,.055,.01,h-.01),(g1,b-.005,0,.055,.01,h-.01),(g0,g1,0,.055,.01,1.0),(g0,g1,0,.055,1.85,h-.01))]; K('gler',g0,g1,.02,.03,1.0,1.85,M); [K('krom',*q,M) for q in ((g0-.015,g0,-.006,0,.985,1.865),(g1,g1+.015,-.006,0,.985,1.865),(g0,g1,-.006,0,.985,1.0),(g0,g1,-.006,0,1.85,1.865))]
    else: K(m,0.005,b-.005,0,.055,.01,h-.01,M)
    K('stal',.05,b-.05,-.004,0,.04,.3,M); K('krom',b-.1,b-.04,-.008,0,.96,1.16,M); K('krom',b-.21,b-.06,-.06,-.04,1.045,1.067,M); K('krom',b-.08,b-.06,-.05,0,1.045,1.067,M)
    K('krom',.06,.34,-.06,0,h-.13,h-.06,M); K('krom',.2,.5,-.075,-.06,h-.05,h-.03,M); K('krom',.47,.5,-.075,.0,h-.05,h-.03,M)
    for z in (.25,1.05,1.85): S('krom',M@Vector((0,-.01,z)),M@Vector((0,-.01,z+.1)),.011,n=10)
    if skilti: p=M@Vector((.24,-.006,1.55)); MYND(skilti,p,.17,.17,-opin)
def planta(x,y,z=0,k=1): HLUT('planta',x,y,z,rnd.random()*6,k)
def kodd(m,x0,x1,y0,y1,z0,z1): K(m,x0,x1,y0,y1,z0,z1)
# ---------------------------------------------------------------- úti
def tre(x,y,h=5,rk=1.3,fj=5200,z=0):
    top=Vector((x+rnd.uniform(-.2,.2),y+rnd.uniform(-.2,.2),z+h*.93)); ROR('borkur',[(x,y,z-.05),(x+.06,y,z+h*.35),(top.x,top.y,z+h*.65),tuple(top)],.055,.5,12); G=[]
    for k in range(34):
        t=rnd.uniform(.28,.95); b=Vector((x,y,z+h*t)); a=rnd.uniform(0,6.283); l=rk*(1.12-abs(t-.52)*1.35)*rnd.uniform(.6,1); e=b+Vector((math.cos(a)*l,math.sin(a)*l,l*.35)); S('borkur',b,e,.016,.005,6); G.append((b,e))
    for k in range(fj):
        b,e=rnd.choice(G); p=b.lerp(e,rnd.uniform(.3,1.12))+Vector([rnd.gauss(0,.15) for _ in range(3)]); u=Vector([rnd.gauss(0,1) for _ in range(3)]).normalized(); v=u.cross(Vector((rnd.random(),rnd.random(),1))).normalized(); s=rnd.uniform(.05,.085)
        FL(rnd.choice(('lauf1','lauf2','lauf3')),[tuple(p-u*s),tuple(p+v*s*.55),tuple(p+u*s),tuple(p-v*s*.55)],[(0,1,2,3)])
def gras(x0,x1,y0,y1,z,fj):
    for k in range(fj): x,y=rnd.uniform(x0,x1),rnd.uniform(y0,y1); h=rnd.uniform(.05,.13); a=rnd.uniform(0,3.14); dx,dy=.007*math.cos(a),.007*math.sin(a); FL('stra' if k%3 else 'gras',[(x-dx,y-dy,z),(x+dx,y+dy,z),(x+rnd.gauss(0,.025),y+rnd.gauss(0,.025),z+h)],[(0,1,2)])
