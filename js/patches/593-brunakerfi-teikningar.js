/* === 593 — BRUNAKERFI: HÆÐIRNAR MEÐ SKYNJURUNUM, SÉR HAMUR ÁN 3D — 27.12.2026 ========================================
 *
 * Agnar 27.12.2026 (maður á staðnum að yfirfara brunakerfið á Plaza): „hefði helst þurft sér ham fyrir hann, annars er hitt allt
 * fyrir. Það þyrfti ekki 3D þar“. Aðaluppdrættirnir á teikningaborðinu sýna EKKI reykskynjara; smáspennublöðin gera það.
 *
 * Þetta er léttur myndaskoðari og kemur hvergi nálægt teikningavélinni (383/445): engin veggjagreining, engin smíð, ekkert skrifað.
 * GÖGN (lesin beint úr Supabase): fatan turbopaint, brunakerfi-teikn/<fid>/listi.json = { dags, heimild, athugid:[], blod:[{haed,hus,blad,ar,mynd}] }
 * og myndirnar við hliðina (webp, um 0,3 MB hver). Vanti listann á staðinn sést enginn takki.
 * TAKKINN: efst á brunakerfisspjaldi fyrirtækisins (274, Agnar 28.12.2026: „ég sé hvergi hvar er hægt að haka við“) · efst í teikningarglugganum · í skoðunarskýrslu brunakerfisins (273) · í spjaldi bílstjórans (219).
 * Allar hæðir staðarins eru sóttar í bakgrunni við opnun, svo hann virki áfram þótt samband detti út í kjallara.
 * PÚSL (27.12.2026, Agnar: „púsla saman öllum myndabútum fyrir hverja hæð og hafa skynjara og annað í mismunandi litum“): haedir:[{haed,mynd,w,h,blod,takn:{ors:[x,y,…],…}}]
 * = ein mynd á hæð og táknin sem hnit; litirnir eru teiknaðir ofan á (canvas), svo hægt sé að slökkva á hverri tegund. Stöku blöðin eru áfram í röð 2.
 * SKERPAN (27.12.2026, Agnar: „notast við teikningar í sem hæstu gæðum“): flis = { slod, m, st, til:['röð-dálkur',…] } á hæðinni: frumskannið (300 dpi) í
 * bútum, m sinnum stærra en myndin. Aðeins bútarnir sem sjást eru sóttir, og ekki fyrr en þysjað er inn; hnit táknanna eru óbreytt.
 * HÖKIN (27.12.2026, Agnar: „geta ýtt á punkt og komi þá grænt check merki og teljari hvað mikið í heild, checkað og eftir“): taflan
 * brunakerfi_teikn_hak, ein röð á punkt og lotu; lykill = hæð|tegund|x,y. HNITIN Í listi.json MEGA ÞVÍ EKKI HREYFAST eftir að byrjað er að haka.
 * Afhakað = skodad false (engu eytt). Skoðunarskýrslan er ekki snert HÉR; 595 færir fjöldann í opin drög (Agnar 27.12: „láttu hökin færast sjálfkrafa inn í skýrsluna“). Smellur án sambands bíður í vafranum
 * (bk593_osent, aðeins ósend skrif) og fer á þjóninn um leið og næst samband.
 * SLÖKKVITÆKIN (28.12.2026, Agnar: „langar að geta notað þessar teikningar bara líka fyrir slökkvitækin“): merkin á slökkvitækjateikningu staðarins
 * (teikning_bord, lesin við opnun, aldrei skrifuð) teiknast hér líka. haedir[].bord = [x0,y0,m] og grunnur = nafn blaðsins: x' = (x−x0)·m, aðeins ef sama
 * blað er enn undir hæðinni. stada 'bid' = tillaga af teikningu (hvítt tákn), staðfest tæki = rautt. Ekkert hak á þeim: skoðun tækja er í tækjaskránni.
 * Hæð án brunakerfisblaðs má vera með (takn:{}) og sýnir þá aðeins tækin. Ný hús: skill Arnolds, verkferli/pusla-haedir-og-brunakerfi.md
 * Public: window.BrunakerfiTeikn = { opna, takki, listi }
 * ================================================================================================================ */
