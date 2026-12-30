/* === 549 — ÚÐAKERFISÞJÓNUSTA OG STIGLEIÐSLUÞJÓNUSTA Á ÁRSSKOÐUNARSNIÐI — 07.12.2026 =================================
 *
 * Agnar 07.12.2026 (skjáskot af hliðarstikunni, hornklofi utan um Fyrirtæki í þjónustu · Brunakerfis skoðun · Slökkvikerfis
 * skoðun, og tveir krossar neðan við): „Geturðu búið til 2 aðrar þjónustusíður þarna fyrir úðakerfisþjónustu og
 * Stigaleiðaraþjónustu og látið fyrirtækin birtast þar, notast við sama snið og ársskoðun".
 *
 * Áður (04.12.2026) var 549 þéttur spjaldalisti fyrir appið Binni Firestarter, með eigið útlit og án hnapps í hliðarstikunni.
 * Nú eru síðurnar tvær smíðaðar á SÖMU verksmiðju og Brunakerfis skoðun (388) og Slökkvikerfis skoðun (385):
 * window.Thjonustuskra.buaTil — málmband, KPI-spjöld, stöðuflísar, mánaðarsía, ár-reitir með skýrsluhlekk, Skref-dálkur,
 * nóta á línu, skoðunarmánuður, „Í vinnslu"-hak, tafla/spjöld og prentun. Þessi skrá er AÐEINS gagnamillistykkið.
 * Síðulyklarnir eru óbreyttir ('kerfi-vatnsudakerfi', 'kerfi-stigleidsla'), svo öppin (261 PAGES), #hash-hlekkir og
 * KerfiThjonustulisti.opna() opna nýja sniðið. Hnapparnir lenda á eftir Slökkvikerfis skoðun (navEftir + 68 ORDER).
 *
 * GÖGN (GAGNALÍKAN R1–R8, docs/GAGNALIKAN.md) — aðeins lesið nema nóta og mánuður:
 *   · v_thjonusta_stada  ein röð per stað × kerfi: í þjónustu, mánuður, síðasta skoðun, athugasemd (R5/R6)
 *   · fyrirtaeki         heimilisfang, póstnúmer
 *   · customer_documents skýrslur kerfisins (doc_type = kerfiskóðinn, PDF í opinni geymslu) → ár-reitir og hlekkir
 *   · stadur_atburdir    reikningur/sala kerfisins á árinu (sama heimild og reikningur_ar í viewinu) → Reikningur-skrefið
 * SKRIFAR (R7): aðeins um thjonusta_setja() — nóta → p_athugasemd, skoðunarmánuður → p_manudur + p_handvirkt. Svarið (röðin)
 *   er lesið og borið saman við það sem var sent áður en „vistað" er sagt. „Í vinnslu"-hakið er sjálfgefin geymsla 385
 *   (AppSettings[<lykill>_vinnsla]). Ekkert er skrifað í stadur_kerfi, customer_documents né solur.
 *
 * Úðakerfið er skoðað oftar en árlega (539: tíðni í vatnsudakerfi_vinnuform, sjálfgefið 4×). Ársreitirnir sýna ár með
 * skýrslu; tíðnin stendur við kerfisheitið. Ársfjórðungarnir sjálfir búa í flipa kerfisins á prófílnum (539) og ræmunni 540.
 *
 * API: window.KerfiThjonustulisti = { opna(kerfi), endurhlada(), version }
 * ================================================================================================================ */
