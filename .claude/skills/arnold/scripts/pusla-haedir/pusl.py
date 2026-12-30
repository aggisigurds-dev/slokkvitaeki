# -*- coding: utf-8 -*-
"""Púslar mörgum teikningarblöðum í eina mynd á hæð og finnur brunakerfistáknin á þeim.
Verkferlið: ../../verkferli/pusla-haedir-og-brunakerfi.md     Keyrsla:  python pusl.py <mappa hússins> <skref> [blaðnúmer eða hæðaraðir …]
Skref:  stilla · yfirlit · finna · spjold · smella · pusla · flisar        (Engu er hlaðið upp hér; það gerir skrar.cjs.)
Mappan er UTAN repós og geymir hus.json, blod/NN.jpg, grunnur/<röð hæðar>.jpg og frum/NN.pdf; allt sem hér verður til fer í ut/."""
import cv2, numpy as np, json, os, sys, glob, functools
from concurrent.futures import ProcessPoolExecutor
cv2.setNumThreads(1)
HER = os.path.dirname(os.path.abspath(__file__))
if len(sys.argv) < 3: sys.exit(__doc__)
sys.stdout.reconfigure(encoding='utf-8')
os.chdir(sys.argv[1]); os.makedirs('ut', exist_ok=True)
C = json.load(open('hus.json', encoding='utf-8')); BL = {b['n']: b for b in C['blod']}; HH = [h['nafn'] for h in C['haedir']]
K = C.get('staekkun', 1.4); RAMMI = C.get('rammi', [.045, .03, .835, .965]); VINNA = min(4, os.cpu_count() or 2)
LITIR = {'ors': (38, 38, 220), 'hb': (216, 78, 29), 'bj': (237, 58, 124), 'rl': (178, 145, 8), 'seg': (12, 65, 194), 'io': (7, 98, 161), 'stod': (20, 20, 20)}
les = lambda f, d=None: json.load(open(f, encoding='utf-8')) if os.path.exists(f) else d
def skrifa(f, o): json.dump(o, open(f, 'w', encoding='utf-8'), ensure_ascii=False)
def grunnur(h):                                    # `hluti` [x0,y0,x1,y1]: tvær hæðir á sama aðaluppdrætti, aðeins þessi hluti blaðsins er hæðin
    g = cv2.imread(f'grunnur/{HH.index(h)}.jpg', 0); r = C['haedir'][HH.index(h)].get('hluti')
    if r: v = np.full_like(g, 255); v[r[1]:r[3], r[0]:r[2]] = g[r[1]:r[3], r[0]:r[2]]; g = v
    return g
smatt = lambda im, f, i=cv2.INTER_AREA: cv2.resize(im, None, fx=f, fy=f, interpolation=i)

def bakgr(im): return cv2.resize(cv2.medianBlur(smatt(im, .1), 31), (im.shape[1], im.shape[0])).astype(np.float32)
def ramma(s, n):                                   # sami hvítþvottur á púslið, annars leggst titilreitur eins blaðs yfir hitt
    s = s.copy(); h, w = s.shape; r = BL[n].get('rammi', RAMMI)
    s[:, :int(w * r[0])] = 255; s[:int(h * r[1])] = 255; s[:, int(w * r[2]):] = 255; s[int(h * r[3]):] = 255
    for a in BL[n].get('hreinsa', []): s[int(h * a[1]):int(h * a[3]), int(w * a[0]):int(w * a[2])] = 255
    return s
def blad(n):                                       # rammi, titilreitur og `hreinsa` (t.d. lykilmynd) hvítþvegin
    s = cv2.imread(f'blod/{n:02d}.jpg', 0); h, w = s.shape; r = BL[n].get('rammi', RAMMI)
    s[:, :int(w * r[0])] = 255; s[:int(h * r[1])] = 255; s[:, int(w * r[2]):] = 255; s[int(h * r[3]):] = 255
    for a in BL[n].get('hreinsa', []): s[int(h * a[1]):int(h * a[3]), int(w * a[0]):int(w * a[2])] = 255
    return s