(() => {
  if (window.BrunakerfiTeikn) return;
  const slod = (fid, f) => (window.SUPABASE_URL || 'https://osfdzskyvisifcwyjkuk.supabase.co') + '/storage/v1/object/public/turbopaint/brunakerfi-teikn/' + (+fid) + '/' + f;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const listar = {}, sott = {};

  function listi(fid) {
    fid = +fid; if (!fid) return Promise.resolve(null);
    if (!sott[fid]) sott[fid] = fetch(slod(fid, 'listi.json'))
      .then(r => (r.ok ? r.json() : null))
      .then(j => { listar[fid] = j && Array.isArray(j.blod) && j.blod.length ? j : null; if (listar[fid]) document.querySelectorAll('[data-bk593="' + fid + '"]').forEach(b => { b.hidden = false; }); return listar[fid]; })
      .catch(() => { delete sott[fid]; return null; });       // sambandsleysi er ekki „ekkert til“ — reynt aftur næst
    return sott[fid];
  }
  // HTML fyrir takka í öðrum pöppum: falinn þar til vitað er að blöð séu til á staðnum.
  function takki(fid, klasi) {
    fid = +fid; if (!fid) return ''; listi(fid);
    return '<button type="button" class="' + esc(klasi || '') + '" data-bk593="' + fid + '"' + (listar[fid] ? '' : ' hidden') + '>✅ Haka við skynjara á teikningu</button>';
  }

  /* ── skoðarinn ─────────────────────────────────────────────────────────────────────────────────────────────── */
  let ov = null, V = null;
  // röðin er teikniröð og röð í skýringunum: litur + eigið form, svo tegundirnar þekkist líka án lita
  const TEG = [['ors', 'Reykskynjari', '#dc2626', 'o'], ['hb', 'Handboði', '#1d4ed8', 'k'], ['bj', 'Bjalla', '#7c3aed', 'u'], ['rl', 'Reykloka', '#0891b2', 't'], ['seg', 'Hurðarsegull', '#c2410c', 'h'], ['io', 'Reyktjald', '#a16207', 'k'], ['stod', 'Stjórnstöð', '#111827', 's']];
  const slokkt = { ut: true };                                                                       // útgangsskiltin falin þar til beðið er um þau

  /* ── slökkvitækin af slökkvitækjateikningunni ─────────────────────────────────────────────────────────────── */
  const TAEKI = [['slt', 'Slökkvitæki', '#b91c1c'], ['slg', 'Brunaslanga', '#b91c1c'], ['ut', 'Útgangur', '#166534']], taeki = {};       // taeki[fid] = { hæð: [[teg, x, y, texti, tillaga]] }
  const MYND = { slt: ['M5.9 6.4h5.2v6.9a1.2 1.2 0 0 1-1.2 1.2H7.1a1.2 1.2 0 0 1-1.2-1.2z', 'M8.5 6.2V3.4M6.2 2.3h4.9M7.9 3.7C5.2 3.6 3.7 5 3.6 8'], slg: ['M8 6.3a1.7 1.7 0 1 0 0 3.4a1.7 1.7 0 1 0 0-3.4z', 'M13.4 8A5.4 5.4 0 1 0 8 13.4h6'], ut: ['M9 3.5L14 8l-5 4.5z', 'M2.5 8h8'] };
  function varpa(haedir, bord, skra) {
    const ut = {}; (haedir || []).forEach(h => {
      const b = (bord || []).find(x => x.nafn === h.haed); if (!b || !h.bord || !h.grunnur || String(b.image_url || '').indexOf(h.grunnur) < 0) return;
      const [x0, y0, m] = h.bord, oll = (b.markers || []).map(k => {
        const skrad = skra[k.unitId], heiti = String((skrad && skrad.type) || k.tegund || ''), t = k.kind === 'sign' ? (k.sign === 'ut' ? 'ut' : '') : /slang|kefli/i.test(heiti) ? 'slg' : heiti ? 'slt' : '';
        return t && [t, (k.x - x0) * m, (k.y - y0) * m, t === 'ut' ? 'Útgangsskilti' : heiti, t !== 'ut' && !skrad];
      }).filter(Boolean), A = ut[h.haed] = oll.filter(k => k[1] >= 0 && k[2] >= 0 && k[1] <= h.w && k[2] <= h.h); A.utan = oll.filter(k => k[0] !== 'ut' && !A.includes(k)).length;   // aldrei þegjandi: sagt í skýringunum
    }); return ut;
  }
  async function saekjaTaeki(fid) {
    const HH = (listar[fid] || {}).haedir || []; if (taeki[fid] || !HH.some(h => h.bord)) return;
    try {
      const r = await SB().from('teikning_bord').select('haedir').eq('company_id', fid).maybeSingle(); if (r.error) throw r.error; const B = (r.data && r.data.haedir) || [], skra = {};
      const id = B.flatMap(h => (h.markers || []).map(k => k.unitId)).filter(u => /^\d+$/.test(String(u)));
      if (id.length) { const u = await SB().from('uttaeki').select('id,type').in('id', id.slice(0, 900)); if (u.error) throw u.error; u.data.forEach(x => { skra[x.id] = x; }); }
      taeki[fid] = varpa(HH, B, skra); if (V && V.fid === fid) { skyringar(); mala(); }
    } catch (_) {}                                                                                   // náist þau ekki stendur brunakerfið eitt; reynt aftur við næstu opnun
  }
  const taekin = () => (V && V.takn && (taeki[V.fid] || {})[V.haed]) || [];

  /* ── hökin ────────────────────────────────────────────────────────────────────────────────────────────────── */
  const SB = () => (window.DB && window.DB.sb) || null;
  const TAFLA = 'brunakerfi_teikn_hak', hak = {};                                                     // hak[fid] = { ar, kort:{lykill:true}, ok, kl }
  const lyk = (haed, t, x, y) => haed + '|' + t + '|' + Math.round(x) + ',' + Math.round(y);
  // Skoðun sem byrjar í desember og klárast í janúar er EIN lota: hök síðasta árs gilda áfram séu þau yngri en 90 daga.
  function lota(fyrra, nu) { const n = fyrra.reduce((m, r) => Math.max(m, Date.parse(r.skodad_kl) || 0), 0); return n && nu - n < 90 * 864e5 ? new Date(nu).getFullYear() - 1 : new Date(nu).getFullYear(); }
  let osent = {}, sendi = false, villa = '';
  try { osent = JSON.parse(localStorage.getItem('bk593_osent') || '{}') || {}; } catch (_) {}
  const geyma = () => { try { localStorage.setItem('bk593_osent', JSON.stringify(osent)); } catch (_) {} };
  const okLyk = r => r.fyrirtaeki_id + '|' + r.ar + '|' + r.lykill;
  async function saekjaHok(fid) {
    const nu = Date.now(), ar = new Date(nu).getFullYear();
    const les = a => SB().from(TAFLA).select('lykill,skodad,skodad_kl').eq('fyrirtaeki_id', fid).eq('ar', a).order('lykill').range(0, 999);
    try {
      const [a, b] = await Promise.all([les(ar - 1), les(ar)]); if (a.error || b.error) throw (a.error || b.error);
      const l = b.data.length ? ar : lota(a.data, nu), kort = {}; (l === ar ? b.data : a.data).forEach(r => { if (r.skodad) kort[r.lykill] = true; });
      Object.values(osent).forEach(r => { if (r.fyrirtaeki_id === fid && r.ar === l) { if (r.skodad) kort[r.lykill] = true; else delete kort[r.lykill]; } });
      hak[fid] = { ar: l, kort, ok: true, kl: nu };
    } catch (_) { hak[fid] = Object.assign({ ar, kort: {} }, hak[fid], { ok: false, kl: nu }); }
    if (V && V.fid === fid) { teljari(); mala(); }
  }
  async function senda() {
    const L = Object.values(osent).slice(0, 200); if (sendi || !L.length) return; sendi = true;
    try {
      const r = await SB().from(TAFLA).upsert(L, { onConflict: 'fyrirtaeki_id,ar,lykill' }).select('lykill'); if (r.error) throw r.error; if (r.data.length !== L.length) throw new Error('vantar raðir');
      villa = ''; L.forEach(x => { if (osent[okLyk(x)] === x) delete osent[okLyk(x)]; }); geyma();   // breyttist hakið á meðan bíður nýja gildið áfram
    } catch (e) { villa = String(e && (e.code || e.message) || 'villa'); }
    sendi = false; teljari(); if (!villa && Object.keys(osent).length) senda();
  }
  let hver = null;
  const saekjaHver = () => { try { const p = window.__hubNotandiP; if (p && p.then) p.then(st => { hver = (st && st.user && st.user.nafn) || hver; }).catch(() => {}); } catch (_) {} };
  function haka(t, x, y) {
    const H = hak[V.fid]; if (!H) return; const l = lyk(V.haed, t, x, y), a = !H.kort[l]; if (a) H.kort[l] = true; else delete H.kort[l];
    const r = { fyrirtaeki_id: V.fid, ar: H.ar, lykill: l, haed: V.haed, teg: t, skodad: a, hver, skodad_kl: new Date().toISOString() }; osent[okLyk(r)] = r; geyma();
    V.sidasta = TEG.find(q => q[0] === t)[1] + (a ? ' skoðaður. Ýttu aftur til að taka hakið af.' : ': hak tekið af.'); if (navigator.vibrate) try { navigator.vibrate(15); } catch (_) {}
    skyringar(); teljari(); mala(); senda();
  }
  // Fjöldi skoðaðra á tegund fyrir skoðunarskýrsluna (595) · null = engin teikning eða hökin náðust ekki (þá er engri tölu breytt)
  async function skodad(fid) {
    fid = +fid; if (!(await listi(fid))) return null; await saekjaHok(fid);
    const H = hak[fid], L = Object.keys(H.kort); if (!H.ok && !L.length) return null;
    const fj = {}; L.forEach(l => { const t = l.split('|')[1]; fj[t] = (fj[t] || 0) + 1; }); return { ar: H.ar, fj };
  }
  function talning(h, teg) { let n = 0, b = 0; const K = (hak[V.fid] || { kort: {} }).kort; Object.keys(h.takn).forEach(t => { if (teg && t !== teg) return; const P = h.takn[t]; for (let i = 0; i < P.length; i += 2) { n++; if (K[lyk(h.haed, t, P[i], P[i + 1])]) b++; } }); return { n, b }; }
  function teljari() {
    if (!V) return; const e = ov.querySelector('.t'), HH = listar[V.fid].haedir || []; if (!V.takn) { e.innerHTML = ''; return; }
    const h = HH.find(x => x.haed === V.haed), a = talning(h), alls = HH.reduce((s, x) => { const t = talning(x); s.n += t.n; s.b += t.b; return s; }, { n: 0, b: 0 }), H = hak[V.fid], bid = Object.keys(osent).length;
    const lina = (nafn, t) => '<div><b>' + esc(nafn) + '</b><span>' + t.n + ' í heild</span><span class="g">✓ ' + t.b + '</span><span>' + (t.n - t.b) + ' eftir</span></div>';
    const st = !H ? 'Sæki fyrri hök …' : bid ? '⏳ ' + bid + (bid === 1 ? ' hak óvistað' : ' hök óvistuð') + ', sendist þegar samband næst' : !H.ok ? '⚠ Náði ekki í fyrri hök, reyni aftur' : V.sidasta || (a.n ? 'Ýttu á punkt þegar búið er að skoða hann.' : 'Hér sjást aðeins slökkvitækin.');
    e.innerHTML = (a.n ? lina(V.haed, a) : '<div><b>' + esc(V.haed) + '</b><span>engin brunakerfisteikning til</span></div>') + '<i><u style="width:' + (a.n ? 100 * a.b / a.n : 0) + '%"></u></i>' + lina('Allt húsið', alls) + '<small role="status">' + esc(st) + '</small>';
    ov.querySelectorAll('.r1 button').forEach(b => { const x = HH.find(q => q.haed === b.dataset.h); if (!x) return; const t = talning(x); b.textContent = (t.n && t.b === t.n ? '✓ ' : '') + x.haed; });
  }
  // Skilar [tegund, x, y] sem ýtt var á · 'thett' séu punktarnir of þéttir til að vita hvorn átti við · null hitti enginn
  function hitt(px, py) {
    const N = []; TEG.forEach(([t]) => { const P = V.takn && V.takn[t]; if (!P || slokkt[t]) return; for (let i = 0; i < P.length; i += 2) { const d = Math.hypot(V.x + P[i] * V.k - px, V.y + P[i + 1] * V.k - py); if (d < 44) N.push([d, t, P[i], P[i + 1]]); } });
    N.sort((a, b) => a[0] - b[0]); const R = Math.max(22, 26 * V.k); if (!N.length || N[0][0] > R) return null;
    return N[1] && N[1][0] - N[0][0] < 12 && V.k < 1 ? 'thett' : N[0].slice(1);
  }
  function form(c, f, x, y, r) {
    c.beginPath();
    if (f === 'k') c.rect(x - r * .9, y - r * .9, r * 1.8, r * 1.8);
    else if (f === 'u') { c.moveTo(x, y - r * 1.2); c.lineTo(x + r * 1.1, y + r * .85); c.lineTo(x - r * 1.1, y + r * .85); c.closePath(); }
    else if (f === 't') { c.moveTo(x, y - r * 1.25); c.lineTo(x + r * 1.25, y); c.lineTo(x, y + r * 1.25); c.lineTo(x - r * 1.25, y); c.closePath(); }
    else if (f === 's') c.rect(x - r * 1.5, y - r, r * 3, r * 2);
    else if (f === 'h') { for (let i = 0; i < 6; i++) c.lineTo(x + r * 1.1 * Math.cos(i * Math.PI / 3), y + r * 1.1 * Math.sin(i * Math.PI / 3)); c.closePath(); }
    else c.arc(x, y, r, 0, 7);
  }
  const butar = new Map();                                                                          // slóð → Image, elstu út (hver bútur er um 4 MB í minni)
  function skerpa(c, W, H, d) {
    const F = V.flis; if (!F || V.k * d < 1.1) return; const b = F.st / F.m * V.k, r0 = Math.max(0, Math.floor(-V.y / b)), r1 = Math.floor((H - V.y) / b), d0 = Math.max(0, Math.floor(-V.x / b)), d1 = Math.floor((W - V.x) / b); let n = 0;
    for (let r = r0; r <= r1; r++) for (let q = d0; q <= d1; q++) {
      if (!F.safn.has(r + '-' + q)) continue; n++; const u = slod(V.fid, F.slod + r + '-' + q + '.webp'); let m = butar.get(u);
      if (!m) { m = new Image(); m.decoding = 'async'; m.onload = () => { if (V && !V.bid) V.bid = requestAnimationFrame(mala); }; m.onerror = () => { butar.delete(u); }; m.src = u; } else butar.delete(u);
      butar.set(u, m); if (!m.complete || !m.naturalWidth) continue;
      const x = V.x + q * b, y = V.y + r * b, w = m.naturalWidth / F.m * V.k, h = m.naturalHeight / F.m * V.k; c.fillStyle = '#fff'; c.fillRect(x, y, w, h); c.drawImage(m, x, y, w + .5, h + .5);
    }
    for (const u of butar.keys()) { if (butar.size <= Math.max(24, n + 4)) break; butar.delete(u); }
  }
  function mala() {
    if (!V) return; V.bid = 0; const s = ov.querySelector('.s'), cv = ov.querySelector('canvas'), W = s.offsetWidth, H = s.offsetHeight, d = Math.min(3, (window.devicePixelRatio || 1) * (skali() || 1));
    if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); const T = V.takn; if (!T || V.img.style.visibility) return; skerpa(c, W, H, d);
    const r = Math.max(4.5, 18 * V.k), naer = 18 * V.k > 8;                                       // langt frá: heill depill · nálægt: hringur svo táknið sjálft lesist
    const K = (hak[V.fid] || { kort: {} }).kort, buin = [];
    TEG.forEach(([k, , litur, f]) => { const P = T[k]; if (!P || slokkt[k]) return; c.fillStyle = c.strokeStyle = litur;
      for (let i = 0; i < P.length; i += 2) { const x = V.x + P[i] * V.k, y = V.y + P[i + 1] * V.k; if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
        if (K[lyk(V.haed, k, P[i], P[i + 1])]) { buin.push([x, y]); continue; }
        form(c, f, x, y, r); if (naer) { c.globalAlpha = .2; c.fill(); c.globalAlpha = 1; c.lineWidth = Math.max(2, 4 * V.k); c.stroke(); } else { c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke(); c.strokeStyle = litur; } } });
    const b = Math.max(8, 17 * V.k); taekin().forEach(([t, px, py, , till]) => {                       // slökkvitæki: ferningur með íkoni, svo þau ruglist ekki við skynjarana
      if (slokkt[t]) return; const x = V.x + px * V.k, y = V.y + py * V.k, l = TAEKI.find(q => q[0] === t)[2]; if (x < -40 || y < -40 || x > W + 40 || y > H + 40) return;
      c.beginPath(); c.rect(x - b, y - b, b * 2, b * 2); c.fillStyle = till ? '#fff' : l; c.fill(); c.strokeStyle = till ? l : '#fff'; c.lineWidth = Math.max(1.5, b * .14); c.stroke();
      c.save(); c.translate(x - b * .86, y - b * .86); c.scale(b * 1.72 / 16, b * 1.72 / 16); c.fillStyle = c.strokeStyle = till ? l : '#fff'; c.lineWidth = 1.7; c.lineCap = 'round'; c.fill(new Path2D(MYND[t][0])); c.stroke(new Path2D(MYND[t][1])); c.restore();
    });
    const g = Math.max(6.5, 20 * V.k); buin.forEach(([x, y]) => {                                       // skoðað: grænn hringur með hvítu haki, eins fyrir allar tegundir
      c.beginPath(); c.arc(x, y, g, 0, 7); c.fillStyle = '#15803d'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, g * .1); c.stroke();
      c.beginPath(); c.moveTo(x - g * .48, y + g * .02); c.lineTo(x - g * .12, y + g * .4); c.lineTo(x + g * .5, y - g * .36); c.lineWidth = Math.max(1.6, g * .24); c.lineCap = c.lineJoin = 'round'; c.stroke(); });
  }
  const CSS = '#bk593{position:fixed;inset:0;z-index:100050;background:#fff;display:flex;flex-direction:column;font-family:"IBM Plex Sans",system-ui,sans-serif;color:#0f172a}' +
    '#bk593 .h{display:flex;align-items:center;gap:10px;padding:8px 10px;background:#0d1726;color:#fff}#bk593 .h b{flex:1;min-width:0;font-size:16px;line-height:1.2}' +
    '#bk593 .h small{display:block;font-weight:500;font-size:13px!important;color:#dbe3ee!important}#bk593 .h button{flex:none;width:46px;height:46px;border-radius:10px;border:1px solid #64748b;background:#1e293b;color:#fff;font-size:20px;cursor:pointer}' +
    '#bk593 .r{position:relative;display:flex;gap:6px;padding:7px 10px;overflow-x:auto;background:#eef1f6;border-bottom:1px solid #cbd5e1}' +
    '#bk593 .r button{flex:none;min-height:44px;padding:0 14px;border-radius:9px;border:1px solid #94a3b8;background:#fff;color:#0f172a;font:600 15px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer}' +
    '#bk593 .r button[aria-pressed="true"]{background:#0d1726;border-color:#0d1726;color:#fff}' +
    '#bk593 .s{flex:1;min-height:0;position:relative;overflow:hidden;touch-action:none;cursor:grab;background:#fff}#bk593 .s img{position:absolute;left:0;top:0;transform-origin:0 0;max-width:none;user-select:none;-webkit-user-drag:none}' +
    '#bk593 .s canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#bk593 .l{display:flex;overflow-x:auto;gap:6px;padding:7px 10px 0;background:#eef1f6;border-top:1px solid #cbd5e1}#bk593 .l:empty{display:none}#bk593 .l+.f{border-top:0}' +
    '#bk593 .l button{flex:none;white-space:nowrap;display:flex;align-items:center;gap:6px;min-height:44px;padding:0 10px;border-radius:9px;border:1px solid #94a3b8;background:#fff;color:#0f172a;font:600 14px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer}#bk593 .l button[aria-pressed="false"]{color:#475569;background:#e2e8f0;text-decoration:line-through}#bk593 .l button[aria-pressed="false"] svg{opacity:.35}#bk593 .l .u{flex:none;align-self:center;font-size:14px;color:#334155}#bk593 .l svg{width:16px;height:16px;flex:none}' +
    '#bk593 .t{padding:6px 10px 5px;background:#fff;border-bottom:1px solid #cbd5e1;font-size:15px}#bk593 .t:empty{display:none}#bk593 .t div{display:flex;gap:10px;font-variant-numeric:tabular-nums;white-space:nowrap}#bk593 .t div b{flex:1;overflow:hidden;text-overflow:ellipsis}#bk593 .t .g{color:#15803d;font-weight:700}#bk593 .t i{display:block;height:6px;margin:4px 0;border-radius:3px;background:#e2e8f0;overflow:hidden}#bk593 .t u{display:block;height:100%;background:#15803d}#bk593 .t small{display:block;font-size:13px!important;color:#334155!important;margin-top:2px}' +
    '#bk593 .b{position:absolute;left:0;right:0;top:40%;text-align:center;font-size:15px;color:#475569;pointer-events:none}' +
    '#bk593 .f{padding:7px 10px;font-size:13px;line-height:1.35;background:#eef1f6;border-top:1px solid #cbd5e1}' +
    '.bk593-rond{display:block;width:calc(100% - 16px);margin:6px 8px;min-height:44px;flex:none;border:1px solid #7f1d1d;border-radius:10px;background:#b91c1c;color:#fff;font:700 15px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer}' +
    '[data-bk593][hidden]{display:none!important}';
  function still() { if (document.getElementById('bk593-css')) return; const s = document.createElement('style'); s.id = 'bk593-css'; s.textContent = CSS; document.head.appendChild(s); }

  function skali() { const s = ov.querySelector('.s'); return (s.getBoundingClientRect().width / s.offsetWidth) || 1; }   // CSS-zoom appsins (333/353)
  function setja() { V.img.style.transform = 'translate(' + V.x + 'px,' + V.y + 'px) scale(' + V.k + ')'; if (!V.bid) V.bid = requestAnimationFrame(mala); }
  function passa() {
    const s = ov.querySelector('.s'), w = V.img.naturalWidth, h = V.img.naturalHeight; if (!w) return;
    V.min = Math.min(s.offsetWidth / w, s.offsetHeight / h); V.k = V.min; V.x = (s.offsetWidth - w * V.k) / 2; V.y = (s.offsetHeight - h * V.k) / 2; setja();
  }
  function zooma(cx, cy, m) { const k = Math.max(V.min * .8, Math.min(V.flis ? 3 : 2.5, V.k * m)); V.x = cx - (cx - V.x) * k / V.k; V.y = cy - (cy - V.y) * k / V.k; V.k = k; setja(); }

  const SVG = { o: '<circle cx="8" cy="8" r="6.5"/>', k: '<rect x="2" y="2" width="12" height="12"/>', u: '<path d="M8 1l7 13H1z"/>', t: '<path d="M8 0l8 8-8 8-8-8z"/>', h: '<path d="M4 1.5h8L16 8l-4 6.5H4L0 8z"/>', s: '<rect x="0" y="4" width="16" height="9"/>' };
  function skyringar() {
    ov.querySelector('.l').innerHTML = !V.takn ? '' : TEG.filter(t => V.takn[t[0]] && V.takn[t[0]].length).map(([k, n, l, f]) => '<button type="button" data-t="' + k + '" aria-pressed="' + !slokkt[k] + '"><svg viewBox="0 0 16 16" fill="' + l + '" aria-hidden="true">' + SVG[f] + '</svg>' + n + ' ' + (V.haed ? talning({ haed: V.haed, takn: V.takn }, k).b + '/' : '') + V.takn[k].length / 2 + '</button>').join('') + TAEKI.map(([k, n, l]) => { const T = taekin().filter(t => t[0] === k); return T.length ? '<button type="button" data-t="' + k + '" aria-pressed="' + !slokkt[k] + '"><svg viewBox="0 0 16 16" style="color:' + l + '" aria-hidden="true"><path d="' + MYND[k][0] + '" fill="currentColor"/><path d="' + MYND[k][1] + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>' + n + ' ' + T.length + (T.every(t => t[4]) ? ' (tillaga)' : '') + '</button>' : ''; }).join('') + (taekin().utan ? '<span class="u">' + taekin().utan + ' tæki eru utan þessarar myndar</span>' : '');
  }
  // i = stakt blað · 'h'+n = samsett hæð
  function syna(i) {
    const L = listar[V.fid], HH = L.haedir || [], heil = String(i)[0] === 'h', b = heil ? HH[+String(i).slice(1)] : L.blod[+i]; V.i = i; V.takn = heil ? b.takn : null; V.flis = heil && b.flis ? Object.assign({ safn: new Set(b.flis.til) }, b.flis) : null; V.haed = b.haed; V.sidasta = '';
    if (heil && (!hak[V.fid] || Date.now() - hak[V.fid].kl > 20000)) saekjaHok(V.fid);                 // hinir á staðnum haka líka
    const nofn = (HH.length ? HH : []).concat(L.blod).map(x => x.haed).filter((h, k, a) => a.indexOf(h) === k), sama = L.blod.map((x, k) => ({ x, k })).filter(o => o.x.haed === b.haed), hn = h => HH.findIndex(x => x.haed === h);
    const fyrsta = h => (hn(h) >= 0 ? 'h' + hn(h) : L.blod.findIndex(x => x.haed === h));
    ov.querySelector('.r1').innerHTML = nofn.map(h => '<button type="button" data-h="' + esc(h) + '" data-i="' + fyrsta(h) + '" aria-pressed="' + (h === b.haed) + '">' + esc(h) + '</button>').join('');
    ov.querySelector('.r2').innerHTML = (hn(b.haed) >= 0 ? '<button type="button" data-i="h' + hn(b.haed) + '" aria-pressed="' + heil + '">Öll hæðin í litum</button>' : '') + sama.map((o, n) => '<button type="button" data-i="' + o.k + '" aria-pressed="' + (!heil && o.k === +i) + '">' + esc(o.x.hus) + (sama.filter(p => p.x.hus === o.x.hus).length > 1 ? ' (' + (sama.slice(0, n + 1).filter(p => p.x.hus === o.x.hus).length) + ')' : '') + '</button>').join('');
    ov.querySelectorAll('.r').forEach(r => { const p = r.querySelector('[aria-pressed="true"]'); if (p) r.scrollLeft = p.offsetLeft - (r.clientWidth - p.offsetWidth) / 2; });   // valin hæð sést í röðinni
    ov.querySelector('.h small').textContent = heil ? b.haed + ' · öll hæðin · ' + (b.blod || '') : b.haed + ' · ' + b.hus + ' · blað ' + b.blad + ' · ' + b.ar; skyringar(); teljari();
    ov.querySelector('.f').innerHTML = heil ? 'Sýnir hönnunina, ekki endilega það sem er uppsett. Litirnir eru settir sjálfvirkt, stöku tákn getur vantað.' + (L.athugid && L.athugid[0] ? ' <b>' + esc(L.athugid[0]) + '</b>, ekki með í tölunni.' : '') : '<b>ORS</b> reykskynjari · <b>HB</b> handboði · <b>BJ</b>/sirena bjalla · <b>RL</b> reykloka. ' + esc([L.heimild || ''].concat(L.athugid || []).join(' · '));
    const bid = ov.querySelector('.b'), img = V.img; bid.textContent = 'Sæki ' + b.haed + ' …'; img.style.visibility = 'hidden'; mala();
    img.onload = () => { if (!ov) return; bid.textContent = ''; img.style.visibility = ''; passa(); forsaekja(); };
    img.onerror = () => { bid.textContent = 'Náði ekki í blaðið. Athugaðu sambandið og ýttu aftur á hæðina.'; };
    img.removeAttribute('src'); img.src = slod(V.fid, b.mynd);
  }
  function forsaekja() {
    if (!V || V.for) return; V.for = true; const fid = V.fid, L = listar[fid], rod = (L.haedir && L.haedir.length ? L.haedir : L.blod).map(b => b.mynd);
    (function naesta(i) { if (!V || V.fid !== fid || i >= rod.length) return; fetch(slod(fid, rod[i]), { priority: 'low' }).then(r => r.blob()).catch(() => {}).then(() => naesta(i + 1)); })(0);
  }
  // Bakk símans: skráð lag í 276 (og 219 í Bílstjóra) — hér er engin eigin sögufærsla.
  function loka() {
    if (!ov) return; window.removeEventListener('keydown', lykill, true); window.removeEventListener('resize', passa);
    const fid = V && V.fid; ov.remove(); ov = null; V = null;
    try { window.dispatchEvent(new CustomEvent('bk593:lokad', { detail: { fid } })); } catch (_) {}   // opin skýrsla sækir hökin strax (595)
  }
  function lykill(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); loka(); } }

  async function opna(fid, haed) {
    fid = +fid; const L = await listi(fid); if (!L) return false; if (ov) return true;
    still(); saekjaHver(); ov = document.createElement('div'); ov.id = 'bk593'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Skynjarar á teikningu');
    ov.innerHTML = '<div class="h"><b>Brunakerfi á teikningu<small></small></b><button type="button" data-a="loka" aria-label="Loka">✕</button></div><div class="r r1" role="group" aria-label="Hæð"></div><div class="r r2" role="group" aria-label="Hús"></div>' +
      '<div class="t"></div><div class="s"><img alt="Teikning með skynjurum"><canvas aria-hidden="true"></canvas><div class="b"></div></div><div class="l" role="group" aria-label="Sýna á teikningu"></div><div class="f"></div>';
    document.body.appendChild(ov); const z0 = skali(); if (z0 < .95) ov.style.zoom = String(1 / z0);   // appið minnkar allt í síma (333/353) — hér þurfa takkar að vera í fullri stærð
    V = { fid, img: ov.querySelector('img'), k: 1, x: 0, y: 0, min: 1, takn: null, bid: 0 };
    ov.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; if (t.dataset.a === 'loka') loka(); else if (t.dataset.t) { slokkt[t.dataset.t] = !slokkt[t.dataset.t]; skyringar(); mala(); } else if (t.dataset.i) syna(t.dataset.i); });
    const s = ov.querySelector('.s'), P = new Map(); let sidast = 0;
    const stadur = e => { const r = s.getBoundingClientRect(), z = skali(); return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z }; };
    s.addEventListener('pointerdown', e => {
      e.preventDefault(); try { s.setPointerCapture(e.pointerId); } catch (_) {} const p = stadur(e); P.set(e.pointerId, p);
      if (P.size === 1) { const nu = Date.now(); if (nu - sidast < 300) { if (V.k > V.min * 1.5) passa(); else zooma(p.x, p.y, V.min < .2 ? 5 : 3); sidast = 0; V.ytt = null; } else { sidast = nu; V.ytt = { id: e.pointerId, x: p.x, y: p.y, kl: nu }; } } else { sidast = 0; V.ytt = null; }
    });
    s.addEventListener('pointermove', e => {
      const g = P.get(e.pointerId); if (!g) return; const n = stadur(e);
      if (V.ytt) { if (Math.hypot(n.x - V.ytt.x, n.y - V.ytt.y) < 9) return; V.ytt = null; }          // smátitringur í fingri er smellur, ekki dráttur
      if (P.size === 1) { V.x += n.x - g.x; V.y += n.y - g.y; setja(); }
      else { const h = [...P].find(q => q[0] !== e.pointerId)[1], d0 = Math.hypot(g.x - h.x, g.y - h.y), d1 = Math.hypot(n.x - h.x, n.y - h.y); V.x += (n.x - g.x) / 2; V.y += (n.y - g.y) / 2; if (d0 > 5) zooma((n.x + h.x) / 2, (n.y + h.y) / 2, d1 / d0); }
      P.set(e.pointerId, n);
    });
    s.addEventListener('pointerup', e => {
      const y = V.ytt; P.delete(e.pointerId); V.ytt = null; if (!y || y.id !== e.pointerId || Date.now() - y.kl > 700 || V.img.style.visibility) return;
      const p = hitt(y.x, y.y); if (!p) { const q = taekin().filter(t => !slokkt[t[0]]).map(t => [Math.hypot(V.x + t[1] * V.k - y.x, V.y + t[2] * V.k - y.y), t]).sort((a, b) => a[0] - b[0])[0]; if (q && q[0] < Math.max(22, 26 * V.k)) { sidast = 0; V.sidasta = q[1][3] + (q[1][4] ? ': tillaga af teikningu, ekki staðfest tæki.' : ''); teljari(); } return; } sidast = 0;                                             // smellur á punkt er aldrei hálfur tvísmellur
      if (Date.now() - (V.hakad || 0) < 350) return; V.hakad = Date.now();                              // tvísmellur tekur hakið ekki strax af aftur
      if (p === 'thett') { zooma(y.x, y.y, 2.5); V.sidasta = 'Punktarnir eru þéttir hér. Ýttu nú á þann rétta.'; teljari(); } else haka(p[0], p[1], p[2]);
    });
    s.addEventListener('pointercancel', e => { P.delete(e.pointerId); V.ytt = null; });
    s.addEventListener('wheel', e => { e.preventDefault(); const p = stadur(e); zooma(p.x, p.y, e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });
    window.addEventListener('keydown', lykill, true); window.addEventListener('resize', passa);
    const n = (L.haedir || []).findIndex(h => h.haed === haed); syna(n > 0 ? 'h' + n : L.haedir && L.haedir.length ? 'h0' : 0); saekjaTaeki(fid); return true;
  }

  document.addEventListener('click', e => { const t = e.target && e.target.closest && e.target.closest('[data-bk593]'); if (t) { e.preventDefault(); e.stopPropagation(); opna(t.dataset.bk593, t.id === 'bk593-rond' ? haedGluggans() : ''); } }, true);
  const haedGluggans = () => { try { return window.TeiknBord.haedir()[window.TeiknBord.virk()].nafn; } catch (_) { return ''; } };   // úr teikningarglugganum opnast sama hæð

  /* ── takkinn í teikningarglugganum: fylgst með opnun hans eins (klasi á einu staki, ekki á body) ───────────── */
  function rond() {
    const m = document.getElementById('modal-floorplan'); if (!m) return; const g = document.getElementById('bk593-rond');
    const fid = m.classList.contains('open') && window.FloorPlan ? +FloorPlan.companyId : 0;
    if (g && +g.dataset.bk593 === fid) return; if (g) g.remove(); if (!fid) return;
    still(); const hd = m.querySelector('.modal-hd'); if (!hd) return;
    hd.insertAdjacentHTML('afterend', takki(fid, 'bk593-rond')); const b = hd.nextElementSibling, z = m.offsetWidth ? m.getBoundingClientRect().width / m.offsetWidth : 1;
    b.id = 'bk593-rond'; if (z > .2 && z < .95) b.style.cssText = 'min-height:' + Math.round(44 / z) + 'px;font-size:' + Math.round(15 / z) + 'px';
  }
  function festa(n) {
    const m = document.getElementById('modal-floorplan'); if (!m) { if (n < 40) setTimeout(() => festa(n + 1), 500); return; }
    new MutationObserver(() => { rond(); setTimeout(rond, 400); }).observe(m, { attributes: true, attributeFilter: ['class'] }); rond();
  }
  still(); festa(0);
  // ósend hök: strax og samband næst, annars reynt á 15 sek fresti á meðan eitthvað bíður eða skoðarinn er opinn án fyrri haka
  window.addEventListener('online', () => senda()); if (window.setInterval) window.setInterval(() => { if (Object.keys(osent).length) senda(); if (V && hak[V.fid] && !hak[V.fid].ok) saekjaHok(V.fid); }, 15000);
  window.BrunakerfiTeikn = { opna, takki, listi, loka, skodad, _lota: lota, _varpa: varpa };
})();