(() => {
  if (window.KerfiThjonustulisti) return;

  const KERFI = {
    vatnsudakerfi: { key: 'kerfi-vatnsudakerfi', titill: 'Úðakerfisþjónusta', heiti: 'Vatnsúðakerfi', flipi: 'ud', navEftir: 'slokkvikerfi',
      tomt: 'Ekkert vatnsúðakerfi er skráð í þjónustu hjá okkur. Kerfi fer í þjónustu á prófíl fyrirtækis (Kerfi og þjónusta).' },
    stigleidsla:   { key: 'kerfi-stigleidsla', titill: 'Stigleiðsluþjónusta', heiti: 'Stigleiðsla', flipi: 'st', navEftir: 'kerfi-vatnsudakerfi',
      tomt: 'Engin stigleiðsla er skráð í þjónustu hjá okkur. Kerfi fer í þjónustu á prófíl fyrirtækis (Kerfi og þjónusta).' }
  };
  const SIDUR = {};
  const GOGN = {};   // síðustu raðir hvers kerfis — 418 reiknar spjöldin (Virði · Búið · Eftir · Fjöldi) úr þeim

  const SB = () => (window.DB && window.DB.sb) || null;
  async function allt(mk) {
    if (window.DB && DB.fetchAll) return DB.fetchAll(mk, 1000);
    const ut = []; let fra = 0;
    for (;;) { const r = await mk(fra, fra + 999); if (r && r.error) throw r.error; const d = (r && r.data) || []; ut.push(...d); if (d.length < 1000) break; fra += 1000; }
    return ut;
  }
  function pdfSlod(p) {
    if (!p || /\.html?(\b|$)/i.test(String(p))) return '';
    const base = String(window.SUPABASE_URL || '').replace(/\/+$/, ''); if (!base) return '';
    const s = String(p).replace(/^\/+/, ''), i = s.indexOf('/'); if (i < 1) return '';
    return base + '/storage/v1/object/public/' + s.slice(0, i) + '/' + s.slice(i + 1).split('/').map(encodeURIComponent).join('/');
  }
  const erDags = (s) => /^\d{4}-\d{2}-\d{2}/.test(String(s || ''));
  const iSneid = (arr, n) => { const ut = []; for (let i = 0; i < arr.length; i += n) ut.push(arr.slice(i, i + n)); return ut; };

  // Tíðni úðakerfisins (539 geymir hana á staðnum; sjálfgefið 4× á ári). Stigleiðsla: tidni_man úr viewinu.
  function tidniTexti(k, x) {
    let n = 0;
    if (k === 'vatnsudakerfi') {
      try { const v = window.AppSettings && AppSettings.path && AppSettings.path('vatnsudakerfi_vinnuform'); n = +(v && v[String(x.fyrirtaeki_id)] && v[String(x.fyrirtaeki_id)].tidni) || 4; } catch (_) { n = 4; }
    } else n = x.tidni_man > 0 ? Math.max(1, Math.round(12 / x.tidni_man)) : 0;
    return n ? n + '× á ári' : '';
  }

  async function saekja(k) {
    if (!SB() && window.DB && DB.tilbuin) await DB.tilbuin();   // kaldræsing
    const sb = SB(); if (!sb) throw new Error('Engin tenging við gagnagrunn');
    const arNu = new Date().getFullYear();
    const stada = await allt((a, b) => sb.from('v_thjonusta_stada')
      .select('thjonusta_id,fyrirtaeki_id,nafn,kennitala,i_thjonustu,fra,tidni_man,manudur,sidasta_skodun,naesta_skodun,skyrsla_ar,reikningur_ar,athugasemd')
      .eq('kerfi', k).order('thjonusta_id').range(a, b));
    const ids = [...new Set(stada.map((x) => +x.fyrirtaeki_id).filter(Boolean))];
    const fyr = {}, docs = [], atb = [];
    for (const hluti of iSneid(ids, 300)) {
      const [f, d, e] = await Promise.all([
        sb.from('fyrirtaeki').select('id,heimilisfang,postnumer').in('id', hluti),
        sb.from('customer_documents').select('id,fyrirtaeki_id,year,doc_date,storage_path,is_duplicate').eq('doc_type', k).in('fyrirtaeki_id', hluti),
        // öll ár: Reikningur-skrefið les árið, Virði (418) les SÍÐASTA reikning staðarins (07.12.2026)
        sb.from('stadur_atburdir').select('fyrirtaeki_id,tegund,ar,dags,gogn').eq('kerfi', k).in('tegund', ['reikningur', 'sala']).in('fyrirtaeki_id', hluti)
      ]);
      if (f.error) throw f.error; if (d.error) throw d.error; if (e.error) throw e.error;
      (f.data || []).forEach((x) => { fyr[x.id] = x; });
      docs.push(...(d.data || []).filter((x) => !x.is_duplicate));
      // Sama sía og reikningur_ar í v_thjonusta_stada: tvítök og kreditfærslur teljast ekki.
      atb.push(...(e.data || []).filter((x) => { const g = x.gogn || {}; return !(g.is_duplicate === true || g.is_duplicate === 'true' || g.is_credit === true || g.is_credit === 'true'); }));
    }
    // Virði staðar = upphæð án vsk á síðasta reikningi kerfisins (solur.num úr atburðinum). Ekkert verð er skráð á þjónustuna sjálfa.
    const sidastaNr = {};
    atb.slice().sort((a, b) => String(a.dags || '').localeCompare(String(b.dags || ''))).forEach((a) => { const g = a.gogn || {}, n = g.num || g.invoice_number; if (n) sidastaNr[+a.fyrirtaeki_id] = String(n); });
    const upph = {}, nrList = [...new Set(Object.values(sidastaNr))];
    for (const hluti of iSneid(nrList, 200)) {
      const { data, error } = await sb.from('solur').select('num,upphaed_an_vsk,is_credit').in('num', hluti);
      if (error) throw error;
      (data || []).forEach((r) => { if (!r.is_credit && isFinite(+r.upphaed_an_vsk)) upph[r.num] = Math.round(+r.upphaed_an_vsk); });
    }
    const rodir = stada.map((x) => {
      const fid = +x.fyrirtaeki_id, f = fyr[fid] || {};
      const min = docs.filter((d) => +d.fyrirtaeki_id === fid && d.year).sort((a, b) => String(a.doc_date || '').localeCompare(String(b.doc_date || '')));
      const arSlod = {}; min.forEach((d) => { const u = pdfSlod(d.storage_path); if (u) arSlod[+d.year] = u; });   // nýjasta skýrsla ársins ræður hlekknum
      const iAr = min.filter((d) => +d.year === arNu).map((d) => d.doc_date).filter(erDags).pop() || null;
      const rk = atb.filter((a) => +a.fyrirtaeki_id === fid && +a.ar === arNu).map((a) => a.dags).filter(erDags).sort().pop() || null;
      return {
        kerfi_id: fid, fyrirtaeki_id: fid, thjonusta_id: x.thjonusta_id,
        nafn: x.nafn || '', kennitala: x.kennitala || '', heimilisfang: f.heimilisfang || '', postnumer: f.postnumer || '',
        heiti: KERFI[k].heiti, tegund: tidniTexti(k, x),
        skodunarmanudur: +x.manudur >= 1 && +x.manudur <= 12 ? +x.manudur : null,
        // 28.12.2026: staður sem hefur aldrei verið skoðaður getur átt fyrstu skoðun á næsta ári (stigleiðslur og úði Center Hótela, jan. 2027).
        // Árið er lesið úr naesta_skodun, annars teldist janúar „kominn" strax í desember.
        fyrsta_ar: !x.sidasta_skodun && !x.skyrsla_ar && !x.reikningur_ar && x.naesta_skodun ? +String(x.naesta_skodun).slice(0, 4) : null, fra: x.fra || null,
        nota: x.athugasemd || '', i_thjonustu: !!x.i_thjonustu, utan_lista: false, ar_nu: arNu,
        fyrri_adili: null, fyrri_skodun: null,
        sidast_okkar: erDags(x.sidasta_skodun) ? String(x.sidasta_skodun).slice(0, 10) : null,
        ar_med_skyrslu: [...new Set(min.map((d) => +d.year))].sort(), ar_slod: arSlod,
        skodun_id: null, skodun_status: iAr ? 'final' : null,
        skodad_at: iAr, skyrsla_at: iAr, send_at: null,
        reikningur_at: rk || (+x.reikningur_ar === arNu ? arNu + '-01-01' : null),
        verd_fast: sidastaNr[fid] && upph[sidastaNr[fid]] != null ? upph[sidastaNr[fid]] : null, kostnadur: {}
      };
    });
    GOGN[k] = rodir;
    return rodir;
  }

  // nota / skodunarmanudur → thjonusta_setja (R7). '' hreinsar nótuna (fallið les null sem „óbreytt").
  async function vista(k, rod, patch) {
    const sb = SB(); if (!sb) return { ok: false, villa: 'Engin tenging við gagnagrunn' };
    if (!rod) return { ok: false, villa: 'Röðin fannst ekki' };
    const args = { p_fid: +rod.fyrirtaeki_id, p_kerfi: k, p_af: ((window.CurrentUser && CurrentUser.name) || 'app') + ' · ' + KERFI[k].titill + ' (549)' };
    if ('nota' in patch) args.p_athugasemd = patch.nota == null ? '' : String(patch.nota);
    if ('skodunarmanudur' in patch) { args.p_manudur = +patch.skodunarmanudur || null; args.p_handvirkt = true; }
    if (!('p_athugasemd' in args) && !('p_handvirkt' in args)) return { ok: false, villa: 'Ekkert til að vista' };
    const { data, error } = await sb.rpc('thjonusta_setja', args);
    if (error) return { ok: false, villa: error.message || String(error) };
    const r = Array.isArray(data) ? data[0] : data;
    if (!r) return { ok: false, villa: 'Þjónninn skilaði engri röð' };
    if ('p_athugasemd' in args && String(r.athugasemd || '') !== args.p_athugasemd) return { ok: false, villa: 'Nótan á þjóninum stemmir ekki við það sem var sent' };
    if ('p_handvirkt' in args && String(r.manudur == null ? '' : r.manudur) !== String(args.p_manudur == null ? '' : args.p_manudur)) return { ok: false, villa: 'Mánuðurinn á þjóninum stemmir ekki við það sem var sent' };
    return { ok: true };
  }

  // Röð → prófíllinn á flipa kerfisins (539 / 543), sama leið og 540. Staðan er lesin fyrst, annars fellur 500 á Skjöl.
  async function opna(k, rod) {
    const fid = +(rod && rod.fyrirtaeki_id); if (!fid) return;
    try {
      if (k === 'vatnsudakerfi' && window.UdaVinnuform && UdaVinnuform.lesa) await UdaVinnuform.lesa(fid);
      if (k === 'stigleidsla' && window.StiglVinnuform && StiglVinnuform.lesa) await StiglVinnuform.lesa(fid);
    } catch (_) {}
    window.__p2flipi = KERFI[k].flipi;
    if (typeof window._openCompanySafe === 'function') { window._openCompanySafe(fid); return; }
    if (window.App && App.switchView) App.switchView('companies');
    setTimeout(() => { if (window.Companies && Companies.openDetail) Companies.openDetail(fid); }, 150);
  }

  function boot() {
    if (!window.Thjonustuskra || !Thjonustuskra.buaTil) { setTimeout(boot, 300); return; }
    Object.keys(KERFI).forEach((k) => {
      const K = KERFI[k];
      SIDUR[k] = Thjonustuskra.buaTil({
        key: K.key, titill: K.titill, takn: '', navEftir: K.navEftir,
        saekja: () => saekja(k), vista: (rod, patch) => vista(k, rod, patch), opna: (rod) => opna(k, rod),
        nytt: false, felaSjalfgefid: true, verdHaus: 'Verð', verdTomt: '—', verdKpi: false,
        skref: [['skodad_at', 'Skoðað'], ['skyrsla_at', 'Skýrsla'], ['reikningur_at', 'Reikningur']],
        tomt: K.tomt
      });
    });
    // Vistun í vinnuformi (539 / 543) breytir stöðunni — endurlesa síðuna sem er opin.
    ['ud539:uppfaert', 'st543:uppfaert'].forEach((ev) => document.addEventListener(ev, () => {
      Object.keys(SIDUR).forEach((k) => { const v = document.getElementById('view-' + KERFI[k].key); if (v && v.classList.contains('active')) SIDUR[k].reload(); });
    }));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.KerfiThjonustulisti = {
    opna: (k) => { if (!KERFI[k]) return; if (window.App && App.switchView) App.switchView(KERFI[k].key); else if (SIDUR[k]) SIDUR[k].open(); },
    endurhlada: () => Object.keys(SIDUR).forEach((k) => SIDUR[k].reload()),
    gogn: (k) => GOGN[k] || null,
    erKerfisSyn: (id) => Object.keys(KERFI).find((k) => 'view-' + KERFI[k].key === id) || null,
    version: '549c'
  };
  console.log('[549] Úðakerfis- og stigleiðsluþjónusta á ársskoðunarsniði (385)');
})();
