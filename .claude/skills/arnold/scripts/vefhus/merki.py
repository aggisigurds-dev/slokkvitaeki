# -*- coding: utf-8 -*-
"""Skilti, skjáir og útsýni fyrir vefhúsið. Allt teiknað hér, engin gögn viðskiptavina."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os, math, random
H=os.path.dirname(os.path.abspath(__file__)); U=H+'/merki/'
f=lambda s,w='SemiBold': ImageFont.truetype(f'C:/Windows/Fonts/Inter-{w}.ttf',s)
def nytt(b,h,l): i=Image.new('RGB',(b,h),l); return i,ImageDraw.Draw(i)
def madur(d,x,y,s,l):                                   # hlaupandi maður
    c=lambda a,b:(x+a*s,y+b*s)
    d.ellipse([*c(.10,-.98),*c(.36,-.72)],fill=l)
    def lim(p,w):
        q=[c(*a) for a in p]; d.line(q,fill=l,width=max(2,int(w*s)),joint='curve')
        for a in q: r=w*s/2; d.ellipse([a[0]-r,a[1]-r,a[0]+r,a[1]+r],fill=l)
    lim([(.12,-.58),(-.02,-.18)],.24); lim([(.14,-.6),(.40,-.44),(.56,-.56)],.10); lim([(.08,-.6),(-.22,-.56),(-.34,-.32)],.10)
    lim([(0,-.14),(.26,.08),(.20,.46)],.13); lim([(-.04,-.12),(-.18,.22),(-.56,.26)],.13)
def or_(d,x,y,s,l,hvert=1):
    d.rectangle([min(x,x+hvert*s*.9),y-.11*s,max(x,x+hvert*s*.9),y+.11*s],fill=l); t=x+hvert*s*1.25
    d.polygon([(x+hvert*s*.72,y-.42*s),(t,y),(x+hvert*s*.72,y+.42*s),(x+hvert*s*.48,y+.42*s),(x+hvert*s*.88,y),(x+hvert*s*.48,y-.42*s)],fill=l)
# útljós
i,d=nytt(900,450,'#0a9a52'); d.rectangle([92,60,330,390],fill='white'); madur(d,232,262,165,'#0a9a52'); or_(d,470,225,230,'white'); i.save(U+'utljos.png')
# slökkvitæki F001, slöngukefli F002, handboði, hurð, flóttaleið
def skilti(n,l,g):
    i,d=nytt(512,512,l); d.rectangle([14,14,497,497],outline='white',width=9); g(d); i.save(U+n+'.png')
def tk(d):
    d.rounded_rectangle([250,190,352,430],28,fill='white'); d.rectangle([284,150,318,196],fill='white'); d.polygon([(262,150),(380,118),(386,138),(300,164)],fill='white'); d.line([(286,164),(214,190),(206,320)],fill='white',width=18,joint='curve'); d.polygon([(192,316),(220,316),(232,378),(180,378)],fill='white')
    for k,(a,b) in enumerate([(88,410),(118,330),(140,250)]): d.polygon([(a-34,b+22),(a,b-62),(a+34,b+22)],fill='white') if k==0 else None
def kf(d):
    d.ellipse([110,90,400,380],outline='white',width=34); d.ellipse([205,185,305,285],fill='white'); d.line([(385,240),(385,420),(300,420)],fill='white',width=26); d.polygon([(300,392),(300,448),(236,436),(236,404)],fill='white')
def hb(d): d.ellipse([190,170,322,302],fill='white'); d.rectangle([110,90,402,382],outline='white',width=22); d.polygon([(256,330),(214,440),(298,440)],fill='white')
skilti('f001','#c4161c',tk); skilti('f002','#c4161c',kf); skilti('f005','#c4161c',hb)
i,d=nytt(512,512,'#0b4f9e'); d.ellipse([10,10,502,502],outline='white',width=10); t='Eldvarnarhurð'; d.text((256,205),t,font=f(62),fill='white',anchor='mm'); d.text((256,290),'Haldist lokuð',font=f(56),fill='white',anchor='mm'); i.save(U+'hurd_lokud.png')
i,d=nytt(420,150,'#f2f2ee'); d.rectangle([5,5,414,144],outline='#8c8f92',width=3); d.text((24,20),'EI₂ 60-CS',font=f(50),fill='#1d2733'); d.text((24,86),'Eldvarnarhurð · skoðuð 2026',font=f(24,'Medium'),fill='#3c4854'); i.save(U+'hurdarplata.png')
i,d=nytt(640,240,'#c4161c'); d.rectangle([9,9,630,230],outline='white',width=7); d.text((320,82),'STIGLEIÐSLA',font=f(74),fill='white',anchor='mm'); d.text((320,168),'2. hæð · slökkvilið',font=f(44),fill='white',anchor='mm'); i.save(U+'stigleidsla.png')
i,d=nytt(700,150,'#c4161c'); d.text((350,75),'SLÖKKVIKERFI',font=f(80),fill='white',anchor='mm'); i.save(U+'slokkvikerfi.png')
i,d=nytt(420,560,'#c4161c'); d.text((210,110),'ELDVARNAR-',font=f(54),fill='white',anchor='mm'); d.text((210,172),'TEPPI',font=f(70),fill='white',anchor='mm'); d.rounded_rectangle([110,250,310,470],10,fill='white'); [d.line([(122,280+k*36),(298,270+k*36)],fill='#c4161c',width=5) for k in range(5)]; i.save(U+'teppi.png')
i,d=nytt(900,300,'#f6f1dd'); d.rectangle([8,8,892,292],outline='#b3161d',width=8); d.text((40,34),'BRUNAÞÉTTING',font=f(64),fill='#b3161d'); d.text((40,122),'Nr. 1042 · EI 60',font=f(56),fill='#1d2733'); d.text((40,202),'Brunahólf ehf.',font=f(48,'Medium'),fill='#3c4854')
random.seed(7)
for a in range(13):
    for b in range(13):
        if random.random()<.5 or (a<4 and b<4) or (a>8 and b<4) or (a<4 and b>8): d.rectangle([650+a*17,40+b*17,666+a*17,56+b*17],fill='#111')
for a,b in((0,0),(9,0),(0,9)): d.rectangle([650+a*17+17,40+b*17+17,650+a*17+50,40+b*17+50],fill='#f6f1dd'); d.rectangle([650+a*17+25,40+b*17+25,650+a*17+42,40+b*17+42],fill='#111')
i.save(U+'thettimerki.png')
# stjórnstöð brunaviðvörunar
i,d=nytt(1000,760,'#d9dde0'); d.rounded_rectangle([14,14,986,746],26,outline='#aab1b7',width=5); d.rounded_rectangle([60,60,640,360],14,fill='#0c2c22'); d.rounded_rectangle([76,76,624,344],8,fill='#9fe7c0')
d.text((100,92),'Brunaviðvörunarkerfi',font=f(40),fill='#06301f'); d.text((100,160),'Eðlilegt ástand',font=f(54),fill='#06301f'); d.text((100,240),'Lykkja 1–4  ·  128 einingar',font=f(32,'Medium'),fill='#06301f'); d.text((100,288),'02.01.2027   09:41',font=f(32,'Medium'),fill='#06301f')
for k,(l,t) in enumerate([('#26d366','Í lagi'),('#5b1414','Brunaboð'),('#5a4a10','Bilun'),('#5a4a10','Aftengt')]): y=92+k*68; d.ellipse([690,y,722,y+32],fill=l); d.text((746,y+16),t,font=f(34,'Medium'),fill='#26323c',anchor='lm')
for a in range(4):
    for b in range(3): d.rounded_rectangle([70+b*120,410+a*78,170+b*120,470+a*78],10,fill='#f6f7f8',outline='#98a1a8',width=3); d.text((120+b*120,440+a*78),'123456789*0#'[a*3+b],font=f(34),fill='#26323c',anchor='mm')
for k,(l,t) in enumerate([('#c4161c','Endurstilla'),('#e8a317','Þagga bjöllu'),('#1d4e79','Prófun')]): d.rounded_rectangle([480,410+k*104,920,492+k*104],12,fill=l); d.text((700,451+k*104),t,font=f(40),fill='white',anchor='mm')
i.save(U+'stjornstod.png')
# þjónustugátt á skjá
i,d=nytt(1600,900,'#eef4f9'); d.rectangle([0,0,1600,104],fill='#0d304e'); lg=Image.open(U+'logo.webp').convert('RGBA').resize((267,80)); i.paste(lg,(40,12),lg); d.text((1560,52),'Þjónustugátt',font=f(40),fill='white',anchor='rm')
d.text((56,140),'Eignin þín',font=f(54),fill='#0d304e'); d.text((56,212),'Skoðanir og úrbætur 2026',font=f(32,'Medium'),fill='#50697d')
R=[('Slökkvitæki','24 af 24 skoðuð',1),('Brunaviðvörunarkerfi','Skoðað í október',1),('Vatnsúðakerfi','Skoðað í september',1),('Neyðarlýsing','2 ljós þarf að laga',.9),('Brunaþéttingar','148 göt skráð',1),('Slökkvikerfi í eldhúsi','Næsta skoðun í mars',.0)]
for k,(a,b,v) in enumerate(R):
    x,y=56+(k%3)*502,290+(k//3)*276; d.rounded_rectangle([x,y,x+470,y+244],22,fill='white',outline='#d3e1ec',width=3); l='#1f9d55' if v==1 else '#f15a24' if v else '#2563eb'; d.ellipse([x+28,y+30,x+84,y+86],fill=l)
    if v==1: d.line([(x+42,y+59),(x+53,y+71),(x+71,y+46)],fill='white',width=8,joint='curve')
    else: d.rectangle([x+53,y+42,x+59,y+64],fill='white'); d.ellipse([x+52,y+69,x+60,y+77],fill='white')
    d.text((x+28,y+112),a,font=f(36),fill='#0d304e'); d.text((x+28,y+164),b,font=f(28,'Medium'),fill='#50697d'); d.rounded_rectangle([x+28,y+212,x+442,y+222],5,fill='#e1ebf4'); d.rounded_rectangle([x+28,y+212,x+28+int(414*max(.35,v)),y+222],5,fill=l)
i.save(U+'gatt.png')
# tölvuskjár á skrifstofu: teikning með táknum
i,d=nytt(960,600,'#f7fafc'); d.rectangle([0,0,960,46],fill='#0d304e')
for q in ([80,110,880,540],[80,110,360,330],[360,110,620,330],[620,110,880,330],[80,400,420,540],[560,400,880,540]): d.rectangle(q,outline='#38546a',width=6)
for x,y,l in((140,160,'#c4161c'),(420,160,'#c4161c'),(820,290,'#c4161c'),(470,365,'#1f9d55'),(700,365,'#1f9d55'),(220,470,'#f15a24'),(720,470,'#2563eb'),(300,250,'#2563eb')): d.ellipse([x-17,y-17,x+17,y+17],fill=l)
i.save(U+'teikning.png')
# rýmingaráætlun
i,d=nytt(600,800,'white'); d.rectangle([0,0,600,110],fill='#0a9a52'); d.text((300,55),'Rýmingaráætlun',font=f(52),fill='white',anchor='mm')
for q in ([50,150,550,620],[50,150,230,340],[230,150,400,340],[400,150,550,340],[50,430,260,620],[400,430,550,620]): d.rectangle(q,outline='#26323c',width=7)
for a,b in((90,385),(200,385),(310,385)): or_(d,a,b,62,'#0a9a52')
d.ellipse([120,235,150,265],fill='#2563eb'); [d.rectangle([60+k*180,660,110+k*180,710],fill=l) for k,l in enumerate(('#c4161c','#0a9a52','#2563eb'))]; [d.rectangle([60,735+k*22,500-k*90,745+k*22],fill='#b7c3cd') for k in range(2)]; i.save(U+'ryming.png')
# bók / mynd á vegg
g=Image.open(U+'reykjavik-kvold.webp').convert('RGB'); g.save(U+'utsyni.png'); print(g.size)
# miði á slökkvitæki
i,d=nytt(700,900,'#f4f4f0'); d.rectangle([0,0,700,150],fill='#0d304e'); i.paste(lg.resize((400,120)),(150,15),lg.resize((400,120))); d.text((350,220),'DUFTSLÖKKVITÆKI 6 kg',font=f(48),fill='#c4161c',anchor='mm')
for k,t in enumerate(('1. Dragðu pinnann úr','2. Beindu stútnum að rótum eldsins','3. Kreistu handfangið')): d.text((50,300+k*80),t,font=f(34,'Medium'),fill='#1d2733')
for k,(t,l) in enumerate((('A','#2e7d32'),('B','#c4161c'),('C','#1d4e79'))): d.rounded_rectangle([60+k*200,580,230+k*200,750],14,fill=l); d.text((145+k*200,665),t,font=f(110),fill='white',anchor='mm')
d.text((350,830),'Næsta skoðun 2027',font=f(40),fill='#1d2733',anchor='mm'); i.save(U+'taekjamidi.png')
# yfirlitsblað
import glob; L=sorted(glob.glob(U+'*.png')); W=Image.new('RGB',(1500,900),(60,70,80))
for k,n in enumerate(L): m=Image.open(n).convert('RGB'); m.thumbnail((290,215)); W.paste(m,((k%5)*300+5,(k//5)*225+5))
W.save(H+'/ut/merki_yfirlit.jpg'); print(len(L))
