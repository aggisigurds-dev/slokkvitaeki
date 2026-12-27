/* === 591 — NEYÐARLÝSING: ÞJÓNUSTUFLIPI OG SKÝRSLUFORM Á FYRIRTÆKJAPRÓFÍLNUM — 27.12.2026 ============================
 *
 * Agnar 27.12.2026 (Center Hótel - Þingholt): „okkur vantar svona hálfgert skýrsluflipa eins og með brunakerfis, slökkvitækis,
 * sprinkler, fyrir neyðarlýsinguna. Til að geta sett inn myndirnar, fjöldann og allt það“. Fyrirmyndin er skjal frá honum sama dag
 * („Eftirlits- og viðhaldsskýrsla neyðarlýsingar — samantekt per hæð/svæði“): grunnupplýsingar → ein lína á hæð/svæði → frávik → niðurstaða.
 *
 * HVAÐ: staður í neyðarlýsingarþjónustu (v_thjonusta_stada: kerfi='neydarlysing') fær flipa á eftir Stigleiðslu (500: TABS 'ne', '#_ne591'):
 *   · KERFIÐ (einu sinni): stök ljós / miðlægt, teikninganúmer, löggilding
 *   · SVÆÐI: hæð/svæði, fjöldi ljósa, kveiking í lagi, 60 mín. í lagi, lægsta birta, Í lagi/Frávik, myndir
 *   · FRÁVIK: ljósnúmer, nákvæm staðsetning, lýsing, úrbótum lokið (dags.), myndir
 *   · almennar myndir og athugasemdir, niðurstaða
 *
 * ÞAÐ SEM VAR EKKI PRÓFAÐ ER EKKI SAGT Í LAGI: verkferill Agnars (504) er SJÓNRÆN ástandsyfirferð. Tómur prófunarreitur prentast
 * „ekki prófað“, og „Kerfi uppfyllir kröfur“ stendur aðeins þegar kveiking, 60 mín. og birta eru skráð á ÖLLUM svæðum (profun()).
 *
 * GÖGN: AppSettings.neydarlysing_vinnuform[fid] = { kerfi:{tegund,teikning,loggilding,svaedi:[{st,fj}]},
 *   skodanir:{ "2026":{ dags, madur, svaedi:[{id,st,fj,kv,m60,lux,v,myndir}], fravik:[{id,nr,st,lys,lokid,myndir}], myndir, nid, nota, vistad, af, doc_id, pdf } },
 *   drog:{ "2026": sama + t } | null }
 * DRÖGIN vistast sjálfkrafa (3 sek. eftir innslátt, strax eftir mynd) svo símasími sem lokast taki ekki vinnuna. Þau verða ALDREI að skýrslu;
 * það gerir aðeins „Vista skoðun“ með skoðunardegi. Eldri drög en vistaða skoðunin eru hunsuð.
 * MYNDIR: lokuð fata `neydarlysing` (<fid>/<ár>_<slembi>.jpg), minnkaðar í 1600 px áður en þær fara upp. Hér eru aðeins slóðir, aldrei base64.
 * SKÝRSLAN: customer_documents doc_type 'neydarlysing', found_by 'vinnuform-591', ein röð per (fid, ár); PDF úr 592. Sama röð aðgerða og 543.
 * REIKNINGURINN (Agnar 27.12.2026: „útreikningsform til að gera reikning eins og er á hinum þjónustunum … 1500 kr + vsk á hverja ljóseiningu“):
 * sama spjald og á úðakerfi og stigleiðslu (546). Ljósafjöldinn fer sjálfkrafa á liðinn ne-ljos í verðlistanum Neyðarljós (502);
 * verðlínurnar geymast í skodanir[ár].verd og fara aldrei í drög formsins. Reikningurinn verður ósend drög, ekkert fer út héðan.
 * Public: window.NeydarVinnuform. Atburður: 'ne591:uppfaert'.
 * ================================================================================================================ */