def blek(im, k): return cv2.GaussianBlur(np.clip(bakgr(im) - im - 18, 0, 120) / 120, (0, 0), k)

# ── 1. stilla: hvar á grunnblaðinu liggur hvert blað? Gróf leit í öllum snúningum, svo fínstilling með bútum ──────────
def stilla1(n):
    b = BL[n]; s = blad(n); g = grunnur(b['haed']); D = blek(s, 2.5); G = blek(g, 1.5); G[:, int(G.shape[1] * C.get('grunnur_til', .70)):] = 0
    ys, xs = np.where(smatt(D, .1) > .05); x0, x1 = np.percentile(xs, [.5, 99.5]) * 10; y0, y1 = np.percentile(ys, [.5, 99.5]) * 10
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; k = np.array([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])
    def leit(f, prof):                               # f = vinnukvarði grunnsins; prof = [(horn, kvarði)]. Skilar [(fylgni, M, horn, kvarði)], best fyrst
        pad = int(1500 * f); Gp = cv2.copyMakeBorder(smatt(G, f), pad, pad, pad, pad, cv2.BORDER_CONSTANT); I = cv2.integral(Gp); r = min(1, 1.2 * f); Ds = smatt(D, r); ut = []
        for h, sk in prof:
            a = np.deg2rad(h); c, q = np.cos(a) * sk * f, np.sin(a) * sk * f
            X = (k[:, 0] - cx) * c - (k[:, 1] - cy) * q; Y = (k[:, 0] - cx) * q + (k[:, 1] - cy) * c; W, H = int(np.ptp(X)) + 4, int(np.ptp(Y)) + 4
            if W >= Gp.shape[1] or H >= Gp.shape[0]: continue
            M = np.array([[c, -q, -cx * c + cy * q - X.min() + 2], [q, c, -cx * q - cy * c - Y.min() + 2]]); A = M.copy(); A[:, :2] /= r; T = cv2.warpAffine(Ds, A, (W, H), flags=cv2.INTER_LINEAR)
            m = cv2.matchTemplate(Gp, T, cv2.TM_CCOEFF_NORMED); S = I[H:, W:] - I[:-H, W:] - I[H:, :-W] + I[:-H, :-W]; m[S < .45 * T.sum()] = -1   # auð svæði gefa falska fylgni 1,00
            _, v, _, p = cv2.minMaxLoc(m); M[0, 2] += p[0] - pad; M[1, 2] += p[1] - pad; ut.append((v, M / f, h, sk))
        return sorted(ut, key=lambda t: -t[0])
    kv = b.get('kvardar', C.get('kvardar', [.49, .5, .51])); gr = leit(1 / 14, [(bs + d, sk) for bs in C.get('snuningar', (0, 90, 180, 270)) for d in np.arange(-6, 6.1, 1) for sk in kv])
    ut = leit(1 / 6, sorted({(h + d, s2) for _, _, h, s2 in gr[:6] for d in (-.5, 0, .5)}))      # gróf forleit velur, fínni leit sker úr
    if not ut: return n, None, f'{n:2d} {b["haed"]}: blaðið er stærra en grunnurinn, lækkaðu „kvardar“'
    ut.sort(key=lambda t: -t[0]); v0, M = ut[0][:2]; mid = [cx, cy, 1]; naest = next((u[0] for u in ut if np.hypot(*(u[1] @ mid - M @ mid)) > 120), 0); GG = blek(g, 1.0)
    def fint(M):                                     # bútar af blaðinu leita hver að sínum stað nálægt M; RANSAC sker úr
        M = M.copy(); lok = None
        for st, lei, thr in ((420, 60, 14), (300, 30, 7), (260, 16, 5)):
            P, Q = [], []; r2 = int(st * abs(np.hypot(M[0, 0], M[1, 0])) / 2)
            for yy in np.arange(y0 + st / 2, y1, st * .7):
                for xx in np.arange(x0 + st / 2, x1, st * .7):
                    p = M @ [xx, yy, 1]; A = M.copy(); A[0, 2] -= p[0] - r2; A[1, 2] -= p[1] - r2; t = cv2.warpAffine(D, A, (2 * r2, 2 * r2), flags=cv2.INTER_AREA)
                    if t.std() < .04: continue
                    X0, Y0 = int(round(p[0])) - r2 - lei, int(round(p[1])) - r2 - lei; L = 2 * (r2 + lei)
                    if X0 < 0 or Y0 < 0 or X0 + L > g.shape[1] or Y0 + L > g.shape[0]: continue
                    _, v, _, pp = cv2.minMaxLoc(cv2.matchTemplate(GG[Y0:Y0 + L, X0:X0 + L], t, cv2.TM_CCOEFF_NORMED))
                    if v > .42: P.append([xx, yy]); Q.append([X0 + pp[0] + r2, Y0 + pp[1] + r2])
            if len(P) < 6: break
            M3, inl = cv2.estimateAffinePartial2D(np.float32(P), np.float32(Q), method=cv2.RANSAC, ransacReprojThreshold=thr, maxIters=5000)
            if M3 is None: break
            i = inl.ravel() > 0; e = np.hypot(*((np.c_[np.array(P)[i], np.ones(i.sum())] @ M3.T - np.array(Q)[i]).T)); M = M3; lok = (int(i.sum()), len(P), round(float(np.sqrt((e ** 2).mean())), 2))
        return M, lok
    if b.get('eins_og'):                              # sama útsnið á annarri hæð situr þegar rétt: byrja þar
        M1 = np.array(les('ut/stilling.json')[str(b['eins_og'])]['M']); ut.insert(0, (1, M1, float(np.degrees(np.arctan2(M1[1, 0], M1[0, 0]))), 0))
    best, profad = (M, None), []
    for _, M0, h, sk in ut:                          # fyrsta sæti grófu leitarinnar er ekki alltaf rétt: fleiri upphafsstöður prófaðar uns ein situr vel
        if any(np.hypot(*(M0 @ mid - z @ mid)) < 25 and abs(h - q) < 1.4 for z, q in profad): continue
        profad.append((M0, h)); t = fint(M0)
        if t[1] and (not best[1] or t[1][0] > best[1][0]): best = t
        if len(profad) == 6 or (best[1] and best[1][0] >= 40): break
    M, lok = best
    V = cv2.warpAffine(s, M, (g.shape[1], g.shape[0]), borderValue=255, flags=cv2.INTER_AREA); q = 1500 / max(g.shape)
    cv2.imwrite(f'ut/stillt-{n:02d}.jpg', cv2.resize(np.dstack([g, np.minimum(g, V), V]), None, fx=q, fy=q, interpolation=cv2.INTER_AREA))
    gott = lok and lok[0] >= 25 and lok[2] < 5      # 12 bútar af 52 gáfu blað sem stóð 26 px vitlaust: undir 25 er ALLTAF skoðað í ut/stillt-NN.jpg
    return n, dict(M=M.tolist(), kassi=[x0, y0, x1, y1]), f'{"✓" if gott else "⚠"} {n:2d} {b["haed"]:9s} {b["hus"][:26]:26s} fylgni {v0:.2f} (næst {naest:.2f}) snúið {np.degrees(np.arctan2(M[1, 0], M[0, 0])):7.2f}° kvarði {np.hypot(M[0, 0], M[1, 0]):.4f} bútar/skekkja {lok}'

