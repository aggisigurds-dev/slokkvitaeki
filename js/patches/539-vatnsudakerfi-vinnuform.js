/* === 539 — VATNSÚÐAKERFI: ÞJÓNUSTUFLIPI OG VINNUFORM Á FYRIRTÆKJAPRÓFÍLNUM — 28.11.2026 =============================
 *
 * Agnar 28.11.2026 (Fiskislóð 41, Bílabúð Benna): „Mætti sjást allar þjónusturnar þarna … gera vatnsúðakerfið, td ljósblátt
 * … en það er held ég 4 sinnum á ári, mátt reyna setja upp einhvernskonar vinnuform þarna inná nýja þjónustuliðnum."
 * og: „hafa í samræmi, í þjónustu, hvað, hvenær, einingar, og tæki".
 *
 * HVAÐ: kerfi sem er „í þjónustu hjá okkur" í Kerfi og þjónusta (stadur_kerfi: kerfi='vatnsudakerfi', til_stadar='ja',
 * þjónustuaðili 'okkar…') fær eigin flipa á prófílnum (500: TABS 'ud', KAFLAR '#_ud539'). Hér er innihald flipans:
 *   · haus: Vatnsúðakerfi · Úðaslökkvikerfi · Í þjónustu hjá okkur · tíðni (1/2/4/12 á ári — Agnar sagði „held ég 4", svo hún
 *     er breytanleg) · einingar (úðastútar/kerfishlutar, handskráð) · athugasemd kerfisins úr stadur_kerfi
 *   · tímabil ársins (ársfjórðungar þegar tíðni er 4): hvert með skoðunardag, skoðunarmann, gátlista og nótu — Vista per tímabil
 *
 * GÖGN: AppSettings.vatnsudakerfi_vinnuform[fid] (sama geymsla og brunakerfi_customers / arsskodun_customers, deepMerge á þjóni):
 *   { tidni: 4, einingar: 120|null, fra: 'YYYY-MM-DD', skodanir: { "2026-Q4": { dags, madur, atridi: { lykill: 'ok'|'ath'|'' }, nota, vistad, af, doc_id, pdf } } }
 *   (doc_id = skýrsluröðin, pdf = storage_path PDF-skýrslunnar — bæði afrit til birtingar; röðin sjálf er fundin á found_by + k)
 * stadur_kerfi er AÐEINS LESIÐ hér (í þjónustu? athugasemd, uppfaert) — öll skrif í þá töflu fara um window.Flokkun (449a), og
 * vörðurinn audit-flokkun bannar annað (fyrsta útgáfan 28.11 skrifaði smaatridi beint og féll á honum). Engin ný tafla, ekkert
 * skrifað í solur.
 *
 * SKÝRSLAN (29.11.2026, Agnar: „það þarf eitthvað vinnuumhverfi í kringum þetta … 4× ári"): skoðun MEÐ skoðunardegi verður að
 * skýrsluröð í customer_documents — doc_type 'vatnsudakerfi' (CHECK leyfir hana frá 28.11, ár skylt), doc_date = skoðunardagur,
 * skodun_ar_man, source 'app', found_by 'vinnuform-539', skyrsla_vidbot { k, atridi, madur, nota … }. Ein röð per (fid, tímabil k):
 * fundin á found_by + skyrsla_vidbot->>k, aldrei bara á geymdu doc_id (vistanirnar tvær eru ekki atómískar). Skoðun án dags
 * (undirbúningur) á enga skýrsluröð — röðin sem formið bjó til fer þá. ÞETTA ER ÞAÐ SEM TEKJURNAR LESA: _unnid-sl.cjs /
 * tekjur-beint.cjs dagsetja úðakerfissölu á skýrslu sömu tegundar innan 150 daga á undan / 3 á eftir söludegi — án skýrslu stendur
 * salan „án skýrslu“ í sölumánuðinum. Hvorki auto_pair (hunsar tegundina), 199, kröfuyfirlitið (166) né Payday-sendingin lesa röðina
 * (öll velja tegund jákvætt). GÁTTIN LES HANA (29.11.2026, REPORT_TYPES): kúnninn sér „Úðaslökkvikerfi" með PDF-hlekk. PDF-ið smíðar
 * 541 (UdaSkyrslaPdf) við vistun og röðin ber storage_path — bregðist það er storage_path NULL („skjal vantar" í gáttinni, aldrei
 * gamalt skjal með gömlu efni) og röðin vistast samt. KÚNNINN SÉR skoðunarmann og nótu; gáttirnar eru opnar, svo vistun með degi birtir.
 * `fra` (þjónusta hófst) er fest við fyrstu sýn kerfis í þjónustu, ekki aðeins við fyrstu vistun — annars færðist hún með
 * stadur_kerfi.uppfaert við hverja snertingu raðarinnar og liðinn ársfjórðungur gat orðið „fyrir þjónustu“.
 * Yfirsýn yfir öll kerfin (ársfjórðungar · næst · dagskrá): 540-uda-yfirsyn.js — les sömu föll (vfUr, timabil, tbStada).
 *
 * GÁTLISTINN er DRÖG: ársfjórðungsliðir skv. ÍST EN 12845 kafla 20.3.2 og HMS-leiðbeiningu 9.4.6 (sjá
 * .claude/skills/arnold/references/arsskodun-kerfi.md og terry-crews.md). Agnar lagar orðalag og liði; ekkert hér er tala sem
 * endar á reikningi.
 *
 * SAMTAL VIÐ 500: window.UdaVinnuform.stada(fid) skilar samstundis úr skyndiminni { okkar, tidni, ein, n, sidast, naest, st } —
 * hausinn (ljósblái kassinn), KPI-spjaldið og undirlína flipans lesa það. Þegar gögn hlaðast/vistast er sent 'ud539:uppfaert'.
 * ================================================================================================================ */
