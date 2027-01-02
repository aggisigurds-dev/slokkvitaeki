# -*- coding: utf-8 -*-
"""Vefhúsið: sneiðmynd af fjölnotahúsi með þjónustu beggja félaga. x 0–18, y 0 (opin sneið) – 5,6, z upp."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from bunadur import *
W,D,ST=18.0,5.6,14.6           # breidd, dýpt, stigahús byrjar
Z={'h0':-3.5,'h1':0.0,'h2':3.5,'h3':7.0,'thak':10.5}; LH=3.2
MERKI_P={}                     # númer → (hæð, x, y, z)
def pinni(n,x,y,z): MERKI_P[n]=(St.koll,x,y+St.y,z+St.z)

def plata(k,golf,stigi=True):
    """Gólfplata hæðar með ljósri sneiðbrún; gat fyrir stiga."""
    haed(k,Z[k]); K('ljossteypa',-.3,ST,.03,D+.3,-.3,-.02); K('ljossteypa',ST,W+.3,.03,.95,-.3,-.02)
    if not stigi: K('ljossteypa',ST,W+.3,.95,D+.3,-.3,-.02)
    else: K('ljossteypa',W-.02,W+.3,.95,D+.3,-.3,-.02); K('ljossteypa',ST,W,D-.02,D+.3,-.3,-.02)
    K('band',-.32,W+.32,-.02,.04,-.31,0)
    for a,b,m in golf: K(m,a,b,.02,D,-.02,0)
    K('golfsteypa',ST,W,.02,.95 if stigi else D,-.02,0)
def utveggur(k,gluggar,h=LH,inni='gifs'):
    """Bakveggur með gluggum [(x0,x1,z0,z1)], borgin fyrir utan."""
    haed(k,Z[k]); x=0
    for a,b,c,d in sorted(gluggar):
        K(inni,x,a,D,D+.25,0,h); K(inni,a,b,D,D+.25,0,c); K(inni,a,b,D,D+.25,d,h); x=b; n=max(1,round((b-a)/1.2))
        K('hvitt',a-.03,b+.03,D-.12,D+.05,c-.03,c)
        for j in range(n+1): q=a+(b-a)*j/n; K('svartmalmur',q-.025,q+.025,D+.08,D+.15,c,d)
        for q in (c,d-.05): K('svartmalmur',a,b,D+.08,D+.15,q,q+.05)
        K('gler',a,b,D+.11,D+.12,c,d); f={'h1':-.02,'h2':.36,'h3':.0}.get(k,0); u0,u1=.02+f+a/W*.55,.02+f+b/W*.55; MYND('utsyni',((a+b)/2,D+.24,(c+d)/2),b-a,d-c,glod=1.5,uv=(u0,.05+.04*(Z[k]/7),u1,.05+.04*(Z[k]/7)+(d-c)/(b-a)*(u1-u0)*3),hopur='uti')
    K(inni,x,W,D,D+.25,0,h)
def lofthaed(k,a,b,m='skurdur'): haed(k+'l',Z[k]); K(m,a,b,.05,D,LH-.02,LH+.002)
def skil(k,x,m='gifs',b=.18,y0=0): haed(k,Z[k]); K(m,x-b/2,x+b/2,y0,D,0,LH); K('band',x-b/2-.004,x+b/2+.004,y0-.02,y0+.012,0,LH)
def listi(a,b,y=D,m='hvitt'): K(m,a,b,y-.015,y,0,.08)

# ================================================================ burður og stigahús
def grind():
    plata('h0',[(0,4.7,'golfsteypa'),(4.7,ST,'bilagolf')],False); plata('h1',[(0,8.3,'flis'),(8.3,ST,'eldhusgolf')]); plata('h2',[(0,8.5,'parket'),(8.5,ST,'teppi')]); plata('h3',[(0,5.7,'parket'),(5.7,ST,'golfsteypa')])
    for k in ('h0','h1','h2','h3'):
        haed(k,Z[k]); K('ljossteypa' if k=='h0' else 'gifs',-.3,0,.0,D+.25,0,LH); K('band',-.32,.02,-.02,.012,0,LH)
        # hægri útveggur: klæðning, lóðrétt gluggarönd við stigann
        for a,b,c,d in ((0,1.5,0,LH),(1.5,3.9,0,.5),(1.5,3.9,2.8,LH),(3.9,D+.25,0,LH)): K('ljossteypa',W,W+.3,a,b,c,d)
        K('band',W-.02,W+.32,-.02,.012,0,LH)
        if k!='h0':
            K('gler',W+.12,W+.14,1.5,3.9,.5,2.8)
            for y in (1.5,2.3,3.1,3.85): K('svartmalmur',W+.08,W+.3,y,y+.05,.5,2.8)
            for z in (.5,2.75): K('svartmalmur',W+.08,W+.3,1.5,3.9,z,z+.05)
            for y0,y1 in ((.05,1.45),(4.0,D+.25)):
                n=int((y1-y0)/.11)
                for j in range(n): y=y0+j*(y1-y0)/n; K('dokkeik' if k!='h1' else 'klaedning',W+.3,W+.35,y,y+.07,-.3,LH)
        skil(k,ST,'ljossteypa',.2); haed(k,Z[k]); stigahus(k)
def stigahus(k):
    a0,a1,b0,b1=ST+.16,ST+1.62,ST+1.8,W-.06; n=10; H=3.5; r=H/(2*n); t=.28; y0=.95
    if k!='h3':
        for (x0,x1,f) in ((a0,a1,0),(b0,b1,1)):
            V=[]; 
            for j in range(n):
                z=(j+1)*r+(H/2 if f else 0); y=y0+j*t if not f else y0+n*t-(j+1)*t; K('steypa',x0,x1,y,y+t+.02,z-r-.1,z)
                K('svart',x0,x1,(y if not f else y+t-.03),(y+.03 if not f else y+t),z-.004,z+.003)
        K('steypa',a0-.05,b1+.05,y0+n*t,D,H/2-.18,H/2)
        for x,f in ((a1-.05,0),(b0+.05,1)):
            P=[(x,y0+(0 if not f else n*t),(r if not f else H/2+r)+.9),(x,y0+(n*t if not f else 0),(H/2 if not f else H)+.9)]; ROR('svartmalmur',[P[0],P[1]],.022)
            for j in range(0,n+1,1): y=y0+j*t; z=(H/2*j/n if not f else H-H/2*j/n); S('svartmalmur',(x,y,z+.02),(x,y,z+.93),.008,n=8)
    if k in('h1','h2','h3'):
        ROR('svartmalmur',[(b0-.1,.9,.95),(b1,.9,.95)] if k!='h3' else [(a0,.92,1.0),(b1,.92,1.0)],.022)
        for j in range(9 if k!='h3' else 16): x=(b0-.1+(b1-b0+.1)*j/8) if k!='h3' else a0+(b1-a0)*j/15; S('svartmalmur',(x,.9 if k!='h3' else .92,0),(x,.9 if k!='h3' else .92,.97),.008,n=8)
    TEXTI({'h0':'K','h1':'1','h2':'2','h3':'3'}[k],'klaedning',(ST+.112,.62,1.35),.62,math.pi/2,.006); MYND('utljos',(ST+.112,.62,2.25),.5,.25,math.pi/2,glod=1.1,hopur='neyd')
    # stigleiðsla upp allt húsið
    x,y=W-.3,.28; S('raudror',(x,y,-.3),(x,y,LH),.057)
    for z in (.45,2.7): K('galv',x-.08,x+.08,y-.01,y+.2,z,z+.04); HR('galv',(x,y,z+.02),(0,0,1),.062,.008)
    if k!='h0': stigloki(x,y,1.15)
    if k=='h2': pinni(5,x,y-.15,1.3)
    if k!='h3': neydarljos((a0+b1)/2,.5,LH-.0,9)
    haed(k+'l',Z[k]); K('hvitt',(a0+b1)/2-.45,(a0+b1)/2+.45,.35,.6,LH-.05,LH); K('ljosflotur',(a0+b1)/2-.42,(a0+b1)/2+.42,.38,.57,LH-.056,LH-.048); haed(k,Z[k]); LJOS((a0+b1)/2,.5,LH-.08,.9,.3,34,'#fff0dc'); LJOS((a0+b1)/2,4.6,LH-.4 if k=='h3' else 1.5,1.2,.4,16,'#ffe6c8')

# ================================================================ kjallari: dælurými og bílageymsla
def kjallari():
    utveggur('h0',[],inni='ljossteypa'); skil('h0',4.7,'ljossteypa',.2); haed('h0',Z['h0'])
    # --- dælurými úðakerfis
    K('gra',.15,2.2,3.5,5.3,0,.12); S('galv',(1.15,4.5,.12),(1.15,4.5,2.55),.78,n=48); [HR('galv',(1.15,4.5,z),(0,0,1),.785,.014) for z in (.3,.95,1.6,2.25)]; MYND('slokkvikerfi',(1.15,3.705,1.5),.75,.16)
    K('dokkgra',2.35,3.95,3.1,3.9,0,.2); S('raudt',(2.5,3.5,.55),(3.05,3.5,.55),.2); S('raudt',(3.05,3.5,.55),(3.15,3.5,.55),.12); S('blattror',(3.2,3.5,.55),(3.85,3.5,.55),.21); [HR('blattror',(3.25+j*.09,3.5,.55),(1,0,0),.213,.01) for j in range(7)]; K('gra',3.35,3.65,3.35,3.65,.74,.92); ROR('raudror',[(2.2,4.5,.5),(2.5,4.5,.5),(2.78,4.5,.5),(2.78,3.5,.5)],.07); S('raudror',(2.78,3.5,.7),(2.78,3.5,1.15),.06)
    # stjórnlokar: þrjár greinar á safnlögn
    y=1.75; S('raudror',(.35,y,.62),(4.45,y,.62),.1); flans((4.45,y,.62),(1,0,0),.1); ROR('raudror',[(2.78,3.5,1.1),(2.78,2.6,1.1),(2.78,2.6,.62),(2.78,y,.62)],.06); ROR('raudror',[(4.45,y,.62),(4.6,y,.62)],.08)
    for j,x in enumerate((.95,2.1,3.25)):
        S('raudror',(x,y,.62),(x,y,LH),.066); flans((x,y,.95),(0,0,1),.066); S('raudt',(x,y,1.0),(x,y,1.34),.13,.105); S('raudt',(x,y,1.34),(x,y,1.42),.105,.07); flans((x,y,1.44),(0,0,1),.066); K('messing',x-.05,x+.05,y-.155,y-.1,1.08,1.24)
        S('svart',(x,y,1.66),(x,y,1.80),.1); S('krom',(x,y,1.73),(x,y-.2,1.73),.02); hjol(x,y-.22,1.73,(0,-1,0),.13); flans((x,y,1.9),(0,0,1),.066)
        ROR('krom',[(x+.1,y-.05,1.3),(x+.24,y-.08,1.3),(x+.24,y-.08,1.52)],.01); maelir(x+.24,y-.08,1.58,.065); ROR('krom',[(x+.1,y-.05,1.1),(x+.3,y-.08,1.1),(x+.3,y-.08,1.22)],.01); maelir(x+.3,y-.08,1.28,.055); MYND('slokkvikerfi',(x,y-.115,2.25),.34,.073); K('hvitt',x-.1,x+.1,y-.118,y-.112,2.05,2.16)
    pinni(12,2.1,y-.15,1.45); K('raudt',3.9,4.5,D-.22,D,.9,1.9); skjar(4.2,D-.235,1.55,'stjornstod',.36,.27,fotur=False); LJOS(2.3,2.4,LH-.1,2.4,.3,120,'#fff1de'); K('hvitt',1.1,3.5,2.3,2.5,LH-.06,LH); K('ljosflotur',1.15,3.45,2.33,2.47,LH-.068,LH-.058); slokkvitaeki(.55,D); neydarljos(4.1,.9,LH)
    S('blattror',(.35,2.4,2.7),(4.6,2.4,2.7),.04); S('graentror',(.35,2.6,2.7),(4.6,2.6,2.7),.04)
    # --- bílageymsla
    for x in (4.85,7.35,9.85,12.35): K('hvitt',x-.04,x+.04,.7,5.3,0,.004)
    HLUT('folksbill',6.05,3.0,0,0,1,'#2b5d8c'); HLUT('jeppi',8.6,3.0,0,0,1,'#dfe2e4'); HLUT('folksbill',11.15,3.0,0,0,1,'#b9410f')
    K('hvittglans',8.35,8.75,D-.2,D,.75,1.45); K('dokkgra',8.4,8.7,D-.21,D-.19,1.1,1.38); kula('graen_led',(8.55,D-.215,1.02),.018,10); ROR('svart',[(8.5,D-.15,.8),(8.45,D-.2,.45),(8.65,D-.25,.35),(8.75,D-.2,.95)],.014,.1)
    # stálburður: bitar og súlur, sýnt frá grunni að fullmáluðu og klæddu
    def H_suла(x,y,m,z0=0,z1=LH-.42): K(m,x-.11,x+.11,y-.11,y-.095,z0,z1); K(m,x-.11,x+.11,y+.095,y+.11,z0,z1); K(m,x-.006,x+.006,y-.1,y+.1,z0,z1)
    def H_biti(x0,x1,y,m,z=LH-.42): K(m,x0,x1,y-.11,y+.11,z,z+.02); K(m,x0,x1,y-.11,y+.11,z+.38,z+.4); K(m,x0,x1,y-.008,y+.008,z,z+.4)
    for x in (7.35,12.35): H_suла(x,.62,'thetti'); K('hvitt',x-.2,x+.2,.42,.82,0,.03); [S('galv',(x+a,.62+b,.03),(x+a,.62+b,.07),.014,n=6) for a in (-.15,.15) for b in (-.15,.15)]
    H_suла(9.85,.62,'grunnur'); K('eldplata',9.68,10.02,.45,.79,0,1.75); K('ull',9.72,9.98,.49,.75,1.75,1.9); K('eldplata',9.70,9.72,.45,.79,1.75,2.15); [S('galv',(9.72+.1*j,.445,.25+.45*q),(9.72+.1*j,.452,.25+.45*q),.006,n=6) for j in (0,2.6) for q in range(4)]
    H_biti(4.8,8.9,.62,'thetti'); H_biti(8.9,9.75,.62,'grunnur'); H_biti(9.75,ST-.1,.62,'thetti'); pinni(10,9.3,.5,2.72)
    for x in (4.85,7.35,9.85,12.35): H_biti_y=x; K('thetti',x-.1,x+.1,.73,D,LH-.3,LH-.285); K('thetti',x-.006,x+.006,.73,D,LH-.3,LH)
    S('raudror',(4.6,1.75,2.62),(ST-.1,1.75,2.62),.05); ROR('raudror',[(4.5,1.75,.62),(4.62,1.75,.62),(4.62,1.75,2.62),(4.9,1.75,2.62)],.05)
    for x in (6.1,8.6,11.1,13.4): S('raudror',(x,1.2,2.62),(x,4.9,2.62),.026); uthaus(x,1.3,2.62); uthaus(x,3.3,2.62)
    for x in (6.1,8.6,11.1,13.4): haed('h0l',Z['h0']); haed('h0',Z['h0']); K('hvitt',x-.75,x+.75,2.3,2.42,LH-.14,LH-.06); K('ljosflotur',x-.72,x+.72,2.32,2.40,LH-.146,LH-.138); LJOS(x,2.36,LH-.18,1.5,.15,62,'#fff0dd')
    utljos(13.3,1.25,2.35,.5); K('ljosgra',4.9,ST-.1,D-.02,D,0,1.0); K('appels',4.9,ST-.1,D-.024,D,1.0,1.08); slokkvitaeki(9.4,D-.02); handbodi(10.0,D-.02); neydarljos(7.3,1.05,LH-.3); neydarljos(12.4,1.05,LH-.3)

# ================================================================ 1. hæð: móttaka og veitingaeldhús
def fyrsta():
    utveggur('h1',[(6.2,8.1,.5,2.85)]); skil('h1',8.3,'gifs',.2); haed('h1',Z['h1'])
    for x in [j*.9 for j in range(1,10)]: K('fuga',x-.004,x+.004,.02,D,0,.0012)
    for y in (1.0,1.9,2.8,3.7,4.6): K('fuga',0,8.2,y-.004,y+.004,0,.0012)
    # brunaveggur fremst til vinstri: kefli, tæki, handboði, rýmingaráætlun, stjórnstöð
    K('skurdur',0,3.75,2.3,2.46,0,LH); K('hvitt',0,3.76,2.285,2.46,0,.08); slongukefli(.72,2.3,1.25); slokkvitaeki(1.38,2.3); handbodi(1.78,2.3); sirena(3.15,2.3,2.45); pinni(6,.95,2.1,1.42)
    K('raudt',2.68,3.62,2.18,2.3,.98,1.73); MYND('stjornstod',(3.15,2.174,1.355),.89,.676,glod=.5,hopur='neyd'); pinni(7,3.15,2.15,1.45)
    # móttökuborð fyrir framan viðarvegg með merki
    K('dokkeik',2.5,6.1,D-.03,D,0,LH); rimlar('eik',2.52,6.08,D-.03,.02,LH-.02,.1,.055,.05); K('klaedning',3.2,5.7,D-.14,D-.08,1.45,2.35); MYND('logo.webp',(4.45,D-.147,1.9),2.15,.645,glod=1.5,gagn=True); K('led',3.2,5.7,D-.1,D-.085,1.425,1.44); K('led',3.2,5.7,D-.1,D-.085,2.36,2.375)
    K('dokkeik',3.5,5.7,2.95,3.5,0,1.02); rimlar('eik',3.5,5.7,2.95,.06,.98,.085,.05,.03); K('hvittglans',3.42,5.78,2.86,3.6,1.02,1.07); K('led',3.5,5.7,2.90,2.915,.99,1.0); K('dokkeik',3.5,5.7,3.5,4.1,.70,.74); skjar(4.9,3.7,1.32,'gatt',.56,.34,math.pi); stoll(4.5,4.5,math.pi); planta(3.72,3.2,1.07,.35); K('k_hvitt',4.3,4.52,3.1,3.4,1.07,1.085)
    # biðstofa
    K('motta',5.55,8.0,1.0,3.9,0,.018); HLUT('sofi',6.75,3.55,0,0,1,'#31536e'); HLUT('stoll',5.75,1.75,0,1.9,1,'#b9a58a'); K('eik',6.5,7.5,1.95,2.55,.34,.385); [S('svartmalmur',(x,y,0),(x,y,.34),.014) for x in (6.6,7.4) for y in (2.05,2.45)]; planta(7.75,.75,0,1.3); planta(5.75,4.9,0,1.5); planta(2.95,5.05,0,1.3)
    K('k_blatt',6.8,7.1,2.1,2.33,.385,.4); K('k_hvitt',6.82,7.08,2.12,2.32,.4,.41)
    haed('h1',0); skynjari(6.6,1.6,LH); skynjari(2.6,1.0,LH)
    for x in (3.95,4.6,5.25): hengiljos(x,3.15,LH,.62,24)
    haed('h1l',0); [K('hvitt',a,b,2.2,2.34,LH-.03,LH) or K('ljosflotur',a+.03,b-.03,2.22,2.32,LH-.036,LH-.028) for a,b in ((.3,2.7),(5.8,7.8))]; haed('h1',0); LJOS(1.5,1.1,LH-.08,2.4,.8,95); LJOS(4.5,1.7,LH-.08,2.4,1.2,110); LJOS(6.9,2.0,LH-.08,2.0,1.0,95); LJOS(4.4,4.7,LH-.08,2.6,.4,70); neydarljos(3.4,.8,LH); utljos(7.75,.9,2.72,.5,hengt=.35)
    # --- eldhús (fært fram um 1,1 m svo háfurinn sjáist undir plötubrúnina)
    St.y=-1.1; K('gifs',8.4,ST-.1,D,D+.15,0,LH)
    K('veggflis',8.4,ST-.1,D-.02,D,0,LH)
    for j in range(1,21): x=8.4+j*.3; K('fuga',x-.0025,x+.0025,D-.0212,D-.0195,0,LH)
    for j in range(1,22): z=j*.15; K('fuga',8.4,ST-.1,D-.0212,D-.0195,z-.0025,z+.0025)
    def skapur(x0,x1,y0=4.75,h=.9,hurdir=2):
        K('stal',x0,x1,y0+.04,D-.03,.12,h-.04); K('stal',x0-.01,x1+.01,y0,D-.03,h-.04,h); [S('krom',(a,b,0),(a,b,.12),.02) for a in (x0+.06,x1-.06) for b in (y0+.1,D-.1)]
        for j in range(hurdir): a=x0+(x1-x0)*j/hurdir; b=x0+(x1-x0)*(j+1)/hurdir; K('al',a+.012,b-.012,y0+.03,y0+.041,.14,h-.06); K('krom',a+.08,b-.08,y0+.005,y0+.02,h-.13,h-.115)
    skapur(8.5,9.6); skapur(12.5,14.4,hurdir=3); K('stal',8.55,9.55,D-.35,D-.03,1.5,1.53); K('stal',12.6,14.3,D-.35,D-.03,1.5,1.53); K('stal',12.6,14.3,D-.35,D-.03,1.95,1.98)
    for x,m,r,h,z in ((8.75,'kopar',.11,.14,1.53),(9.05,'krom',.1,.18,1.53),(9.35,'krom',.08,.12,1.53),(12.8,'krom',.12,.16,1.53),(13.15,'k_hvitt',.1,.05,1.53),(13.15,'k_hvitt',.1,.05,1.585),(13.5,'krom',.09,.2,1.53),(13.9,'kopar',.12,.12,1.53),(12.85,'k_hvitt',.08,.12,1.98),(13.2,'k_hvitt',.08,.12,1.98),(13.6,'krom',.11,.1,1.98)): S(m,(x,D-.19,z),(x,D-.19,z+h),r,n=30)
    # eldavél, steikingarflötur og djúpsteikingarpottur undir háfnum
    K('stal',9.7,12.3,4.6,D-.03,.12,.88); K('svart',9.72,11.0,4.62,D-.12,.88,.90); K('dokkgra',11.05,11.65,4.62,D-.12,.88,.905); K('svart',11.7,12.28,4.62,D-.12,.885,.89); [S('krom',(a,b,0),(a,b,.12),.025) for a in (9.8,12.2) for b in (4.7,5.4)]
    for j in range(9): S('svart',(9.85+j*.28,4.6,.78),(9.85+j*.28,4.565,.78),.026); K('raudt',9.846+j*.28,9.854+j*.28,4.56,4.566,.78,.802)
    for a,b in ((9.75,10.95),(11.08,12.25)): K('al',a,b,4.585,4.6,.2,.68); K('krom',a+.1,b-.1,4.55,4.57,.62,.64)
    for x in (10.05,10.65):
        for y in (4.85,5.2):
            [K('svart',x-.14,x+.14,y+q-.006,y+q+.006,.9,.925) or K('svart',x+q-.006,x+q+.006,y-.14,y+.14,.9,.925) for q in (-.09,0,.09)]
            for q in range(10): a=q*.628; S('blar_logi',(x+.055*math.cos(a),y+.055*math.sin(a),.90),(x+.07*math.cos(a),y+.07*math.sin(a),.935),.008,.001,6)
    S('krom',(10.05,4.85,.927),(10.05,4.85,1.12),.13,n=36); S('krom',(10.05,4.85,1.12),(10.05,4.85,1.13),.135,.12,36); S('svart',(10.65,4.85,.927),(10.65,4.85,.975),.11,.14,36); S('matur1',(10.65,4.85,.95),(10.65,4.85,.978),.12,.125,30); K('svart',10.635,10.665,4.45,4.72,.965,.98); S('kopar',(10.65,5.2,.927),(10.65,5.2,1.06),.1,n=36)
    for a in (11.78,12.04): K('krom',a,a+.2,4.72,5.1,.84,.95); K('matur1',a+.02,a+.18,4.74,5.08,.93,.945); K('svart',a+.08,a+.12,4.5,4.72,.97,.99)
    # háfur með slökkvikerfi
    h0,h1,h2=2.02,2.42,LH; x0,x1,y0,y1=9.6,12.4,4.25,D-.03; K('stal',x0,x1,y0,y0+.03,h0,h1); K('stal',x0,x0+.03,y0,y1,h0,h1); K('stal',x1-.03,x1,y0,y1,h0,h1); K('stal',x0,x1,y1-.03,y1,h0,h1); K('krom',x0-.01,x1+.01,y0-.01,y0+.04,h0-.02,h0+.03)
    FL('stal',[(x0,y0,h1),(x1,y0,h1),(x1,y1,h1),(x0,y1,h1),(10.45,4.85,2.95),(11.55,4.85,2.95),(11.55,y1,2.95),(10.45,y1,2.95)],[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]); K('galv',10.45,11.55,4.85,y1,2.95,LH); [K('galv',x0+.1+j*.45,x0+.5+j*.45,4.95,5.0,2.1,2.4) for j in range(6)]; K('ljosflotur',10.2,10.8,4.5,4.6,2.33,2.34); K('ljosflotur',11.3,11.9,4.5,4.6,2.33,2.34); LJOS(11,4.7,2.3,2.2,.3,40)
    ROR('krom',[(12.95,D-.08,2.75),(12.6,D-.08,2.75),(12.6,4.55,2.75),(12.6,4.55,2.24),(9.8,4.55,2.24)],.0135,.05)
    for x in (10.05,10.65,11.35,11.78,12.1): S('krom',(x,4.55,2.24),(x,4.6,1.99),.011); S('messing',(x,4.6,1.99),(x,4.61,1.93),.02,.032); R('raudt',[(.023,0),(.023,-.014)],(x,4.598,2.0),(0,0,1),16)
    K('stal',12.72,13.22,D-.26,D-.02,2.05,2.75); S('raudt',(12.86,D-.16,2.1),(12.86,D-.16,2.58),.085,n=36); S('raudt',(13.08,D-.16,2.1),(13.08,D-.16,2.58),.085,n=36); [S('messing',(x,D-.16,2.58),(x,D-.16,2.66),.025) for x in (12.86,13.08)]; K('stal',12.72,13.22,D-.33,D-.255,2.05,2.1); MYND('slokkvikerfi',(12.97,D-.268,2.70),.44,.094)
    K('raudt',13.55,13.71,D-.07,D-.02,1.2,1.38); K('hvitt',13.58,13.68,D-.075,D-.07,1.3,1.36); HR('krom',(13.63,D-.085,1.255),(0,-1,0),.022,.005); pinni(8,10.65,4.2,1.97)
    K('raudt',14.02,14.3,D-.09,D-.02,1.12,1.49); MYND('teppi',(14.16,D-.095,1.305),.27,.36); [K('hvitt',q-.012,q+.012,D-.1,D-.06,1.04,1.13) for q in (14.1,14.22)]
    # vinnueyja fremst
    K('stal',9.3,12.9,1.9,2.75,.86,.9); K('stal',9.4,12.8,2.0,2.65,.28,.31); [S('krom',(x,y,0),(x,y,.86),.022) for x in (9.4,11.1,12.8) for y in (2.0,2.65)]
    K('eik',9.9,10.6,2.05,2.5,.9,.93); [kula('matur1',(10.05+.13*j,2.2+.05*(j%2),.965),.04,16) for j in range(3)]; [kula('matur2',(10.42+.07*j,2.36,.965),.04,12) for j in range(2)]; [S('k_hvitt',(11.3+.38*j,2.3,.9),(11.3+.38*j,2.3,.915),.1,.14,36) for j in range(4)]; [kula('matur2',(11.3+.38*j,2.3,.925),.045,12) for j in range(4)]; [kula('matur1',(11.35+.38*j,2.26,.93),.025,12) for j in range(4)]
    [S('krom',(9.6+.45*j,2.3,.31),(9.6+.45*j,2.3,.31+.12+.05*(j%3)),.13,n=30) for j in range(7)]
    LJOS(11.1,2.2,LH-.08,2.4,.5,60,'#fff0dc'); haed('h1l',0); [K('hvitt',a,b,3.3,3.44,LH-.03,LH) or K('ljosflotur',a+.03,b-.03,3.32,3.42,LH-.036,LH-.028) for a,b in ((8.7,10.3),(12.6,14.2))]; haed('h1',0); LJOS(9.6,3.0,LH-.08,1.8,.6,85,'#fff0dc'); LJOS(13.3,3.0,LH-.08,1.8,.6,95,'#fff0dc'); skynjari(8.9,2.4,LH); neydarljos(13.9,1.7,LH); utljos(13.75,2.2,2.72,.5,hengt=.35); St.y=0.0

# ================================================================ 2. hæð: skrifstofur og fundarherbergi
def onnur():
    utveggur('h2',[(.5,4.7,.75,2.75)]); haed('h2',Z['h2']); listi(0,ST)
    for (x,sn) in ((1.25,0),(3.45,0)):
        bord(x-.85,x+.85,3.55,4.35); skjar(x-.33,4.1,1.13,'teikning',.58,.36,.12); skjar(x+.33,4.1,1.13,'gatt',.58,.36,-.12); stoll(x,3.05,math.pi); K('svart',x-.22,x+.22,3.72,3.86,.74,.755); K('k_hvitt',x+.42,x+.62,3.7,3.95,.74,.75); S('k_raudt',(x-.62,3.8,.74),(x-.62,3.8,.83),.038)
    bord(1.5,3.3,1.5,2.2); skjar(2.4,1.95,1.13,'teikning',.58,.36,0); stoll(2.4,1.1,math.pi+.25); HLUT('hillur',.45,1.6,0,math.pi/2,.95)
    litir=['k_hvitt','k_svart','k_raudt','k_gult','k_blatt','k_graent']
    for z in (.42,.85,1.28): [K(rnd.choice(litir),.3,.56,1.12+j*.075,1.18+j*.075,z,z+rnd.uniform(.24,.31)) for j in range(11)]
    planta(4.85,5.1,0,1.45); planta(4.95,1.1,0,1.2)
    # eldvarnarhurð í brunavegg milli skrifstofu og gangs (veggur snýr fram)
    K('skurdur',5.3,5.62,2.3,2.46,0,LH); K('skurdur',7.28,8.5,2.3,2.46,0,LH); K('skurdur',5.62,7.28,2.3,2.46,2.17,LH); K('skurdur',5.3,5.46,2.46,D,0,LH); hurd(5.69,6.45,2.3); hurd(6.45,7.21,2.3,skilti=None)
    MYND('hurdarplata',(7.56,2.29,1.9),.34,.121); handbodi(7.56,2.3,1.2); pinni(3,6.07,2.2,1.55); K('krom',7.77,8.23,2.27,2.298,1.19,1.81); MYND('ryming',(8.0,2.265,1.5),.43,.57); pinni(14,8.0,2.25,1.26); K('hvitt',6.3,6.6,2.27,2.3,2.4,2.5)
    skil('h2',8.5,'gifs',.14,2.3); haed('h2',Z['h2']); listi(5.3,5.6,2.3); listi(7.3,8.43,2.3)
    # fundarherbergi með þjónustugátt á skjá
    K('dokkeik',8.57,ST-.1,D-.03,D,0,LH); rimlar('eik',12.0,ST-.12,D-.03,.02,LH-.02,.1,.055,.05); K('led',8.7,11.7,5.37,5.385,1.0,1.015); K('led',8.7,11.7,5.37,5.385,2.655,2.67); K('motta',8.75,11.9,1.4,4.3,0,.016); bord(9.05,11.6,2.35,3.55,.75,'dokkeik'); K('svartmalmur',10.1,10.4,2.8,3.1,.75,.77)
    for j in range(3): stoll(9.5+.85*j,2.0,math.pi); stoll(9.5+.85*j,3.95,0)
    K('svart',8.75,11.55,5.3,5.36,1.05,2.62); MYND('gatt',(10.15,5.293,1.835),2.72,1.53,glod=1.25); pinni(13,10.42,5.25,1.6); K('dokkgra',9.2,11.1,5.36,D,1.5,2.0)
    for j in range(2): K('dokkgra',9.3+.9*j,9.62+.9*j,2.5,2.72,.75,.762); K('dokkgra',9.3+.9*j,9.62+.9*j,2.72,2.735,.76,.96)
    skynjari(12.3,2.6,LH)
    # glerveggur og dyr út í stigahús, útljós yfir
    y=1.95; K('gler',12.15,12.95,y,y+.012,.0,2.25); K('svartmalmur',12.1,12.15,y-.03,y+.05,0,2.9); K('svartmalmur',12.95,13.0,y-.03,y+.05,0,2.9); K('svartmalmur',14.05,14.1,y-.03,y+.05,0,2.9); K('svartmalmur',12.1,ST-.1,y-.03,y+.05,2.2,2.26); K('svartmalmur',12.1,ST-.1,y-.03,y+.05,2.86,2.92); K('gler',12.15,ST-.1,y,y+.012,2.26,2.86); K('gler',14.1,ST-.1,y,y+.012,0,2.2); K('skurdur',12.1,ST-.1,y,y+.05,2.92,LH)
    M=Matrix.Translation((13.0,y,0))@Matrix.Rotation(-.5,4,'Z'); [K('svartmalmur',*q,M) for q in ((0,.07,0,.05,0,2.2),(.98,1.05,0,.05,0,2.2),(0,1.05,0,.05,0,.1),(0,1.05,0,.05,2.12,2.2))]; K('gler',.07,.98,.02,.03,.1,2.12,M); K('krom',.9,.93,-.07,-.05,.8,1.5,M)
    utljos(13.52,y-.08,2.56,.74); pinni(4,13.52,y-.12,2.33); slokkvitaeki(14.3,D-.03); planta(12.45,5.1,0,1.4); planta(14.2,1.0,0,1.1)
    haed('h2l',Z['h2']); [K('hvitt',a,b,c,c+.14,LH-.03,LH) or K('ljosflotur',a+.03,b-.03,c+.02,c+.12,LH-.036,LH-.028) for a,b,c in ((.5,2.5,1.4),(.5,2.5,3.6),(2.9,4.9,1.4),(2.9,4.9,3.6),(12.4,14.2,3.6))]; haed('h2',Z['h2'])
    LJOS(1.5,2.5,LH-.08,2,2,105); LJOS(3.9,2.5,LH-.08,2,2,105); LJOS(6.8,1.3,LH-.08,2.4,.5,80); LJOS(10.2,2.2,LH-.08,2.6,1.6,105); LJOS(13.4,3.6,LH-.08,1.8,.6,60); LJOS(13.4,1.0,LH-.08,1.4,.5,42); skynjari(2.6,2.6,LH); neydarljos(6.45,1.2,LH); neydarljos(11.9,.8,LH)

# ================================================================ 3. hæð: gistirými og tæknirými
def thridja():
    utveggur('h3',[(.6,4.9,.7,2.75)]); haed('h3',Z['h3']); listi(0,5.6); skil('h3',5.7,'gifs',.2); skil('h3',9.0,'thetti',.26); haed('h3',Z['h3'])
    # gistirými
    K('dokkeik',.02,.06,.5,3.4,0,LH); K('motta',.9,4.4,.7,3.9,0,.016); K('dokkeik',.35,2.55,1.5,3.3,.12,.3); K('strigi',.38,2.5,1.53,3.27,.3,.52); K('koddi',1.0,2.54,1.48,3.32,.5,.6); K('blar_stoff',1.95,2.56,1.46,3.34,.52,.625); [K('koddi',.42,.9,a,a+.72,.55,.72) for a in (1.6,2.48)]; K('blar_stoff',.06,.2,1.2,3.6,.1,1.25)
    for y in (1.05,3.72): K('eik',.15,.62,y-.22,y+.22,.18,.5); S('messing',(.38,y,.5),(.38,y,.72),.012); S('strigi',(.38,y,.72),(.38,y,.95),.13,.09,36); kula('lampi',(.38,y,.8),.05,12); PUNKT(.42,y,1.0,9,r=.08)
    HLUT('stoll',4.3,4.3,0,-.6,1,'#a9683a'); K('eik',3.15,3.6,4.35,4.8,.42,.46); S('svartmalmur',(3.37,4.57,0),(3.37,4.57,.42),.02); planta(4.9,5.05,0,1.5); K('dokkeik',5.15,5.58,1.2,3.4,.35,.75); K('svart',5.5,5.58,1.5,3.1,1.1,2.0); MYND('utsyni',(5.495,2.3,1.55),1.55,.87,-math.pi/2,glod=1.1,uv=(.2,.05,.62,.68))
    for a in (.35,4.95): [K('strigi',a+j*.06-.15,a+j*.06-.105,D-.16-.03*(j%2),D-.1-.03*(j%2),.05,2.9) for j in range(6)]
    skynjari(3.0,.30,LH,k=1.7); pinni(11,3.0,.30,LH-.13); skynjari(3.0,3.2,LH,k=1.5); neydarljos(5.1,.7,LH); slokkvitaeki(5.25,D)
    K('hvittglans',2.9,3.1,D-.03,D,2.85,2.95)
    LJOS(2.6,2.6,LH-.1,2.4,1.6,70,'#ffd9ab'); haed('h3l',Z['h3']); [R('hvitt',[(.08,0),(.08,-.01)],(x,y,LH),(0,0,1),24) or R('ljosflotur',[(.06,-.008),(.06,-.014)],(x,y,LH),(0,0,1),24) for x in (1.2,2.6,4.0) for y in (1.0,3.8)]; haed('h3',Z['h3'])
    # tæknirými A: loftræsisamstæða
    K('ljosgra',6.15,8.5,3.3,5.0,.18,1.75); K('dokkgra',6.1,8.55,3.25,5.05,.08,.18)
    for j,(a,b) in enumerate(((6.2,6.95),(7.0,7.75),(7.8,8.45))): K('hvitt',a,b,3.27,3.3,.25,1.68); K('svart',b-.06,b-.03,3.24,3.27,.8,1.1); 
    S('svart',(6.58,3.268,1.0),(6.58,3.25,1.0),.2,n=36); [K('svart',7.85,8.4,3.255,3.27,.95+j*.07,.985+j*.07) for j in range(9)]; K('galv',6.5,7.1,3.9,4.5,1.75,2.25); K('galv',7.6,8.2,3.9,4.5,1.75,2.25)
    # lagnir gegnum brunavegginn x=9,0: stokkur, úðalögn, kapalstigi, kælilagnir, lítil rör; kragi báðum megin
    # raðað í þrep: fremst lægst, aftast hæst, svo hver þétting sjáist
    K('galv',6.3,11.0,3.05,3.95,2.58,3.02); [K('galv',x-.02,x+.02,3.02,3.98,2.55,3.05) for x in (7.2,8.3,9.9,10.9)]
    L=[(2.62,2.5,.075,'raudror'),(2.22,2.36,.05,'blattror'),(1.90,2.24,.05,'graentror'),(1.64,2.12,.03,'kopar'),(1.50,2.04,.03,'kopar')]
    for y,z,r,m in L: S(m,(5.85,y,z),(ST-.15 if m!='kopar' else 12.0,y,z),r)
    a,b,zs=5.85,10.35,1.86
    for y in (.78,1.25): K('galv',a,b-(.47 if y>1 else 0),y-.01,y+.01,zs,zs+.08)
    for x in (b-.47,b): K('galv',x-.01,x+.01,.78 if x==b else 1.25,5.3,zs,zs+.08)
    [K('galv',a+j*.3,a+j*.3+.03,.78,1.25,zs,zs+.02) for j in range(14)]; [K('galv',b-.47,b,1.4+j*.3,1.43+j*.3,zs,zs+.02) for j in range(13)]
    for j,m in enumerate(('svart','svart','k_hvitt','k_raudt','k_blatt','svart','k_gult','k_hvitt','svart')): ROR(m,[(a,.83+j*.046,zs+.04),(b-.05-j*.046,.83+j*.046,zs+.04),(b-.05-j*.046,5.35,zs+.04),(b-.05-j*.046,5.35,1.6)],.02,.12,10)
    for x,sn in ((8.87,-1),(9.13,1)):
        for y,z,r,m in L: R('k_raudt' if r>.06 else 'ull',[(r*1.0,0),(r*1.75+.02,0),(r*1.75+.02,sn*.012),(r*1.02,sn*.035)],(x,y,z),(1,0,0),36)
        K('ull',min(x,x+sn*.02),max(x,x+sn*.02),2.97,4.03,2.5,3.1); K('ull',min(x,x+sn*.02),max(x,x+sn*.02),.70,1.33,1.78,2.02)
    MYND('thettimerki',(9.137,1.015,1.62),.45,.15,math.pi/2); MYND('thettimerki',(9.137,2.1,2.02),.36,.12,math.pi/2); MYND('thettimerki',(9.137,3.5,2.38),.36,.12,math.pi/2); pinni(1,9.15,1.55,2.1)
    K('hvitt',9.13,9.15,.55,.75,1.1,1.5)
    # tæknirými B: úðakerfi, rafmagnstafla, hitakútur
    for x in (9.9,11.1,12.3,13.5): S('raudror',(x,.55,2.5),(x,5.1,2.5),.03); flans((x,2.62,2.5),(1,0,0),.075); [uthaus(x,y,2.5,.14) for y in (.7,2.35,4.3)]
    pinni(2,11.1,.7,2.28)
    for x in (10.3,12.9): S('galv',(x,2.62,2.55),(x,2.62,LH),.008); HR('galv',(x,2.62,2.5),(1,0,0),.082,.008)
    K('ljosgra',9.5,10.25,D-.35,D,.1,1.75); K('ljosgra',10.3,11.05,D-.35,D,.1,1.75); [K('dokkgra',a+.5,a+.56,D-.365,D-.35,1.0,1.2) for a in (9.5,10.3)]; K('gult',9.78,9.96,D-.357,D-.35,1.4,1.56); [kula(m,(10.5+j*.1,D-.355,1.55),.018,10) for j,m in enumerate(('graen_led','gul_led','graen_led'))]
    S('hvittglans',(12.2,4.7,.15),(12.2,4.7,2.0),.42,n=48); S('dokkgra',(12.2,4.7,0),(12.2,4.7,.15),.36); S('hvittglans',(12.2,4.7,2.0),(12.2,4.7,2.1),.42,.25,48); ROR('kopar',[(12.2,4.7,2.1),(12.2,4.7,2.45),(12.0,4.7,2.45),(12.0,1.64,2.12)],.03); maelir(12.2,4.27,1.5,.06); K('raudt',12.0,12.4,4.27,4.29,.5,.62)
    K('steypa',10.0,13.9,1.9,3.1,0,.1)
    for x in (10.6,11.9,13.2): K('dokkgra',x-.28,x+.28,2.1,2.9,.1,.16); S('blattror',(x,2.72,.52),(x,2.3,.52),.15,n=32); [HR('blattror',(x,2.36+j*.07,.52),(0,1,0),.152,.008) for j in range(6)]; S('dokkgra',(x,2.3,.52),(x,2.15,.52),.11); S('raudt',(x,2.15,.52),(x,2.05,.52),.17,n=36); S('raudror',(x,2.1,.52),(x,2.1,1.5),.05); flans((x,2.1,.85),(0,0,1),.05); hjol(x,1.98,1.2,(0,-1,0),.085); S('messing',(x,2.1,1.2),(x,1.98,1.2),.016); maelir(x+.14,2.05,1.35,.05); ROR('raudror',[(x,2.1,1.45),(x,2.1,1.65),(x,2.35,1.65)],.05)
    S('raudror',(10.3,2.35,1.65),(13.9,2.35,1.65),.065); ROR('raudror',[(13.9,2.35,1.65),(14.15,2.35,1.65),(14.15,2.62,1.65),(14.15,2.62,2.5)],.065)
    slokkvitaeki(13.3,D); skynjari(10.5,.9,LH); utljos(13.9,1.2,2.5,.5); neydarljos(7.4,.6,LH); neydarljos(11.6,.5,LH); LJOS(7.4,2.2,LH-.1,2,.5,80,'#fff2e2'); LJOS(10.6,2.0,LH-.1,2.2,.5,92,'#fff2e2'); LJOS(13.2,2.0,LH-.1,1.8,.5,80,'#fff2e2'); haed('h3l',Z['h3']); [K('hvitt',a,b,1.62,1.74,LH-.05,LH) or K('ljosflotur',a+.03,b-.03,1.64,1.72,LH-.056,LH-.048) for a,b in ((6.4,8.4),(9.6,11.4),(12.2,14.0))]; haed('h3',Z['h3'])

# ================================================================ þak
def thak():
    haed('thak',Z['thak']); g=(15.3,17.1,1.7,3.9)
    for a,b,c,d in ((-.3,g[0],.03,D+.3),(g[1],W+.3,.03,D+.3),(g[0],g[1],.03,g[2]),(g[0],g[1],g[3],D+.3)): K('ljossteypa',a,b,c,d,-.3,-.03); K('thak',a,b,c,d,-.03,0)
    K('klaedning',-.42,W+.42,-.06,.06,-.34,.34); K('klaedning',-.42,-.28,0,D+.4,-.34,.34); K('klaedning',W+.28,W+.42,0,D+.4,-.34,.34); K('klaedning',-.42,W+.42,D+.28,D+.42,-.34,.34); K('band',-.45,W+.45,-.09,.09,.34,.38); K('band',-.45,-.25,0,D+.45,.34,.38); K('band',W+.25,W+.45,0,D+.45,.34,.38); K('band',-.45,W+.45,D+.25,D+.45,.34,.38); K('appels',-.42,W+.42,-.064,-.058,-.30,-.27)
    # reyklúga yfir stigahúsi, opin
    a,b,c,d=g
    for q in ((a-.1,a+.02,c-.1,d+.1),(b-.02,b+.1,c-.1,d+.1),(a,b,c-.1,c+.02),(a,b,d-.02,d+.1)): K('hvitt',*q,-.05,.45)
    M=Matrix.Translation((a-.05,(c+d)/2,.47))@Matrix.Rotation(-math.radians(58),4,'Y'); K('al',0,b-a+.1,-(d-c)/2-.1,-(d-c)/2,-.03,.05,M); K('al',0,b-a+.1,(d-c)/2,(d-c)/2+.1,-.03,.05,M); K('al',0,.1,-(d-c)/2,(d-c)/2,-.03,.05,M); K('al',b-a,b-a+.1,-(d-c)/2,(d-c)/2,-.03,.05,M); K('rudagler',.1,b-a,-(d-c)/2,(d-c)/2,0,.02,M)
    for y in (c+.25,d-.25): e=M@Vector((1.1,y-(c+d)/2,-.03)); S('dokkgra',(b-.35,y,.1),Vector((b-.35,y,.1)).lerp(e,.55),.035); S('krom',Vector((b-.35,y,.1)).lerp(e,.5),e,.018)
    pinni(9,b-.15,c+.1,.5); PUNKT((a+b)/2,(c+d)/2,-.25,26,'#ffe2bf')
    # sólarsellur, loftræsing, handrið
    for i in range(4):
        for j in range(2): M=Matrix.Translation((10.35+i*1.18,1.2+j*2.05,.28))@Matrix.Rotation(math.radians(14),4,'X'); K('solurond',0,1.12,0,1.72,0,.035,M); K('sola',.02,1.1,.02,1.70,.03,.038,M); [K('solurond',.02+k*.18,.024+k*.18,.02,1.7,.037,.0395,M) for k in range(1,6)]; [K('solurond',.02,1.1,.02+k*.168,.023+k*.168,.037,.0395,M) for k in range(1,10)]; [S('galv',M@Vector((u,1.6,0)),Vector(((M@Vector((u,1.6,0))).x,(M@Vector((u,1.6,0))).y,0)),.015,n=8) for u in (.1,1.0)]
    for x in (6.3,8.25): K('ljosgra',x,x+1.7,2.2,3.9,.15,1.15); K('dokkgra',x-.04,x+1.74,2.16,3.94,.05,.15); [K('dokkgra',x+.1,x+1.6,2.185,2.2,.3+k*.1,.35+k*.1) for k in range(8)]; S('dokkgra',(x+.85,3.05,1.15),(x+.85,3.05,1.26),.62,n=40); [HR('krom',(x+.85,3.05,1.27),(0,0,1),.1+k*.1,.006) for k in range(6)]
    S('galv',(4.6,4.4,0),(4.6,4.4,.9),.2,n=30); S('galv',(4.6,4.4,.9),(4.6,4.4,1.05),.32,.1,30)
    MYND('logo.webp',(3.05,-.10,1.10),5.2,1.56,glod=1.25,gagn=True,hopur='uti'); [K('svartmalmur',.65,5.45,-.06,-.03,z,z+.03) for z in (.62,1.38)]; [K('svartmalmur',x-.02,x+.02,-.06,-.02,.38,1.4) for x in (.9,2.3,3.7,5.2)]; [S('svartmalmur',(x,-.04,1.3),(x,.7,.02),.014) for x in (.9,3.7,5.2)]

# ================================================================ umhverfi: sneið í jörð, gangstétt, tré
def umhverfi():
    haed('jord',0); B=7.4
    for a,b in ((-2.7,-.32),(W+.32,W+2.7)): K('mold',a,b,0,B,-4.4,-.16)
    K('mold',-2.7,W+2.7,D+.55,B,-4.4,-.16); K('mold',-2.7,W+2.7,.02,B,-4.4,-3.82); K('ljossteypa',-.5,W+.5,.0,D+.5,-3.88,-3.8); K('sokkull',-2.8,W+2.8,-.05,B+.1,-4.62,-4.38)
    for k in range(190):
        x=rnd.choice((rnd.uniform(-2.6,-.45),rnd.uniform(W+.45,W+2.6))); kula('grjot',(x,rnd.uniform(-.01,.05),rnd.uniform(-4.25,-.4)),rnd.choice((.03,.04,.05,.07,.1)),9)
    for k in range(70): kula('grjot',(W+2.7,rnd.uniform(.2,B-.2),rnd.uniform(-4.25,-.4)),rnd.choice((.04,.06,.1)),9)
    for a,b in ((-2.7,-1.5),(W+1.5,W+2.7)): K('gras',a,b,0,B,-.16,-.05)
    for a,b in ((-1.5,-.3),(W+.3,W+1.5)): K('hellur',a,b,0,B,-.16,-.03); [K('fuga',a,b,y-.006,y+.006,-.03,-.0285) for y in (1.1,2.2,3.3,4.4,5.5,6.6,7.7)]; K('fuga',(a+b)/2-.006,(a+b)/2+.006,0,B,-.03,-.0285)
    K('hellur',-1.5,W+1.5,D+.5,B,-.16,-.03)
    gras(-2.68,-1.52,0,B,-.05,5200); gras(W+1.52,W+2.68,0,B,-.05,7000)
    tre(-2.0,2.2,5.4,1.15,6500,-.05); tre(W+2.05,4.4,6.0,1.25,7000,-.05); tre(W+2.05,1.0,3.3,.75,3600,-.05); tre(-2.05,5.7,4.2,1.0,4000,-.05)
    for x,y in ((-1.0,1.0),(-1.0,4.2),(W+1.05,2.4),(W+1.05,6.0)): S('svartmalmur',(x,y,-.05),(x,y,.78),.05); S('bryggja',(x,y,.70),(x,y,.76),.051); S('svartmalmur',(x,y,.78),(x,y,.82),.06); PUNKT(x,y,.9,14,'#ffc98a',.06,'uti')
    # stigleiðslutenging slökkviliðs á útvegg
    K('raudt',W+.35,W+.43,.28,.78,.55,.95); [S('krom',(W+.43,y,.72),(W+.56,y,.70),.055) for y in (.42,.64)]
    # lagnir í jörð
    S('blattror',(-2.72,1.75,-2.9),(-.2,1.75,-2.9),.09); S('raudror',(-2.72,1.2,-2.9),(-.2,1.2,-2.9),.07)

def byggja():
    grind(); kjallari(); fyrsta(); onnur(); thridja(); thak(); umhverfi(); klara(); print('HNIT',MERKI_P)
