"""3D-safn: sækir módel, áferðir og himin með frjálsu leyfi (CC0 / CC-BY) og skráir höfund og leyfi í safn.json.
   python -I -X utf8 saekja.py            sækir það sem vantar úr val.json
Poly Haven: allt CC0. Objaverse (Allen AI, Hugging Face): Sketchfab-módel; leyfið er lesið úr Sketchfab við hverja sókn og aðeins CC0/CC-BY tekið."""
import concurrent.futures as cf, gzip, hashlib, json, os, re, sys, urllib.request
ROT = os.path.dirname(os.path.abspath(__file__)); UA = {'User-Agent': 'verkstaedi-mynd/1.0'}
def j(u): return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40))
def saekja(u, p):
    if os.path.exists(p) and os.path.getsize(p): return
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=180) as r, open(p + '.hluti', 'wb') as f:
        while (b := r.read(1 << 20)): f.write(b)
    os.replace(p + '.hluti', p)
def ph(nafn, tegund, gaedi):
    inf, f = j('https://api.polyhaven.com/info/' + nafn), j('https://api.polyhaven.com/files/' + nafn); d = f'{ROT}/polyhaven/{nafn}'
    if tegund == 'hdri': saekja(f['hdri'][gaedi]['hdr']['url'], f'{d}/{nafn}.hdr'); skra = f'{nafn}.hdr'
    else:
        g = f['gltf'].get(gaedi) or f['gltf']['1k']; g = g['gltf']; skra = os.path.basename(g['url'])
        saekja(g['url'], f'{d}/{skra}')
        for k, v in g['include'].items(): saekja(v['url'], f'{d}/{k}')
    return dict(id='ph/' + nafn, skra=f'polyhaven/{nafn}/{skra}', leyfi='CC0', hofundur=', '.join(inf['authors']), slod='https://polyhaven.com/a/' + nafn, mal=inf.get('dimensions'))
def ox(uid, nafn, P):
    m = j('https://api.sketchfab.com/v3/models/' + uid); l = (m.get('license') or {}).get('slug')
    if l not in ('by', 'cc0'): raise ValueError(f'leyfi {l}')
    saekja('https://huggingface.co/datasets/allenai/objaverse/resolve/main/' + P[uid], f'{ROT}/objaverse/{nafn}.glb')
    return dict(id='ox/' + nafn, skra=f'objaverse/{nafn}.glb', leyfi='CC-BY 4.0' if l == 'by' else 'CC0', hofundur=m['user']['displayName'], heiti=m['name'], slod=m['viewerUrl'])
def horrd(asset, nafn):
    # opið API Horrd (horrd.com/developers), 100 skrár á dag; sótt eitt og eitt, aldrei aftur ef skráin er til
    a = 'universal-' + asset + '-cc0'; d = j('https://horrd.com/v1/assets/' + a)
    if 'CC0' not in json.dumps(d.get('license')): raise ValueError('leyfi ' + str(d.get('license')))
    g = d['files']['GLB']; p = f'{ROT}/horrd/{nafn}.glb'; saekja(g['url'], p)
    if hashlib.sha256(open(p, 'rb').read()).hexdigest() != g['sha256']: os.remove(p); raise ValueError('fingrafar stemmir ekki')
    m = re.search(r'metres ([\d.]+) x ([\d.]+) x ([\d.]+?)\.? ', d['description'])
    return dict(id='ho/' + nafn, skra=f'horrd/{nafn}.glb', leyfi='CC0', hofundur='Horrd', heiti=d.get('title'), slod='https://horrd.com/asset/' + a, mal=[float(x) for x in m.groups()] if m else None)
if __name__ == '__main__':
    V = json.load(open(ROT + '/val.json', encoding='utf8')); sk = ROT + '/safn.json'
    S = {r['id']: r for r in json.load(open(sk, encoding='utf8'))} if os.path.exists(sk) else {}
    P = json.load(gzip.open(ROT + '/_vinna/oxl.json.gz')) if V.get('objaverse') else {}
    verk = [(ph, (n, 'gltf', V.get('gaedi', '1k')), 'ph/' + n) for n in V['model'] + V['aferd']] + [(ph, (n, 'hdri', '2k'), 'ph/' + n) for n in V['hdri']] + [(ox, (u, n, P), 'ox/' + n) for n, u in V['objaverse'].items()] + [(horrd, (a, n), 'ho/' + n) for n, a in V['horrd'].items()]
    verk = [v for v in verk if not (v[2] in S and os.path.exists(f"{ROT}/{S[v[2]]['skra']}"))]
    with cf.ThreadPoolExecutor(6) as ex:
        for v, f in [(v, ex.submit(v[0], *v[1])) for v in verk]:
            try: S[v[2]] = f.result()
            except Exception as e: print('VANTAR', v[2], str(e)[:120])
    json.dump(sorted(S.values(), key=lambda r: r['id']), open(sk, 'w', encoding='utf8'), ensure_ascii=False, indent=1); print(len(S), 'hlutir í safninu')
