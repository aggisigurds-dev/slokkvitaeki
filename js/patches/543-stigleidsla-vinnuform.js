/* === 543 — STIGLEIÐSLA: ÞJÓNUSTUFLIPI OG SKÝRSLUFORM Á FYRIRTÆKJAPRÓFÍLNUM — 30.11.2026 ==============================
 *
 * Agnar 30.11.2026 (Center Hotels í stigleiðsluþjónustu): „síðan vantar eitthvað skýrsluform líka, veit ekki alveg [hvernig] þær
 * eiga að líta út". Tillagan (mynd, 30.11) er fyrirmyndin; þetta er hún sem vinnuform.
 *
 * HVAÐ: staður sem er í stigleiðsluþjónustu (v_thjonusta_stada: kerfi='stigleidsla', i_thjonustu) fær eigin flipa á prófílnum
 * (500: TABS 'st', KAFLAR '#_st543'). Í flipanum:
 *   · haus: í þjónustu frá · skoðunarmánuður · síðasta / næsta yfirferð (allt úr viewinu — R5/R6 í docs/GAGNALIKAN.md)
 *   · KERFIÐ (fastar upplýsingar, fylltar einu sinni): þurr/blaut, fjöldi, inntak og tæming, tengi, þrýstingur á skilti, síðasta þrýstiprófun
 *   · YFIRFERÐ ÁRSINS (ein á ári; árleg eða 5 ára): 12 skoðunaratriði (í lagi · athugasemd · á ekki við), úttök á hæðum (ein lína
 *     á hvert úttak; „Bæta við hæðum" frá–til fyrir há hús — hvert úttak er metið fyrir sig, enginn „allt í lagi"-takki), þrýstiprófun (aðeins 5 ára), niðurstaða, úrbótafrestur, afrit til slökkviliðs, nóta — eitt Vista
 *
 * GÖGN: AppSettings.stigleidsla_vinnuform[fid] (sama geymsla og 539, deepMerge á þjóni; fylki skrifast heil):
 *   { kerfi: { tegund:'thurr'|'blaut', fjoldi, inntak, tengi, thrystingur, sidasta_prof, uttok_stadir:[…] },
 *     skodanir: { "2026": { dags, madur, teg:'arleg'|'5ara', atridi:{lykill:'ok'|'ath'|'na'|''}, uttok:[{st,v,nota}], prof:{…}, nid, urbot, afrit, nota,
 *                           vistad, af, doc_id, pdf } } }
 * Þjónustuaðildin sjálf er EKKI geymd hér: hún er röð í `thjonusta` (skrifuð með thjonusta_setja úr 534) og lesin úr viewinu.
 *
 * SKÝRSLAN: yfirferð MEÐ skoðunardegi verður að skýrsluröð í customer_documents — doc_type 'stigleidsla' (CHECK leyfir hana frá
 * 30.11.2026, sql/2026-11-30_skyrsla_atburdur_ur_kerfi.sql), found_by 'vinnuform-543', ein röð per (fid, ár). Kveikjan
 * trg_cd_skyrsla_atburdur gerir röðina STRAX að atburði (stadur_atburdir, kerfi 'stigleidsla'), svo v_thjonusta_stada sýnir „skoðað",
 * árskassarnir í Rekstrarfélögum (175, línan „Leiðslur") fá grænt hak og gáttin síðustu yfirferð. PDF-ið smíðar 544
 * (StiglSkyrslaPdf) og röðin ber storage_path; bregðist það er storage_path NULL (gáttin sýnir „skjal vantar", aldrei gamalt skjal).
 * KÚNNINN SÉR skýrsluna í Þjónustugáttinni (opin gátt) um leið og vistað er með degi: skoðunarmaður og nóta fara með.
 * Yfirferð án dags er undirbúningur: vistast alltaf (ALLTAF LEYFA VISTUN) en á enga skýrsluröð.
 *
 * GÁTLISTINN er DRÖG frá Arnold (30.11.2026): byggingarreglugerð 112/2012 gr. 9.8.5 og 9.8.7 og leiðbeining HMS við 9.8.5 (árleg
 * yfirferð; þurr stigleiðsla þrýstiprófuð á 5 ára fresti). ÓSTAÐFEST og því EKKI fastsett hér: prófunarþrýstingur, tími og leyfilegt
 * þrýstifall við 5 ára prófun — reitirnir eru auðir og skoðunarmaður skráir það sem mælt var. Agnar lagar liði og orðalag.
 *
 * ÓVISTUÐ DRÖG lifa í minni (_drog) svo endurteikning (bæta við úttaki, skipta um tegund) taki aldrei innslátt; þau fara við vistun.
 * Public: window.StiglVinnuform = { stada, festa, lesa, skjalRod, vfUr, ATRIDI, NID, KEY, FOUND_BY }. Atburður: 'st543:uppfaert'.
 * ================================================================================================================ */
