# -*- coding: utf-8 -*-
"""Breytir römmunum í WebP í tveimur stærðum og skrifar merkin.  python utflutningur.py <vefur/v3-skrar/hus/raun>"""
import sys,os,json,glob,re
from PIL import Image
V=os.path.dirname(os.path.abspath(__file__)); U=sys.argv[1]; L=V+'/ut/loka/'; summa={}
for f in sorted(glob.glob(L+'*.png')):
    n=os.path.basename(f)[:-4]; m=re.fullmatch(r'(allt|h\d|naer)_(\d\d)(_m)?',n)
    if not m: continue
    for b in (1400,900):
        ut=f'{U}/{b}/{m[1]}-{m[2]}{"-m" if m[3] else ""}.webp'; os.makedirs(os.path.dirname(ut),exist_ok=True)
        if not os.path.exists(ut) or os.path.getmtime(ut)<os.path.getmtime(f):
            i=Image.open(f).convert('RGBA'); bb=min(b,i.width)
            if m[1]=='naer': i=Image.alpha_composite(Image.new('RGBA',i.size,(6,20,35,255) if m[3] else (15,45,72,255)),i).convert('RGB')      # himinn fær bakgrunn síðunnar
            if bb!=i.width: i=i.resize((bb,round(i.height*bb/i.width)),Image.LANCZOS)
            i.save(ut,'WEBP',quality=76 if b==1400 else 72,method=6,alpha_quality=85)
        k=(b,m[1]+(m[3] or '')); a=summa.setdefault(k,[0,0]); a[0]+=1; a[1]+=os.path.getsize(ut)
N=json.load(open(V+'/ut/nal.json')); HL=dict(allt=1.25,h0=1.72,h1=1.72,h2=1.72,h3=1.72); UP=dict(allt=16,h0=5,h1=5,h2=5,h3=5)
with open(U+'/merki.js','w',encoding='utf-8',newline='\n') as f:
    f.write('// Búið til af 3d-safn/verk/brunaholf-vefhus/utflutningur.py: [x, y, sést] á hverjum ramma, hlutfall af mynd. Ekki breyta í höndum.\nexport const SJON={\n')
    for s in N: f.write(f' {s}:{{upphaf:{UP[s]},hlutfall:{HL[s]},rammar:[\n'+',\n'.join('  {'+','.join(f'{n}:[{p[0]:g},{p[1]:g},{p[2]}]' for n,p in sorted(r['p'].items(),key=lambda x:int(x[0])))+'}' for r in N[s])+']},\n')
    f.write('};\n')
    f.write('// Merki sem hanga neðan í punktinum af því búnaðurinn er uppi við loft.\nexport const UNDIR=[2,4,8,10,11];\n')
for k,(n,b) in sorted(summa.items()): print(k,n,'skrár, meðal',round(b/n/1024),'KB, alls',round(b/1024),'KB')
