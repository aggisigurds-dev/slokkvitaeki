# -*- coding: utf-8 -*-
"""Einkasíða með húsinu einu, til að sýna breytingar á því í síma áður en þær birtast á vefnum.
python syning.py <vefur-mappa> <út-mappa>   Tekur kaflann beint úr index.html, svo sýningin er sami kóði og vefurinn."""
import sys,os,re,shutil
V,U=sys.argv[1].rstrip('/\\'),sys.argv[2].rstrip('/\\')
L=open(V+'/index.html',encoding='utf-8').read().replace('\r\n','\n')
def bil(a,b,fra=0):
    i=L.index(a,fra); return L[i:L.index(b,i)+len(b)]
stillblokk=bil('<style>','</style>'); takn=bil('<svg width="0"','</svg>\n'); kafli=bil('<section id="hus"','</section>')
snid=bil('<template id="hus-raun">','</template>'); i=L.index(snid)+len(snid); skrift=bil('<script>','</script>',i)
assert 'get("hus")!=="gamla"' in skrift                             # raunmyndahúsið er sjálfgefið; breytist það þarf að laga þessa skriftu
VEF='https://brunaholf.netlify.app/vefur/'
def hlekkir(s):                                                     # kortahlekkirnir opna vefinn sjálfan, enginn póstur héðan
    s=re.sub(r'href="mailto:[^"]*"(\s+data-fyrirspurn="[^"]*")?',f'href="{VEF}#thjonusta" target="_blank" rel="noopener"',s)
    return re.sub(r'href="#(brunathettingar|gatt-yfirlit|thjonusta)"',rf'href="{VEF}#\1" target="_blank" rel="noopener"',s)
kafli,snid=hlekkir(kafli),hlekkir(snid); assert 'mailto:' not in kafli+snid
utg=re.search(r'hus/val\.js\?v=(\w+)',L)[1]
still=[s for s in re.findall(r'<link rel="stylesheet" href="([^"]+)">',L) if 'verslun.css' in s or 'sida.css' in s or 'v3-skrar/hus/' in s]
assert any('raun.css' in s for s in still)
html=f'''<!DOCTYPE html>
<html lang="is">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Húsið í þrívídd, breytingar</title>
<meta name="claude:search" content="Gagnvirkt hús í þrívídd sem sýnir brunavarnir í húsi með kjallara og þremur hæðum. Húsinu er snúið með því að draga, valin er hæð eða númer á búnaði, nærmynd opnuð og rafmagnið tekið af svo neyðarlýsingin sjáist. Dökkblár bakgrunnur, ljósmyndaleg sneiðmynd.">
{stillblokk}
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Questrial&display=swap">
{chr(10).join(f'<link rel="stylesheet" href="{s}">' for s in still)}
<script type="module" src="v3-skrar/hus/val.js?v={utg}"></script>
<style>body{{background:#f4f9fd}}#hus{{padding-top:28px}}.drog{{max-width:1440px;margin:0 auto;padding:16px 20px 0;color:#3d566b;font:500 15px/1.5 Inter,sans-serif}}.drog b{{color:#0d304e}}</style>
</head>
<body>
{takn}
<p class="drog"><b>Breytingar á húsinu, ekki komnar á vefinn.</b></p>
<main>
{kafli}
{snid}
{skrift}
</main>
</body>
</html>
'''
skrar={s.split('?')[0] for s in still}|{'v3-skrar/hus/val.js','v3-skrar/hus/raun.js','v3-skrar/hus/raun.css','v3-skrar/hus/hus.js','v3-skrar/hus/draw.js','v3-skrar/hus/model.js','v3-skrar/hus/light.webp'}
skrar|={m.split('?')[0] for m in re.findall(r'src="(img/[^"]+)"',kafli+snid)}
for r,_,f in os.walk(V+'/v3-skrar/hus/raun'):
    skrar|={os.path.relpath(os.path.join(r,x),V).replace('\\','/') for x in f if x.endswith(('.webp','.js')) and not r.endswith('900')}
for s in sorted(skrar):
    os.makedirs(os.path.dirname(f'{U}/{s}'),exist_ok=True); shutil.copy2(f'{V}/{s}',f'{U}/{s}')
# Sýningin notar aðeins stærra myndasettið, svo skrárnar verði helmingi færri.
r=U+'/v3-skrar/hus/raun.js'; k=open(r,encoding='utf-8').read(); assert k.count('?1400:900')==1; open(r,'w',encoding='utf-8',newline='\n').write(k.replace('?1400:900','?1400:1400'))
assert html.count('raun/900/')==1; html=html.replace('raun/900/','raun/1400/')
open(U+'/index.html','w',encoding='utf-8',newline='\n').write(html)
print(len(skrar)+1,'skrár,',round(sum(os.path.getsize(f'{U}/{s}') for s in skrar)/1e6,1),'MB')