(() => {
  if (window.__ud539) return;
  window.__ud539 = true;

  const ID = '_ud539';
  const KERFI = 'vatnsudakerfi';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const SERIF = '"Playfair Display",Georgia,serif';
  const BLATT = 'linear-gradient(145deg,#04101c 0%,#0b3350 20%,#176a9e 43%,#2d8ac6 53%,#0b3350 74%,#04101c 100%)';
  const TIDNIR = [[1, 'einu sinni á ári'], [2, 'tvisvar á ári'], [4, 'fjórum sinnum á ári (ársfjórðungslega)'], [12, 'mánaðarlega']];
  const ATRIDI = [
    ['stutar', 'Úðastútar — sýnilegt ástand, ekkert hindrar úðadreifingu'],
    ['lagnir', 'Lagnir og upphengi — ryð, leki, festingar'],
    ['vatnsveita', 'Vatnsveita / vatnsgjafi — þrýstingur og rennsli'],
    ['lokar', 'Lokar — aðallokar opnir, læstir eða vaktaðir'],
    ['vidvorun', 'Viðvörunarbúnaður — vatnsklukka og flæðirofar prófaðir'],
    ['daela', 'Dæla — ræsing, flæði og þrýstingur'],
    ['maelar', 'Þrýstimælar — lesnir og skráðir'],
    ['frost', 'Frostvörn / hitastig í dæluhúsi og lögnum'],
    ['merkingar', 'Merkingar, aðgengi og þjónustubók'],
  ];
  const MAN = ['jan', 'feb', 'mar', 'apr', 'maí', 'jún', 'júl', 'ágú', 'sep', 'okt', 'nóv', 'des'];

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SB = () => (window.DB && window.DB.sb) || null;
  const toast = (m) => { if (window.Toast && Toast.show) Toast.show(m); };
  const erOkkar = (a) => /^okkar/i.test(String(a || '').trim());
  const dmy = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const idag = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const notandi = () => { try { return (window.Flokkun && Flokkun.notandi && Flokkun.notandi()) || (window.Auth && Auth.user && Auth.user.name) || 'Slökkvitæki'; } catch (_) { return 'Slökkvitæki'; } };
  const opidFid = () => { const n = parseInt(window._currentCompanyId != null ? window._currentCompanyId : (window.Companies && Companies.currentId), 10); return isFinite(n) && n > 0 ? n : null; };

  /* ── TÍMABIL ─────────────────────────────────────────────────────────────────────────────────────────────── */
  // Skilar tímabilum ársins fyrir tíðnina: { k:'2026-Q4', heiti, stutt, fra:'YYYY-MM-DD', til:'YYYY-MM-DD' }
  function timabil(Y, tidni) {
    const n = [1, 2, 4, 12].includes(+tidni) ? +tidni : 4;
    const out = [];
    for (let i = 0; i < n; i++) {
      const m0 = Math.floor(12 / n) * i, m1 = Math.floor(12 / n) * (i + 1);   // mánuðir [m0, m1)
      const fra = Y + '-' + String(m0 + 1).padStart(2, '0') + '-01';
      const siðasti = new Date(Y, m1, 0).getDate();
      const til = Y + '-' + String(m1).padStart(2, '0') + '-' + String(siðasti).padStart(2, '0');
      const k = n === 1 ? String(Y) : n === 2 ? Y + '-H' + (i + 1) : n === 4 ? Y + '-Q' + (i + 1) : Y + '-M' + String(i + 1).padStart(2, '0');
      const heiti = n === 1 ? 'Ársskoðun ' + Y : n === 2 ? (i + 1) + '. hálfár ' + Y : n === 4 ? (i + 1) + '. ársfjórðungur ' + Y : MAN[i] + ' ' + Y;
      const stutt = n === 1 ? String(Y) : n === 2 ? 'H' + (i + 1) + ' ' + Y : n === 4 ? (i + 1) + '. ársfj. ' + Y : MAN[i] + ' ' + Y;
      out.push({ k, heiti, stutt, fra, til, man: MAN[m0] + (m1 - m0 > 1 ? '–' + MAN[m1 - 1] : '') });
    }
    return out;
  }
  // Staða tímabils: 'skodad' (dags skráður) · 'fyrir' (lauk áður en kerfið kom í þjónustu hjá okkur — telst hvorki né) ·
  // 'nuna' (líðandi) · 'lidid' (liðið, óskoðað) · 'framundan'. Fiskislóð kom í þjónustu 28.11.2026: 1.–3. ársfjórðungur 2026
  // eru „fyrir", fyrsta skoðunin er á dagskrá í 4. ársfjórðungi — ekki „komið fram yfir".
  // vf.fyrsta (28.12.2026, Agnar: úðaskoðanir færast í janúar 2027): fyrsta skoðun á áætlun, þegar hún er seinna en upphaf þjónustunnar.
  // Tímabil sem lýkur á undan henni er „fyrir". fra stendur óbreytt því það er birt sem „Í þjónustu frá".
  const byrjar = (vf) => (vf.fyrsta && vf.fyrsta > vf.fra ? vf.fyrsta : vf.fra);
  function tbStada(tb, sk, fra, nu) {
    if (sk && sk.dags) return 'skodad';
    if (fra && tb.til < fra) return 'fyrir';
    const n = /^\d{4}-\d{2}-\d{2}$/.test(String(nu || '')) ? nu : idag();
    if (n > tb.til) return 'lidid';
    if (n >= tb.fra) return 'nuna';
    return 'framundan';
  }

  /* ── GÖGN ────────────────────────────────────────────────────────────────────────────────────────────────── */
  const _m = new Map();   // fid → { rod, co, vf, t }
  const AS = () => window.AppSettings;
  const KEY = 'vatnsudakerfi_vinnuform';
  const FOUND_BY = 'vinnuform-539';   // customer_documents.found_by á skýrsluröðum þessa forms — lykillinn sem finnur þær aftur
  const blobAf = (fid) => { try { const m = (AS() && AS().path && AS().path(KEY)) || {}; const v = m[String(fid)]; return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
  // Hreint: gildi úr stillingum (v) + stadur_kerfi-röðin → vinnuformið eins og allt les það (540 les sama fall)
  const vfUr = (v, rod) => {
    v = v && typeof v === 'object' ? v : {};
    // fra = hvenær þjónustan hófst hjá okkur; fest við fyrstu sýn/vistun (annars stadur_kerfi.uppfaert — sá dagur sem röðin var síðast snert)
    return { tidni: [1, 2, 4, 12].includes(+v.tidni) ? +v.tidni : 4, einingar: v.einingar != null && v.einingar !== '' ? +v.einingar : null, skodanir: v.skodanir && typeof v.skodanir === 'object' ? v.skodanir : {},
      fra: /^\d{4}-\d{2}-\d{2}/.test(String(v.fra || '')) ? String(v.fra).slice(0, 10) : (rod && rod.uppfaert ? String(rod.uppfaert).slice(0, 10) : ''),
      fyrsta: /^\d{4}-\d{2}-\d{2}/.test(String(v.fyrsta || '')) ? String(v.fyrsta).slice(0, 10) : '' };
  };
  const vfAf = (fid, rod) => vfUr(blobAf(fid), rod);
  async function lesa(fid, ferskt) {
    const x = _m.get(fid);
    if (x && !ferskt && Date.now() - x.t < 60000) return x;
    const sb = SB(); if (!sb) return null;
    // AÐEINS lestur — engin skrif í stadur_kerfi hér (449a á þau)
    const r = await sb.from('stadur_kerfi').select('fyrirtaeki_id,kerfi,til_stadar,thjonustuadili,athugasemd,uppfaert,skrad_af').eq('fyrirtaeki_id', fid).eq('kerfi', KERFI).maybeSingle();
    if (r.error) throw r.error;
    // Félagið (nafn, greiðandi) — skýrsluröðin ber customer_base_id og customer_name eins og hinar skýrslurnar (273/386)
    let co = (x && x.co) || null;
    if (!co) { const c = await sb.from('fyrirtaeki').select('id,nafn,customer_base_id,heimilisfang,postnumer').eq('id', fid).maybeSingle(); if (!c.error && c.data) co = c.data; }
    const tilbuid = !!(AS() && AS().path && (!AS().isLoaded || AS().isLoaded()));
    const g = { rod: r.data || null, co, vf: vfAf(fid, r.data), t: tilbuid ? Date.now() : 0 };   // stillingar ekki komnar af þjóni → lesa aftur næst
    _m.set(fid, g);
    return g;
  }
  const okkar = (g) => !!(g && g.rod && g.rod.til_stadar === 'ja' && erOkkar(g.rod.thjonustuadili));

  /* ── SKÝRSLURÖÐIN (customer_documents) ───────────────────────────────────────────────────────────────── */
  // Hrein smíð (prófuð í test/uda-yfirsyn.test.cjs): skoðun með degi → röðin; án dags → null (engin skýrsla).
  function skjalRod(fid, co, vf, k, g) {
    const dags = String((g && g.dags) || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dags)) return null;
    const Y = +String(k).slice(0, 4);
    const tb = (Y ? timabil(Y, vf.tidni) : []).find((t) => t.k === k) || null;
    const atr = (g && g.atridi && typeof g.atridi === 'object') ? g.atridi : {};
    const ok = ATRIDI.filter((a) => atr[a[0]] === 'ok').length, ath = ATRIDI.filter((a) => atr[a[0]] === 'ath').length;
    return {
      doc_type: KERFI, year: +dags.slice(0, 4), doc_date: dags, skodun_ar_man: dags.slice(0, 7),
      fyrirtaeki_id: fid, customer_base_id: co && co.customer_base_id != null ? co.customer_base_id : null, customer_name: (co && co.nafn) || null,
      source: 'app', found_by: FOUND_BY, is_duplicate: false,
      notes: 'Úðakerfisskoðun · ' + (tb ? tb.heiti : k) + ' · ' + ok + '/' + ATRIDI.length + ' í lagi' + (ath ? ' · ' + ath + ' með athugasemd' : '') + (g.madur ? ' · skoðunarmaður ' + g.madur : ''),
      skyrsla_vidbot: { vinnuform: '539', k, tidni: vf.tidni, einingar: vf.einingar, madur: g.madur || '', atridi: atr, nota: g.nota || '' },
    };
  }
  // Ein röð per (fid, k): uppfærð sé hún til, annars sett inn; án skoðunardags fer röðin sem formið bjó til (aðeins found_by okkar).
  // Skilar { id, pdf: storage_path|null, villa: PDF-villa|null } — eða null þegar engin röð á að vera til.
  // PDF-IÐ (541, 29.11.2026): smíðað FYRST svo slóðin fari með röðinni í einni skrift. Bregðist það fer röðin inn með storage_path
  // NULL — aldrei með gömlu slóðinni (gamalt efni hjá kúnnanum) — og villan berst upp sem viðvörun. Eldri PDF-skrár tímabilsins
  // fara EFTIR að nýja er komið upp og röðin uppfærð; 541.eyda snertir aðeins skrár undir eigin forskeyti staðarins.
  async function samstillaSkjal(fid, g, vf, k, sk) {
    const sb = SB(); if (!sb) throw new Error('ekkert samband við grunninn');
    const ex = await sb.from('customer_documents').select('id,storage_path').eq('fyrirtaeki_id', fid).eq('doc_type', KERFI).eq('found_by', FOUND_BY).eq('skyrsla_vidbot->>k', k).order('id', { ascending: true });
    if (ex.error) throw ex.error;
    const ids = (ex.data || []).map((r) => r.id), gomlu = (ex.data || []).map((r) => r.storage_path).filter(Boolean);
    const PDF = window.UdaSkyrslaPdf || null;
    const rod = skjalRod(fid, g.co, vf, k, sk);
    if (!rod) {
      if (ids.length) { const d = await sb.from('customer_documents').delete().in('id', ids).eq('found_by', FOUND_BY); if (d.error) throw d.error; }
      if (PDF && PDF.eyda) for (const sp of gomlu) await PDF.eyda(sp, fid);   // skýrsluskráin fer með röðinni
      return null;
    }
    let pdfVilla = null;
    rod.storage_path = null;
    if (PDF && PDF.vista) {
      const Y = +String(k).slice(0, 4), tb = (Y ? timabil(Y, vf.tidni) : []).find((t) => t.k === k) || null;
      try { rod.storage_path = await PDF.vista(fid, rod, { co: g.co, k, tb, atridi: ATRIDI, kerfi: g.rod && g.rod.athugasemd ? String(g.rod.athugasemd) : '' }); }
      catch (e) { pdfVilla = (e && e.message) || String(e); }
    } else pdfVilla = 'PDF-smiðurinn (541) er ekki hlaðinn';
    let id;
    try {
      if (ids.length) {
        const u = await sb.from('customer_documents').update(rod).eq('id', ids[0]).select('id'); if (u.error) throw u.error;
        if (!u.data || !u.data.length) throw new Error('skýrsluröðin uppfærðist ekki');
        if (ids.length > 1) { const d = await sb.from('customer_documents').delete().in('id', ids.slice(1)).eq('found_by', FOUND_BY); if (d.error) throw d.error; }   // tvítak úr kapphlaupi
        id = ids[0];
      } else {
        const i = await sb.from('customer_documents').insert(rod).select('id'); if (i.error) throw i.error;
        if (!i.data || !i.data.length) throw new Error('innsetning skýrsluraðar skilaði engu');
        id = i.data[0].id;
      }
    } catch (e) {
      // röðin skrifaðist ekki → nýja PDF-ið má ekki sitja munaðarlaust í opnu fati með nafni kúnnans (hver tilraun bætti annars við skrá)
      if (rod.storage_path && PDF && PDF.eyda) await PDF.eyda(rod.storage_path, fid);
      throw e;
    }
    if (PDF && PDF.eyda) for (const sp of gomlu) { if (sp !== rod.storage_path) await PDF.eyda(sp, fid); }   // eldra PDF fer eftir að röðin vísar á nýja
    return { id, pdf: rod.storage_path, villa: pdfVilla };
  }

  // Hreint: vinnuform → tímabil ársins með stöðu, talning, heildarstaða (r = liðið óskoðað · y = á dagskrá núna · g),
  // næsta tímabil (hlutur) og síðasta skoðun. Prófíllinn (stada) og yfirsýnin (540) lesa SAMA fall — afrit rekur í sundur.
  function yfirlit(vf, Y, nu) {
    const tbs = timabil(Y, vf.tidni).map((tb) => { const sk = vf.skodanir[tb.k] || {}; return Object.assign({}, tb, { st: tbStada(tb, sk, byrjar(vf), nu), dags: sk.dags || '', madur: sk.madur || '', doc_id: sk.doc_id || null }); });
    const skod = Object.keys(vf.skodanir || {}).map((k) => Object.assign({ k }, vf.skodanir[k])).filter((s) => s && s.dags).sort((a, b) => String(b.dags).localeCompare(String(a.dags)));
    let st = 'g', naest = null;
    for (const tb of tbs) {
      if (tb.st === 'fyrir' || tb.st === 'skodad') continue;
      if (tb.st === 'lidid') { st = 'r'; if (!naest) naest = tb; }
      else if (tb.st === 'nuna') { if (st !== 'r') st = 'y'; if (!naest) naest = tb; }
      else if (tb.st === 'framundan' && !naest) naest = tb;
    }
    if (!naest) naest = Object.assign({}, timabil(Y + 1, vf.tidni)[0], { st: 'framundan', dags: '', madur: '', doc_id: null });
    return { tbs, n: tbs.filter((t) => t.st === 'skodad').length, telja: tbs.filter((t) => t.st !== 'fyrir').length, st, naest, sidast: skod.length ? skod[0].dags : '' };
  }
  // Samstæð staða fyrir 500 (haus, KPI, undirlína) — úr skyndiminni, aldrei beðið
  function stada(fid) {
    const g = _m.get(+fid);
    if (!g) return null;
    if (!okkar(g)) return { okkar: false };
    const y = yfirlit(g.vf, new Date().getFullYear());
    return { okkar: true, tidni: g.vf.tidni, ein: g.vf.einingar || 0, n: y.n, sidast: y.sidast ? dmy(y.sidast) : '', naest: y.naest.stutt, st: y.st };
  }

  async function vista(fid, breyting) {
    if (!AS() || !AS().save || !AS().path) throw new Error('Stillingar appsins eru ekki tilbúnar — endurhlaðið síðuna');
    const g = await lesa(fid, true);
    if (!g || !g.rod) throw new Error('Kerfið er ekki skráð á staðinn (Kerfi og þjónusta)');
    const vf = vfAf(fid, g.rod);
    if (!vf.fra) vf.fra = idag();   // fest einu sinni — sjá vfUr
    // ÞRÖNGUR patch (29.11.2026, rýni): aðeins reitirnir sem breytast fara í vistun — deepMerge á þjóninum sameinar. Áður fór allt
    // vinnuformið eins og ÞESSI vél sá það, svo úrelt skyndiminni gat skrifað einingar=null / tidni=4 / nýrri fra yfir það vistaða.
    const patch = {};
    if (!blobAf(fid).fra && vf.fra) patch.fra = vf.fra;   // fest einu sinni — þegar stillingarnar eiga hana ekki enn
    if (breyting.tidni != null) { vf.tidni = +breyting.tidni; patch.tidni = vf.tidni; }
    if ('einingar' in breyting) { vf.einingar = breyting.einingar === '' || breyting.einingar == null ? null : +breyting.einingar; patch.einingar = vf.einingar; }
    let skjalVilla = null, pdfVilla = null;
    if (breyting.skodun) {
      const k = breyting.skodun.k;
      const sk = Object.assign({}, vf.skodanir[k] || {}, breyting.skodun.g, { vistad: new Date().toISOString(), af: notandi() });
      // Skýrsluröðin (með PDF) fyrst (lykluð á k, ekki á doc_id), svo stillingarnar með doc_id + pdf. Bregðist röðin vistast skoðunin
      // samt (ALLTAF LEYFA VISTUN) og notandinn fær viðvörun — næsta vistun á sama tímabili reynir aftur.
      try { const s = await samstillaSkjal(fid, g, vf, k, sk); sk.doc_id = s ? s.id : null; sk.pdf = s ? s.pdf : null; if (s && s.villa) pdfVilla = s.villa; }
      catch (e) { skjalVilla = (e && e.message) || String(e); }
      vf.skodanir = Object.assign({}, vf.skodanir, { [k]: sk });
      // verðlínur spjaldsins (546) vistast sér (vistaVerd) — þær fara ALDREI með þessum patch, annars skrifaði úrelt eintak yfir þær
      const anVerds = Object.assign({}, sk); delete anVerds.verd;
      patch.skodanir = { [k]: anVerds };
    }
    if (!Object.keys(patch).length) return true;   // ekkert að vista (t.d. fra þegar fest)
    // Sama vistunarleið og 534/157/450: AppSettings.save sameinar (deepMerge) á þjóninum — aðeins þetta félag og þessir reitir.
    let ok; try { ok = (await AS().save({ [KEY]: { [String(fid)]: patch } })) !== false; } catch (e) { throw new Error((e && e.message) || String(e)); }
    if (!ok) throw new Error('Vistun í stillingar mistókst — reyndu aftur');
    _m.set(fid, { rod: g.rod, co: g.co, vf, t: Date.now() });
    try { document.dispatchEvent(new CustomEvent('ud539:uppfaert', { detail: { fid } })); } catch (_) {}
    if (skjalVilla) { console.warn('[539] skýrsluröð', skjalVilla); toast('⚠ Skoðunin vistaðist en skýrsluröðin ekki: ' + skjalVilla); }
    else if (pdfVilla) { console.warn('[539] PDF', pdfVilla); toast('⚠ Skoðunin og skýrsluröðin vistuðust en PDF-skýrslan ekki: ' + pdfVilla); }
    return true;
  }

  /* ── SKÝRSLA OG REIKNINGUR (546) ─────────────────────────────────────────────────────────────────────────── */
  // 02.12.2026 (Agnar: „herma eftir slökkvitækja útreiknilíkaninu hægra megin yfir í úðakerfisskýrslugerðina"): hvert tímabil á
  // sínar verðlínur og sinn reikning (skodanir[k].verd). Þröngur patch — aðeins `verd` þessa tímabils; fylki skrifast heil.
  async function vistaVerd(fid, k, verd) {
    if (!AS() || !AS().save) throw new Error('Stillingar appsins eru ekki tilbúnar — endurhlaðið síðuna');
    const ok = (await AS().save({ [KEY]: { [String(fid)]: { skodanir: { [k]: { verd } } } } })) !== false;
    if (!ok) throw new Error('Vistun í stillingar mistókst — reyndu aftur');
    const g = _m.get(fid);
    if (g) g.vf.skodanir = Object.assign({}, g.vf.skodanir, { [k]: Object.assign({}, g.vf.skodanir[k] || {}, { verd }) });
    return true;
  }
  const _valid = new Map();   // fid → tímabil sem hægra spjaldið sýnir
  function valid(fid, g) {
    const tbs = timabil(_ar.get(fid) || new Date().getFullYear(), g.vf.tidni);
    const v = _valid.get(fid);
    if (v && tbs.some((t) => t.k === v)) return v;
    // sjálfgefið: tímabilið sem er á dagskrá núna, annars síðasta skoðaða, annars fyrsta sem telst
    const st = tbs.map((tb) => tbStada(tb, g.vf.skodanir[tb.k] || {}, byrjar(g.vf)));
    let i = st.indexOf('nuna'); if (i < 0) i = st.lastIndexOf('skodad'); if (i < 0) i = st.findIndex((s) => s !== 'fyrir'); if (i < 0) i = tbs.length - 1;
    return tbs[i].k;
  }
  // Hvað er „talið" í úðakerfisskoðun: ein skoðun af þeirri gerð sem tíðnin segir (verðlistinn Sprinklerkerfi, 502), auk aksturs og
  // skýrslugerðar þegar verðlistinn á verð fyrir þau. Mánaðarleg skoðun á engan lið í verðlistanum — þá velur notandinn sjálfur.
  function sjalfLinur(tidni) {
    const adal = tidni === 1 ? ['sp-a', 'Ársskoðun vatnsúðakerfis'] : tidni === 2 ? ['sp-h', 'Hálfsársskoðun vatnsúðakerfis'] : tidni === 4 ? ['sp-q', 'Ársfjórðungsskoðun vatnsúðakerfis'] : null;
    return (adal ? [{ lid: adal[0], qty: 1, nafn: adal[1] }] : []).concat([{ lid: 'sp-akstur', qty: 1, nafn: 'Akstur', adeinsMedVerdi: true }, { lid: 'sp-skyrsla', qty: 1, nafn: 'Skýrslugerð', adeinsMedVerdi: true }]);
  }
  function cfgSR(fid, g, k) {
    const vf = g.vf, tb = timabil(+String(k).slice(0, 4), vf.tidni).find((t) => t.k === k) || { heiti: k };
    const sk = vf.skodanir[k] || {};
    return { kerfi: KERFI, kerfisheiti: 'Vatnsúðakerfi', fid, k, heiti: tb.heiti, listi: 'sprinkler', verd: sk.verd || null, sjalf: sjalfLinur(vf.tidni), nafn: (g.co && g.co.nafn) || '', madur: sk.madur || '',
      skyrsla: { til: !!sk.doc_id, slod: sk.pdf && window.UdaSkyrslaPdf ? UdaSkyrslaPdf.slod(sk.pdf) : null, texti: 'Skoðunarskýrsla', vantarTxt: 'Skýrslan verður til þegar skoðunin er vistuð með skoðunardegi.' },
      vista: (verd) => vistaVerd(fid, k, verd),
      vidvaranir: () => athuga(fid, k),
      // „Klára skoðun": það sem stendur í spjaldi tímabilsins vistast fyrst — aðeins ef skoðunardagur er skráður og eitthvað er óvistað
      klara: async () => {
        const sec = document.getElementById(ID), kort = sec && [...sec.querySelectorAll('.ud-tb')].find((x) => x.dataset.k === k);
        if (!kort) return;
        const s = safna(kort), v = ((_m.get(fid) || g).vf.skodanir[k]) || {};
        if (!s.dags) return;
        const eins = s.dags === (v.dags || '') && s.madur === (v.madur || '') && s.nota === (v.nota || '') && ATRIDI.every((a) => (s.atridi[a[0]] || '') === ((v.atridi || {})[a[0]] || '')) && !!v.doc_id;
        if (eins) return;
        await vista(fid, { skodun: { k, g: s } });
        teikna(sec, fid);
      } };
  }
  // Eftir hverja teikningu: valið tímabil merkt og hægra spjaldið fest. Hvorugt er hluti af html() — þannig endurteiknast formið
  // aldrei (og tekur óvistaðan innslátt) þótt valið eða staða reikningsins breytist.
  function eftirTeikn(sec, fid) {
    const g = _m.get(fid); if (!g) return;
    const k = valid(fid, g);
    sec.querySelectorAll('.ud-tb').forEach((el) => el.classList.toggle('valid', el.dataset.k === k));
    const el = sec.querySelector('.ud-h'), SR = window.SkyrslaReikningur;
    if (el && SR && SR.festa) SR.festa(el, cfgSR(fid, g, k));
  }

  /* ── CSS ────────────────────────────────────────────────────────────────────────────────────────────────── */
  function css() {
    if (document.getElementById(ID + '-css')) return;
    const st = document.createElement('style'); st.id = ID + '-css';
    const R = '#' + ID;
    st.textContent = [
      R + '{background:#fff;border-radius:0 0 14px 14px;color:#11141c;font-family:' + SANS + ';box-shadow:inset 0 1px 0 rgba(20,24,34,.08);overflow:hidden;container-type:inline-size}',
      R + ' .ud-haus{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:14px 18px;color:#fff;background:' + BLATT + '}',
      R + ' .ud-haus h3{margin:0;font:700 20px/1.1 ' + SERIF + ';display:flex;align-items:center;gap:10px}',
      R + ' .ud-haus h3 small{font:500 11px ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:#cfe8ff}',
      R + ' .ud-pill{font:600 11px ' + MONO + ';letter-spacing:.06em;border-radius:99px;padding:3px 10px;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1px rgba(255,255,255,.22)}',
      R + ' .ud-pill.ok{background:rgba(34,192,106,.22);box-shadow:inset 0 0 0 1px rgba(34,192,106,.6)}',
      R + ' .ud-haus .ud-still{margin-left:auto;display:flex;gap:10px;align-items:center;flex-wrap:wrap}',
      R + ' .ud-haus label{display:flex;flex-direction:column;gap:3px;font:600 10px ' + MONO + ';letter-spacing:.12em;text-transform:uppercase;color:#cfe8ff}',
      R + ' .ud-haus select,' + R + ' .ud-haus input{font:600 13px ' + SANS + ';color:#11141c;background:#eaf3fb;border:0;border-radius:7px;padding:6px 9px;min-width:150px}',
      R + ' .ud-haus input{min-width:90px;width:110px}',
      R + ' .ud-ath{padding:8px 18px;font:400 13px/1.45 ' + SANS + ';color:#3a4250;background:#eef3f8;border-bottom:1px solid #dbe3ec}',
      R + ' .ud-ar{display:flex;align-items:center;gap:10px;padding:12px 18px 0}',
      R + ' .ud-ar b{font:700 16px ' + SERIF + '}',
      R + ' .ud-ar button{border:1px solid #c9d3df;background:#fff;border-radius:7px;padding:4px 10px;cursor:pointer;font:600 13px ' + SANS + '}',
      R + ' .ud-ar .ud-samt{margin-left:auto;font:500 11.5px ' + MONO + ';color:#525b6b}',
      // 02.12.2026 (546): tímabilin vinstra megin, „Skýrsla og reikningur" valda tímabilsins hægra megin — sama röð og í slökkvitækjaþjónustunni
      R + ' .ud-tvo{display:grid;grid-template-columns:minmax(0,1fr) minmax(360px,440px);gap:14px;align-items:start;padding:12px 18px 18px}',
      R + ' .ud-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;min-width:0}',
      R + ' .ud-h{min-width:0}',
      R + ' .ud-tb{cursor:pointer}',
      R + ' .ud-tb.valid{border-color:#176a9e;box-shadow:0 0 0 2px #176a9e,0 3px 10px rgba(23,106,158,.25)}',
      R + ' .ud-tb .hd .vl{font:700 9.5px ' + MONO + ';letter-spacing:.08em;text-transform:uppercase;color:#176a9e;display:none}',
      R + ' .ud-tb.valid .hd .vl{display:inline}',
      '@container (max-width:900px){' + R + ' .ud-tvo{grid-template-columns:1fr}}',
      R + ' .ud-tb{border:1px solid #d7dfe8;border-radius:12px;overflow:hidden;background:#fbfcfe;display:flex;flex-direction:column}',
      R + ' .ud-tb .hd{display:flex;align-items:center;gap:8px;padding:9px 12px;background:linear-gradient(180deg,#e8f1fa,#d9e7f4);border-bottom:1px solid #cfdbe8}',
      R + ' .ud-tb .hd b{font:700 14px ' + SANS + '}',
      R + ' .ud-tb .hd small{font:500 11px ' + MONO + ';color:#525b6b}',
      R + ' .ud-tb .hd .st{margin-left:auto;font:700 10.5px ' + MONO + ';letter-spacing:.08em;text-transform:uppercase;border-radius:99px;padding:3px 9px;color:#fff;background:#8a93a3}',
      R + ' .ud-tb .hd .st.skodad{background:#16783f}' + R + ' .ud-tb .hd .st.nuna{background:#c48a1f}' + R + ' .ud-tb .hd .st.lidid{background:#a01818}' + R + ' .ud-tb .hd .st.fyrir{background:#c9d3df;color:#3a4250}',
      R + ' .ud-tb:has(.st.fyrir){opacity:.72}',
      R + ' .ud-tb .bd{padding:10px 12px;display:flex;flex-direction:column;gap:8px}',
      R + ' .ud-tb .rod2{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      R + ' .ud-tb label{display:flex;flex-direction:column;gap:3px;font:600 10px ' + MONO + ';letter-spacing:.12em;text-transform:uppercase;color:#525b6b}',
      R + ' .ud-tb input,' + R + ' .ud-tb textarea{font:500 13px ' + SANS + ';color:#11141c;background:#fff;border:1px solid #c9d3df;border-radius:7px;padding:6px 8px;width:100%;box-sizing:border-box}',
      R + ' .ud-tb textarea{min-height:46px;resize:vertical}',
      R + ' .ud-atr{display:flex;flex-direction:column;gap:4px}',
      R + ' .ud-atr .a{display:flex;align-items:center;gap:8px;font:400 12.5px/1.35 ' + SANS + ';padding:3px 0;border-bottom:1px dashed #e3e9f0}',
      R + ' .ud-atr .a span{flex:1;min-width:0}',
      R + ' .ud-atr .a .tri{display:inline-flex;border:1px solid #c9d3df;border-radius:7px;overflow:hidden;flex:none}',
      R + ' .ud-atr .a .tri button{border:0;background:#fff;cursor:pointer;font:700 11px ' + MONO + ';padding:3px 8px;color:#525b6b}',
      R + ' .ud-atr .a .tri button[aria-pressed="true"][data-v="ok"]{background:#16783f;color:#fff}',
      R + ' .ud-atr .a .tri button[aria-pressed="true"][data-v="ath"]{background:#c48a1f;color:#fff}',
      R + ' .ud-tb .ft{display:flex;align-items:center;gap:10px;padding-top:4px}',
      R + ' .ud-tb .ft .vista{border:0;border-radius:8px;padding:8px 16px;cursor:pointer;color:#fff;font:700 13px ' + SANS + ';background:' + BLATT + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 2px 5px rgba(0,0,0,.25)}',
      R + ' .ud-tb .ft .vista:disabled{opacity:.6;cursor:default}',
      R + ' .ud-tb .ft small{font:500 11px ' + MONO + ';color:#525b6b}',
      R + ' .ud-tb .ft small a{color:#176a9e;font-weight:700;text-decoration:none}' + R + ' .ud-tb .ft small a:hover{text-decoration:underline}',
      R + ' .ud-fot{padding:0 18px 14px;font:400 11.5px/1.45 ' + SANS + ';color:#6b7482}',
      R + ' .ud-villa{padding:14px 18px;color:#8a1c1c;font:500 13px ' + SANS + '}',
      '@media (max-width:640px){' + R + ' .ud-haus .ud-still{margin-left:0}' + R + ' .ud-tb .rod2{grid-template-columns:1fr}}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  /* ── TEIKNING ───────────────────────────────────────────────────────────────────────────────────────────── */
  const _ar = new Map();   // fid → ár sem er opið í forminu
  function html(fid, g) {
    const vf = g.vf, rod = g.rod;
    const Y = _ar.get(fid) || new Date().getFullYear();
    const tbs = timabil(Y, vf.tidni);
    const st = stada(fid) || {};
    const n = tbs.filter((tb) => vf.skodanir[tb.k] && vf.skodanir[tb.k].dags).length;
    let h = '<div class="ud-haus"><h3>💦 Vatnsúðakerfi <small>Úðaslökkvikerfi</small></h3>' +
      '<span class="ud-pill ok">✓ Í þjónustu hjá okkur' + (vf.fra ? ' frá ' + esc(dmy(vf.fra)) : '') + '</span>' +
      (st.sidast ? '<span class="ud-pill">síðast ' + esc(st.sidast) + '</span>' : '<span class="ud-pill">engin skoðun skráð enn</span>') +
      (st.naest ? '<span class="ud-pill">næst ' + esc(st.naest) + '</span>' : '') +
      '<div class="ud-still">' +
        '<label>Tíðni<select data-ud="tidni">' + TIDNIR.map((t) => '<option value="' + t[0] + '"' + (t[0] === vf.tidni ? ' selected' : '') + '>' + t[0] + '× — ' + t[1] + '</option>').join('') + '</select></label>' +
        '<label>Einingar<input type="number" min="0" inputmode="numeric" data-ud="einingar" value="' + (vf.einingar != null ? esc(vf.einingar) : '') + '" placeholder="t.d. úðastútar"></label>' +
      '</div></div>';
    if (rod && rod.athugasemd) h += '<div class="ud-ath"><b>Kerfið:</b> ' + esc(rod.athugasemd) + '</div>';
    h += '<div class="ud-ar"><button type="button" data-ud="ar" data-d="-1" aria-label="Fyrra ár">‹</button><b>' + Y + '</b><button type="button" data-ud="ar" data-d="1" aria-label="Næsta ár">›</button>' +
      '<span class="ud-samt">' + n + ' af ' + tbs.length + ' skoðunum skráðar ' + Y + '</span></div>';
    h += '<div class="ud-tvo"><div class="ud-grid">' + tbs.map((tb) => {
      const sk = vf.skodanir[tb.k] || {};
      const s = tbStada(tb, sk, byrjar(vf));
      const ST = { skodad: 'Skoðað', nuna: 'Á dagskrá', lidid: 'Liðið — óskoðað', framundan: 'Framundan', fyrir: 'Fyrir fyrstu skoðun' }[s];
      return '<div class="ud-tb" data-k="' + esc(tb.k) + '"><div class="hd"><b>' + esc(tb.heiti) + '</b><small>' + esc(tb.man) + '</small><span class="vl" title="Verðlínur og reikningur þessa tímabils eru hægra megin">valið ›</span><span class="st ' + s + '">' + ST + '</span></div><div class="bd">' +
        '<div class="rod2"><label>Skoðunardagur<input type="date" data-f="dags" value="' + esc(sk.dags || '') + '" min="' + tb.fra + '" max="' + Y + '-12-31"></label>' +
        '<label>Skoðunarmaður<input type="text" data-f="madur" value="' + esc(sk.madur || '') + '" placeholder="nafn" autocomplete="off"></label></div>' +
        '<div class="ud-atr">' + ATRIDI.map((a) => { const v = (sk.atridi || {})[a[0]] || ''; return '<div class="a" data-a="' + a[0] + '"><span>' + esc(a[1]) + '</span><span class="tri">' +
          '<button type="button" data-v="ok" aria-pressed="' + (v === 'ok') + '" title="Í lagi">OK</button><button type="button" data-v="ath" aria-pressed="' + (v === 'ath') + '" title="Athugasemd / úrbót">ATH</button></span></div>'; }).join('') + '</div>' +
        '<label>Nóta<textarea data-f="nota" placeholder="athugasemdir, úrbætur, varahlutir …">' + esc(sk.nota || '') + '</textarea></label>' +
        '<div class="ft"><button type="button" class="vista" data-ud="vista">Vista</button><small>' + (sk.vistad ? 'vistað ' + esc(dmy(sk.vistad)) + (sk.af ? ' · ' + esc(sk.af) : '') + (sk.doc_id ? ' · skýrsla #' + esc(sk.doc_id) + (sk.pdf && window.UdaSkyrslaPdf ? ' · <a href="' + esc(UdaSkyrslaPdf.slod(sk.pdf)) + '" target="_blank" rel="noopener" title="Skýrslan eins og kúnninn sér hana í gáttinni">📄 PDF</a>' : ' · PDF vantar') : (sk.dags ? ' · engin skýrsluröð' : '')) : 'óvistað') + '</small></div>' +
        '</div></div>';
    }).join('') + '</div><aside class="ud-h" data-sr-host></aside></div>';
    h += '<div class="ud-fot"><b>Skoðun með degi verður að skýrslu (PDF) sem viðskiptavinurinn sér í Þjónustugáttinni</b> — skoðunarmaður og nóta fara með; ómetinn liður prentast „ekki metið". ' +
      'Gátlistinn er drög að ársfjórðungsliðum skv. ÍST EN 12845 (20.3.2) og HMS-leiðbeiningu 9.4.6 — Agnar lagar liði og orðalag. ' +
      'Smelltu á tímabil: verðlínur þess og reikningur eru hægra megin. Reikningurinn verður drög; krafan er send úr Kröfu yfirliti.</div>';
    return h;
  }

  function safna(tbEl) {
    const g = { dags: (tbEl.querySelector('[data-f="dags"]') || {}).value || '', madur: (tbEl.querySelector('[data-f="madur"]') || {}).value || '', nota: (tbEl.querySelector('[data-f="nota"]') || {}).value || '', atridi: {} };
    tbEl.querySelectorAll('.a[data-a]').forEach((a) => { const p = a.querySelector('.tri button[aria-pressed="true"]'); g.atridi[a.dataset.a] = p ? p.dataset.v : ''; });
    return g;
  }

  // 03.12.2026 (547): það sem óreyndur starfsmaður gæti gleymt í skoðun tímabilsins. Reitirnir fá ramma og glugginn býður
  // „Laga fyrst" eða að halda áfram samt — aldrei læsing. Notað af „Vista" og af „Klára skoðun — búa til reikning" (546).
  function athuga(fid, k) {
    const kortAf = () => { const sec = document.getElementById(ID); return sec ? [...sec.querySelectorAll('.ud-tb')].find((x) => x.dataset.k === k) : null; };
    const kort = kortAf(); if (!kort) return [];
    const q = (sel) => () => { const c = kortAf(); return c && c.querySelector(sel); };
    const qa = (sel) => () => { const c = kortAf(); return c ? c.querySelectorAll(sel) : []; };
    const g = safna(kort), L = [];
    const vf = (_m.get(fid) || {}).vf || {};
    const tb = timabil(+String(k).slice(0, 4), vf.tidni).find((t) => t.k === k);
    const nu = idag();
    if (!g.dags) L.push({ t: 'Skoðunardag vantar', nanar: 'Án hans telst tímabilið ekki skoðað og engin skýrsla verður til.', el: q('[data-f="dags"]') });
    else {
      if (g.dags > nu) L.push({ t: 'Skoðunardagur ' + dmy(g.dags) + ' er fram í tímann', el: q('[data-f="dags"]') });
      if (tb && (g.dags < tb.fra || g.dags > tb.til)) L.push({ t: 'Skoðunardagur ' + dmy(g.dags) + ' er utan tímabilsins (' + tb.heiti + ')', nanar: 'Er þetta rétt spjald? Skoðunin skráist á ' + tb.stutt + '.', el: q('[data-f="dags"]') });
    }
    if (!g.madur.trim()) L.push({ t: 'Skoðunarmann vantar', nanar: 'Nafnið prentast á skýrsluna.', el: q('[data-f="madur"]') });
    const ometid = ATRIDI.filter((a) => !g.atridi[a[0]]).map((a) => a[0]);
    if (ometid.length) L.push({ t: ometid.length === ATRIDI.length ? 'Ekkert atriði á gátlistanum er metið' : ometid.length + ' af ' + ATRIDI.length + ' atriðum á gátlistanum eru ómetin', nanar: 'Ómetinn liður prentast „ekki metið" í skýrslunni.', el: qa(ometid.map((a) => '.a[data-a="' + a + '"]').join(',')) });
    const ath = ATRIDI.filter((a) => g.atridi[a[0]] === 'ath');
    if (ath.length && !g.nota.trim()) L.push({ t: ath.length + (ath.length === 1 ? ' atriði er merkt ATH en engin nóta segir hvað þarf að laga' : ' atriði eru merkt ATH en engin nóta segir hvað þarf að laga'), el: q('[data-f="nota"]') });
    return L;
  }

  function tengja(sec) {
    sec.addEventListener('click', async (e) => {
      const fid = +sec.dataset.fid; if (!fid) return;
      // smellur hvar sem er í spjaldi tímabils velur það í „Skýrsla og reikningur" hægra megin
      const kortV = e.target.closest('.ud-tb');
      if (kortV && kortV.dataset.k && _m.get(fid) && valid(fid, _m.get(fid)) !== kortV.dataset.k) { _valid.set(fid, kortV.dataset.k); eftirTeikn(sec, fid); }
      const tri = e.target.closest('.tri button');
      if (tri) { const on = tri.getAttribute('aria-pressed') === 'true'; tri.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false')); if (!on) tri.setAttribute('aria-pressed', 'true'); return; }
      const ar = e.target.closest('[data-ud="ar"]');
      if (ar) { _ar.set(fid, (_ar.get(fid) || new Date().getFullYear()) + (+ar.dataset.d)); teikna(sec, fid); return; }
      const v = e.target.closest('[data-ud="vista"]');
      if (v) {
        const tb = v.closest('.ud-tb'); if (!tb) return;
        const g = safna(tb);
        // 03.12.2026 (prófun 2): tómt spjald sagði „✓ Skoðun vistuð" þótt ekkert væri skráð — segir nú satt og vistar ekkert
        if (!g.dags && !g.madur && !g.nota && !Object.values(g.atridi).some(Boolean)) { toast('Ekkert að vista — veldu skoðunardag og hakaðu við atriðin'); return; }
        if (window.Vidvaranir) { if (!(await Vidvaranir.spyrja('ud:' + fid + ':' + tb.dataset.k, athuga(fid, tb.dataset.k), { titill: 'Áður en skoðunin er vistuð', afram: g.dags ? 'Vista samt' : 'Vista sem undirbúning' }))) return; }
        else if (!g.dags && (g.madur || g.nota || Object.values(g.atridi).some(Boolean))) { if (!window.confirm('Enginn skoðunardagur — vista samt sem undirbúning (telst ekki skoðað og engin skýrsla verður til)?')) return; }
        v.disabled = true; const t0 = v.textContent; v.textContent = 'Vistar…';
        try { await vista(fid, { skodun: { k: tb.dataset.k, g } }); toast(g.dags ? '✓ Skoðun vistuð · ' + tb.dataset.k : '✓ Undirbúningur vistaður · ' + tb.dataset.k + ' (telst ekki skoðað)'); teikna(sec, fid); }
        catch (err) { v.disabled = false; v.textContent = t0; alert('Vistun mistókst: ' + ((err && err.message) || err)); }
      }
    });
    sec.addEventListener('change', async (e) => {
      const fid = +sec.dataset.fid; if (!fid) return;
      const el = e.target.closest('[data-ud="tidni"],[data-ud="einingar"]'); if (!el) return;
      const br = el.dataset.ud === 'tidni' ? { tidni: +el.value } : { einingar: el.value };
      try { await vista(fid, br); toast(el.dataset.ud === 'tidni' ? '✓ Tíðni vistuð' : '✓ Einingar vistaðar'); teikna(sec, fid); }
      catch (err) { alert('Vistun mistókst: ' + ((err && err.message) || err)); }
    });
  }

  function teikna(sec, fid) {
    const g = _m.get(fid);
    if (!g) { sec.innerHTML = '<div class="ud-ath">Sæki vatnsúðakerfi…</div>'; return; }
    const virkt = document.activeElement && sec.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (virkt) return;   // aldrei teikna yfir reit sem verið er að skrifa í
    const h = html(fid, g);
    if (sec._h !== h) { sec._h = h; sec.innerHTML = h; }
    eftirTeikn(sec, fid);
  }

  /* ── FESTING Á PRÓFÍLINN (sama mynstur og 534) ──────────────────────────────────────────────────────────── */
  let _lesid = new Map();
  const _festFra = new Set();
  async function festa() {
    const main = document.getElementById('companies-main');
    if (!main || !main.querySelector(':scope > .co-banner')) return;
    const fid = opidFid(); if (!fid) return;
    let g = _m.get(fid);
    if (!g || Date.now() - g.t > 60000) {
      if (_lesid.get(fid)) return;
      _lesid.set(fid, true);
      try { g = await lesa(fid, true); } catch (e) { console.warn('[539]', e); _m.set(fid, { rod: null, vf: vfAf(fid, null), t: Date.now(), villa: String((e && e.message) || e) }); g = _m.get(fid); }
      finally { _lesid.delete(fid); }
      try { document.dispatchEvent(new CustomEvent('ud539:uppfaert', { detail: { fid, lesid: true } })); } catch (_) {}
    }
    let sec = document.getElementById(ID);
    if (!okkar(g)) { if (sec) sec.remove(); return; }
    // `fra` fest við fyrstu sýn kerfis í þjónustu (einu sinni per hleðslu): án þess færðist hún með stadur_kerfi.uppfaert.
    // Aðeins eftir FERSKAN lestur stillinga af þjóninum (AppSettings.load) sem sýnir enn enga fra — skyndiminni þessarar vélar
    // dugar ekki sem heimild um að hún sé óskráð. vista({}) skrifar þá aðeins { fra } (þröngur patch).
    if (!_festFra.has(fid) && g.rod && !blobAf(fid).fra && g.vf.fra && AS() && AS().save && AS().load) {
      _festFra.add(fid);
      Promise.resolve(AS().load()).then(() => { if (!blobAf(fid).fra) return vista(fid, {}); }).catch((e) => console.warn('[539] fra', e));
    }
    css();
    if (!sec || sec.parentNode !== main) {
      if (sec) sec.remove();
      sec = document.createElement('div'); sec.id = ID; sec.setAttribute('data-p2t', 'ud');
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
  document.addEventListener('ud539:uppfaert', (e) => { if (e && e.detail && e.detail.lesid) return; const fid = e && e.detail && +e.detail.fid; if (fid) { const g = _m.get(fid); if (g) g.t = 0; } festa().catch(() => {}); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vakta); else vakta();

  // vfUr/timabil/tbStada/skjalRod eru hrein föll — 540 (yfirsýnin) og prófin lesa þau héðan, afrita ekki
  window.UdaVinnuform = { stada, festa, lesa: (fid) => lesa(+fid, true), timabil, tbStada, vfUr, yfirlit, skjalRod, erOkkar, sjalfLinur, ATRIDI, KEY, FOUND_BY, version: '539' };
  console.log('[patch-539] vatnsúðakerfi: þjónustuflipi + vinnuform');
})();
/* === END 539 === */