(() => {
  if (window.__ne591) return;
  window.__ne591 = true;

  const ID = '_ne591', KERFI = 'neydarlysing', KEY = 'neydarlysing_vinnuform', FOUND_BY = 'vinnuform-591', FATA = 'neydarlysing';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  const MALMUR = 'linear-gradient(145deg,#021214 0%,#0a3b3f 22%,#14696d 48%,#0a3b3f 76%,#021214 100%)';
  const MAN = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
  const TEG = { stok: 'Stök ljós', midlaegt: 'Miðlægt', baedi: 'Stök ljós og miðlægt' };
  const NID = { ok: 'Í lagi', ath: 'Þarfnast úrbóta' };
  const HAMARK = 80, HAMARK_MYNDA = 20;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SB = () => (window.DB && window.DB.sb) || null;
  const AS = () => window.AppSettings;
  const toast = (m) => { if (window.Toast && Toast.show) Toast.show(m); };
  const dmy = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const erDags = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  const notandi = () => { try { return (window.Flokkun && Flokkun.notandi && Flokkun.notandi()) || (window.Auth && Auth.user && Auth.user.name) || 'Slökkvitæki'; } catch (_) { return 'Slökkvitæki'; } };
  const opidFid = () => { const n = parseInt(window._currentCompanyId != null ? window._currentCompanyId : (window.Companies && Companies.currentId), 10); return isFinite(n) && n > 0 ? n : null; };
  const str = (v, n) => String(v == null ? '' : v).slice(0, n || 200);
  const heil = (v) => { if (v == null || String(v).trim() === '') return null; const n = Math.round(+v); return isFinite(n) && n >= 0 ? Math.min(n, 9999) : null; };
  const slembi = () => { const a = new Uint8Array(8); if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a); else for (let i = 0; i < 8; i++) a[i] = Math.floor(Math.random() * 256); return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join(''); };
  const nyId = () => slembi().slice(0, 8);

  /* ── GÖGN (hrein föll, prófuð í test/neydar-skyrsla.test.cjs) ─────────────────────────────────────────────── */
  const _m = new Map(), _drog = new Map(), _ar = new Map(), _url = new Map(), _upp = new Map();
  const lyk = (fid, Y) => fid + '|' + Y;
  const slodir = (a) => (Array.isArray(a) ? a : []).filter((x) => typeof x === 'string' && /^\d+\/[0-9a-z_]+\.jpg$/i.test(x)).slice(0, HAMARK_MYNDA);
  function vfUr(v) {
    v = v && typeof v === 'object' ? v : {};
    const k = v.kerfi && typeof v.kerfi === 'object' ? v.kerfi : {};
    return {
      kerfi: { tegund: TEG[k.tegund] ? k.tegund : '', teikning: str(k.teikning, 80), loggilding: str(k.loggilding, 80),
        svaedi: (Array.isArray(k.svaedi) ? k.svaedi : []).filter((x) => x && typeof x === 'object' && String(x.st || '').trim()).slice(0, HAMARK).map((x) => ({ st: str(x.st, 80), fj: heil(x.fj) })) },
      skodanir: v.skodanir && typeof v.skodanir === 'object' ? v.skodanir : {},
      drog: v.drog && typeof v.drog === 'object' ? v.drog : {},
    };
  }
  function skUr(g) {
    g = g && typeof g === 'object' ? g : {};
    const L = (a) => (Array.isArray(a) ? a : []).filter((x) => x && typeof x === 'object').slice(0, HAMARK);
    return {
      dags: erDags(g.dags) ? g.dags : '', madur: str(g.madur, 80),
      svaedi: L(g.svaedi).map((x) => ({ id: str(x.id, 16) || nyId(), st: str(x.st, 80), fj: heil(x.fj), kv: heil(x.kv), m60: heil(x.m60), lux: str(x.lux, 12).trim(), v: x.v === 'ok' || x.v === 'ath' ? x.v : '', myndir: slodir(x.myndir) })),
      fravik: L(g.fravik).map((x) => ({ id: str(x.id, 16) || nyId(), nr: str(x.nr, 24), st: str(x.st, 120), lys: str(x.lys, 300), lokid: erDags(x.lokid) ? x.lokid : '', myndir: slodir(x.myndir) })),
      myndir: slodir(g.myndir), nid: NID[g.nid] ? g.nid : '', nota: str(g.nota, 2000),
      vistad: g.vistad || '', af: g.af || '', doc_id: g.doc_id || null, pdf: g.pdf || null,
    };
  }
  // Tómar línur eru ekki gögn: þær fara hvorki í vistun né skýrslu
  function hreinsa(s) {
    s.svaedi = s.svaedi.filter((x) => x.st.trim() || x.fj != null || x.kv != null || x.m60 != null || x.lux || x.v || x.myndir.length);
    s.fravik = s.fravik.filter((x) => x.nr.trim() || x.st.trim() || x.lys.trim() || x.lokid || x.myndir.length);
    return s;
  }
  const alls = (s) => s.svaedi.reduce((n, x) => n + (x.fj || 0), 0);
  const allarMyndir = (s) => [].concat(s.myndir, ...s.svaedi.map((x) => x.myndir), ...s.fravik.map((x) => x.myndir));
  // 'full' = kveiking, 60 mín. og birta skráð á öllum svæðum · 'hluti' = eitthvað prófað · 'sjon' = ekkert prófað
  function profun(s) {
    const L = s.svaedi; if (!L.length) return 'sjon';
    if (L.every((x) => x.kv != null && x.m60 != null && x.lux)) return 'full';
    return L.some((x) => x.kv != null || x.m60 != null || x.lux) ? 'hluti' : 'sjon';
  }
  function skjalRod(fid, co, vf, k, g) {
    const s = hreinsa(skUr(g));
    if (!s.dags) return null;
    const n = alls(s), op = s.fravik.filter((x) => !x.lokid).length;
    return {
      doc_type: KERFI, year: +s.dags.slice(0, 4), doc_date: s.dags, skodun_ar_man: s.dags.slice(0, 7),
      fyrirtaeki_id: fid, customer_base_id: co && co.customer_base_id != null ? co.customer_base_id : null, customer_name: (co && co.nafn) || null,
      source: 'app', found_by: FOUND_BY, is_duplicate: false,
      notes: 'Skoðun neyðarlýsingar · ' + n + ' ljós á ' + s.svaedi.length + (s.svaedi.length === 1 ? ' svæði' : ' svæðum') + (s.fravik.length ? ' · ' + s.fravik.length + ' frávik' + (op ? ' (' + op + ' opin)' : '') : '') + (s.nid ? ' · niðurstaða: ' + NID[s.nid] : ''),
      skyrsla_vidbot: { vinnuform: '591', k: String(k), madur: s.madur, ljos_alls: n, profun: profun(s), svaedi: s.svaedi, fravik: s.fravik, myndir: s.myndir, nid: s.nid, nota: s.nota,
        kerfi: { tegund: vf.kerfi.tegund, teikning: vf.kerfi.teikning, loggilding: vf.kerfi.loggilding } },
    };
  }
  function haedir(svaedi, fra, til) {
    const ut = (svaedi || []).slice(); let a = Math.round(+fra), b = Math.round(+til);
    if (!isFinite(a) || !isFinite(b)) return ut;
    if (a > b) { const t = a; a = b; b = t; }
    a = Math.max(-5, a); b = Math.min(99, b);
    const til_ = new Set(ut.map((u) => String(u.st || '').trim().toLowerCase()));
    for (let n = a; n <= b && ut.length < HAMARK; n++) {
      const st = n === 0 ? 'Jarðhæð' : n < 0 ? 'Kjallari ' + (-n) : n + '. hæð';
      if (!til_.has(st.toLowerCase())) ut.push({ id: nyId(), st });
    }
    return ut;
  }

  /* ── LESTUR ─────────────────────────────────────────────────────────────────────────────────────────────── */
  const blobAf = (fid) => { try { const m = (AS() && AS().path && AS().path(KEY)) || {}; const v = m[String(fid)]; return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
  async function lesa(fid, ferskt) {
    const x = _m.get(fid);
    if (x && !ferskt && Date.now() - x.t < 60000) return x;
    const sb = SB(); if (!sb) return null;
    const r = await sb.from('v_thjonusta_stada').select('fyrirtaeki_id,kerfi,i_thjonustu,fra,manudur,sidasta_skodun,naesta_skodun,stada_ars').eq('fyrirtaeki_id', fid).eq('kerfi', KERFI).maybeSingle();
    if (r.error) throw r.error;
    let co = (x && x.co) || null;
    if (!co) { const c = await sb.from('fyrirtaeki').select('id,nafn,customer_base_id,heimilisfang,postnumer').eq('id', fid).maybeSingle(); if (!c.error && c.data) co = c.data; }
    const tilbuid = !!(AS() && AS().path && (!AS().isLoaded || AS().isLoaded()));
    const g = { thj: r.data || null, co, vf: vfUr(blobAf(fid)), t: tilbuid ? Date.now() : 0 };
    _m.set(fid, g);
    return g;
  }
  const okkar = (g) => !!(g && g.thj && g.thj.i_thjonustu === true);
  const arAf = (fid) => _ar.get(fid) || new Date().getFullYear();
  // Það sem formið sýnir: minni > geymd drög (nýrri en vistunin) > vistað > nýtt með svæðum síðustu skoðunar
  function syna(fid, Y, vf) {
    const d = _drog.get(lyk(fid, Y)); if (d) return { sk: skUr(d), drog: true };
    const v0 = vf.skodanir[String(Y)], v = v0 && v0.vistad ? v0 : null, g = vf.drog[String(Y)];   // verðlínur einar (546) eru ekki vistuð skoðun
    if (g && typeof g === 'object' && (!v || !v.vistad || String(g.t || '') > String(v.vistad))) { const s = skUr(g); _drog.set(lyk(fid, Y), s); return { sk: s, drog: true }; }
    if (v) return { sk: skUr(v), drog: false };
    // föst auðkenni: safna() finnur línuna í DOM eftir id, svo tilbúnu línurnar verða að heita það sama við hvern lestur
    return { sk: skUr({ svaedi: (vf.kerfi.svaedi.length ? vf.kerfi.svaedi : [{}]).map((x, i) => Object.assign({}, x, { id: 'n' + i })) }), drog: false, nytt: true };
  }
  function stada(fid) {
    const g = _m.get(+fid); if (!g) return null;
    if (!okkar(g)) return { okkar: false };
    const t = g.thj, m = t.manudur ? +t.manudur : null, Y = String(new Date().getFullYear());
    const v0 = g.vf.skodanir[Y], v = v0 && v0.vistad ? v0 : null, n = v ? alls(skUr(v)) : g.vf.kerfi.svaedi.reduce((a, x) => a + (x.fj || 0), 0);
    return { okkar: true, man: m ? MAN[m - 1] : '', ljos: n, sidast: t.sidasta_skodun ? dmy(t.sidasta_skodun) : '', st: t.stada_ars || '' };
  }

  /* ── MYNDIR ─────────────────────────────────────────────────────────────────────────────────────────────── */
  // Blob → { blob, w, h } sem JPEG, lengri hlið mest `mest` px. createImageBitmap virðir snúning símamynda.
  async function minnka(blob, mest, gaedi) {
    let mynd, w, h, loka = () => {};
    try { mynd = await createImageBitmap(blob, { imageOrientation: 'from-image' }); w = mynd.width; h = mynd.height; loka = () => mynd.close && mynd.close(); }
    catch (_) {
      const u = URL.createObjectURL(blob); mynd = new Image(); mynd.src = u;
      try { await mynd.decode(); } catch (e) { URL.revokeObjectURL(u); throw new Error('skráin er ekki mynd sem síminn getur lesið'); }
      w = mynd.naturalWidth; h = mynd.naturalHeight; loka = () => URL.revokeObjectURL(u);
    }
    const s = Math.min(1, mest / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(mynd, 0, 0, c.width, c.height); loka();
    const ut = await new Promise((r) => c.toBlob(r, 'image/jpeg', gaedi));
    if (!ut) throw new Error('ekki tókst að minnka myndina');
    return { blob: ut, w: c.width, h: c.height };
  }
  async function hladaUpp(fid, Y, skra) {
    const sb = SB(); if (!sb || !sb.storage) throw new Error('ekkert samband við geymsluna');
    const m = await minnka(skra, 1600, 0.8), slod = (+fid) + '/' + Y + '_' + slembi() + '.jpg';
    const r = await sb.storage.from(FATA).upload(slod, m.blob, { contentType: 'image/jpeg', upsert: false });
    if (r.error) throw r.error;
    _url.set(slod, { u: URL.createObjectURL(m.blob), t: Infinity });
    return slod;
  }
  async function eydaMyndum(fid, listi) {
    const L = listi.filter((p) => p.indexOf((+fid) + '/') === 0); if (!L.length) return;
    try { const r = await SB().storage.from(FATA).remove(L); if (r.error) throw r.error; } catch (e) { console.warn('[591] eyða mynd', (e && e.message) || e); }
  }
  // Fyrir PDF (592): mynd → { url, w, h }; null bregðist hún, svo ein mynd stöðvi aldrei skýrsluna
  async function myndGogn(slod) {
    try {
      const r = await SB().storage.from(FATA).download(slod); if (r.error) throw r.error;
      const m = await minnka(r.data, 1000, 0.74);
      const url = await new Promise((ok, nei) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = nei; f.readAsDataURL(m.blob); });
      return { url, w: m.w, h: m.h };
    } catch (e) { console.warn('[591] mynd í skýrslu', slod, (e && e.message) || e); return null; }
  }
  async function fyllaMyndir(sec) {
    const els = [...sec.querySelectorAll('img[data-mynd]')];
    const vantar = [...new Set(els.map((e) => e.dataset.mynd))].filter((p) => !_url.has(p) || _url.get(p).t < Date.now());
    const setja = () => els.forEach((e) => { const x = _url.get(e.dataset.mynd); if (x && e.getAttribute('src') !== x.u) e.src = x.u; });
    setja();
    if (!vantar.length || !SB()) return;
    try {
      const r = await SB().storage.from(FATA).createSignedUrls(vantar, 3600); if (r.error) throw r.error;
      (r.data || []).forEach((d) => { if (d.signedUrl) _url.set(d.path, { u: d.signedUrl, t: Date.now() + 3300000 }); });
      setja();
    } catch (e) { console.warn('[591] myndir', (e && e.message) || e); }
  }

  /* ── SKÝRSLURÖÐIN (sama röð aðgerða og 543: PDF → röð → eldra PDF burt) ──────────────────────────────────── */
  async function samstillaSkjal(fid, g, vf, k, sk) {
    const sb = SB(); if (!sb) throw new Error('ekkert samband við grunninn');
    const ex = await sb.from('customer_documents').select('id,storage_path').eq('fyrirtaeki_id', fid).eq('doc_type', KERFI).eq('found_by', FOUND_BY).eq('skyrsla_vidbot->>k', String(k)).order('id', { ascending: true });
    if (ex.error) throw ex.error;
    const ids = (ex.data || []).map((r) => r.id), gomlu = (ex.data || []).map((r) => r.storage_path).filter(Boolean);
    const PDF = window.NeydarSkyrslaPdf || null, rod = skjalRod(fid, g.co, vf, k, sk);
    if (!rod) {
      if (ids.length) { const d = await sb.from('customer_documents').delete().in('id', ids).eq('found_by', FOUND_BY); if (d.error) throw d.error; }
      if (PDF) for (const sp of gomlu) await PDF.eyda(sp, fid);
      return null;
    }
    let villa = null, id; rod.storage_path = null;
    if (PDF) { try { rod.storage_path = await PDF.vista(fid, rod, { co: g.co, k: String(k), manudur: g.thj && g.thj.manudur ? +g.thj.manudur : null }); } catch (e) { villa = (e && e.message) || String(e); } }
    else villa = 'PDF-smiðurinn (592) er ekki hlaðinn';
    try {
      if (ids.length) {
        const u = await sb.from('customer_documents').update(rod).eq('id', ids[0]).select('id'); if (u.error) throw u.error;
        if (!u.data || !u.data.length) throw new Error('skýrsluröðin uppfærðist ekki');
        if (ids.length > 1) { const d = await sb.from('customer_documents').delete().in('id', ids.slice(1)).eq('found_by', FOUND_BY); if (d.error) throw d.error; }
        id = ids[0];
      } else {
        const i = await sb.from('customer_documents').insert(rod).select('id'); if (i.error) throw i.error;
        if (!i.data || !i.data.length) throw new Error('innsetning skýrsluraðar skilaði engu');
        id = i.data[0].id;
      }
    } catch (e) { if (rod.storage_path && PDF) await PDF.eyda(rod.storage_path, fid); throw e; }
    if (PDF) for (const sp of gomlu) if (sp !== rod.storage_path) await PDF.eyda(sp, fid);
    return { id, pdf: rod.storage_path, villa };
  }

  /* ── VISTUN ─────────────────────────────────────────────────────────────────────────────────────────────── */
  const _timi = new Map(), _igangi = new Map();
  async function skrifa(fid, patch) {
    if (!AS() || !AS().save) throw new Error('Stillingar appsins eru ekki tilbúnar. Endurhlaðið síðuna.');
    if ((await AS().save({ [KEY]: { [String(fid)]: patch } })) === false) throw new Error('Vistun mistókst. Reyndu aftur.');
  }
  function sjalfvista(fid, Y, strax) {
    const l = lyk(fid, Y); clearTimeout(_timi.get(l));
    _timi.set(l, setTimeout(() => {
      _timi.delete(l);
      const d = _drog.get(l); if (!d) return;
      const skrift = Object.assign(hreinsa(skUr(d)), { t: new Date().toISOString() });
      const fyrri = _igangi.get(l) || Promise.resolve();
      const p = fyrri.then(() => skrifa(fid, { drog: { [String(Y)]: skrift } })).then(() => { const g = _m.get(fid); if (g) g.vf.drog = Object.assign({}, g.vf.drog, { [String(Y)]: skrift }); merkiStodu(fid, Y, 'Drög geymd'); })
        .catch((e) => { console.warn('[591] drög', e); merkiStodu(fid, Y, 'Drögin geymdust ekki. Ýttu á Vista skoðun.', true); });
      _igangi.set(l, p);
    }, strax ? 50 : 3000));
  }
  function merkiStodu(fid, Y, texti, villa) {
    const sec = document.getElementById(ID); if (!sec || +sec.dataset.fid !== fid || arAf(fid) !== Y) return;
    const el = sec.querySelector('.ne-stodutexti'); if (el) { el.textContent = texti; el.classList.toggle('villa', !!villa); }
  }
  async function vista(fid, breyting) {
    const g = await lesa(fid, true); if (!g) throw new Error('ekkert samband við grunninn');
    const vf = vfUr(blobAf(fid)), patch = {};
    let skjalVilla = null, pdfVilla = null, burt = [];
    if (breyting.kerfi) { Object.assign(vf.kerfi, breyting.kerfi); patch.kerfi = Object.assign({}, breyting.kerfi); }
    if (breyting.skodun) {
      const k = String(breyting.skodun.k), l = lyk(fid, k);
      clearTimeout(_timi.get(l)); _timi.delete(l); await (_igangi.get(l) || null);   // sjálfvistun má ekki lenda á eftir þessari
      const adur = vf.skodanir[k] || {}, sk = hreinsa(Object.assign(skUr(Object.assign({}, adur, breyting.skodun.g)), { vistad: new Date().toISOString(), af: notandi() }));
      const nu = new Set(allarMyndir(sk));
      burt = [...new Set([...allarMyndir(skUr(adur)), ...allarMyndir(skUr(vf.drog[k]))])].filter((p) => !nu.has(p));
      const sv = sk.svaedi.filter((x) => x.st.trim()).map((x) => ({ st: x.st, fj: x.fj }));
      if (sv.length) { vf.kerfi.svaedi = sv; patch.kerfi = Object.assign({}, patch.kerfi, { svaedi: sv }); }
      try { const s = await samstillaSkjal(fid, g, vf, k, sk); sk.doc_id = s ? s.id : null; sk.pdf = s ? s.pdf : null; if (s && s.villa) pdfVilla = s.villa; }
      catch (e) { skjalVilla = (e && e.message) || String(e); }
      patch.skodanir = { [k]: sk }; patch.drog = { [k]: null };
      vf.skodanir = Object.assign({}, vf.skodanir, { [k]: adur.verd ? Object.assign({}, sk, { verd: adur.verd }) : sk }); vf.drog = Object.assign({}, vf.drog, { [k]: null });
    }
    if (!Object.keys(patch).length) return { ok: true };
    await skrifa(fid, patch);
    if (burt.length) await eydaMyndum(fid, burt);
    let thj = g.thj;
    if (breyting.skodun) { try { const n = await lesa(fid, true); if (n) thj = n.thj; } catch (_) {} }
    _m.set(fid, { thj, co: g.co, vf, t: Date.now() });
    try { document.dispatchEvent(new CustomEvent('ne591:uppfaert', { detail: { fid, lesid: true } })); } catch (_) {}
    if (skjalVilla) toast('⚠ Skoðunin vistaðist en skýrslan ekki: ' + skjalVilla); else if (pdfVilla) toast('⚠ Skoðunin vistaðist en PDF-skýrslan ekki: ' + pdfVilla);
    return { ok: true, skjalVilla, pdfVilla };
  }

  /* ── REIKNINGUR (546) ───────────────────────────────────────────────────────────────────────────────────── */
  async function vistaVerd(fid, k, verd) {
    await skrifa(fid, { skodanir: { [k]: { verd } } });
    const g = _m.get(fid); if (g) g.vf.skodanir = Object.assign({}, g.vf.skodanir, { [k]: Object.assign({}, g.vf.skodanir[k] || {}, { verd }) });
    return true;
  }
  // Hreint: talin ljós → liðir verðlistans. Akstur og skýrslugerð aðeins þegar verðlistinn á verð fyrir þau.
  const sjalfLinur = (sk) => [{ lid: 'ne-ljos', qty: alls(sk), nafn: 'Skoðun neyðarljóss / útljóss' }, { lid: 'ne-akstur', qty: 1, nafn: 'Akstur', adeinsMedVerdi: true }, { lid: 'ne-skyrsla', qty: 1, nafn: 'Skýrslugerð', adeinsMedVerdi: true }];
  function festaReikning(sec, fid) {
    const el = sec.querySelector('.ne-sr'), SR = window.SkyrslaReikningur, g = _m.get(fid); if (!el || !SR || !SR.festa || !g) return;
    const Y = arAf(fid), k = String(Y), sk = syna(fid, Y, g.vf).sk, v = g.vf.skodanir[k] || {};
    SR.festa(el, { kerfi: KERFI, kerfisheiti: 'Neyðarlýsing', fid, k, heiti: 'Skoðun ' + Y, listi: 'neydarljos', verd: v.verd || null, sjalf: sjalfLinur(sk), nafn: (g.co && g.co.nafn) || '', madur: sk.madur || '',
      skyrsla: { til: !!v.doc_id, slod: v.pdf && window.NeydarSkyrslaPdf ? NeydarSkyrslaPdf.slod(v.pdf) : null, texti: 'Skoðunarskýrsla', vantarTxt: 'Skýrslan verður til þegar skoðunin er vistuð með skoðunardegi.' },
      vista: (verd) => vistaVerd(fid, k, verd),
      vidvaranir: () => { const s = document.getElementById(ID); return s && +s.dataset.fid === fid && arAf(fid) === Y ? athuga(s, fid) : []; },
      klara: async () => {   // óvistaðar breytingar á skoðuninni vistast fyrst
        if (_upp.get(fid) > 0) throw new Error('myndir eru enn að hlaðast upp');
        const s = document.getElementById(ID); if (!s || +s.dataset.fid !== fid || arAf(fid) !== Y || !_drog.has(lyk(fid, Y))) return;
        await vista(fid, { skodun: { k: Y, g: safna(s, fid) } }); _drog.delete(lyk(fid, Y)); teikna(s, fid, true);
      } });
  }

  /* ── ÚTLIT ──────────────────────────────────────────────────────────────────────────────────────────────── */
  function css() {
    if (document.getElementById(ID + '-css')) return;
    const st = document.createElement('style'); st.id = ID + '-css'; const R = '#' + ID, F = R + ' :is(.ne-kerfi,.ne-bd)';   // F: aðeins reitir formsins, ekki reikningsspjaldsins
    st.textContent = [
      R + '{background:#fff;border-radius:0 0 14px 14px;color:#11141c;font:400 15px/1.4 ' + SANS + ';overflow:hidden;container-type:inline-size}',
      R + ' .ne-tvo{display:grid;grid-template-columns:minmax(0,1fr) minmax(380px,440px);align-items:start}', R + ' .ne-sr{padding:14px 18px 18px;min-width:0}',
      '@container (max-width:1150px){' + R + ' .ne-tvo{grid-template-columns:minmax(0,1fr)}}',
      R + ' .ne-haus{display:flex;align-items:center;gap:8px 10px;flex-wrap:wrap;padding:14px 18px;background:' + MALMUR + '}',
      R + ' .ne-haus .h{font:700 20px/1.1 ' + SANS + '!important;color:#fff!important;margin-right:6px}',
      R + ' .ne-pill{font:600 13px ' + SANS + ';border-radius:99px;padding:4px 11px;color:#fff!important;background:rgba(0,0,0,.34);box-shadow:inset 0 0 0 1px rgba(255,255,255,.28)}',
      R + ' .ne-rod{display:flex;flex-wrap:wrap;gap:10px 12px;align-items:flex-end}',
      R + ' .ne-kerfi{padding:12px 18px;background:#eef5f5;border-bottom:1px solid #cfe0e0}',
      R + ' .ne-bd{padding:12px 18px 18px;display:flex;flex-direction:column;gap:12px}',
      R + ' label.r{display:flex;flex-direction:column;gap:4px;font:600 13px ' + SANS + ';color:#33474a;flex:1 1 180px;min-width:0}',
      R + ' label.r.t{flex:0 0 112px}',
      F + ' input:not([type=file]),' + F + ' select,' + F + ' textarea{font:500 16px ' + SANS + ';color:#11141c;background:#fff;border:1px solid #a9bfc0;border-radius:8px;padding:8px 10px;width:100%;box-sizing:border-box;min-height:46px}',
      F + ' textarea{min-height:84px;resize:vertical}',
      R + ' :is(input,select,textarea,button,a):focus-visible,' + R + ' .ne-mynd:focus-within{outline:3px solid #14a0a6;outline-offset:1px}',
      R + ' .ne-h{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;font:700 17px ' + SANS + ';color:#0a3b3f;border-bottom:2px solid #14696d;padding-bottom:4px;margin-top:8px}',
      R + ' .ne-h small{font:500 13px ' + SANS + ';color:#4d6062}', R + ' .ne-h .sam{margin-left:auto;font:700 16px ' + SANS + ';color:#0a3b3f}',
      R + ' .ne-l{border:1px solid #cddcdc;border-radius:10px;padding:10px;background:#f9fcfc;display:flex;flex-direction:column;gap:8px}',
      R + ' .ne-l.ath{border-color:#c0452c;background:#fff8f6}',
      R + ' .ne-b,' + R + ' .ne-mynd{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:46px;min-width:46px;padding:0 13px;border:1px solid #7fa3a5;border-radius:8px;background:#fff;color:#0a3b3f!important;font:600 15px ' + SANS + ';cursor:pointer;box-sizing:border-box}',
      R + ' .ne-mynd{position:relative;overflow:hidden}', R + ' .ne-mynd input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;font-size:0}',
      R + ' .ne-b.x{color:#9a1f1f!important;border-color:#d3aaaa;margin-left:auto}',
      R + ' .ne-val{display:inline-flex;border:1px solid #7fa3a5;border-radius:8px;overflow:hidden}',
      R + ' .ne-val button{border:0;border-right:1px solid #cddcdc;background:#fff;color:#23383a;min-height:44px;padding:0 15px;font:600 15px ' + SANS + ';cursor:pointer}', R + ' .ne-val button:last-child{border-right:0}',
      R + ' .ne-val button[aria-pressed="true"][data-v="ok"]{background:#16703a;color:#fff}', R + ' .ne-val button[aria-pressed="true"][data-v="ath"]{background:#a83018;color:#fff}',
      R + ' .ne-myndir{display:flex;flex-wrap:wrap;gap:8px}', R + ' .ne-myndir:empty{display:none}',
      R + ' .ne-th{position:relative;width:132px;height:99px;border-radius:8px;overflow:hidden;background:#dfe9e9}', R + ' .ne-th img{width:100%;height:100%;object-fit:cover;display:block;cursor:zoom-in}',
      R + ' .ne-th button{position:absolute;top:0;right:0;width:44px;height:44px;border:0;border-radius:0 0 0 10px;background:rgba(10,20,22,.78);color:#fff;font:700 20px ' + SANS + ';cursor:pointer}',
      R + ' .ne-fot{display:flex;align-items:center;gap:10px 14px;flex-wrap:wrap}',
      R + ' .ne-vista{border:0;border-radius:9px;min-height:50px;padding:0 26px;background:#0f5559;color:#fff!important;font:700 16px ' + SANS + ';cursor:pointer}', R + ' .ne-vista:disabled{opacity:.6}',
      R + ' .ne-stodutexti{font:500 14px ' + SANS + ';color:#33474a}', R + ' .ne-stodutexti.villa{color:#a01818;font-weight:700}',
      R + ' .ne-fot a{color:#0f5559;font-weight:700;min-height:44px;display:inline-flex;align-items:center}',
      R + ' .ne-vis{font:400 14px/1.45 ' + SANS + ';color:#4d6062;margin:0}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }
  const valH = (hvad, v, L) => '<span class="ne-val" data-val="' + hvad + '">' + L.map((x) => '<button type="button" data-v="' + x[0] + '" aria-pressed="' + (v === x[0]) + '">' + x[1] + '</button>').join('') + '</span>';
  const myndT = '<label class="ne-mynd">Taka mynd<input type="file" accept="image/*" capture="environment" data-inn="1"></label><label class="ne-mynd">Velja myndir<input type="file" accept="image/*" multiple data-inn="1"></label>';
  const myndirH = (L) => '<div class="ne-myndir">' + L.map((p) => '<span class="ne-th"><img data-mynd="' + esc(p) + '" alt="Mynd úr skoðun"><button type="button" data-ne="mynd-burt" data-p="' + esc(p) + '" aria-label="Fjarlægja mynd">×</button></span>').join('') + '</div>';
  const inn = (heiti, f, v, auka, kl) => '<label class="r' + (kl ? ' ' + kl : '') + '">' + heiti + '<input data-f="' + f + '" value="' + esc(v == null ? '' : v) + '" autocomplete="off" ' + (auka || 'type="text"') + '></label>';
  const TALA = 'type="number" min="0" inputmode="numeric"';

  function html(fid, g) {
    const vf = g.vf, k = vf.kerfi, t = g.thj || {}, Y = arAf(fid), { sk, drog } = syna(fid, Y, vf), s = stada(fid) || {}, n = alls(sk);
    const pdf = sk.pdf && window.NeydarSkyrslaPdf ? NeydarSkyrslaPdf.slod(sk.pdf) : '';
    return '<div class="ne-haus"><div class="h">Neyðarlýsing</div><span class="ne-pill">Í þjónustu' + (t.fra ? ' frá ' + esc(dmy(t.fra)) : '') + '</span>' + (s.man ? '<span class="ne-pill">skoðunarmánuður ' + s.man + '</span>' : '') +
        '<span class="ne-pill">' + (s.sidast ? 'síðast skoðað ' + s.sidast : 'engin skoðun skráð enn') + '</span></div>' +
      '<div class="ne-kerfi ne-rod"><label class="r">Tegund kerfis<select data-k="tegund"><option value="">Óskráð</option>' + Object.keys(TEG).map((x) => '<option value="' + x + '"' + (k.tegund === x ? ' selected' : '') + '>' + TEG[x] + '</option>').join('') + '</select></label>' +
        '<label class="r">Teikninganúmer<input type="text" data-k="teikning" value="' + esc(k.teikning) + '" autocomplete="off"></label><label class="r">Löggilding (rafverktaki)<input type="text" data-k="loggilding" value="' + esc(k.loggilding) + '" autocomplete="off"></label></div>' +
      '<div class="ne-fm"></div>' +
      '<div class="ne-tvo"><div class="ne-bd" data-ar="' + Y + '"><div class="ne-rod"><button type="button" class="ne-b" data-ne="ar" data-d="-1" aria-label="Fyrra ár">‹</button><b style="font-size:20px;align-self:center">Skoðun ' + Y + '</b><button type="button" class="ne-b" data-ne="ar" data-d="1" aria-label="Næsta ár">›</button>' +
        '<label class="r">Skoðunardagur<input type="date" data-s="dags" value="' + esc(sk.dags) + '"></label><label class="r">Skoðunarmaður<input type="text" data-s="madur" value="' + esc(sk.madur) + '" autocomplete="off"></label></div>' +
      '<div class="ne-h">Ljós eftir hæðum og svæðum<small>Prófunarreitir mega vera auðir ef aðeins var sjónskoðað.</small><span class="sam">' + n + ' ljós</span></div>' +
      sk.svaedi.map((x) => '<div class="ne-l' + (x.v === 'ath' ? ' ath' : '') + '" data-l="svaedi" data-id="' + esc(x.id) + '"><div class="ne-rod">' + inn('Hæð / svæði', 'st', x.st, 'type="text" placeholder="t.d. 1. hæð"') + inn('Fjöldi ljósa', 'fj', x.fj, TALA, 't') + inn('Kveiking, í lagi', 'kv', x.kv, TALA, 't') + inn('60 mín., í lagi', 'm60', x.m60, TALA, 't') + inn('Minnst lux', 'lux', x.lux, 'type="text" inputmode="decimal"', 't') +
        '</div><div class="ne-rod">' + valH('v', x.v, [['ok', 'Í lagi'], ['ath', 'Frávik']]) + myndT + '<button type="button" class="ne-b x" data-ne="burt" aria-label="Fjarlægja svæði">Fjarlægja</button></div>' + myndirH(x.myndir) + '</div>').join('') +
      '<div class="ne-rod"><button type="button" class="ne-b" data-ne="svaedi">+ Bæta við svæði</button><label class="r t">Frá hæð<input ' + TALA.replace('min="0" ', '') + ' data-fy="fra" value="1"></label><label class="r t">Til hæðar<input ' + TALA.replace('min="0" ', '') + ' data-fy="til"></label><button type="button" class="ne-b" data-ne="haedir">+ Bæta við hæðum</button></div>' +
      '<div class="ne-h">Frávik og bilanir</div>' +
      sk.fravik.map((x) => '<div class="ne-l" data-l="fravik" data-id="' + esc(x.id) + '"><div class="ne-rod">' + inn('Ljósnúmer', 'nr', x.nr, 'type="text" placeholder="t.d. L-16"', 't') + inn('Nákvæm staðsetning', 'st', x.st) + inn('Lýsing á bilun', 'lys', x.lys) + inn('Úrbótum lokið', 'lokid', x.lokid, 'type="date"') +
        '</div><div class="ne-rod">' + myndT + '<button type="button" class="ne-b x" data-ne="burt" aria-label="Fjarlægja frávik">Fjarlægja</button></div>' + myndirH(x.myndir) + '</div>').join('') +
      '<div><button type="button" class="ne-b" data-ne="fravik">+ Bæta við fráviki</button></div>' +
      '<div class="ne-h">Aðrar myndir og athugasemdir</div><div data-l="almennt" class="ne-l"><div class="ne-rod">' + myndT + '</div>' + myndirH(sk.myndir) + '</div>' +
      '<label class="r">Almennar athugasemdir<textarea data-s="nota" placeholder="Merkingar, aðgengi, viðhaldsþörf">' + esc(sk.nota) + '</textarea></label>' +
      '<div class="ne-rod" data-nid="1"><b style="align-self:center">Niðurstaða</b>' + valH('nid', sk.nid, [['ok', 'Í lagi'], ['ath', 'Þarfnast úrbóta']]) + '</div>' +
      '<div class="ne-fot"><button type="button" class="ne-vista" data-ne="vista">Vista skoðun</button>' + (drog ? '<button type="button" class="ne-b" data-ne="haetta">Hætta við breytingar</button>' : '') + (pdf ? '<a href="' + esc(pdf) + '" target="_blank" rel="noopener">Opna skýrslu (PDF)</a>' : '') +
        '<span class="ne-stodutexti" role="status">' + (drog ? 'Drög, ekki orðin að skýrslu' : sk.vistad ? (sk.dags ? 'Skýrsla vistuð ' : 'Undirbúningur vistaður ') + dmy(sk.vistad) + (sk.af ? ', ' + esc(sk.af) : '') : '') + '</span></div>' +
      '<p class="ne-vis">Drög geymast sjálfkrafa. Skýrslan verður til og birtist viðskiptavininum í Þjónustugáttinni þegar þú vistar með skoðunardegi. Staðfesting til slökkviliðs (Fylgiblað 1) er sér skjal, undirritað af rafvirkjameistara.</p></div><div class="ne-sr"></div></div>';
  }

  /* ── INNSLÁTTUR ─────────────────────────────────────────────────────────────────────────────────────────── */
  function safna(sec, fid) {
    const Y = arAf(fid), g = _m.get(fid); if (!g) return null;
    const d = syna(fid, Y, g.vf).sk;
    sec.querySelectorAll('[data-s]').forEach((e) => { d[e.dataset.s] = e.value; });
    ['svaedi', 'fravik'].forEach((L) => d[L].forEach((x) => {
      const el = sec.querySelector('[data-l="' + L + '"][data-id="' + x.id + '"]'); if (!el) return;
      el.querySelectorAll('[data-f]').forEach((e) => { x[e.dataset.f] = e.value; });
      if (L === 'svaedi') { const p = el.querySelector('[data-val="v"] [aria-pressed="true"]'); x.v = p ? p.dataset.v : ''; }
    }));
    const p = sec.querySelector('[data-nid] [aria-pressed="true"]'); d.nid = p ? p.dataset.v : '';
    return skUr(d);
  }
  function geyma(sec, fid) { const d = safna(sec, fid); if (d) { _drog.set(lyk(fid, arAf(fid)), d); sjalfvista(fid, arAf(fid)); } return d; }

  function athuga(sec, fid) {
    const s = hreinsa(safna(sec, fid)), L = [], Y = arAf(fid), n = new Date(), nu = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
    const q = (x) => () => { const e = document.getElementById(ID); return e && e.querySelector(x); }, lina = (x) => q('[data-id="' + x.id + '"]');
    if (!s.dags) L.push({ t: 'Skoðunardag vantar', nanar: 'Án hans vistast þetta sem undirbúningur og engin skýrsla verður til.', el: q('[data-s="dags"]') });
    else { if (s.dags > nu) L.push({ t: 'Skoðunardagur er fram í tímann', el: q('[data-s="dags"]') }); if (+s.dags.slice(0, 4) !== Y) L.push({ t: 'Skoðunardagur er ekki á árinu ' + Y, el: q('[data-s="dags"]') }); }
    if (!s.madur.trim()) L.push({ t: 'Skoðunarmann vantar', nanar: 'Nafnið prentast á skýrsluna.', el: q('[data-s="madur"]') });
    if (!alls(s)) L.push({ t: 'Enginn fjöldi ljósa er skráður', el: q('[data-f="fj"]') });
    s.svaedi.forEach((x) => {
      const h = x.st.trim() || 'Ónefnt svæði';
      if (!x.v) L.push({ t: h + ': ekki merkt Í lagi eða Frávik', el: lina(x) });
      if (x.fj != null && ((x.kv != null && x.kv > x.fj) || (x.m60 != null && x.m60 > x.fj))) L.push({ t: h + ': fleiri ljós í lagi en eru á svæðinu', el: lina(x) });
      if (x.v === 'ok' && x.fj != null && ((x.kv != null && x.kv < x.fj) || (x.m60 != null && x.m60 < x.fj))) L.push({ t: h + ': merkt Í lagi en ekki stóðust öll ljós prófun', el: lina(x) });
    });
    const op = s.fravik.filter((x) => !x.lokid);
    if (s.svaedi.some((x) => x.v === 'ath') && !s.fravik.length) L.push({ t: 'Svæði er merkt Frávik en ekkert frávik er skráð', el: q('[data-ne="fravik"]') });
    if (!s.nid) L.push({ t: 'Niðurstöðu vantar', el: q('[data-nid]') });
    else if (s.nid === 'ok' && (op.length || s.svaedi.some((x) => x.v === 'ath'))) L.push({ t: 'Niðurstaðan er „Í lagi“ en opin frávik eru skráð', el: q('[data-nid]') });
    return L;
  }

  // Myndin fer á rétta línu þótt önnur síða eða annað ár sé opið þegar upphleðslunni lýkur
  function baetaMynd(fid, Y, hvar, id, slod) {
    const g = _m.get(fid), sec = document.getElementById(ID); if (!g) return;
    const d = sec && +sec.dataset.fid === fid && arAf(fid) === Y ? safna(sec, fid) : syna(fid, Y, g.vf).sk;
    const x = hvar === 'almennt' ? d : (d[hvar].find((r) => r.id === id) || d);
    x.myndir.push(slod); _drog.set(lyk(fid, Y), d); sjalfvista(fid, Y, true);
  }
  async function takaVidMyndum(sec, fid, inntak) {
    const skrar = [...inntak.files], l = inntak.closest('[data-l]'), Y = arAf(fid); inntak.value = '';
    if (!skrar.length || !l) return;
    const hvar = l.dataset.l, id = l.dataset.id || '';
    geyma(sec, fid);   // línan á að vera til í drögunum áður en beðið er eftir netinu
    const plass = HAMARK_MYNDA - l.querySelectorAll('.ne-th').length, L = skrar.slice(0, Math.max(0, plass)); let nei = 0;
    if (L.length < skrar.length) toast('Mest ' + HAMARK_MYNDA + ' myndir á hverja línu');
    _upp.set(fid, (_upp.get(fid) || 0) + L.length);
    for (let i = 0; i < L.length; i++) {
      merkiStodu(fid, Y, 'Hleð upp mynd ' + (i + 1) + ' af ' + L.length);
      try { baetaMynd(fid, Y, hvar, id, await hladaUpp(fid, Y, L[i])); } catch (e) { nei++; console.warn('[591] upphleðsla', e); }
      _upp.set(fid, _upp.get(fid) - 1);
    }
    const nu = document.getElementById(ID); if (nu && +nu.dataset.fid === fid && arAf(fid) === Y) { geyma(nu, fid); teikna(nu, fid, true); }
    if (nei) alert(nei + (nei === 1 ? ' mynd fór ekki upp.' : ' myndir fóru ekki upp.') + ' Athugaðu sambandið og veldu aftur.');
  }
  function staekka(slod) {
    const x = _url.get(slod); if (!x) return;
    const d = document.createElement('dialog');
    d.style.cssText = 'border:0;padding:0;background:#0b0f10;max-width:96vw;max-height:94vh;border-radius:10px';
    d.innerHTML = '<img src="' + esc(x.u) + '" alt="Mynd úr skoðun" style="display:block;max-width:96vw;max-height:84vh;margin:auto"><button type="button" style="width:100%;min-height:50px;border:0;background:#0f5559;color:#fff;font:700 16px ' + SANS.replace(/"/g, '') + '">Loka</button>';
    d.addEventListener('click', () => d.close()); d.addEventListener('close', () => d.remove());
    document.body.appendChild(d); d.showModal();
  }

  function tengja(sec) {
    sec.addEventListener('input', (e) => {
      const fid = +sec.dataset.fid; if (!fid || e.target.closest('.ne-kerfi,.ne-sr,.ne-fm') || e.target.dataset.fy || e.target.dataset.inn) return;
      const d = geyma(sec, fid); if (!d) return;
      const sam = sec.querySelector('.ne-h .sam'); if (sam) sam.textContent = alls(d) + ' ljós';
      if (e.target.dataset.f === 'fj') festaReikning(sec, fid);   // reikningurinn fylgir talningunni um leið
      merkiStodu(fid, arAf(fid), 'Geymi drög');
    });
    sec.addEventListener('change', async (e) => {
      const fid = +sec.dataset.fid; if (!fid) return;
      if (e.target.dataset.inn) { takaVidMyndum(sec, fid, e.target); return; }
      const el = e.target.closest('.ne-kerfi [data-k]'); if (!el) return;
      try { await vista(fid, { kerfi: { [el.dataset.k]: el.value } }); toast('✓ Vistað'); } catch (err) { alert('Vistun mistókst: ' + ((err && err.message) || err)); }
    });
    sec.addEventListener('click', async (e) => {
      const fid = +sec.dataset.fid; if (!fid) return;
      const im = e.target.closest('img[data-mynd]'); if (im) { staekka(im.dataset.mynd); return; }
      const vb = e.target.closest('.ne-val button');
      if (vb) {
        const on = vb.getAttribute('aria-pressed') === 'true';
        vb.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false')); if (!on) vb.setAttribute('aria-pressed', 'true');
        const l = vb.closest('.ne-l'); if (l) l.classList.toggle('ath', !on && vb.dataset.v === 'ath');
        geyma(sec, fid); return;
      }
      const b = e.target.closest('[data-ne]'); if (!b) return;
      const hvad = b.dataset.ne, Y = arAf(fid), l = b.closest('[data-l]');
      if (hvad === 'ar') { if (_drog.has(lyk(fid, Y))) geyma(sec, fid); _ar.set(fid, Y + (+b.dataset.d)); teikna(sec, fid, true); return; }
      if (hvad === 'vista') {
        if (b.disabled) return;
        if (_upp.get(fid) > 0) { toast('Myndir eru enn að hlaðast upp. Augnablik.'); return; }
        if (window.Vidvaranir && !(await Vidvaranir.spyrja('ne:' + fid + ':' + Y, athuga(sec, fid), { titill: 'Áður en skoðunin er vistuð', afram: 'Vista samt' }))) return;
        const d = safna(sec, fid); b.disabled = true; b.textContent = 'Vistar';
        try { const r = await vista(fid, { skodun: { k: Y, g: d } }); _drog.delete(lyk(fid, Y)); if (!r.skjalVilla && !r.pdfVilla) toast(d.dags ? '✓ Skýrslan er vistuð og komin í gáttina' : '✓ Vistað sem undirbúningur'); }
        catch (err) { alert('Vistun mistókst: ' + ((err && err.message) || err)); }
        teikna(sec, fid, true); return;
      }
      if (hvad === 'haetta') {
        if (!window.confirm('Henda óvistuðum breytingum á skoðun ' + Y + '?')) return;
        const g = _m.get(fid), d = safna(sec, fid), vist = new Set(allarMyndir(skUr(g.vf.skodanir[String(Y)])));
        clearTimeout(_timi.get(lyk(fid, Y))); await (_igangi.get(lyk(fid, Y)) || null);
        try { await skrifa(fid, { drog: { [String(Y)]: null } }); } catch (err) { alert((err && err.message) || err); return; }
        g.vf.drog = Object.assign({}, g.vf.drog, { [String(Y)]: null }); _drog.delete(lyk(fid, Y));
        await eydaMyndum(fid, allarMyndir(d).filter((p) => !vist.has(p))); teikna(sec, fid, true); return;
      }
      const d = safna(sec, fid); if (!d) return;
      if (hvad === 'svaedi') d.svaedi.push({ id: nyId() });
      else if (hvad === 'fravik') d.fravik.push({ id: nyId() });
      else if (hvad === 'haedir') {
        const f = (q) => sec.querySelector('[data-fy="' + q + '"]'); if (f('til').value === '') { f('til').focus(); toast('Sláðu inn efstu hæðina'); return; }
        d.svaedi = haedir(hreinsa(d).svaedi, f('fra').value || 1, f('til').value);
      } else if (hvad === 'burt' && l) d[l.dataset.l] = d[l.dataset.l].filter((x) => x.id !== l.dataset.id);   // myndirnar hverfa úr fötunni við vistun
      else if (hvad === 'mynd-burt' && l) { const x = l.dataset.l === 'almennt' ? d : d[l.dataset.l].find((r) => r.id === l.dataset.id); if (x) x.myndir = x.myndir.filter((p) => p !== b.dataset.p); }
      _drog.set(lyk(fid, Y), skUr(d)); sjalfvista(fid, Y); teikna(sec, fid, true);
      if (hvad === 'svaedi' || hvad === 'fravik') { const n = sec.querySelectorAll('[data-l="' + hvad + '"]'); const i = n.length && n[n.length - 1].querySelector('input'); if (i) i.focus(); }
    });
  }

  function teikna(sec, fid, thvinga) {
    const g = _m.get(fid); if (!g) return;
    const a = document.activeElement;
    if (!thvinga && ((a && sec.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || _upp.get(fid) > 0)) return;
    const h = html(fid, g);
    if (sec._h !== h || thvinga) { const aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(sec) : null; sec._h = h; sec.innerHTML = h; if (aftur) aftur(); }
    fyllaMyndir(sec);
    festaReikning(sec, fid);
    festaFylgimyndir(sec, fid);
  }
  // Fylgimyndir þjónustunnar (590): SÖMU myndir og á spjaldi neyðarlýsingar í „Kerfi og þjónusta“, ekki afrit. Þaðan koma
  // staðfestingar- og athugasemdaskýrslan. Skoðunarskýrslan hér fyrir neðan er sér skjal með sínar myndir.
  function festaFylgimyndir(sec, fid) {
    const el = sec.querySelector('.ne-fm'), T = window.ThjonustuFylgimyndir; if (!el || !T) return;
    const h = T.html(fid, KERFI);
    if (el._h === h && el.firstElementChild) return;
    el._h = h; el.innerHTML = h; T.hydrate(el);
  }

  /* ── FESTING Á PRÓFÍLINN (sama mynstur og 543) ──────────────────────────────────────────────────────────── */
  const _lesid = new Map();
  async function festa() {
    const main = document.getElementById('companies-main');
    if (!main || !main.querySelector(':scope > .co-banner')) return;
    const fid = opidFid(); if (!fid) return;
    let g = _m.get(fid);
    if (!g || Date.now() - g.t > 60000) {
      if (_lesid.get(fid)) return;
      _lesid.set(fid, true);
      try { g = await lesa(fid, true); } catch (e) { console.warn('[591]', e); g = { thj: null, co: null, vf: vfUr(blobAf(fid)), t: Date.now() }; _m.set(fid, g); } finally { _lesid.delete(fid); }
      try { document.dispatchEvent(new CustomEvent('ne591:uppfaert', { detail: { fid, lesid: true } })); } catch (_) {}
      if (opidFid() !== fid) return festa();
    }
    let sec = document.getElementById(ID);
    if (!okkar(g)) { if (sec) sec.remove(); return; }
    css();
    if (!sec || sec.parentNode !== main) { if (sec) sec.remove(); sec = document.createElement('div'); sec.id = ID; sec.setAttribute('data-p2t', 'ne'); tengja(sec); main.appendChild(sec); }
    if (sec.dataset.fid !== String(fid)) { sec.dataset.fid = String(fid); teikna(sec, fid, true); } else teikna(sec, fid);
  }
  let _tilraunir = 0;
  function vakta() {
    const main = document.getElementById('companies-main');
    if (!main) { if (++_tilraunir < 60) setTimeout(vakta, 500); return; }
    const MO = window.__NativeMutationObserver || MutationObserver;
    new MO((ms) => { if (ms.some((m) => [...m.addedNodes, ...m.removedNodes].some((n) => n.nodeType === 1 && n.id !== ID))) festa().catch(() => {}); }).observe(main, { childList: true });
    festa().catch(() => {});
  }
  document.addEventListener('ud539:uppfaert', (e) => { const g = e && e.detail && _m.get(+e.detail.fid); if (g && !e.detail.lesid) g.t = 0; festa().catch(() => {}); });   // 534: hak við þjónustuna
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vakta); else vakta();

  window.NeydarVinnuform = { stada, festa, lesa: (fid) => lesa(+fid, true), skjalRod, vfUr, skUr, hreinsa, alls, profun, haedir, sjalfLinur, syna, myndGogn, TEG, NID, KEY, FOUND_BY, version: '591' };
  console.log('[patch-591] neyðarlýsing: þjónustuflipi + skýrsluform');
})();