(() => {
  if (window.__st543) return;
  window.__st543 = true;

  const ID = '_st543';
  const KERFI = 'stigleidsla';
  const KEY = 'stigleidsla_vinnuform';
  const FOUND_BY = 'vinnuform-543';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const SERIF = '"Playfair Display",Georgia,serif';
  const MESSING = 'linear-gradient(145deg,#120a01 0%,#3d2606 20%,#7a4d0e 43%,#a86a17 53%,#452b07 74%,#140b01 100%)';
  const MAN = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
  // [lykill, flokkur, heiti, úr reglu?]
  const ATRIDI = [
    ['merki', 'Inntak slökkviliðs', 'Inntak merkt „Stigleiðsla"', true],
    ['skilti', 'Inntak slökkviliðs', 'Skilti með nauðsynlegum þrýstingi og hámarksþrýstingi', true],
    ['adgengi', 'Inntak slökkviliðs', 'Aðgengi slökkviliðs að inntaki óhindrað', false],
    ['tengi', 'Inntak slökkviliðs', 'Tengi heil, pakkningar og lok á sínum stað', false],
    ['skapur', 'Inntak slökkviliðs', 'Skápur eða hlíf opnast, lás í lagi', false],
    ['taeming', 'Inntak slökkviliðs', 'Tæmingarloki á lægsta punkti, lokaður og virkur', true],
    ['logn', 'Lögn', 'Sýnileg lögn: ekkert ryð, leki eða skemmdir', false],
    ['festingar', 'Lögn', 'Festingar traustar', false],
    ['thetting', 'Lögn', 'Brunaþétting þar sem lögn fer gegnum brunahólfandi vegg eða plötu', true],
    ['tengingar', 'Lögn', 'Engar óheimilar tengingar við lögnina', false],
    ['thurr', 'Þurr stigleiðsla', 'Þurr lögn tóm og tæmd; frostvörn í lagi (frostlögur ekki notaður)', true],
    ['fyrri', 'Gögn', 'Athugasemdir úr síðustu yfirferð lagfærðar', true],
  ];
  const NID = { ok: 'Í lagi', ath: 'Athugasemdir — úrbóta þörf', onothaef: 'Ónothæf' };
  const TEG = { arleg: 'Árleg yfirferð', '5ara': '5 ára yfirferð með þrýstiprófun' };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SB = () => (window.DB && window.DB.sb) || null;
  const AS = () => window.AppSettings;
  const toast = (m) => { if (window.Toast && Toast.show) Toast.show(m); };
  const dmy = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const erDags = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  const notandi = () => { try { return (window.Flokkun && Flokkun.notandi && Flokkun.notandi()) || (window.Auth && Auth.user && Auth.user.name) || 'Slökkvitæki'; } catch (_) { return 'Slökkvitæki'; } };
  const opidFid = () => { const n = parseInt(window._currentCompanyId != null ? window._currentCompanyId : (window.Companies && Companies.currentId), 10); return isFinite(n) && n > 0 ? n : null; };
  const str = (v, n) => String(v == null ? '' : v).slice(0, n || 200);

  /* ── GÖGN ────────────────────────────────────────────────────────────────────────────────────────────────── */
  const _m = new Map();     // fid → { thj, co, vf, t }
  const _drog = new Map();  // fid|ár → óvistuð yfirferð (í minni)
  const blobAf = (fid) => { try { const m = (AS() && AS().path && AS().path(KEY)) || {}; const v = m[String(fid)]; return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
  // Hreint: gildi úr stillingum → vinnuformið eins og allt les það
  function vfUr(v) {
    v = v && typeof v === 'object' ? v : {};
    const k = v.kerfi && typeof v.kerfi === 'object' ? v.kerfi : {};
    return {
      kerfi: { tegund: k.tegund === 'blaut' ? 'blaut' : (k.tegund === 'thurr' ? 'thurr' : ''), fjoldi: k.fjoldi != null && k.fjoldi !== '' && isFinite(+k.fjoldi) ? +k.fjoldi : null,
        inntak: str(k.inntak), tengi: str(k.tengi, 80), thrystingur: str(k.thrystingur, 40), sidasta_prof: erDags(k.sidasta_prof) ? k.sidasta_prof : '',
        uttok_stadir: Array.isArray(k.uttok_stadir) ? k.uttok_stadir.filter((x) => typeof x === 'string' && x.trim()).slice(0, 60) : [] },
      skodanir: v.skodanir && typeof v.skodanir === 'object' ? v.skodanir : {},
    };
  }
  // Hreint: yfirferð í staðlað form (reitir sem vantar verða tómir — aldrei „í lagi")
  function skUr(g) {
    g = g && typeof g === 'object' ? g : {};
    const atr = {}; ATRIDI.forEach((a) => { const v = g.atridi && g.atridi[a[0]]; atr[a[0]] = v === 'ok' || v === 'ath' || v === 'na' ? v : ''; });
    const p = g.prof && typeof g.prof === 'object' ? g.prof : {};
    return {
      dags: erDags(g.dags) ? g.dags : '', madur: str(g.madur, 80), teg: g.teg === '5ara' ? '5ara' : 'arleg', atridi: atr,
      uttok: (Array.isArray(g.uttok) ? g.uttok : []).filter((u) => u && typeof u === 'object').slice(0, 60).map((u) => ({ st: str(u.st, 60), v: u.v === 'ok' || u.v === 'ath' ? u.v : '', nota: str(u.nota, 200) })),
      prof: { thr: str(p.thr, 12), timi: str(p.timi, 12), upphaf: str(p.upphaf, 12), lok: str(p.lok, 12), leki: p.leki === 'ja' || p.leki === 'nei' ? p.leki : '', hvar: str(p.hvar, 160), pipari: str(p.pipari, 80) },
      nid: NID[g.nid] ? g.nid : '', urbot: erDags(g.urbot) ? g.urbot : '', afrit: g.afrit === true, nota: str(g.nota, 2000),
      vistad: g.vistad || '', af: g.af || '', doc_id: g.doc_id || null, pdf: g.pdf || null,
    };
  }
  async function lesa(fid, ferskt) {
    const x = _m.get(fid);
    if (x && !ferskt && Date.now() - x.t < 60000) return x;
    const sb = SB(); if (!sb) return null;
    // Þjónustustaðan úr viewinu (R6) — aðeins lestur
    const r = await sb.from('v_thjonusta_stada').select('fyrirtaeki_id,kerfi,i_thjonustu,fra,manudur,sidasta_skodun,naesta_skodun,stada_ars,athugasemd').eq('fyrirtaeki_id', fid).eq('kerfi', KERFI).maybeSingle();
    if (r.error) throw r.error;
    let co = (x && x.co) || null;
    if (!co) { const c = await sb.from('fyrirtaeki').select('id,nafn,customer_base_id,heimilisfang,postnumer').eq('id', fid).maybeSingle(); if (!c.error && c.data) co = c.data; }
    const tilbuid = !!(AS() && AS().path && (!AS().isLoaded || AS().isLoaded()));
    const g = { thj: r.data || null, co, vf: vfUr(blobAf(fid)), t: tilbuid ? Date.now() : 0 };
    _m.set(fid, g);
    return g;
  }
  const okkar = (g) => !!(g && g.thj && g.thj.i_thjonustu === true);

  // Hreint: bætir við einni línu á hverja hæð frá–til (Agnar 30.11.2026: „Bríetartún með held ég 13–17 hæðir" — ein lína í einu
  // er of seinlegt). Hæð sem á þegar línu með sama heiti er ekki tvítekin; mest 60 úttök alls (sama þak og skUr).
  function haedir(uttok, fra, til) {
    const ut = (Array.isArray(uttok) ? uttok : []).slice();
    let a = Math.round(+fra), b = Math.round(+til);
    if (!isFinite(a) || !isFinite(b)) return ut;
    if (a > b) { const t = a; a = b; b = t; }
    a = Math.max(-5, a); b = Math.min(99, b);
    const til_stadar = new Set(ut.map((u) => String((u && u.st) || '').trim().toLowerCase()));
    for (let n = a; n <= b && ut.length < 60; n++) {
      const heiti = n === 0 ? 'Jarðhæð' : n < 0 ? 'Kjallari ' + (-n) : n + '. hæð';
      if (til_stadar.has(heiti.toLowerCase())) continue;
      ut.push({ st: heiti, v: '', nota: '' });
    }
    return ut;
  }

  /* ── SKÝRSLURÖÐIN (customer_documents) ───────────────────────────────────────────────────────────────── */
  // Hrein smíð (prófuð í test/stigl-skyrsla.test.cjs): yfirferð með degi → röðin; án dags → null (engin skýrsla).
  function skjalRod(fid, co, vf, k, g) {
    const s = skUr(g);
    if (!s.dags) return null;
    const ok = ATRIDI.filter((a) => s.atridi[a[0]] === 'ok').length, ath = ATRIDI.filter((a) => s.atridi[a[0]] === 'ath').length;
    const uAth = s.uttok.filter((u) => u.v === 'ath').length;
    const vidbot = { vinnuform: '543', k: String(k), teg: s.teg, madur: s.madur, atridi: s.atridi, uttok: s.uttok, nid: s.nid, urbot: s.urbot, afrit: s.afrit, nota: s.nota,
      kerfi: { tegund: vf.kerfi.tegund, fjoldi: vf.kerfi.fjoldi, inntak: vf.kerfi.inntak, tengi: vf.kerfi.tengi, thrystingur: vf.kerfi.thrystingur, sidasta_prof: vf.kerfi.sidasta_prof } };
    if (s.teg === '5ara') vidbot.prof = s.prof;   // þrýstiprófun fylgir aðeins 5 ára yfirferð
    return {
      doc_type: KERFI, year: +s.dags.slice(0, 4), doc_date: s.dags, skodun_ar_man: s.dags.slice(0, 7),
      fyrirtaeki_id: fid, customer_base_id: co && co.customer_base_id != null ? co.customer_base_id : null, customer_name: (co && co.nafn) || null,
      source: 'app', found_by: FOUND_BY, is_duplicate: false,
      notes: 'Yfirferð stigleiðslu · ' + TEG[s.teg] + ' · ' + ok + '/' + ATRIDI.length + ' í lagi' + (ath ? ' · ' + ath + ' með athugasemd' : '') +
        (s.uttok.length ? ' · ' + s.uttok.length + ' úttök' + (uAth ? ' (' + uAth + ' með athugasemd)' : '') : '') + (s.nid ? ' · niðurstaða: ' + NID[s.nid] : '') + (s.madur ? ' · skoðunarmaður ' + s.madur : ''),
      skyrsla_vidbot: vidbot,
    };
  }
  // Ein röð per (fid, ár): uppfærð sé hún til, annars sett inn; án skoðunardags fer röðin sem formið bjó til (aðeins found_by okkar).
  // Sama röð aðgerða og 539: PDF fyrst (slóðin fer með röðinni í einni skrift), eldra PDF fer EFTIR að röðin vísar á nýja.
  async function samstillaSkjal(fid, g, vf, k, sk) {
    const sb = SB(); if (!sb) throw new Error('ekkert samband við grunninn');
    const ex = await sb.from('customer_documents').select('id,storage_path').eq('fyrirtaeki_id', fid).eq('doc_type', KERFI).eq('found_by', FOUND_BY).eq('skyrsla_vidbot->>k', String(k)).order('id', { ascending: true });
    if (ex.error) throw ex.error;
    const ids = (ex.data || []).map((r) => r.id), gomlu = (ex.data || []).map((r) => r.storage_path).filter(Boolean);
    const PDF = window.StiglSkyrslaPdf || null;
    const rod = skjalRod(fid, g.co, vf, k, sk);
    if (!rod) {
      if (ids.length) { const d = await sb.from('customer_documents').delete().in('id', ids).eq('found_by', FOUND_BY); if (d.error) throw d.error; }
      if (PDF && PDF.eyda) for (const sp of gomlu) await PDF.eyda(sp, fid);
      return null;
    }
    let pdfVilla = null;
    rod.storage_path = null;
    if (PDF && PDF.vista) {
      try { rod.storage_path = await PDF.vista(fid, rod, { co: g.co, k: String(k), atridi: ATRIDI, manudur: g.thj && g.thj.manudur ? +g.thj.manudur : null }); }
      catch (e) { pdfVilla = (e && e.message) || String(e); }
    } else pdfVilla = 'PDF-smiðurinn (544) er ekki hlaðinn';
    let id;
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
    } catch (e) {
      if (rod.storage_path && PDF && PDF.eyda) await PDF.eyda(rod.storage_path, fid);   // ekkert munaðarlaust PDF með nafni kúnnans
      throw e;
    }
    if (PDF && PDF.eyda) for (const sp of gomlu) { if (sp !== rod.storage_path) await PDF.eyda(sp, fid); }
    return { id, pdf: rod.storage_path, villa: pdfVilla };
  }

  // Samstæð staða fyrir 500 (flipinn, undirlínan) — úr skyndiminni, aldrei beðið
  function stada(fid) {
    const g = _m.get(+fid);
    if (!g) return null;
    if (!okkar(g)) return { okkar: false };
    const t = g.thj, m = t.manudur ? +t.manudur : null;
    return { okkar: true, manudur: m, man: m ? MAN[m - 1] : '', sidast: t.sidasta_skodun ? dmy(t.sidasta_skodun) : '', naest: t.naesta_skodun ? MAN[+String(t.naesta_skodun).slice(5, 7) - 1] + ' ' + String(t.naesta_skodun).slice(0, 4) : '', st: t.stada_ars || '' };
  }

  async function vista(fid, breyting) {
    if (!AS() || !AS().save || !AS().path) throw new Error('Stillingar appsins eru ekki tilbúnar — endurhlaðið síðuna');
    const g = await lesa(fid, true);
    if (!g) throw new Error('ekkert samband við grunninn');
    const vf = vfUr(blobAf(fid));
    const patch = {};
    if (breyting.kerfi) { Object.assign(vf.kerfi, breyting.kerfi); patch.kerfi = breyting.kerfi; }
    let skjalVilla = null, pdfVilla = null;
    if (breyting.skodun) {
      const k = String(breyting.skodun.k);
      const sk = Object.assign(skUr(Object.assign({}, vf.skodanir[k] || {}, breyting.skodun.g)), { vistad: new Date().toISOString(), af: notandi() });
      // staðirnir fylgja kerfinu svo næsta ár byrji með sömu úttökum (fylki skrifast heil í deepMerge)
      const stadir = sk.uttok.map((u) => u.st).filter(Boolean);
      if (stadir.length) { vf.kerfi.uttok_stadir = stadir; patch.kerfi = Object.assign({}, patch.kerfi, { uttok_stadir: stadir }); }
      if (sk.teg === '5ara' && sk.dags) { vf.kerfi.sidasta_prof = sk.dags; patch.kerfi = Object.assign({}, patch.kerfi, { sidasta_prof: sk.dags }); }
      // Skýrsluröðin (með PDF) fyrst, svo stillingarnar með doc_id + pdf. Bregðist röðin vistast yfirferðin samt (ALLTAF LEYFA VISTUN).
      try { const s = await samstillaSkjal(fid, g, vf, k, sk); sk.doc_id = s ? s.id : null; sk.pdf = s ? s.pdf : null; if (s && s.villa) pdfVilla = s.villa; }
      catch (e) { skjalVilla = (e && e.message) || String(e); }
      // verðlínur spjaldsins (546) vistast sér (vistaVerd): skUr ber þær ekki, svo þær fara aldrei í þennan patch — en þær verða að
      // lifa í eintakinu sem formið heldur á, annars sýndi hægra spjaldið tómar línur þar til stillingarnar væru lesnar aftur
      const fv = (vf.skodanir[k] || {}).verd;
      patch.skodanir = { [k]: sk };
      vf.skodanir = Object.assign({}, vf.skodanir, { [k]: fv ? Object.assign({}, sk, { verd: fv }) : sk });
    }
    if (!Object.keys(patch).length) return { ok: true };
    let ok; try { ok = (await AS().save({ [KEY]: { [String(fid)]: patch } })) !== false; } catch (e) { throw new Error((e && e.message) || String(e)); }
    if (!ok) throw new Error('Vistun í stillingar mistókst — reyndu aftur');
    // viewið ber nú nýja skoðun (kveikjan á customer_documents) → lesa stöðuna aftur
    let thj = g.thj;
    if (breyting.skodun) { try { const n = await lesa(fid, true); if (n) thj = n.thj; } catch (_) {} }
    _m.set(fid, { thj, co: g.co, vf, t: Date.now() });
    try { document.dispatchEvent(new CustomEvent('st543:uppfaert', { detail: { fid } })); } catch (_) {}
    if (skjalVilla) { console.warn('[543] skýrsluröð', skjalVilla); toast('⚠ Yfirferðin vistaðist en skýrsluröðin ekki: ' + skjalVilla); }
    else if (pdfVilla) { console.warn('[543] PDF', pdfVilla); toast('⚠ Yfirferðin og skýrsluröðin vistuðust en PDF-skýrslan ekki: ' + pdfVilla); }
    return { ok: true, skjalVilla, pdfVilla };
  }

  /* ── SKÝRSLA OG REIKNINGUR (546) ─────────────────────────────────────────────────────────────────────────── */
  // 02.12.2026 (Agnar: „herma eftir slökkvitækja útreiknilíkaninu hægra megin yfir í … stigleiðsluskýrslugerðina"): yfirferð ársins á
  // sínar verðlínur og sinn reikning (skodanir[ár].verd). Þröngur patch — aðeins `verd`; fylki skrifast heil.
  async function vistaVerd(fid, k, verd) {
    if (!AS() || !AS().save) throw new Error('Stillingar appsins eru ekki tilbúnar — endurhlaðið síðuna');
    const ok = (await AS().save({ [KEY]: { [String(fid)]: { skodanir: { [String(k)]: { verd } } } } })) !== false;
    if (!ok) throw new Error('Vistun í stillingar mistókst — reyndu aftur');
    const g = _m.get(fid);
    if (g) g.vf.skodanir = Object.assign({}, g.vf.skodanir, { [String(k)]: Object.assign({}, g.vf.skodanir[String(k)] || {}, { verd }) });
    return true;
  }
  // Hreint: það sem er TALIÐ í yfirferðinni → liðir verðlistans Stigleiðsla (502). Árleg yfirferð á hverja stigleiðslu, yfirferð
  // tengja á hvert úttak, þrýstiprófun aðeins í 5 ára yfirferð; akstur og skýrslugerð aðeins þegar verðlistinn á verð fyrir þau.
  function sjalfLinur(kerfi, sk) {
    const n = kerfi && kerfi.fjoldi != null && +kerfi.fjoldi > 0 ? +kerfi.fjoldi : 1;
    return [
      { lid: 'st-a', qty: n, nafn: 'Árleg yfirferð stigleiðslu' },
      { lid: 'st-tengi', qty: ((sk && sk.uttok) || []).length, nafn: 'Yfirferð inntaks og slöngutengja' },
      { lid: 'st-thryst', qty: sk && sk.teg === '5ara' ? n : 0, nafn: 'Þrýstiprófun þurrar stigleiðslu' },
      { lid: 'st-akstur', qty: 1, nafn: 'Akstur', adeinsMedVerdi: true },
      { lid: 'st-skyrsla', qty: 1, nafn: 'Skýrslugerð', adeinsMedVerdi: true },
    ];
  }
  function cfgSR(fid, g) {
    const vf = g.vf, Y = arAf(fid), k = String(Y);
    const sk = syna(fid, Y, vf).sk, vistud = vf.skodanir[k] || {};
    return { kerfi: KERFI, kerfisheiti: 'Stigleiðsla', fid, k, heiti: 'Yfirferð ' + Y, listi: 'stigleidsla', verd: vistud.verd || null, sjalf: sjalfLinur(vf.kerfi, sk), nafn: (g.co && g.co.nafn) || '', madur: sk.madur || '',
      skyrsla: { til: !!vistud.doc_id, slod: vistud.pdf && window.StiglSkyrslaPdf ? StiglSkyrslaPdf.slod(vistud.pdf) : null, texti: 'Skoðunarskýrsla', vantarTxt: 'Skýrslan verður til þegar yfirferðin er vistuð með skoðunardegi.' },
      vista: (verd) => vistaVerd(fid, k, verd),
      vidvaranir: () => (arAf(fid) === Y ? athuga(fid) : []),
      // „Klára skoðun": óvistaðar breytingar á yfirferðinni vistast fyrst (skýrslan verður til sé skoðunardagur skráður)
      klara: async () => { const sec = document.getElementById(ID); if (!sec || arAf(fid) !== Y || !_drog.has(fid + '|' + Y)) return; await vistaKort(sec, fid, null); } };
  }
  // Eftir hverja teikningu er hægra spjaldið fest — það er ekki hluti af html(), svo staða reikningsins endurteiknar formið aldrei
  function eftirTeikn(sec, fid) {
    const g = _m.get(fid); if (!g) return;
    const el = sec.querySelector('.st-sr'), SR = window.SkyrslaReikningur;
    if (el && SR && SR.festa) SR.festa(el, cfgSR(fid, g));
  }
  // Vistar yfirferðina sem stendur í forminu (takkinn „Vista yfirferð" og „Klára skoðun" í hægra spjaldinu)
  async function vistaKort(sec, fid, b) {
    const kort = sec.querySelector('.st-kort'); if (!kort) return false;
    const Y = +kort.dataset.k, d = geymaDrog(sec, fid) || safna(kort);
    let t0 = ''; if (b) { b.disabled = true; t0 = b.textContent; b.textContent = 'Vistar…'; }
    try {
      await vista(fid, { skodun: { k: Y, g: d } });
      _drog.delete(fid + '|' + Y);
      toast(d.dags ? '✓ Yfirferð ' + Y + ' vistuð — skýrslan er komin í gáttina' : '✓ Vistað sem undirbúningur — engin skýrsla fyrr en skoðunardagur er skráður');
      teikna(sec, fid, true);
      return true;
    } catch (err) { if (b) { b.disabled = false; b.textContent = t0; } throw err; }
  }

  /* ── CSS ────────────────────────────────────────────────────────────────────────────────────────────────── */
  function css() {
    if (document.getElementById(ID + '-css')) return;
    const st = document.createElement('style'); st.id = ID + '-css';
    const R = '#' + ID;
    st.textContent = [
      R + '{background:#fff;border-radius:0 0 14px 14px;color:#11141c;font-family:' + SANS + ';box-shadow:inset 0 1px 0 rgba(20,24,34,.08);overflow:hidden;container-type:inline-size}',
      // 02.12.2026 (546): yfirferðin vinstra megin, „Skýrsla og reikningur" hægra megin — sama röð og í slökkvitækjaþjónustunni
      R + ' .st-tvo{display:grid;grid-template-columns:minmax(0,1fr) minmax(360px,440px);gap:14px;align-items:start;padding:12px 18px 14px}',
      R + ' .st-tvo > .st-kort{margin:0;min-width:0}',
      R + ' .st-sr{min-width:0}',
      '@container (max-width:900px){' + R + ' .st-tvo{grid-template-columns:1fr}}',
      '@media (max-width:640px){' + R + ' .st-tvo{padding-left:10px;padding-right:10px}}',
      R + ' .st-haus{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:14px 18px;color:#fff;background:' + MESSING + '}',
      R + ' .st-haus h3{margin:0 6px 0 0;font:700 20px/1.1 ' + SERIF + ';display:flex;align-items:baseline;gap:10px;color:#fff!important}',
      R + ' .st-haus h3 small{font:500 11px ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:#f1dcb4!important}',
      R + ' .st-pill{font:600 11px ' + MONO + ';letter-spacing:.05em;border-radius:99px;padding:3px 10px;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1px rgba(255,255,255,.22)}',
      R + ' .st-pill.ok{background:rgba(34,192,106,.22);box-shadow:inset 0 0 0 1px rgba(34,192,106,.6)}',
      R + ' .st-kerfi{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px 12px;padding:12px 18px;background:#f6f1e7;border-bottom:1px solid #e3d6bd}',
      R + ' .st-kerfi .breitt{grid-column:span 2}',
      R + ' label{display:flex;flex-direction:column;gap:3px;font:600 10px ' + MONO + ';letter-spacing:.12em;text-transform:uppercase;color:#5a4a2c;min-width:0}',
      R + ' input,' + R + ' select,' + R + ' textarea{font:500 14px ' + SANS + ';color:#11141c;background:#fff;border:1px solid #cfc3a8;border-radius:7px;padding:8px 9px;width:100%;box-sizing:border-box;min-height:38px}',
      R + ' textarea{min-height:64px;resize:vertical}',
      R + ' .st-ar{display:flex;align-items:center;gap:10px;padding:12px 18px 0}',
      R + ' .st-ar b{font:700 17px ' + SERIF + '}',
      R + ' .st-ar button{border:1px solid #cfc3a8;background:#fff;border-radius:7px;padding:6px 12px;cursor:pointer;font:600 14px ' + SANS + ';min-height:36px}',
      R + ' .st-ar .st-samt{margin-left:auto;font:500 11.5px ' + MONO + ';color:#5a4a2c;text-align:right}',
      R + ' .st-kort{margin:12px 18px 14px;border:1px solid #dccfb4;border-radius:12px;overflow:hidden;background:#fdfbf6}',
      R + ' .st-kort > .hd{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 12px;background:linear-gradient(180deg,#f3e9d3,#e9dcbf);border-bottom:1px solid #d9c9a6}',
      R + ' .st-kort > .hd b{font:700 15px ' + SANS + '}',
      R + ' .st-kort > .hd .stm{margin-left:auto;font:700 10.5px ' + MONO + ';letter-spacing:.08em;text-transform:uppercase;border-radius:99px;padding:3px 9px;color:#fff;background:#8a7a5a}',
      R + ' .st-kort > .hd .stm.skodad{background:#16783f}' + R + ' .st-kort > .hd .stm.drog{background:#c48a1f}',
      R + ' .st-bd{padding:12px;display:flex;flex-direction:column;gap:12px}',
      R + ' .st-rod{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}',
      R + ' .st-h{font:700 11px ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:#7a4d0e;border-bottom:1px solid #e3d6bd;padding-bottom:4px;margin-top:2px}',
      R + ' .st-val{display:inline-flex;border:1px solid #cfc3a8;border-radius:8px;overflow:hidden;flex:none;background:#fff}',
      R + ' .st-val button{border:0;border-right:1px solid #e6dcc6;background:#fff;cursor:pointer;font:700 11.5px ' + MONO + ';padding:0 10px;min-height:36px;min-width:44px;color:#5a5346}',
      R + ' .st-val button:last-child{border-right:0}',
      R + ' .st-val button[aria-pressed="true"]{background:#3d2606;color:#fff}',
      R + ' .st-val button[aria-pressed="true"][data-v="ok"]{background:#16783f}',
      R + ' .st-val button[aria-pressed="true"][data-v="ath"],' + R + ' .st-val button[aria-pressed="true"][data-v="onothaef"]{background:#a83018}',
      R + ' .st-val button[aria-pressed="true"][data-v="na"]{background:#6b7482}',
      R + ' .st-a{display:flex;align-items:center;gap:10px;padding:5px 0;border-bottom:1px dashed #e9dfc9;font:400 13.5px/1.35 ' + SANS + '}',
      R + ' .st-a > span.t{flex:1;min-width:0}',
      R + ' .st-a .regla{font:700 8.5px ' + MONO + ';letter-spacing:.1em;color:#7a4d0e;border:1px solid #d9c9a6;border-radius:4px;padding:1px 4px;margin-left:6px;vertical-align:1px}',
      R + ' .st-u{display:grid;grid-template-columns:minmax(110px,1fr) auto minmax(120px,1.4fr) auto;gap:8px;align-items:center;padding:5px 0;border-bottom:1px dashed #e9dfc9}',
      R + ' .st-u .x{border:1px solid #cfc3a8;background:#fff;border-radius:7px;min-width:38px;min-height:38px;cursor:pointer;font:700 15px ' + SANS + ';color:#8a1c1c}',
      R + ' .st-baeta{align-self:flex-start;border:1px dashed #a86a17;background:#fff;color:#7a4d0e;border-radius:8px;padding:8px 14px;cursor:pointer;font:700 13px ' + SANS + ';min-height:40px}',
      R + ' .st-vis{font:400 12px/1.4 ' + SANS + ';color:#6b6252}',
      R + ' .st-fylla{display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap}',
      R + ' .st-fylla label{width:92px}',
      R + ' .st-fylla .st-baeta{align-self:flex-end}',
      R + ' .st-ft{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding-top:4px}',
      R + ' .st-ft .vista{border:0;border-radius:9px;padding:11px 22px;cursor:pointer;color:#fff;font:700 14px ' + SANS + ';background:' + MESSING + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 2px 5px rgba(0,0,0,.25);min-height:44px}',
      R + ' .st-ft .vista:disabled{opacity:.6;cursor:default}',
      R + ' .st-ft small{font:500 11.5px ' + MONO + ';color:#5a4a2c}',
      R + ' .st-ft small a{color:#7a4d0e;font-weight:700}',
      R + ' .st-ft small .ovist{color:#a83018;font-weight:700}',
      R + ' .st-chk{flex-direction:row;align-items:center;gap:8px;text-transform:none;letter-spacing:0;font:500 13.5px ' + SANS + ';color:#11141c}',
      R + ' .st-chk input{width:20px;height:20px;min-height:0;flex:none}',
      R + ' .st-fot{padding:0 18px 14px;font:400 11.5px/1.45 ' + SANS + ';color:#6b6252}',
      R + ' .st-bidur{padding:14px 18px;font:500 13px ' + SANS + ';color:#5a4a2c}',
      '@media (max-width:640px){' + R + ' .st-kerfi .breitt{grid-column:auto}' + R + ' .st-a{flex-direction:column;align-items:flex-start;gap:6px}' +
        R + ' .st-u{grid-template-columns:1fr auto auto}' + R + ' .st-u input[data-u="nota"]{grid-column:1 / -1;order:3}' + R + ' .st-ar .st-samt{display:none}' +
        /* sími: stærri snertifletir (appið skalar síðuna niður í síma, svo 48 px hér verða um 40 á skjánum) */
        R + ' input,' + R + ' select{min-height:48px;font-size:16px}' + R + ' .st-val button{min-height:48px;min-width:54px;font-size:12.5px}' +
        R + ' .st-u .x,' + R + ' .st-baeta,' + R + ' .st-ar button{min-height:48px;min-width:48px}' + R + ' .st-ft .vista{min-height:52px;flex:1}' + R + ' .st-kort{margin:12px 10px 14px}' + R + ' .st-kerfi,' + R + ' .st-haus{padding-left:12px;padding-right:12px}}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  /* ── TEIKNING ───────────────────────────────────────────────────────────────────────────────────────────── */
  const _ar = new Map();   // fid → ár sem er opið í forminu
  const arAf = (fid) => _ar.get(fid) || new Date().getFullYear();
  const val = (hvad, gildi, listi) => '<span class="st-val" data-val="' + hvad + '">' + listi.map((x) => '<button type="button" data-v="' + x[0] + '" aria-pressed="' + (gildi === x[0]) + '" title="' + esc(x[2] || x[1]) + '">' + esc(x[1]) + '</button>').join('') + '</span>';
  const ATR_VAL = [['ok', 'OK', 'Í lagi'], ['ath', 'ATH', 'Athugasemd / úrbót'], ['na', 'Á.E.V.', 'Á ekki við']];
  const UT_VAL = [['ok', 'OK', 'Í lagi'], ['ath', 'ATH', 'Athugasemd / úrbót']];

  // Yfirferðin sem formið sýnir: óvistuð drög > vistað > ný (með úttökum síðustu yfirferðar)
  function syna(fid, Y, vf) {
    const d = _drog.get(fid + '|' + Y);
    if (d) return { sk: skUr(d), drog: true };
    const v = vf.skodanir[String(Y)];
    if (v) return { sk: skUr(v), drog: false };
    return { sk: skUr({ uttok: vf.kerfi.uttok_stadir.map((st) => ({ st })) }), drog: false, nytt: true };
  }

  function html(fid, g) {
    const vf = g.vf, k = vf.kerfi, t = g.thj || {}, Y = arAf(fid);
    const s = stada(fid) || {};
    const { sk, drog } = syna(fid, Y, vf);
    let h = '<div class="st-haus"><h3>Stigleiðsla <small>Árleg yfirferð</small></h3>' +
      '<span class="st-pill ok">✓ Í þjónustu hjá okkur' + (t.fra ? ' frá ' + esc(dmy(t.fra)) : '') + '</span>' +
      (s.man ? '<span class="st-pill">skoðunarmánuður ' + esc(s.man) + '</span>' : '') +
      '<span class="st-pill">' + (s.sidast ? 'síðast ' + esc(s.sidast) : 'engin yfirferð skráð enn') + '</span>' +
      (s.naest ? '<span class="st-pill">næst ' + esc(s.naest) + '</span>' : '') + '</div>';
    h += '<div class="st-kerfi">' +
      '<label>Tegund stigleiðslu<select data-k="tegund"><option value=""' + (!k.tegund ? ' selected' : '') + '>óskráð</option><option value="thurr"' + (k.tegund === 'thurr' ? ' selected' : '') + '>Þurr</option><option value="blaut"' + (k.tegund === 'blaut' ? ' selected' : '') + '>Blaut</option></select></label>' +
      '<label>Fjöldi stigleiðslna<input type="number" min="0" inputmode="numeric" data-k="fjoldi" value="' + (k.fjoldi != null ? esc(k.fjoldi) : '') + '"></label>' +
      '<label class="breitt">Staðsetning inntaks og tæmingar<input type="text" data-k="inntak" value="' + esc(k.inntak) + '" autocomplete="off"></label>' +
      '<label>Þvermál / tengigerð<input type="text" data-k="tengi" value="' + esc(k.tengi) + '" autocomplete="off"></label>' +
      '<label>Þrýstingur á skilti (bör)<input type="text" inputmode="decimal" data-k="thrystingur" value="' + esc(k.thrystingur) + '" autocomplete="off"></label>' +
      '<label>Síðasta þrýstiprófun<input type="date" data-k="sidasta_prof" value="' + esc(k.sidasta_prof) + '"></label></div>';
    const stm = sk.dags ? (drog ? 'drog' : 'skodad') : (drog ? 'drog' : '');
    const stT = drog ? 'Óvistað' : (sk.dags ? 'Skoðað ' + dmy(sk.dags) : (sk.vistad ? 'Undirbúningur' : 'Óskráð'));
    h += '<div class="st-ar"><button type="button" data-st="ar" data-d="-1" aria-label="Fyrra ár">‹</button><b>' + Y + '</b><button type="button" data-st="ar" data-d="1" aria-label="Næsta ár">›</button>' +
      '<span class="st-samt">ein yfirferð á ári · þurr stigleiðsla þrýstiprófuð á 5 ára fresti</span></div>';
    h += '<div class="st-tvo"><div class="st-kort" data-k="' + Y + '"><div class="hd"><b>Yfirferð ' + Y + '</b>' + val('teg', sk.teg, [['arleg', 'Árleg'], ['5ara', '5 ára']]) + '<span class="stm ' + stm + '">' + esc(stT) + '</span></div><div class="st-bd">' +
      '<div class="st-rod"><label>Skoðunardagur<input type="date" data-f="dags" value="' + esc(sk.dags) + '"></label>' +
      '<label>Skoðunarmaður<input type="text" data-f="madur" value="' + esc(sk.madur) + '" placeholder="nafn" autocomplete="off"></label></div>';
    let flokkur = '';
    ATRIDI.forEach((a, i) => {
      if (a[1] !== flokkur) { flokkur = a[1]; h += '<div class="st-h">' + esc(flokkur) + '</div>'; }
      h += '<div class="st-a" data-a="' + a[0] + '"><span class="t">' + (i + 1) + '. ' + esc(a[2]) + (a[3] ? '<span class="regla" title="Úr byggingarreglugerð eða leiðbeiningu HMS">REGLA</span>' : '') + '</span>' + val('atr', sk.atridi[a[0]], ATR_VAL) + '</div>';
    });
    h += '<div class="st-h">Úttök á hæðum — ein lína á hvert úttak</div>' +
      '<div class="st-vis">Metið á hverju úttaki: til staðar og aðgengilegt · slöngutengi og pakkning · loki lokaður og liðugur · lok með keðju · merking · skápur, hurð og lás.</div>' +
      '<div class="st-uttok">' + sk.uttok.map((u, i) => '<div class="st-u" data-i="' + i + '"><input type="text" data-u="st" value="' + esc(u.st) + '" placeholder="hæð / stigahús" autocomplete="off" aria-label="Hæð eða stigahús">' +
        val('ut', u.v, UT_VAL) + '<input type="text" data-u="nota" value="' + esc(u.nota) + '" placeholder="athugasemd" autocomplete="off" aria-label="Athugasemd við úttak">' +
        '<button type="button" class="x" data-st="ut-ut" title="Fjarlægja línuna" aria-label="Fjarlægja úttak">×</button></div>').join('') + '</div>' +
      '<div class="st-fylla"><button type="button" class="st-baeta" data-st="ut-inn">＋ Bæta við úttaki</button>' +
        '<label>Frá hæð<input type="number" inputmode="numeric" data-fy="fra" value="1" aria-label="Frá hæð"></label>' +
        '<label>Til hæðar<input type="number" inputmode="numeric" data-fy="til" placeholder="t.d. 17" aria-label="Til hæðar"></label>' +
        '<button type="button" class="st-baeta" data-st="ut-haedir" title="Ein lína á hverja hæð frá–til (0 = jarðhæð, mínustala = kjallari)">＋ Bæta við hæðum</button></div>';
    if (sk.teg === '5ara') {
      const p = sk.prof;
      h += '<div class="st-h">Þrýstiprófun — 5 ára yfirferð (þurr stigleiðsla)</div><div class="st-rod">' +
        '<label>Prófunarþrýstingur (bör)<input type="text" inputmode="decimal" data-p="thr" value="' + esc(p.thr) + '" autocomplete="off"></label>' +
        '<label>Tími (klst.)<input type="text" inputmode="decimal" data-p="timi" value="' + esc(p.timi) + '" autocomplete="off"></label>' +
        '<label>Þrýstingur í upphafi (bör)<input type="text" inputmode="decimal" data-p="upphaf" value="' + esc(p.upphaf) + '" autocomplete="off"></label>' +
        '<label>Þrýstingur í lok (bör)<input type="text" inputmode="decimal" data-p="lok" value="' + esc(p.lok) + '" autocomplete="off"></label></div>' +
        '<div class="st-a" data-leki="1"><span class="t">Leki á samskeytum</span>' + val('leki', p.leki, [['nei', 'Nei'], ['ja', 'Já']]) + '</div>' +
        '<div class="st-rod"><label>Hvar lak (ef já)<input type="text" data-p="hvar" value="' + esc(p.hvar) + '" autocomplete="off"></label>' +
        '<label>Pípulagningameistari<input type="text" data-p="pipari" value="' + esc(p.pipari) + '" placeholder="nafn" autocomplete="off"></label></div>';
    }
    h += '<div class="st-h">Niðurstaða</div><div class="st-a" data-nid="1"><span class="t">Niðurstaða yfirferðar</span>' + val('nid', sk.nid, [['ok', 'Í lagi'], ['ath', 'Athugasemdir'], ['onothaef', 'Ónothæf']]) + '</div>' +
      '<div class="st-rod"><label>Úrbótum lokið fyrir<input type="date" data-f="urbot" value="' + esc(sk.urbot) + '"></label>' +
      '<label class="st-chk"><input type="checkbox" data-f="afrit"' + (sk.afrit ? ' checked' : '') + '>Afrit sent slökkviliði</label></div>' +
      '<label>Athugasemdir og úrbætur<textarea data-f="nota" placeholder="hvað þarf að laga, varahlutir, annað …">' + esc(sk.nota) + '</textarea></label>' +
      '<div class="st-ft"><button type="button" class="vista" data-st="vista">Vista yfirferð</button><small>' +
        (drog ? '<span class="ovist">óvistaðar breytingar</span>' + (sk.vistad ? ' · síðast vistað ' + esc(dmy(sk.vistad)) : '') :
          (sk.vistad ? 'vistað ' + esc(dmy(sk.vistad)) + (sk.af ? ' · ' + esc(sk.af) : '') +
            (sk.doc_id ? ' · skýrsla #' + esc(sk.doc_id) + (sk.pdf && window.StiglSkyrslaPdf ? ' · <a href="' + esc(StiglSkyrslaPdf.slod(sk.pdf)) + '" target="_blank" rel="noopener" title="Skýrslan eins og kúnninn sér hana í gáttinni">Opna PDF</a>' : ' · PDF vantar') : (sk.dags ? ' · engin skýrsluröð' : ' · undirbúningur, engin skýrsla')) : 'óvistað')) +
      '</small></div></div></div><aside class="st-sr" data-sr-host></aside></div>';
    h += '<div class="st-fot"><b>Yfirferð með skoðunardegi verður að skýrslu (PDF) sem viðskiptavinurinn sér í Þjónustugáttinni</b> — skoðunarmaður og athugasemdir fara með; ómetinn liður prentast „ekki metið". ' +
      'Án skoðunardags vistast hún sem undirbúningur. Gátlistinn er drög skv. byggingarreglugerð 112/2012 (gr. 9.8.5 og 9.8.7) og leiðbeiningu HMS við 9.8.5; ' +
      'gildi þrýstiprófunar eru skráð eins og mælt var. Verðlínur og reikningur yfirferðarinnar eru hægra megin; reikningurinn verður drög og krafan er send úr Kröfu yfirliti.</div>';
    return h;
  }

  // DOM → yfirferð (allt sem stendur í forminu núna)
  function safna(kort) {
    const q = (s) => kort.querySelector(s);
    const pr = (sel) => { const el = q(sel + ' button[aria-pressed="true"]'); return el ? el.dataset.v : ''; };
    const g = { dags: (q('[data-f="dags"]') || {}).value || '', madur: (q('[data-f="madur"]') || {}).value || '', teg: pr('.hd [data-val="teg"]') || 'arleg', atridi: {}, uttok: [],
      nid: pr('[data-nid] [data-val="nid"]'), urbot: (q('[data-f="urbot"]') || {}).value || '', afrit: !!(q('[data-f="afrit"]') || {}).checked, nota: (q('[data-f="nota"]') || {}).value || '' };
    kort.querySelectorAll('.st-a[data-a]').forEach((a) => { const p = a.querySelector('.st-val button[aria-pressed="true"]'); g.atridi[a.dataset.a] = p ? p.dataset.v : ''; });
    kort.querySelectorAll('.st-u').forEach((u) => { const p = u.querySelector('.st-val button[aria-pressed="true"]'); g.uttok.push({ st: (u.querySelector('[data-u="st"]') || {}).value || '', v: p ? p.dataset.v : '', nota: (u.querySelector('[data-u="nota"]') || {}).value || '' }); });
    if (q('[data-p="thr"]')) g.prof = { thr: q('[data-p="thr"]').value, timi: q('[data-p="timi"]').value, upphaf: q('[data-p="upphaf"]').value, lok: q('[data-p="lok"]').value, leki: pr('[data-leki] [data-val="leki"]'), hvar: q('[data-p="hvar"]').value, pipari: q('[data-p="pipari"]').value };
    return g;
  }
  // Geymir það sem stendur í forminu sem drög (heldur vistuðum lýsigögnum og þrýstiprófun sem er ekki á skjánum)
  function geymaDrog(sec, fid) {
    const kort = sec.querySelector('.st-kort'); if (!kort) return null;
    const Y = +kort.dataset.k, g = _m.get(fid); if (!g) return null;
    const fyrri = _drog.get(fid + '|' + Y) || g.vf.skodanir[String(Y)] || {};
    const d = Object.assign({}, fyrri, safna(kort));
    if (!d.prof && fyrri.prof) d.prof = fyrri.prof;
    _drog.set(fid + '|' + Y, d);
    return d;
  }

  // 03.12.2026 (547): það sem óreyndur starfsmaður gæti gleymt eða sett í mótsögn í yfirferðinni. Reitirnir fá ramma og glugginn
  // býður „Laga fyrst" eða að halda áfram samt — aldrei læsing. Notað af „Vista yfirferð" og „Klára skoðun — búa til reikning" (546).
  function athuga(fid) {
    const kortAf = () => { const sec = document.getElementById(ID); return sec ? sec.querySelector('.st-kort') : null; };
    const kort = kortAf(); if (!kort) return [];
    const q = (sel) => () => { const c = kortAf(); return c && c.querySelector(sel); };
    const qa = (sel) => () => { const c = kortAf(); return c ? c.querySelectorAll(sel) : []; };
    const g = safna(kort), L = [], Y = +kort.dataset.k;
    const kerfi = ((_m.get(fid) || {}).vf || {}).kerfi || {};
    const n = new Date(), nu = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
    const tala = (s) => { const x = parseFloat(String(s == null ? '' : s).replace(',', '.')); return isFinite(x) ? x : null; };
    if (!g.dags) L.push({ t: 'Skoðunardag vantar', nanar: 'Án hans vistast yfirferðin sem undirbúningur og engin skýrsla verður til.', el: q('[data-f="dags"]') });
    else {
      if (g.dags > nu) L.push({ t: 'Skoðunardagur ' + dmy(g.dags) + ' er fram í tímann', el: q('[data-f="dags"]') });
      if (+g.dags.slice(0, 4) !== Y) L.push({ t: 'Skoðunardagur ' + dmy(g.dags) + ' er ekki á árinu ' + Y, nanar: 'Yfirferðin er skráð á ' + Y + '. Er rétt ár opið?', el: q('[data-f="dags"]') });
    }
    if (!g.madur.trim()) L.push({ t: 'Skoðunarmann vantar', nanar: 'Nafnið prentast á skýrsluna.', el: q('[data-f="madur"]') });
    if (!kerfi.tegund) L.push({ t: 'Tegund stigleiðslu er óskráð (þurr / blaut)', el: () => { const s = document.getElementById(ID); return s && s.querySelector('.st-kerfi [data-k="tegund"]'); } });
    const ometid = ATRIDI.filter((a) => !g.atridi[a[0]]).map((a) => a[0]);
    if (ometid.length) L.push({ t: ometid.length === ATRIDI.length ? 'Ekkert atriði á gátlistanum er metið' : ometid.length + ' af ' + ATRIDI.length + ' atriðum á gátlistanum eru ómetin', nanar: 'Ómetinn liður prentast „ekki metið" í skýrslunni.', el: qa(ometid.map((a) => '.st-a[data-a="' + a + '"]').join(',')) });
    if (!g.uttok.length) L.push({ t: 'Ekkert úttak er skráð', nanar: 'Ein lína á hvert úttak — „Bæta við hæðum" fyllir listann.', el: q('.st-fylla') });
    else {
      const an = g.uttok.map((u, i) => (u.v ? -1 : i)).filter((i) => i >= 0);
      if (an.length) L.push({ t: an.length + ' af ' + g.uttok.length + ' úttökum eru ómetin', el: qa(an.map((i) => '.st-u[data-i="' + i + '"]').join(',')) });
      const anSt = g.uttok.map((u, i) => (String(u.st).trim() ? -1 : i)).filter((i) => i >= 0);
      if (anSt.length) L.push({ t: anSt.length + (anSt.length === 1 ? ' úttak er án staðsetningar (hæð / stigahús)' : ' úttök eru án staðsetningar (hæð / stigahús)'), el: qa(anSt.map((i) => '.st-u[data-i="' + i + '"] [data-u="st"]').join(',')) });
      const athAn = g.uttok.map((u, i) => (u.v === 'ath' && !String(u.nota).trim() ? i : -1)).filter((i) => i >= 0);
      if (athAn.length) L.push({ t: athAn.length + (athAn.length === 1 ? ' úttak er merkt ATH án athugasemdar' : ' úttök eru merkt ATH án athugasemdar'), el: qa(athAn.map((i) => '.st-u[data-i="' + i + '"] [data-u="nota"]').join(',')) });
    }
    const nAth = ATRIDI.filter((a) => g.atridi[a[0]] === 'ath').length + g.uttok.filter((u) => u.v === 'ath').length;
    if (!g.nid) L.push({ t: 'Niðurstöðu yfirferðar vantar', el: q('[data-nid]') });
    else if (g.nid === 'ok' && nAth) L.push({ t: 'Niðurstaðan er „Í lagi" en ' + nAth + (nAth === 1 ? ' liður er merktur ATH' : ' liðir eru merktir ATH'), el: q('[data-nid]') });
    else if (g.nid !== 'ok' && !nAth && !g.nota.trim()) L.push({ t: 'Niðurstaðan er „' + (g.nid === 'ath' ? 'Athugasemdir' : 'Ónothæf') + '" en enginn liður er merktur ATH og engin athugasemd skrifuð', el: q('[data-f="nota"]') });
    if (nAth && !g.nota.trim() && g.nid) L.push({ t: 'Liðir eru merktir ATH en „Athugasemdir og úrbætur" er autt', el: q('[data-f="nota"]') });
    if (g.nid && g.nid !== 'ok' && !g.urbot) L.push({ t: 'Dagsetningu „Úrbótum lokið fyrir" vantar', el: q('[data-f="urbot"]') });
    if (g.urbot && g.dags && g.urbot < g.dags) L.push({ t: 'Úrbótadagur ' + dmy(g.urbot) + ' er á undan skoðunardegi', el: q('[data-f="urbot"]') });
    if (g.teg === '5ara') {
      const p = g.prof || {};
      if (kerfi.tegund === 'blaut') L.push({ t: '5 ára þrýstiprófun er valin en stigleiðslan er skráð blaut', nanar: 'Þrýstiprófun á 5 ára fresti á við þurra stigleiðslu.', el: q('.hd [data-val="teg"]') });
      const vantar = [['thr', 'prófunarþrýsting'], ['timi', 'tíma'], ['upphaf', 'þrýsting í upphafi'], ['lok', 'þrýsting í lok']].filter((x) => !String(p[x[0]] || '').trim());
      if (vantar.length) L.push({ t: 'Þrýstiprófun: vantar ' + vantar.map((x) => x[1]).join(', '), el: qa(vantar.map((x) => '[data-p="' + x[0] + '"]').join(',')) });
      if (!p.leki) L.push({ t: 'Þrýstiprófun: ekki merkt hvort lak á samskeytum', el: q('[data-leki]') });
      if (p.leki === 'ja' && !String(p.hvar || '').trim()) L.push({ t: 'Leki er merktur „Já" en ekki skráð hvar lak', el: q('[data-p="hvar"]') });
      const u = tala(p.upphaf), l = tala(p.lok);
      if (u != null && l != null && l < u && p.leki === 'nei') L.push({ t: 'Þrýstingur féll (' + p.upphaf + ' → ' + p.lok + ' bör) en leki er merktur „Nei"', el: qa('[data-p="lok"],[data-leki]') });
      if (u != null && l != null && l > u) L.push({ t: 'Þrýstingur í lok (' + p.lok + ') er hærri en í upphafi (' + p.upphaf + ')', el: qa('[data-p="upphaf"],[data-p="lok"]') });
      if (!String(p.pipari || '').trim()) L.push({ t: 'Pípulagningameistara vantar á þrýstiprófunina', el: q('[data-p="pipari"]') });
    }
    return L;
  }

  function tengja(sec) {
    sec.addEventListener('input', (e) => {
      const fid = +sec.dataset.fid; if (!fid || !e.target.closest('.st-kort') || e.target.closest('[data-fy]')) return;
      geymaDrog(sec, fid);
      const sm = sec.querySelector('.st-ft small'); if (sm && !sm.querySelector('.ovist')) sm.innerHTML = '<span class="ovist">óvistaðar breytingar</span>';
    });
    sec.addEventListener('click', async (e) => {
      const fid = +sec.dataset.fid; if (!fid) return;
      const vb = e.target.closest('.st-val button');
      if (vb) {
        const on = vb.getAttribute('aria-pressed') === 'true', hopur = vb.parentNode, hvad = hopur.dataset.val;
        hopur.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
        if (!on || hvad === 'teg') vb.setAttribute('aria-pressed', 'true');   // tegund er alltaf valin; annað má afvelja
        geymaDrog(sec, fid);
        if (hvad === 'teg') teikna(sec, fid, true); else { const sm = sec.querySelector('.st-ft small'); if (sm && !sm.querySelector('.ovist')) sm.innerHTML = '<span class="ovist">óvistaðar breytingar</span>'; }
        return;
      }
      const b = e.target.closest('[data-st]'); if (!b) return;
      const hvad = b.dataset.st;
      if (hvad === 'ar') { geymaDrogEfBreytt(sec, fid); _ar.set(fid, arAf(fid) + (+b.dataset.d)); teikna(sec, fid, true); return; }
      if (hvad === 'ut-inn' || hvad === 'ut-ut') {
        const d = geymaDrog(sec, fid); if (!d) return;
        if (hvad === 'ut-inn') d.uttok.push({ st: '', v: '', nota: '' }); else { const r = b.closest('.st-u'); if (r) d.uttok.splice(+r.dataset.i, 1); }
        teikna(sec, fid, true);
        if (hvad === 'ut-inn') { const ny = sec.querySelectorAll('.st-u [data-u="st"]'); if (ny.length) ny[ny.length - 1].focus(); }
        return;
      }
      if (hvad === 'ut-haedir') {
        const fy = (q) => (sec.querySelector('[data-fy="' + q + '"]') || {}).value;
        const fra = fy('fra'), til = fy('til');
        if (til === '' || til == null) { const t = sec.querySelector('[data-fy="til"]'); if (t) t.focus(); toast('Sláðu inn efstu hæðina í „Til hæðar"'); return; }
        const d = geymaDrog(sec, fid); if (!d) return;
        d.uttok = haedir(d.uttok, fra === '' ? 1 : fra, til);
        teikna(sec, fid, true);
        return;
      }
      if (hvad === 'vista') {
        if (b.disabled) return;
        if (window.Vidvaranir && !(await Vidvaranir.spyrja('st:' + fid + ':' + arAf(fid), athuga(fid), { titill: 'Áður en yfirferðin er vistuð', afram: 'Vista samt' }))) return;
        try { await vistaKort(sec, fid, b); }
        catch (err) { alert('Vistun mistókst: ' + ((err && err.message) || err)); }
      }
    });
    sec.addEventListener('change', async (e) => {
      const fid = +sec.dataset.fid; if (!fid) return;
      const el = e.target.closest('.st-kerfi [data-k]'); if (!el) return;
      const k = el.dataset.k, v = k === 'fjoldi' ? (el.value === '' ? null : +el.value) : el.value;
      geymaDrogEfBreytt(sec, fid);
      try { await vista(fid, { kerfi: { [k]: v } }); toast('✓ Vistað'); eftirTeikn(sec, fid); }   // fjöldi stigleiðslna ræður magni í verðlínunum
      catch (err) { alert('Vistun mistókst: ' + ((err && err.message) || err)); }
    });
  }
  // við ársskipti / vistun kerfisreits: drög aðeins ef eitthvað er þegar óvistað (annars yrði hreint form „óvistað")
  function geymaDrogEfBreytt(sec, fid) { const kort = sec.querySelector('.st-kort'); if (kort && _drog.has(fid + '|' + (+kort.dataset.k))) geymaDrog(sec, fid); }

  function teikna(sec, fid, thvinga) {
    const g = _m.get(fid);
    if (!g) { sec.innerHTML = '<div class="st-bidur">Sæki stigleiðslu…</div>'; sec._h = ''; return; }
    const virkt = document.activeElement && sec.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (virkt && !thvinga) return;   // aldrei teikna yfir reit sem verið er að skrifa í
    const h = html(fid, g);
    if (sec._h === h) { eftirTeikn(sec, fid); return; }
    const aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(sec) : null;   // regla 23.09.2026: skrun og fókus lifa teikninguna
    sec._h = h; sec.innerHTML = h;
    eftirTeikn(sec, fid);
    if (aftur) aftur();
  }

  /* ── FESTING Á PRÓFÍLINN (sama mynstur og 539) ──────────────────────────────────────────────────────────── */
  const _lesid = new Map();
  async function festa() {
    const main = document.getElementById('companies-main');
    if (!main || !main.querySelector(':scope > .co-banner')) return;
    const fid = opidFid(); if (!fid) return;
    let g = _m.get(fid);
    if (!g || Date.now() - g.t > 60000) {
      if (_lesid.get(fid)) return;
      _lesid.set(fid, true);
      try { g = await lesa(fid, true); } catch (e) { console.warn('[543]', e); _m.set(fid, { thj: null, co: null, vf: vfUr(blobAf(fid)), t: Date.now() }); g = _m.get(fid); }
      finally { _lesid.delete(fid); }
      try { document.dispatchEvent(new CustomEvent('st543:uppfaert', { detail: { fid, lesid: true } })); } catch (_) {}
    }
    let sec = document.getElementById(ID);
    if (!okkar(g)) { if (sec) sec.remove(); return; }
    css();
    if (!sec || sec.parentNode !== main) {
      if (sec) sec.remove();
      sec = document.createElement('div'); sec.id = ID; sec.setAttribute('data-p2t', 'st');
      tengja(sec);
      main.appendChild(sec);
    }
    if (sec.dataset.fid !== String(fid)) { sec.dataset.fid = String(fid); sec._h = ''; }
    teikna(sec, fid);
  }

  let _tilraunir = 0;
  function vakta() {
    const main = document.getElementById('companies-main');
    if (!main) { if (++_tilraunir < 60) setTimeout(vakta, 500); return; }
    const MO = window.__NativeMutationObserver || MutationObserver;
    new MO((ms) => {
      for (const m of ms) {
        const breytt = [...m.addedNodes, ...m.removedNodes].some((n) => n.nodeType === 1 && n.id !== ID);
        if (breytt) { festa().catch(() => {}); return; }
      }
    }).observe(main, { childList: true });
    festa().catch(() => {});
  }
  // 534 kveikir/slekkur á þjónustunni → lesa stöðuna aftur strax (annars allt að 60 s gömul)
  const endurlesa = (e) => { if (e && e.detail && e.detail.lesid) return; const fid = e && e.detail && +e.detail.fid; if (fid) { const g = _m.get(fid); if (g) g.t = 0; } festa().catch(() => {}); };
  document.addEventListener('st543:endurlesa', endurlesa);
  document.addEventListener('ud539:uppfaert', endurlesa);   // 03.12.2026: 534 sendir þennan atburð við hak — flipinn beið annars eftir endurhleðslu
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vakta); else vakta();

  window.StiglVinnuform = { stada, festa, lesa: (fid) => lesa(+fid, true), skjalRod, vfUr, skUr, haedir, sjalfLinur, ATRIDI, NID, TEG, KEY, FOUND_BY, version: '543' };
  console.log('[patch-543] stigleiðsla: þjónustuflipi + skýrsluform');
})();
/* === END 543 === */