# ── 2. yfirlit: hæðin í hnitaneti grunnsins, til að velja hvaða svæði kemur af hvaða blaði (`svaedi` í hus.json) ──────
def yfirlit1(h):
    J = les('ut/stilling.json'); g = grunnur(h); k = 1600 / max(g.shape); o = None
    for n, b in BL.items():
        if b['haed'] == h and str(n) in J:
            v = cv2.warpAffine(cv2.GaussianBlur(blad(n), (0, 0), 1.5), np.array(J[str(n)]['M']) * k, (int(g.shape[1] * k), int(g.shape[0] * k)), borderValue=255); o = v if o is None else np.minimum(o, v)
    if o is None: return
    o = cv2.cvtColor(np.clip((o.astype(float) - 110) * 2, 0, 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)
    for a in range(0, max(g.shape), 200):
        l = (0, 140, 255) if a % 1000 == 0 else (200, 220, 255); z = int(a * k); cv2.line(o, (z, 0), (z, o.shape[0]), l, 1); cv2.line(o, (0, z), (o.shape[1], z), l, 1)
        cv2.putText(o, str(a), (z + 2, 12), 0, .38, (0, 0, 255), 1); cv2.putText(o, str(a), (2, z + 12), 0, .38, (0, 0, 255), 1)
    cv2.imwrite(f'ut/yfirlit-{HH.index(h)}.jpg', o)

# ── 3. finna: táknin með sniðmátum, á upprunalega blaðinu (ekki því varpaða) ─────────────────────────────────────────
@functools.lru_cache(maxsize=3)
def blek2(n):
    s = blad(n); return cv2.GaussianBlur(np.clip((bakgr(s) - s - 25) / 110, 0, 1), (0, 0), 1.0).astype(np.float32)
def snidmat():     # [teg, mynd, snúningar]. Eigin sniðmát hússins (`snidmat` í hus.json) bætast við þau stöðluðu
    T = [(os.path.basename(f).split('-')[0].split('.')[0], cv2.imread(f, 0).astype(np.float32) / 255) for f in sorted(glob.glob(HER + '/snidmat/*.png'))]
    if C.get('stodlud_snidmat') is False: T = []
    for s in C.get('snidmat', []): d = blek2(s['blad']); T.append((s['teg'], d[s['y'] - s['ry']:s['y'] + s['ry'] + 1, s['x'] - s['rx']:s['x'] + s['rx'] + 1].copy()))
    return [(t, m, (0, 1) if t in ('ors', 'hb', 'rl') else (0, 1, 2, 3)) for t, m in T]
def finna1(n):
    th = C.get('leitarthrep', .62); d = blek2(n); J = les('ut/stilling.json')[str(n)]; x0, y0, x1, y1 = [int(v) for v in J['kassi']]; x0, y0 = max(x0 - 60, 0) // 2 * 2, max(y0 - 60, 0) // 2 * 2
    dh = smatt(d[y0:y1 + 200, x0:x1 + 60], .5); ut = {}
    for g, t, rr in snidmat():
        c = ut.setdefault(g, [])
        for k in rr:
            tt = np.rot90(t, k).copy(); ry, rx = tt.shape[0] // 2, tt.shape[1] // 2; m = cv2.matchTemplate(dh, smatt(tt, .5), cv2.TM_CCOEFF_NORMED); v = cv2.dilate(m, np.ones((9, 9), np.uint8))
            for q, p in zip(*np.where((m >= v) & (m >= th - .1))):
                px, py = x0 + 2 * p - 4, y0 + 2 * q - 4
                if px < 0 or py < 0: continue
                w = d[py:py + tt.shape[0] + 9, px:px + tt.shape[1] + 9]
                if w.shape[0] < tt.shape[0] or w.shape[1] < tt.shape[1]: continue
                _, vv, _, pp = cv2.minMaxLoc(cv2.matchTemplate(w, tt, cv2.TM_CCOEFF_NORMED))
                if vv >= th: c.append([int(px + pp[0] + rx), int(py + pp[1] + ry), round(float(vv), 3)])
    for g in ut:
        u = []
        for q in sorted(ut[g], key=lambda q: -q[2]):
            if all(max(abs(q[0] - z[0]), abs(q[1] - z[1])) > 20 for z in u): u.append(q)
        ut[g] = u
    return n, ut

# ── 4. spjold: hver fundur á smámynd með númeri (sama númer og í tokn.json) — mannsaugað velur í hus.json ─────────────
def spjold():
    T = les('ut/tokn.json'); im = {n: cv2.copyMakeBorder(cv2.imread(f'blod/{n:02d}.jpg', 0), 80, 80, 80, 80, cv2.BORDER_CONSTANT, value=255) for n in BL}; vel = valin(T)
    for g, L in T.items():
        for s in range(0, len(L), 240):
            o = []
            for k in range(s, min(s + 240, len(L))):
                n, x, y, v = L[k]; p = cv2.cvtColor(cv2.resize(im[n][y + 30:y + 130, x + 30:x + 130], (88, 88), interpolation=cv2.INTER_AREA), cv2.COLOR_GRAY2BGR)
                cv2.putText(p, f'{k} {v:.2f}', (2, 85), 0, .36, (0, 0, 255), 1); p[:3] = p[:, :3] = (60, 160, 40) if k in vel[g] else (190, 190, 190); o.append(p)
            while len(o) % 20: o.append(np.full((88, 88, 3), 255, np.uint8))
            cv2.imwrite(f'ut/spjald-{g}-{s // 240}.png', np.vstack([np.hstack(o[k:k + 20]) for k in range(0, len(o), 20)]))
        print(g, len(L), 'fundir,', len(vel[g]), 'valdir (grænn kantur)')
def valin(T):
    V = C.get('velja', {}); ut = {}
    for g, L in T.items(): r = V.get(g, {}); ut[g] = {k for k, q in enumerate(L) if (q[3] >= r.get('lagmark', .72) or k in r.get('taka', [])) and k not in r.get('hafna', [])}
    return ut

# ── 5. smella: tákn sem leitin missti. `vantar` = [[teg, hæð, x, y]] í pixlum púsluðu myndarinnar; smellur í næsta tákn ─
def ramminn(h): R = list(h['svaedi'].values()) + h.get('fylla', []); return min(r[0] for r in R), min(r[1] for r in R), max(r[2] for r in R), max(r[3] for r in R)
def smella():
    J = les('ut/stilling.json'); S = snidmat(); ut = []; o = []
    for i, (t, hn, X, Y) in enumerate(C.get('vantar', [])):
        h = C['haedir'][HH.index(hn)]; x0, y0, _, _ = ramminn(h); bx, by = X / K + x0, Y / K + y0
        def inni(n):                                 # svæði blaða mega skarast: smellurinn á heima á blaði sem nær yfir hann
            r = BL[n].get('rammi', RAMMI); M = np.array(J[str(n)]['M']); q = np.linalg.solve(M[:, :2], np.array([bx, by]) - M[:, 2]); H, W = blek2(n).shape; return min(q[0] / W - r[0], r[2] - q[0] / W, q[1] / H - r[1], r[3] - q[1] / H)
        n = max((int(k) for k, r in h['svaedi'].items() if r[0] <= bx < r[2] and r[1] <= by < r[3]), key=inni, default=None)
        if n is None: print('utan svæða:', i, t, hn, X, Y); continue
        M = np.array(J[str(n)]['M']); x, y = [int(v) for v in np.linalg.solve(M[:, :2], np.array([bx, by]) - M[:, 2])]; d = blek2(n); b = (0, x, y); L = 48
        for g, a, _ in S:
            if g != t: continue
            for k in range(4):
                q = np.rot90(a, k).copy(); ry, rx = q.shape[0] // 2, q.shape[1] // 2; w = d[max(0, y - ry - L):y + ry + L + 1, max(0, x - rx - L):x + rx + L + 1]
                if w.shape[0] <= q.shape[0] or w.shape[1] <= q.shape[1]: continue
                m = cv2.matchTemplate(w, q, cv2.TM_CCOEFF_NORMED); I = cv2.integral(w); bl = I[q.shape[0]:, q.shape[1]:] - I[:-q.shape[0], q.shape[1]:] - I[q.shape[0]:, :-q.shape[1]] + I[:-q.shape[0], :-q.shape[1]]; m[bl < .5 * q.sum()] = -1   # auður pappír gefur falska fylgni 1,00
                _, v, _, p = cv2.minMaxLoc(m)
                if v > b[0]: b = (v, max(0, x - rx - L) + rx + p[0], max(0, y - ry - L) + ry + p[1])
        if b[0] < .45: b = (b[0], x, y)              # ekkert líkt tákn við smellinn: hann stendur þá sjálfur
        ut.append([t, n, int(b[1]), int(b[2])]); g = cv2.copyMakeBorder(cv2.imread(f'blod/{n:02d}.jpg', 0), 80, 80, 80, 80, cv2.BORDER_CONSTANT, value=255)
        c = cv2.cvtColor(cv2.resize(g[int(b[2]) + 5:int(b[2]) + 155, int(b[1]) + 5:int(b[1]) + 155], (150, 150)), cv2.COLOR_GRAY2BGR); cv2.circle(c, (75, 75), 30, (0, 0, 255), 1); cv2.putText(c, f'{i} {t} {b[0]:.2f}', (2, 146), 0, .42, (200, 0, 0), 1); o.append(c)
    skrifa('ut/smellir.json', ut)
    while len(o) % 10: o.append(np.full((150, 150, 3), 255, np.uint8))
    if o: cv2.imwrite('ut/spjald-smellir.png', np.vstack([np.hstack(o[k:k + 10]) for k in range(0, len(o), 10)]))
    print(len(ut), 'smellir')

# ── 6. pusla: ein mynd á hæð + hnit táknanna. 7. flisar: sama mynd úr frumriti (300 dpi) í bútum ─────────────────────
def punktar():
    T = les('ut/tokn.json', {}); V = valin(T); P = []
    def ny(t, n, x, y, *utan):                       # `auka` [teg, blað, x, y, 1]: fimmta gildið = teldu táknið með þótt það standi utan svæðis blaðsins
        if not any(p[0] == t and p[1] == n and abs(p[2] - x) < 26 and abs(p[3] - y) < 26 for p in P): P.append([t, n, x, y, bool(utan)])
    for g in T:
        for k in sorted(V[g]): ny(g, *T[g][k][:3])
    for p in les('ut/smellir.json', []) + C.get('auka', []): ny(*p[:5])
    return P
def hvitt(h):                                      # `hvitta`: grár skannaður aðaluppdráttur með hvítum pappír, svo hann stingi ekki í stúf við brunakerfisblaðið
    g = grunnur(h['nafn']); return np.clip(255 - (bakgr(g) - g - 14) * 1.5, 0, 255).astype(np.uint8) if h.get('hvitta') else g
def setja(h, lesa, m, hreinsa):
    x0, y0, x1, y1 = ramminn(h); J = les('ut/stilling.json'); w0, h0 = int((x1 - x0) * K), int((y1 - y0) * K); f = m / K; W, H = int(round(w0 * f)), int(round(h0 * f)); o = np.full((H, W), 255, np.uint8)
    for n, r in h['svaedi'].items():
        s, st = lesa(int(n)); s = ramma(s, int(n)); M = np.array(J[n]['M']); A = np.c_[M[:, :2] * m / st, M[:, 2] * m - np.array([x0, y0]) * m]; a = [int((r[0] - x0) * m), int((r[1] - y0) * m), min(W, int((r[2] - x0) * m)), min(H, int((r[3] - y0) * m))]
        A[0, 2] -= a[0]; A[1, 2] -= a[1]; v = cv2.warpAffine(hreinsa(s), A, (a[2] - a[0], a[3] - a[1]), flags=cv2.INTER_CUBIC if f > 1 else cv2.INTER_LINEAR, borderValue=255); q = o[a[1]:a[3], a[0]:a[2]]; np.minimum(q, v, out=q)
    if h.get('undirlag'):                            # þar sem ekkert brunakerfisblað nær yfir (innan `thekja`, annars kassi teikningarinnar) sést aðaluppdrátturinn
        tk = np.zeros((H, W), np.uint8)
        for n in h['svaedi']:
            lo = cv2.imread(f'blod/{int(n):02d}.jpg', 0).shape; e = BL[int(n)].get('thekja'); e = [e[0] * lo[1], e[1] * lo[0], e[2] * lo[1], e[3] * lo[0]] if e else J[n]['kassi']; M = np.array(J[n]['M'])
            q = np.array([[e[0], e[1]], [e[2], e[1]], [e[2], e[3]], [e[0], e[3]]]) @ M[:, :2].T + M[:, 2]; cv2.fillPoly(tk, [np.int32((q - [x0, y0]) * m)], 1)
        for r in h.get('yfir', []): tk[max(0, int((r[1] - y0) * m)):int((r[3] - y0) * m), max(0, int((r[0] - x0) * m)):int((r[2] - x0) * m)] = 0      # hluti sem blaðið sýnir aðeins sem útlínur
        gg = cv2.resize(hvitt(h)[y0:y1, x0:x1], (W, H), interpolation=cv2.INTER_CUBIC if m > 1 else cv2.INTER_AREA); o = np.where(tk > 0, o, gg)
    for r in h.get('fylla', []):                     # hluti hússins sem ekkert brunakerfisblað nær yfir: aðaluppdrátturinn sjálfur, svo tækin þar sjáist
        q = o[int((r[1] - y0) * m):min(H, int((r[3] - y0) * m)), int((r[0] - x0) * m):min(W, int((r[2] - x0) * m))]; q[:] = cv2.resize(hvitt(h)[r[1]:r[3], r[0]:r[2]], (q.shape[1], q.shape[0]), interpolation=cv2.INTER_CUBIC)
    return o, w0, h0
def pusla1(h):
    i = HH.index(h['nafn'])
    if not h.get('svaedi'): return h['nafn'], adeins_grunnur(h, i)
    x0, y0, _, _ = ramminn(h); J = les('ut/stilling.json'); pts = []
    o, W, H = setja(h, lambda n: (cv2.imread(f'blod/{n:02d}.jpg', 0), 1), K, lambda s: cv2.GaussianBlur(np.clip(255 - (bakgr(s) - s - 22) * 2.0, 0, 255).astype(np.uint8), (0, 0), .55))
    for t, n, x, y, utan in punktar():
        r = h['svaedi'].get(str(n)); p = r and np.array(J[str(n)]['M']) @ [x, y, 1]
        if r and (utan or r[0] <= p[0] < r[2] and r[1] <= p[1] < r[3]): pts.append([t, int(round((p[0] - x0) * K)), int(round((p[1] - y0) * K)), n])
    u = []                                           # sama tákn á tveimur blöðum í skörun telst einu sinni
    for p in pts:
        if not any(q[0] == p[0] and q[3] != p[3] and np.hypot(q[1] - p[1], q[2] - p[2]) < 45 for q in u): u.append(p)
    cv2.imwrite(f'ut/haed-{i}.webp', o, [cv2.IMWRITE_WEBP_QUALITY, 62]); c = cv2.cvtColor(o, cv2.COLOR_GRAY2BGR)
    for t, x, y, _ in u: cv2.circle(c, (x, y), 20, LITIR.get(t, (0, 0, 0)), 7)
    cv2.imwrite(f'ut/skoda-{i}.jpg', smatt(c, .44), [1, 85]); return h['nafn'], dict(i=i, w=W, h=H, bord=[x0, y0, K], pts=u)
def adeins_grunnur(h, i):                            # hæð án brunakerfisblaðs: aðaluppdrátturinn sjálfur (`skurdur` = [x0,y0,x1,y1]), engin tákn
    x0, y0, x1, y1 = h['skurdur']; o = grunnur(h['nafn'])[y0:y1, x0:x1]; cv2.imwrite(f'ut/haed-{i}.webp', o, [cv2.IMWRITE_WEBP_QUALITY, 72]); return dict(i=i, w=o.shape[1], h=o.shape[0], bord=[x0, y0, 1], pts=[])
def frumrit(n):
    import pymupdf; p = pymupdf.open(f'frum/{n:02d}.pdf')[0]; x = max(p.get_images(), key=lambda q: q[2] * q[3]); k = max(x[2], x[3]) / max(p.rect.width, p.rect.height); q = p.get_pixmap(matrix=pymupdf.Matrix(k, k), colorspace=pymupdf.csGRAY); a = np.frombuffer(q.samples, np.uint8).reshape(q.height, q.stride)[:, :q.width].copy(); h = q.height
    if a is None: raise SystemExit(f'blað {n}: myndin í PDF er ekki JPEG, slepptu því í „flisar“')
    a = a[:h]; lo = cv2.imread(f'blod/{n:02d}.jpg', 0); L = smatt(lo, .1).astype(np.float32); best = (-9, None)   # sum skönn segjast 65.000 raðir há: klippt í rétta hæð
    for k in range(4):                               # frumritið liggur oft á hlið: snúningurinn sem líkist JPEG-inu ræður
        r = np.rot90(a, k)
        if abs(r.shape[1] / r.shape[0] - lo.shape[1] / lo.shape[0]) > .05: continue
        v = float(np.corrcoef(cv2.resize(r, (L.shape[1], L.shape[0]), interpolation=cv2.INTER_AREA).ravel(), L.ravel())[0, 1])
        if v > best[0]: best = (v, k)
    if best[0] < .5: raise SystemExit(f'blað {n}: frumritið líkist ekki JPEG-inu ({best[0]:.2f})')
    r = np.ascontiguousarray(np.rot90(a, best[1])); return r, r.shape[1] / lo.shape[1]
def flisar1(h):
    F = C.get('skerpa', 2.4); i = HH.index(h['nafn']); til = []
    if not h.get('svaedi'): return h['nafn'], None
    def hr(s): b = cv2.resize(cv2.medianBlur(smatt(s, .06), 31), (s.shape[1], s.shape[0])); return 255 - cv2.convertScaleAbs(cv2.subtract(cv2.subtract(b, s), 16), alpha=1.7)
    o, w0, h0 = setja(h, frumrit, K * F, hr); cv2.imwrite(f'ut/haed-{i}.webp', cv2.resize(o, (w0, h0), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 72]); os.makedirs('ut/fl', exist_ok=True)
    for y in range(0, o.shape[0], 1024):
        for x in range(0, o.shape[1], 1024):
            q = o[y:y + 1024, x:x + 1024]
            if (q < 200).sum() >= 40: cv2.imwrite(f'ut/fl/{i}-{y // 1024}-{x // 1024}.webp', q, [cv2.IMWRITE_WEBP_QUALITY, 74]); til.append(f'{y // 1024}-{x // 1024}')
    return h['nafn'], dict(slod=f'fl/{i}-', m=F, st=1024, til=til)

def samhlida(f, L, n=VINNA):
    with ProcessPoolExecutor(n) as e: return list(e.map(f, L))
if __name__ == '__main__':
    skref = sys.argv[2]; HV = [h for i, h in enumerate(C['haedir']) if len(sys.argv) < 4 or str(i) in sys.argv[3:]]      # pusla og flisar taka röð hæðar (0, 1 …), hin skrefin blaðnúmer
    vel = [n for n in BL if len(sys.argv) < 4 or str(n) in sys.argv[3:]]
    if skref == 'stilla':
        J = les('ut/stilling.json', {})
        for n, d, t in samhlida(stilla1, vel):
            print(t)
            if d: J[str(n)] = d
        skrifa('ut/stilling.json', J)
    elif skref == 'yfirlit': samhlida(yfirlit1, HH); print('ut/yfirlit-*.jpg')
    elif skref == 'finna':
        T = {g: [q for q in L if q[0] not in vel] for g, L in les('ut/tokn.json', {}).items()}     # stök blöð endurtekin: hin halda sínu
        for n, u in samhlida(finna1, vel):
            for g in u: T.setdefault(g, []).extend([n] + q for q in u[g])
        for g in T: T[g].sort(key=lambda q: (q[3], q[0], q[1], q[2]))
        skrifa('ut/tokn.json', T); spjold()
    elif skref == 'spjold': spjold()
    elif skref == 'smella': smella()
    elif skref == 'pusla':
        U = les('ut/haedir.json', {}); U.update(samhlida(pusla1, HV)); skrifa('ut/haedir.json', U)
        for h, d in U.items(): t = [p[0] for p in d['pts']]; print(h, d['w'], 'x', d['h'], {g: t.count(g) for g in dict.fromkeys(t)})
    elif skref == 'flisar':
        U = les('ut/haedir.json')
        for h, f in samhlida(flisar1, HV, 2): U[h]['flis'] = f; print(h, len(f['til']) if f else 'án búta')
        skrifa('ut/haedir.json', U)
    else: sys.exit(__doc__)
