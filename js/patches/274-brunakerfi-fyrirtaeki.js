/* === BRUNAKERFI ÞJÓNUSTUSÍÐA FYRIRTÆKIS (2026-07-21) ===
 *
 * Ósk Agnars (skjámyndir m/ rauðum hring): smellur á fyrirtækjaröð í
 * Brunakerfi yfirlit (272) á að opna SÉRSTAKA brunakerfis-síðu fyrirtækisins —
 * hliðstæðu slökkvitækja-vinnusíðunnar — í stað almenna fyrirtækjaspjaldsins.
 *
 * Á síðunni (allt valið í spurningu 2026-07-21):
 *   • Haus: nafn/kt/aðsetur + tengiliðir & samskipti (hringja/senda) +
 *     minnispunktur sem vistast miðlægt (app_settings.brunakerfi_co_notes[id])
 *     — NB: EKKI `brunakerfi_notes` (patch 147 á þann lykil sem STRING-glósu;
 *     tveir ólíkt-týpaðir skrifarar á sama lykli => deepMerge no-op => „vistast ekki")
 *   • Skýrslur: skoðunarskýrslur úr appinu (drög/lokið → opna/PDF/eyða) OG
 *     eldri söfnuð skjöl úr customer_documents (Drive/storage) eftir árum
 *     + „＋ Ný skoðunarskýrsla"
 *   • Búnaðarskrá kerfisins: sjálfkrafa úr nýjustu skýrslu (teljarar + aðalstöð)
 *   • Verð / reikningsyfirlit: kostnaður úr verð-línum skýrslanna (VSK 24%)
 *     + 🏷 verðlistinn
 *
 * Röð-smellur er gripinn í CAPTURE-fasa á view-inu svo 272-hegðunin (almenna
 * spjaldið) víki; ár-hlekkir og 📋/🏷 hnappar virka óbreytt. Almenna spjaldið
 * er áfram aðgengilegt gegnum „Fyrirtækjaspjald →" hlekkinn.
 *
 * Notar window.BrunakerfiSkyrsla (patch 273): openForm + openPriceEditor.
 * Public: window.BrunakerfiFyrirtaeki = { open, reload }
 */
(() => {
  if (window.__bkCompanyInstalled) return;
  window.__bkCompanyInstalled = true;

  const VAT_PCT = 24;
  const LOGO_PATH = '/img/brunaholf-logo.png';
  const BUN_LABELS = ['Stjórnstöð', 'Boðbúnaður', 'Reykskynjarar', 'Hitaskynjarar', 'Handboðar', 'Bjöllur / Sírenur', 'Rafhlöður'];

  let C = null;          // { co, reports, docs, note }
  let _bkcGen = 0;
  // 21.09.2026: útlitsval árs-blokkanna (opið/lokað, ⋯ opið) — lifir yfir endurteikningar, núllast þegar skipt er um félag.
  let _arOpid = {}, _arMeira = {}, _arFelag = null, _foldVal = {}, _addOpid = false;
  let _noteT = null, _notePending = null;

  function SB() { return (window.DB && DB.sb) || null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function num(v) { const s = String(v == null ? '' : v).replace(/\s/g, '').replace(/\.(?=\d{3}(?:[.,]|$))/g, '').replace(',', '.'); const n = parseFloat(s); return isFinite(n) ? n : null; }   // 30.09.2026: 16.670 = 16670 (þúsundapunktur), 1,5 = 1.5
  // Birting í reit: heiltala með þúsundapunkti (16.670), tugabrot með kommu; ótölulegt óbreytt.
  function fmtInn(v) { const n = num(v); if (n == null) return String(v == null ? '' : v); return Number.isInteger(n) ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : String(n).replace('.', ','); }
  function fmtKr(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr'; }
  // 30.09.2026: ritillinn (vistaVerdlinur) kallaði í toast() sem var hvergi til í þessari skrá — ReferenceError eftir hverja vistun.
  function toast(msg, bad) {
    let t = document.getElementById('_bkc-toast');
    if (!t) { t = document.createElement('div'); t.id = '_bkc-toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:12000;padding:11px 20px;border-radius:99px;font-weight:800;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.35);transition:opacity .3s;opacity:1;background:' + (bad ? '#b91c1c' : '#14532d') + ';color:#fff';
    clearTimeout(t._h); t._h = setTimeout(() => { t.style.opacity = '0'; }, 2600);
  }
  function fmtKt(kt) { const d = String(kt || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 6) + '-' + d.slice(6) : (kt || ''); }
  function fmtDags(iso) { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(iso || ''); }

  // ── Aðal-reikningur ársins (2026-09-10) ──────────────────────────────────
  // Agnar: „það þarf ekki 2 reikninga tengda, og 2 sendu takka,, leyfðu mér
  // bara að velja hver er aðal". Ár með fleiri en eitt reikningsskjal sýndi
  // hvert þeirra í sinni röð, hvert með eigin Opna/Senda — tvöfaldir takkar
  // sem gerðu nákvæmlega það sama. Nú er EITT sýnt og hin valin úr lista.
  //
  // Valið er gagnastaða (hvaða reikningur fer út), ekki útlit — það skrifast
  // því á þjóninn í AppSettings `bk_inv_adal`, ekki í localStorage, svo allar
  // fjórar tölvurnar sendi sama reikninginn. `_adalNy` lokar ósamstillta
  // gatinu: AppSettings.save er async og AppSettings.path skilar gamla
  // gildinu þar til RPC-ið svarar (sama gildra og 261 og 291).
  const _adalNy = new Map();
  function adalReikn(coId, y) {
    const k = coId + '_' + y;
    let server = null;
    // Þögnin hér er rétt (17.09.2026): hreinn LESTUR úr hlöðnum stillingum.
    // Bregðist hann er server=null (= ekkert valið) og skrifleiðin
    // setAdalReikn segir frá ef vistun mistekst.
    try { const m = (window.AppSettings && AppSettings.path && AppSettings.path('bk_inv_adal')) || {}; server = m[k] != null ? +m[k] : null; } catch (_) {}
    if (_adalNy.has(k)) { const o = _adalNy.get(k); if (server === o) _adalNy.delete(k); else return o; }
    return server;
  }
  // 17.09.2026: AppSettings.save kastar ekki — hún skilar satt/ósatt, svo gamla
  // try/catch-ið gat aldrei séð bilun og þetta val (HVAÐA reikningur fer út)
  // gat setið ósamstillt milli vélanna fjögurra án þess að nokkuð væri skráð.
  // ATH: AppSettings.save ER saveVordud (patch 85) — misheppnað skrif fer í
  // biðröð, er reynt á 20 sek fresti og NOTANDINN FÆR AÐVÖRUN þaðan. Þess vegna
  // engin alert hér og `_adalNy` er EKKI tekið til baka: biðröðin skilar
  // gildinu inn og sticky-gildið á að sýna það sem er á leiðinni þangað til.
  async function setAdalReikn(coId, y, docId) {
    const k = coId + '_' + y;
    _adalNy.set(k, docId);
    try {
      if (!(window.AppSettings && AppSettings.save)) throw new Error('AppSettings ekki tiltækt');
      const ok = await AppSettings.save({ bk_inv_adal: { [k]: docId } });
      if (!ok) throw new Error('AppSettings.save skilaði ósatt');
      return true;
    } catch (e) {
      console.warn('[bkc] aðalreikningur save', e);
      try { if (window.logProblem) window.logProblem('bkc_adalreikn_save_failed', k + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
      return false;
    }
  }
  // Gegnum brunahólf /api/skjal (server-OAuth) — enginn „Select an account"
  function driveUrl(id) { return id && String(id).indexOf('sb:') !== 0 ? 'https://brunaholf.netlify.app/api/skjal?id=' + encodeURIComponent(id) : ''; }
  function storageUrl(p) {
    if (!p) return '';
    const base = String(window.SUPABASE_URL || '').replace(/\/+$/, ''); if (!base) return '';
    const s = String(p).replace(/^\/+/, ''); const i = s.indexOf('/'); if (i < 1) return '';
    if (/\.html?$/i.test(s)) return '/api/skyrsla-proxy?p=' + encodeURIComponent(s.slice(i + 1));
    return base + '/storage/v1/object/public/' + s.slice(0, i) + '/' + s.slice(i + 1).split('/').map(encodeURIComponent).join('/');
  }
  // Línu-afsláttur (30.09.2026). Uppsprettan er 273 (BrunakerfiVerd); afritið hér
  // er ÖRYGGISNET ef 273 hefur ekki hlaðist, og það VERÐUR að vera sama formúla —
  // annars segja skýrslan, spjaldið og reikningurinn sitt hvað um sömu vinnuna.
  function vLina(l) {
    const V = window.BrunakerfiVerd;
    if (V && V.lina) return V.lina(l);
    const a = num(l && l.afsl); const p = a > 0 ? Math.min(a, 100) : 0;
    return (num(l && l.qty) || 0) * (num(l && l.price) || 0) * (1 - p / 100);
  }
  // ── RITILL Á VERÐLÍNUM (30.09.2026) ───────────────────────────────────────
  // Agnar, fjórum sinnum: „ég þarf að geta sett inn fleirri kostnaðarliði þarna"
  // … „verð að geta breytt. bætt við nýjum liðum. afslatt a hverja linu" …
  // „en eg þarf að andskotanst geta breytt verðunum". Spjaldið SÝNDI verðin en
  // eina leiðin til að breyta þeim var að opna skýrsluformið. Nú er ritillinn hér.
  //
  // Skrifin lesa gögnin FERSK af þjóni og plástra aðeins verd.linur áður en þau
  // fara til baka (sama mynstur og linkSaleToReport í 291). Formið í 273 vistar
  // ALLT data-blobbið; skrifaði ég blobbið sem ég las við teikningu myndi ég
  // henda því sem einhver annar sló inn á meðan.
  let _vistT = null, _vistBid = {};
  const _nyttSamr = {};   // rep.id → { sig, t } — síðasta vistaða „Þar af nýtt"-samræming (lykkjuvörn)
  // ── B26: aflæst blað — breytingar á búnaðartölum, hljóðmælingum og stöðvarprófunum vistast beint (fresk lesning +
  //    plástur á þá lykla eina, sama mynstur og verðlínurnar) ────────────────────────────────────────────────────
  let _aflaest = false, _bladBreytt = false, _bladT = null, _bladBid = null;
  async function vistaBlad(rep) {
    const sb = SB(); if (!sb || !rep) return;
    try {
      const fersk = await sb.from('brunakerfi_skyrslur').select('data').eq('id', rep.id).limit(1);
      if (fersk.error || !fersk.data || !fersk.data[0]) { toast('Skýrslan vistaðist EKKI — reyndu aftur', true); return; }
      const d = fersk.data[0].data || {};
      if (rep.data.bunadur) d.bunadur = rep.data.bunadur;
      if (rep.data.hljod) d.hljod = rep.data.hljod;
      if (rep.data.stod) { d.stod = d.stod || {}; d.stod.checks = rep.data.stod.checks; }
      // 27.11.2026: dagsetning, skoðunaraðili og samantekt voru sett í minni en ALDREI skrifuð — vistunin bar aðeins
      // búnað, hljóð og stöðvarhök. Breytingin sást á skjánum og hvarf við næstu hleðslu. Nú fylgja lyklarnir sem
      // var breytt hér (rep._bladLyklar) með í sömu skrift; öðrum hlutum meta er ekki haggað.
      const br = rep._bladLyklar || {};
      if ((br.dags || br.madur) && rep.data.meta) {
        d.meta = d.meta || {};
        if (br.dags) d.meta.dags = rep.data.meta.dags;
        if (br.madur) d.meta.madur = rep.data.meta.madur;
      }
      if (br.samantekt) { d.samantekt = rep.data.samantekt || ''; if (rep.data.samSjalf != null) d.samSjalf = rep.data.samSjalf; }
      if (br.abend) d.abend = rep.data.abend || '';                                                           // 02.12: Athugasemdir á skýrslu
      if (br.reyklosun) d.reyklosun = rep.data.reyklosun || '';                                               // stöðulína reyklúga
      if (br.framkv && rep.data.meta) { d.meta = d.meta || {}; d.meta.framkv = rep.data.meta.framkv || null; }   // 02.12: Framkvæmd (mánuður)
      // 01.10.2026: „Þar af nýtt" stýrir vörulínunum — samræmt hér og vistað Í SÖMU skrift og búnaðartölurnar,
      // svo tvær vistanir (blað + verðlínur) geti ekki skrifað hvor yfir aðra.
      let linurBreyttar = false;
      try {
        const _bks = window.BrunakerfiSkyrsla;
        if (_bks && _bks.samraemaNytt) linurBreyttar = _bks.samraemaNytt(C.co, rep, true);   // búnaðurinn breyttist → skoðunarlínur fylgja
        if (_bks && _bks.radaLinum && rep.data.verd && _bks.radaLinum(rep.data.verd.linur)) linurBreyttar = true;
      } catch (_) {}
      // 27.11.2026: +/− á blaðinu samræmir línurnar STRAX í minni (verðið sést um leið) og merkir br.linur — þá er hér
      // ekkert eftir að samræma, en línurnar verða samt að fara með í skriftina.
      const linurMerkt = !!br.linur;
      if (linurBreyttar || linurMerkt) {
        d.verd = d.verd || {}; d.verd.linur = (rep.data.verd && rep.data.verd.linur) || [];
        if (rep.data.verd && Array.isArray(rep.data.verd.sleppt)) d.verd.sleppt = rep.data.verd.sleppt;
      }
      // skoðunardagurinn ræður ári skýrslunnar (sama regla og yearOf í 273) — annars lenti hún á röngu ári í yfirlitum
      const upd = { data: d, updated_at: new Date().toISOString() };
      if (br.dags) { const am = String((d.meta && d.meta.dags) || '').match(/^(\d{4})/); if (am) upd.year = +am[1]; }
      const r = await sb.from('brunakerfi_skyrslur').update(upd).eq('id', rep.id);
      if (r.error) { toast('Skýrslan vistaðist EKKI: ' + r.error.message, true); return; }
      if (upd.year) rep.year = upd.year;
      toast(((linurBreyttar || linurMerkt) ? 'Skýrsla vistuð ✓ · verðlínur fylgja búnaðinum' : 'Skýrsla vistuð ✓') + (rep.status === 'final' ? ' — ýttu á „↻ Uppfæra PDF" þegar þú ert búinn' : ''));
      if (linurBreyttar || linurMerkt) await samstillaDrog(rep);   // ósend reikningsdrög fylgja línunum
      if (linurBreyttar) { try { render(); } catch (_) {} }
    } catch (e) { toast('Skýrslan vistaðist EKKI: ' + ((e && e.message) || e), true); }
  }
  // 595 (Agnar 27.12.2026): hökin á teikningunni og samantektin fylgja OPNUM drögum ársins. Lokin skýrsla er aldrei snert sjálfkrafa.
  function fylgjaTexta(rep) {
    if (!rep || rep.status === 'final' || !window.BrunakerfiSjalf || !BrunakerfiSjalf.fylgja(rep.data)) return false;
    (rep._bladLyklar = rep._bladLyklar || {}).samantekt = 1;
    const t = document.getElementById('_bkc-txt-samantekt'); if (t && document.activeElement !== t) t.value = rep.data.samantekt;
    return true;
  }
  async function saekjaHokin() {
    const c = C, rep = c && c.reports.find(r => +r.year === new Date().getFullYear() && r.status !== 'final'); if (!rep || !rep.data || !window.BrunakerfiSjalf) return;
    const h = await BrunakerfiSjalf.hok(c.co.id); if (!h || C !== c || rep.status === 'final' || !BrunakerfiSjalf.beita(rep.data, h)) return;
    fylgjaTexta(rep); await vistaBlad(rep); if (C === c) render();
  }
  window.addEventListener('bk593:lokad', e => { if (C && C.co && +C.co.id === +e.detail.fid) saekjaHokin(); });
  function vistaBladSidar(rep) {
    fylgjaTexta(rep);
    _bladBreytt = true; _bladBid = rep; if (_bladT) clearTimeout(_bladT); _bladT = setTimeout(() => { _bladT = null; vistaBlad(rep); }, 900);
    // lokin skýrsla sem er breytt utan aflæsingar (reitirnir hægra megin) → bjóða nýtt PDF á staðnum
    try { const pr = document.getElementById('_bkc-pdfupp-rod'); if (pr && !_aflaest) pr.style.display = ''; } catch (_) {}
  }
  async function vistaVerdlinur(rep) {
    const sb = SB(); if (!sb || !rep) return;
    try {
      const fersk = await sb.from('brunakerfi_skyrslur').select('data').eq('id', rep.id).limit(1);
      if (fersk.error || !fersk.data || !fersk.data[0]) { toast('Verðlínur vistuðust EKKI — reyndu aftur', true); return; }
      const d = fersk.data[0].data || {};
      d.verd = d.verd || {};
      d.verd.linur = (rep.data && rep.data.verd && rep.data.verd.linur) || [];
      if (rep.data && rep.data.verd && rep.data.verd.afslattur != null) d.verd.afslattur = rep.data.verd.afslattur;   // B30
      if (rep.data && rep.data.verd && Array.isArray(rep.data.verd.sleppt)) d.verd.sleppt = rep.data.verd.sleppt;       // 27.11: eyddar skoðunarlínur koma ekki aftur
      if (rep.data && rep.data.verd && typeof rep.data.verd.texti === 'string') d.verd.texti = rep.data.verd.texti;     // 02.12: Texti á reikning
      const r = await sb.from('brunakerfi_skyrslur').update({ data: d, updated_at: new Date().toISOString() }).eq('id', rep.id);
      if (r.error) { toast('Verðlínur vistuðust EKKI: ' + r.error.message, true); return; }
      toast('Verðlínur vistaðar ✓');
      await samstillaDrog(rep);
    } catch (e) { toast('Verðlínur vistuðust EKKI: ' + ((e && e.message) || e), true); }
  }
  // 02.12.2026 (Agnar, R-001429: „það kom öll upphæðin á reikninginn fyrir um 190.000 en hitt fast í drögum, skil
  // ekkert í þessu" · „einfalda þetta gera þetta skýrt"): reikningsdrögin urðu til við lokun skýrslunnar og STÓÐU SVO
  // KYRR — línunum var breytt (40.883 kr) en drögin báru áfram 197.415 kr, og eina leiðin var „Ógilda drögin" og
  // búa til ný. Nú FYLGJA ÓSEND DRÖG LÍNUNUM: eftir hverja vistun lína eru þau uppfærð (291 uppfaeraDrog — aðeins
  // status 'drog', engin krafa send, ógreitt; skilyrt í skriftinni sjálfri). Sendur reikningur er aldrei snertur.
  async function samstillaDrog(rep, opts) {
    try {
      const B = window.BrunakerfiReikningur;
      if (!B || !B.uppfaeraDrog || !rep || !rep.data || !rep.data.verd || !rep.data.verd.sale_id) return null;
      const r = await B.uppfaeraDrog(rep, opts);
      if (r && r.stada === 'uppfaert') {
        if (rep._inv) rep._inv.samtals = r.samtals;
        try { const dk = document.getElementById('_bkc-drogkr'); if (dk) dk.textContent = fmtKr(r.samtals); } catch (_) {}
        try { const pl = document.getElementById('_bkc-reiknplata'); if (pl && pl.dataset.fyrir && pl.lastChild) pl.lastChild.nodeValue = pl.dataset.fyrir + fmtKr(r.samtals) + (pl.dataset.eftir || ''); } catch (_) {}
        if (!(opts && opts.hljott)) toast('Reikningsdrög ' + (r.num || '') + ' fylgja línunum · ' + fmtKr(r.samtals));
      } else if (r && r.stada === 'villa') toast('Reikningsdrögin uppfærðust EKKI: ' + (r.villa || ''), true);
      return r;
    } catch (_) { return null; }
  }
  function vistaSidar(rep) {
    _vistBid[rep.id] = rep;
    if (_vistT) clearTimeout(_vistT);
    _vistT = setTimeout(() => { const b = _vistBid; _vistBid = {}; Object.keys(b).forEach(k => vistaVerdlinur(b[k])); }, 900);
  }

  /* ── ÚTSKOLUN VIÐ LOKUN (05.10.2026) ────────────────────────────────────────
   * Agnar, 05.10: „Auk hvort allt vistist í textabox."
   *
   * ÞAÐ GERÐI ÞAÐ EKKI HÉR. Nótan (`saveNote`) var skoluð á `pagehide` frá
   * 22.08 — en verðlínurnar (`vistaSidar`, 900 ms) og blaðið (`vistaBladSidar`,
   * 900 ms) voru EKKI. Verðreitirnir vista á `input`; `change` á verði gerði
   * aðeins endursnið (þúsundapunkt) og vistaði ekki. Þess vegna hjálpaði papp
   * 365 ekki heldur: hann sendir blur/change/focusout á reitinn í fókus þegar
   * síðan hverfur, og hér hékk engin vistun á þeim.
   *
   * Tapið var því raunverulegt: slá inn verð — eða ýta á −/+ — og loka
   * glugganum, skipta um app eða læsa símanum innan 900 ms, og breytingin var
   * farin. Engin villa, ekkert merki. Nákvæmlega mynstrið sem Agnar tapaði vinnu
   * í 09.09 („Á hverjum degi endalaust") og sem audit-vistun-utskolun.cjs var
   * búinn til að stöðva — hann var grænn á þessari skrá af því hún HAFÐI
   * `pagehide` (fyrir nótuna). Vörður á skrá, ekki á hverja tafða vistun.
   *
   * TVENNT GERT:
   *   1. `change` á verð/magn/heiti VISTAR nú (ekki bara endursníður), svo
   *      blur-leiðin í 365 sé raunveruleg vörn og venjulega leiðin — með
   *      ferskum lestri og samruna — nái yfir nær allt.
   *   2. Við lokun fer sendingin BEINT á PostgREST með `keepalive:true` (sama
   *      bragð og 361/villuvakt.js), því venjulegt supabase-js fetch deyr með
   *      síðunni — mælt 09.09.
   *
   * MÁLAMIÐLUN SEM ÉG SEGI UPPHÁTT: venjulega leiðin les `data` ferskt og
   * sameinar áður en hún skrifar, svo hún yfirskrifi ekki það sem önnur vél
   * vistaði á sama tíma. Við lokun er enginn tími fyrir lestur-og-svo-skrift —
   * beiðnin myndi deyja á miðri leið. Þá er valið: TAPA breytingu Agnars með
   * vissu, eða yfirskrifa breytingu annarrar vélar á SÖMU skýrslu í sömu
   * sekúndu. Hið fyrra er visst, hið síðara er sjaldgæft, svo lokunin skrifar
   * úr minni. Biðfærslan er EKKI hreinsuð (lexía 361, 17.09): lifi síðan af
   * (pagehide kemur líka við flipa-skipti og bfcache) reynir næsta blur aftur.
   */
  function bkcKeepalive(rep) {
    try {
      const url = String(window.SUPABASE_URL || '').replace(/\/+$/, '');
      const key = window.SUPABASE_KEY;
      if (!url || !key || !rep || !rep.id || !rep.data) return false;
      fetch(url + '/rest/v1/brunakerfi_skyrslur?id=eq.' + encodeURIComponent(rep.id), {
        method: 'PATCH', keepalive: true,
        headers: {
          apikey: key, Authorization: 'Bearer ' + key,
          'Content-Type': 'application/json', Prefer: 'return=minimal'
        },
        body: JSON.stringify({ data: rep.data, updated_at: new Date().toISOString() })
      }).catch(() => {});
      return true;
    } catch (_) { return false; }
  }
  function skolaBkcVidLokun() {
    flushNote();
    if (_vistT) {
      clearTimeout(_vistT); _vistT = null;
      Object.keys(_vistBid).forEach(k => bkcKeepalive(_vistBid[k]));   // _vistBid stendur — næsti blur reynir aftur
    }
    if (_bladT) {
      clearTimeout(_bladT); _bladT = null;
      if (_bladBid) bkcKeepalive(_bladBid);
    }
  }

  function verdOf(r) {
    const linur = (r.data && r.data.verd && r.data.verd.linur) || [];
    const sum = linur.reduce((a, l) => a + vLina(l), 0);
    // 30.09.2026: afslattur = kr sem dregst af HEILDINNI m. vsk (sama regla og 273 model() og 291 buildDraftBody) — vantaði hér
    const gross = sum * (1 + VAT_PCT / 100);
    let af = num(r.data && r.data.verd && r.data.verd.afslattur) || 0; if (af < 0) af = 0; if (af > gross) af = gross;
    return { lines: linur.length, sum, total: gross - af, afsl: af };
  }

  // 03.12.2026 (547): það sem óreyndur starfsmaður gæti gleymt áður en skoðunarskýrsla brunakerfis eða reikningsdrög verða til.
  // Reitirnir fá ramma, glugginn býður „Laga fyrst" eða að halda áfram samt — aldrei læsing. fyrirReikning = „Klára skoðun".
  function athugaBk(rep, fyrirReikning) {
    const L = [], d = (rep && rep.data) || {}, meta = d.meta || {};
    const W = () => document.getElementById('_bkc-wrap');
    const q = (sel) => () => { const w = W(); return w && w.querySelector(sel); };
    const n = new Date(), nu = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
    const dg = String(meta.dags || '').slice(0, 10);
    if (!String(meta.madur || '').trim()) L.push({ t: 'Skoðunaraðila vantar', nanar: 'Nafnið prentast á skýrsluna.', el: q('#_bkc-meta-madur') });
    // 273 setur „Elías" þegar tækið man ekkert nafn; Agnar 10.11.2026: „Elías er hættur" → ábending, ekki læsing
    else if (String(meta.madur).trim() === 'Elías') L.push({ t: 'Skoðunaraðili er „Elías" — sjálfgefna nafnið', nanar: 'Skrifaðu þann sem skoðaði; nafnið prentast á skýrsluna.', el: q('#_bkc-meta-madur') });
    if (!(dg.length === 10 && dg.slice(0, 2) === '20' && !isNaN(Date.parse(dg)))) L.push({ t: 'Dagsetningu skoðunar vantar', el: q('#_bkc-meta-dags') });
    else {
      if (dg > nu) L.push({ t: 'Dagsetning skoðunar ' + fmtDags(dg) + ' er fram í tímann', el: q('#_bkc-meta-dags') });
      const f = +meta.framkv;
      if (f >= 1 && f <= 12 && f !== +dg.slice(5, 7)) L.push({ t: 'Framkvæmdarmánuður stemmir ekki við dagsetningu skoðunar (' + fmtDags(dg) + ')', el: q('#_bkc-meta-framkv') });
    }
    const bun = Array.isArray(d.bunadur) ? d.bunadur.filter((x) => x && !x.hidden) : [];
    const talid = bun.reduce((t, x) => t + (+x.iLagi || 0) + (+x.ekki || 0), 0);
    const ekki = bun.reduce((t, x) => t + (+x.ekki || 0), 0);
    if (!talid) L.push({ t: 'Enginn búnaður er talinn á blaðinu', nanar: 'Skýrslan verður þá án búnaðartalna.', el: q('#_bkc-blad') });
    if (ekki > 0 && !String(d.abend || '').trim() && (!String(d.samantekt || '').trim() || d.samantekt === d.samSjalf)) L.push({ t: ekki + ' stk. eru skráð „ekki í lagi" en engin athugasemd er á skýrslunni', el: q('#_bkc-txt-abend') });
    if (window.BrunakerfiSjalf) BrunakerfiSjalf.undirVidmidi(d).forEach(t => L.push({ t, nanar: 'Skráð í lagi eða ekki, þá er gott að skrifa athugasemd um þetta.', el: q('#_bkc-txt-abend') }));
    if (fyrirReikning) {
      const v = verdOf(rep);
      if (!v.lines || !(v.total > 0)) L.push({ t: 'Ekkert verð er á skoðuninni — reikningsdrögin verða 0 kr', nanar: 'Settu verð á línurnar eða notaðu „Endurreikna verð".', el: q('#_bkc-endurreikna') });
    }
    return L;
  }

  // ── skjal → póst-viðhengi ({driveId} eða undirrituð {url}) fyrir 📧 Senda ─────
  async function docAttachment(d, filename) {
    if (!d) return null;
    const drv = d.drive_file_id && String(d.drive_file_id).indexOf('sb:') !== 0 ? d.drive_file_id : '';
    if (drv) return { filename: filename, driveId: drv };   // gmail-send sækir Drive-skrána server-megin
    if (d.storage_path) {
      // storage_path er bucket-prefixed ('samningar/…'); getPublicUrl (patch 111)
      // væntir bucket-relative slóðar og skilar undirritaðri slóð sem gmail-send nær í.
      const sp = String(d.storage_path).replace(/^samningar\//, '');
      try {
        if (window.CompanyAttachments && CompanyAttachments.getPublicUrl) {
          const u = await CompanyAttachments.getPublicUrl(sp);
          if (u) return { filename: filename, url: u };
        }
      } catch (_) {}
      const su = storageUrl(d.storage_path);
      if (su) return { filename: filename, url: su };
    }
    return null;
  }

  // 📧 Senda brunakerfisúttekt: hakað val um 🔥 skýrslu + 🧾 reikning → venjulegi
  // póst-glugginn (patch 254). Reikningurinn (solur) kemur úr patch 291.
  async function sendReport(r) {
    if (!(window.ReceiptSender && ReceiptSender.compose)) { alert('Póst-ritillinn hlóðst ekki — endurhladdu síðuna.'); return; }
    const co = C.co, yr = r.year || '';
    const doc = r.doc_id ? C.docs.find(d => d.id === r.doc_id) : null;
    const choices = [];
    const bruAtt = await docAttachment(doc, [co.nafn, yr, 'brunakerfisskýrsla'].filter(Boolean).join(' - ') + '.pdf');
    if (bruAtt) choices.push({ label: '🔥 Brunakerfisskýrsla ' + yr, checked: true, build: () => bruAtt });
    else choices.push({ label: '🔥 Brunakerfisskýrsla ' + yr + ' — ljúktu skýrslunni fyrst', checked: false, disabled: true });
    let inv = null;
    try {
      if (window.BrunakerfiReikningur && BrunakerfiReikningur.findInvoice) {
        const saleId = (r.data && r.data.verd && r.data.verd.sale_id) || null;
        inv = await BrunakerfiReikningur.findInvoice(co.id, yr, saleId);
      }
    } catch (_) {}
    if (inv && inv.id && window.ReceiptSender.invoiceAttachment) {
      choices.push({ label: '🧾 Reikningur ' + (inv.num || '') + (inv.status !== 'final' ? ' (drög)' : ''), checked: true,
        build: () => ReceiptSender.invoiceAttachment(inv.id) });
    }
    ReceiptSender.compose({ kodi: 'SV-08',
      title: 'Senda brunakerfisúttekt' + (yr ? ' ' + yr : ''),
      to: co.netfang || '',
      subject: 'Brunakerfisskýrsla' + (yr ? ' ' + yr : '') + ' — Slökkvitæki ehf',
      bodyText: ReceiptSender.standardText('brunakerfi', { nafn: co.nafn || '', ar: yr, stadur: co.nafn || '' }),
      attachmentChoices: choices,
    });
  }

  // ⤢ SKJALAGLUGGI — sama mót og Ársskoðun notar (199 openInvoiceOverlay), að
  // ósk Agnars 30.09.2026 („replicate the function in arsskodun report/invoice").
  // Áður var window.open notað hér. Á síma opnast skjalið þá í SÖMU flipa-sögu og
  // „til baka" fer ÚT úr appinu — nákvæmlega það sem 199 var látið hætta við
  // 21.07.2026. Glugginn hefur eigin ✕ Loka + 🖨 Prenta og snertir enga vafra-sögu.
  // Fest á <body>, utan #_bkc-overlay, svo hann liggi ofan á spjaldinu.
  //   src    → skjal sem vafrinn teiknar sjálfur (PDF um /api/skjal eða Storage)
  //   render → fall sem fær iframe.contentWindow (SalaInvoice skrifar í .document)
  function openDocViewer(opts) {
    const o = opts || {};
    const fyrri = document.getElementById('_bkc-docview'); if (fyrri) { try { fyrri.remove(); } catch (_) {} }
    const ov = document.createElement('div');
    ov.id = '_bkc-docview';
    // 04.10.2026 (Agnar: „Thetta gerdist i opp. Brunakerfi appinu“) — z-index var 100050.
    // I APP-HAM eru #_app-hdr og #_app-nav a 2147481001, svo app-hausinn la OFAN A ✕ Loka:
    // reikningurinn sast en ekki var haegt ad loka honum, og eina utleidin var ad drepa appid.
    // Maelt med elementsFromPoint a lokunartakkanum: #_app-hdr kom efst, docview thar undir.
    // Modal skjalagluggi a ad vera yfir kromi — 2147482000 er yfir hausnum og navinu en undir
    // app-raesaranum og CG-upptokunni (2147483600). Sama tala sett i 199 (Arsskodun).
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147482000;background:rgba(15,23,42,.6);display:flex;flex-direction:column';
    const bar = document.createElement('div');
    bar.style.cssText = 'flex:0 0 auto;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 14px;background:#0f172a;color:#fff';
    bar.innerHTML = '<b style="font-size:15px">' + esc(o.title || 'Skjal') + '</b>';
    const btns = document.createElement('div'); btns.style.cssText = 'display:flex;gap:8px';
    const pr = document.createElement('button'); pr.type = 'button'; pr.textContent = '🖨 Prenta';
    pr.style.cssText = 'padding:9px 16px;background:#166534;color:#fff;border:none;border-radius:9px;font-size:15px;cursor:pointer';
    const cl = document.createElement('button'); cl.type = 'button'; cl.textContent = '✕ Loka';
    cl.style.cssText = 'padding:9px 16px;background:#334155;color:#fff;border:none;border-radius:9px;font-size:15px;cursor:pointer';
    btns.appendChild(pr); btns.appendChild(cl); bar.appendChild(btns);
    const frame = document.createElement('iframe');
    frame.style.cssText = 'flex:1 1 auto;width:100%;border:0;background:#fff';
    ov.appendChild(bar); ov.appendChild(frame);
    document.body.appendChild(ov);
    function loka() { try { ov.remove(); } catch (_) {} document.removeEventListener('keydown', aLykli); }
    function aLykli(ev) { if (ev.key === 'Escape') loka(); }
    cl.onclick = loka;
    ov.addEventListener('click', ev => { if (ev.target === ov) loka(); });
    document.addEventListener('keydown', aLykli);
    if (o.src) frame.src = o.src;
    else if (o.render) {
      try { o.render(frame.contentWindow); }
      catch (e) { loka(); alert('Villa við að teikna skjalið: ' + ((e && e.message) || e)); return; }
    }
    // Prentun á src-skjali fer gegnum iframe-gluggann; sé hann annars origin
    // (Storage) kastar .print() og við föllum á vafrans eigin prentun.
    pr.onclick = () => { try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (_) { try { window.print(); } catch (__) {} } };
  }

  // 🧾 Opnar reikning (solur) skýrslunnar sem prent/PDF-forskoðun (SalaInvoice,
  // patch 10) — núna í skjalaglugganum hér að ofan, ekki nýjum vafraglugga.
  async function openInvoicePdf(inv) {
    if (!inv || !inv.id) return;
    try {
      const sb = SB(); if (!sb) return;
      const r = await sb.from('solur').select('*').eq('id', inv.id).single();
      if (r.error || !r.data) { alert('Reikningurinn fannst ekki.'); return; }
      if (!(window.SalaInvoice && SalaInvoice.renderFromSale)) { alert('Reikningsmótið er ekki tiltækt.'); return; }
      openDocViewer({
        title: 'Reikningur ' + (r.data.num || ''),
        render: iwin => SalaInvoice.renderFromSale(iwin, r.data, {
          kennitala: (C.co && C.co.kennitala) || r.data.customer_kt || '',
          heimilisfang: (C.co && C.co.heimilisfang) || ''
        })
      });
    } catch (e) { alert('Villa: ' + (e.message || e)); }
  }

  // ── yfirbygging ─────────────────────────────────────────────────────────────
  function ensureOverlay() {
    let ov = document.getElementById('_bkc-overlay'); if (ov) return ov;
    ov = document.createElement('div'); ov.id = '_bkc-overlay';
    ov.innerHTML = '<style>' +
      '#_bkc-overlay{position:fixed;inset:0;z-index:9300;background:#e8eaee;overflow-y:auto;display:none;font-family:-apple-system,"Segoe UI",Helvetica,Arial,sans-serif;-webkit-overflow-scrolling:touch;color:#16181c}' +
      '#_bkc-overlay *{box-sizing:border-box}' +
      '#_bkc-overlay ._bkc-top{position:sticky;top:0;z-index:20;background:linear-gradient(180deg,#101216,#191c22);border-bottom:1px solid #2a2e36;color:#fff;display:flex;align-items:center;gap:12px;padding:10px 18px;flex-wrap:wrap}' +
      '#_bkc-overlay ._bkc-logo{background:#fff;border-radius:8px;padding:3px 10px;display:flex;align-items:center}' +
      '#_bkc-overlay ._bkc-logo img{height:26px;display:block}' +
      '#_bkc-overlay ._bkc-hb{padding:7px 12px;border-radius:8px;border:1px solid #33383f;background:#17191d;color:#c9cfda;font:inherit;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;min-height:36px}' +
      '#_bkc-overlay ._bkc-hb:hover{background:#22262c}' +
      '#_bkc-overlay ._bkc-wrap{max-width:1240px;margin:0 auto;padding:16px 16px 70px}' +
      '#_bkc-overlay ._bkc-cust{background:linear-gradient(135deg,#152740,#1e3a5f);border-radius:14px;padding:16px 18px;margin-bottom:14px;box-shadow:0 2px 8px rgba(10,20,40,.25);display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}' +
      '#_bkc-overlay ._bkc-custL{flex:1.4;min-width:260px}' +
      '#_bkc-overlay ._bkc-custR{flex:1;min-width:240px}' +
      '#_bkc-overlay ._bkc-nafn{font-size:19px;font-weight:800;color:#fff}' +
      '#_bkc-overlay ._bkc-sub{font-size:12.5px;color:#9fb4d0;margin-top:3px}' +
      '#_bkc-overlay ._bkc-chip{display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:9px;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.25);color:#fff;font-size:12.5px;font-weight:700;text-decoration:none;cursor:pointer;min-height:36px}' +
      '#_bkc-overlay ._bkc-chip:hover{background:rgba(255,255,255,.16)}' +
      '#_bkc-overlay ._bkc-note{width:100%;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.25);border-radius:10px;color:#fff;padding:9px 11px;font:inherit;font-size:13.5px;min-height:74px;resize:vertical;line-height:1.45}' +
      '#_bkc-overlay ._bkc-note::placeholder{color:#7d8aa3}' +
      '#_bkc-overlay ._bkc-lbl{font-size:10.5px;font-weight:800;letter-spacing:.05em;color:#9fb4d0;text-transform:uppercase;margin-bottom:5px}' +
      '#_bkc-overlay ._bkc-grid{display:grid;grid-template-columns:1.25fr 1fr;gap:14px;align-items:start}' +
      '#_bkc-overlay ._bkc-card{background:#fff;border:1px solid #d7dade;border-radius:12px;box-shadow:0 1px 2px rgba(16,20,28,.06);overflow:hidden;margin-bottom:14px}' +
      '#_bkc-overlay ._bkc-ch{background:#141619;color:#fff;font-size:12.5px;font-weight:800;letter-spacing:.04em;padding:9px 14px;display:flex;align-items:center;justify-content:space-between;text-transform:uppercase}' +
      '#_bkc-overlay ._bkc-ch small{color:#8b93a1;font-weight:700;text-transform:none;letter-spacing:0}' +
      '#_bkc-overlay ._bkc-body{padding:12px 14px}' +
      '#_bkc-overlay ._bkc-row{display:flex;align-items:center;gap:10px;padding:9px 4px;border-bottom:1px solid #eef0f3;flex-wrap:wrap}' +
      '#_bkc-overlay ._bkc-st{padding:2px 9px;border-radius:99px;font-size:10.5px;font-weight:800;white-space:nowrap}' +
      '#_bkc-overlay ._bkc-act{padding:7px 13px;border-radius:8px;border:0;background:#2a78d6;color:#fff;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;min-height:34px;text-decoration:none;display:inline-flex;align-items:center}' +
      '#_bkc-overlay ._bkc-act._ghost{background:#fff;border:1px solid #d0d4da;color:#334155}' +
      '#_bkc-overlay ._bkc-act._del{background:#fff;border:1px solid #efb9ab;color:#c93c1d;padding:7px 10px}' +
      // 2026-09-10 (Agnar: „taktu þessa ruslatunnu burt óþarfi að láta hana fá
      // svona mikið pláss" / „lítið x er nóg"). 🗑 var jafn stór og Opna og Senda
      // og bar rauðan ramma — eyðingin hrópaði hærra en aðgerðirnar sem eru
      // notaðar daglega. Nú dauft × sem verður rautt við hover. Sami hnappur,
      // sama aðgerð, sama staðfesting — bara ekki lengur aðalatriðið á línunni.
      '#_bkc-overlay ._bkc-act._x{background:transparent;border:0;color:#b9c0c9;padding:0 5px;min-height:0;font-size:16px;line-height:1;font-weight:600}' +
      '#_bkc-overlay ._bkc-act._x:hover{color:#c93c1d;background:#fdeeee;border-radius:6px}' +
      '#_bkc-overlay ._bkc-new{width:100%;padding:12px;border-radius:10px;border:0;background:#1f8a4c;color:#fff;font:inherit;font-size:14px;font-weight:800;cursor:pointer;margin-top:12px}' +
      '#_bkc-overlay ._bkc-new:hover{background:#187a41}' +
      // 21.09.2026: hetjuspjald (skoðun ársins) · samanbrjótanleg hliðarspjöld · prófílhaus falinn þegar flipinn býr Í fyrirtækjaspjaldinu
      '#_bkc-overlay ._bkc-new._litid{background:transparent;color:#64748b;border:1px dashed #cbd5e1;font-size:12.5px;font-weight:700;padding:8px;margin-top:10px}#_bkc-overlay ._bkc-new._litid:hover{background:#f8fafc}' +
      '#_bkc-overlay ._bkc-hero{border-color:#0f172a}#_bkc-overlay ._bkc-herohd{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:#0f172a;color:#fff;padding:12px 14px}' +
      '#_bkc-overlay ._bkc-herot{font-size:15.5px;font-weight:800;flex:1;min-width:0}' +
      '#_bkc-overlay ._bkc-hero ._bkc-yr{border-top:0;padding-top:2px}#_bkc-overlay ._bkc-hero ._bkc-yrlbl,#_bkc-overlay ._bkc-hero ._bkc-yrhd ._bkc-pill,#_bkc-overlay ._bkc-hero ._bkc-ork{display:none}' +
      '#_bkc-overlay ._bkc-hero ._bkc-yrhd{cursor:default;margin-bottom:0;min-height:0}#_bkc-overlay ._bkc-hero ._bkc-yrrow{padding:7px 0;font-size:13.5px}' +
      '#_bkc-overlay #_bkc-heroinv #_bkr-status{border:0;box-shadow:none;border-top:1px dashed #d7dade;border-radius:0;padding:10px 0 0;margin:8px 0 0;background:transparent}' +
      '#_bkc-overlay ._bkc-fold ._bkc-ch{cursor:pointer;user-select:none}#_bkc-overlay ._bkc-fold._saman ._bkc-body{display:none}#_bkc-overlay ._bkc-fold._saman ._bkc-ork{display:inline-block;transform:rotate(-90deg)}' +
      '#_sks-bru #_bkc-overlay ._bkc-custL{display:none}#_sks-bru #_bkc-overlay ._bkc-cust{display:block;padding:10px 12px}#_sks-bru #_bkc-overlay ._bkc-note{min-height:44px}' +
      '#_bkc-overlay table._bkc-tbl{width:100%;border-collapse:collapse}' +
      '#_bkc-overlay ._bkc-tbl th{font-size:10px;font-weight:800;color:#7a8290;text-transform:uppercase;letter-spacing:.04em;text-align:left;padding:5px 8px;border-bottom:1px solid #eef0f3}' +
      '#_bkc-overlay ._bkc-tbl td{padding:6px 8px;border-bottom:1px solid #eef0f3;font-size:12.5px}' +
      '#_bkc-overlay ._bkc-vr{display:grid;grid-template-columns:1fr 54px 88px 52px 92px 26px;gap:7px;align-items:center;padding:7px 0;border-bottom:1px solid #eef0f3}' +
      '#_bkc-overlay ._bkc-vh{display:grid;grid-template-columns:1fr 54px 88px 52px 92px 26px;gap:7px;font-size:9.5px;font-weight:800;color:#7a8290;text-transform:uppercase;letter-spacing:.04em;padding-bottom:6px;border-bottom:1px solid #eef0f3}' +
      '#_bkc-overlay ._bkc-vin{border:1px solid #d0d4da;border-radius:7px;padding:6px 8px;font:inherit;font-size:12px;width:100%;min-width:0;background:#fff;color:#16181c}' +
      '#_bkc-overlay ._bkc-vin:focus{outline:0;border-color:#141619;box-shadow:0 0 0 2px rgba(20,22,25,.08)}' +
      '#_bkc-overlay ._bkc-vx{width:22px;height:22px;border-radius:6px;border:1px solid #efb9ab;background:#fff;color:#c93c1d;font-weight:800;cursor:pointer;padding:0;font-size:11px}' +
      '#_bkc-overlay ._bkc-vsum{text-align:right;font-weight:800;font-size:12.5px}' +
      '#_bkc-overlay ._bkc-reikn{margin-top:12px;margin-left:auto;max-width:320px;font-size:13px}' +
      '#_bkc-overlay ._bkc-reikn>div{display:flex;justify-content:space-between;padding:3px 0}' +
      '#_bkc-overlay ._bkc-reikn ._big{font-size:15.5px;font-weight:800;border-top:2px solid #141619;padding-top:6px;margin-top:3px}' +
      '#_bkc-overlay ._bkc-vlina>td{padding:2px 8px 2px 18px;border-bottom:0;font-size:11.5px;color:#6b7280}' +
      '#_bkc-overlay ._bkc-vlina:first-of-type>td{padding-top:5px}' +
      '#_bkc-overlay ._bkc-vlina._vantar>td{color:#8a6100;font-weight:700;padding-bottom:6px}' +
      '#_bkc-overlay ._bkc-vedit{background:none!important;border:0!important;padding:0 0 0 4px!important;margin:0!important;font-size:11.5px!important;line-height:1!important;cursor:pointer;opacity:.5;box-shadow:none!important;min-height:0!important;color:inherit!important}' +
      '#_bkc-overlay ._bkc-vedit:hover{opacity:1}' +
      '#_bkc-overlay ._bkc-empty{font-size:12.5px;color:#8b93a1;font-style:italic;padding:8px 0}' +
      '#_bkc-overlay ._bkc-legend{font-size:11px;color:#8b93a1;display:flex;align-items:center;gap:6px;margin:0 0 4px}' +
      '#_bkc-overlay ._bkc-yr{border-top:1px solid #eef0f3;padding:9px 0 7px}#_bkc-overlay ._bkc-yr:first-of-type{border-top:0}' +
      '#_bkc-overlay ._bkc-yrhd{display:flex;align-items:center;gap:8px;margin-bottom:5px}#_bkc-overlay ._bkc-yrhd small{color:#8b93a1;font-size:11px}' +
      '#_bkc-overlay ._bkc-yrlbl{font-weight:800;font-size:15px;color:#1f2937}#_bkc-overlay ._bkc-yrlbl._ok{color:#166b3a}#_bkc-overlay ._bkc-yrlbl._warn{color:#8a6100}#_bkc-overlay ._bkc-yrlbl._miss{color:#b45309}' +
      '#_bkc-overlay ._bkc-pill._ok{background:#dcf1e4;color:#166b3a}#_bkc-overlay ._bkc-pill._warn{background:#fdf3d7;color:#8a6100}#_bkc-overlay ._bkc-pill._doc{background:#e8ecf3;color:#3b4653}#_bkc-overlay ._bkc-pill._miss{background:#fff7ed;color:#b45309;border:1px dashed #f59e0b}' +
      '#_bkc-overlay ._bkc-yrrow{display:grid;grid-template-columns:10px 22px minmax(0,1fr);align-items:center;column-gap:8px;padding:5px 0}' +
      // 21.09.2026: árshaus er takki (fella/opna) · ⋯ sýnir sjaldgæfu aðgerðirnar · merkið er tákn í stað orðs
      '#_bkc-overlay ._bkc-yrhd{cursor:pointer;user-select:none}#_bkc-overlay ._bkc-yrsp{flex:1}' +
      '#_bkc-overlay ._bkc-ork{color:#9aa2ae;font-size:12px;transition:transform .15s}#_bkc-overlay ._bkc-yr._lokad ._bkc-ork{transform:rotate(-90deg)}' +
      '#_bkc-overlay ._bkc-yr._lokad ._bkc-yrrow,#_bkc-overlay ._bkc-yr._lokad ._bkc-meira{display:none}#_bkc-overlay ._bkc-yr._lokad ._bkc-yrhd{margin-bottom:0}' +
      '#_bkc-overlay ._bkc-meira{border:1px solid #e2e6ea;background:#fff;color:#64748b;border-radius:8px;min-width:34px;min-height:30px;font-size:16px;line-height:1;cursor:pointer}' +
      '#_bkc-overlay ._bkc-yr._meira ._bkc-meira{background:#0f172a;color:#fff;border-color:#0f172a}' +
      '#_bkc-overlay ._bkc-sj{display:none}#_bkc-overlay ._bkc-yr._meira ._bkc-sj{display:inline-flex;align-items:center;gap:6px}' +
      '#_bkc-overlay ._bkc-yr._meira ._bkc-act._x{color:#c93c1d;font-size:12px;font-weight:700;border:1px solid #efb9ab;border-radius:8px;padding:6px 9px;min-height:30px}' +
      '#_bkc-overlay ._bkc-dot{width:9px;height:9px;border-radius:50%;display:inline-block}#_bkc-overlay ._bkc-dot.ok{background:#22c55e}#_bkc-overlay ._bkc-dot.miss{width:7px;height:7px;background:transparent;border:2px dashed #f59e0b}' +
      '#_bkc-overlay ._bkc-tag{font-size:15px;line-height:1;text-align:center}' +
      '#_bkc-overlay ._bkc-yrbody{display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-size:12.5px;min-width:0}' +
      '#_bkc-overlay ._bkc-yrtxt{color:#334155}#_bkc-overlay ._bkc-yrmiss{color:#b45309;font-style:italic;font-size:12px}' +
      '#_bkc-overlay ._bkc-invst{font-weight:800;font-size:10.5px;text-transform:uppercase;padding:1px 7px;border-radius:99px;background:#e8ecf3;color:#3b4653}#_bkc-overlay ._bkc-invst._greiddur{background:#dcf1e4;color:#166b3a}#_bkc-overlay ._bkc-invst._sendur{background:#dbeafe;color:#1e40af}#_bkc-overlay ._bkc-invst._stofnaður{background:#fdf3d7;color:#8a6100}' +

      '@media (max-width:960px){#_bkc-overlay ._bkc-grid{grid-template-columns:1fr}}' +
      '</style>' +
      '<div class="_bkc-top">' +
        '<button type="button" class="_bkc-hb" data-a="back">← Brunakerfi yfirlit</button>' +
        '<div class="_bkc-logo"><img src="' + LOGO_PATH + '" alt="" onerror="this.parentNode.style.display=\'none\'"></div>' +
        '<div style="font-size:14.5px;font-weight:700" id="_bkc-topname"></div>' +
      '</div>' +
      '<div class="_bkc-wrap" id="_bkc-wrap"></div>';
    document.body.appendChild(ov);
    ov.querySelector('[data-a="back"]').addEventListener('click', close);
    // þegar skýrslu-forminu (273) er lokað ofan á síðunni → endurhlaða gögn
    const watchForm = () => {
      const f = document.getElementById('_bks-overlay');
      if (!f) { setTimeout(watchForm, 1200); return; }
      new MutationObserver(() => {
        // 23.09.2026: yfirlagið er hýst inni í prófílnum (386) og hverfur með honum við hash-skipti — formið lokast þá
        // (273) og þessi vakt las .style af null (TypeError í mo-throttle252). Vantar stakið → ekkert að endurhlaða.
        const bk = document.getElementById('_bkc-overlay');
        if (f.style.display === 'none' && C && bk && bk.style.display === 'block') reload();
      }).observe(f, { attributes: true, attributeFilter: ['style'] });
    };
    watchForm();
    return ov;
  }

  function close() {
    flushNote();
    const ov = document.getElementById('_bkc-overlay'); if (ov) ov.style.display = 'none';
    document.body.style.overflow = '';
    try { if (window.BrunakerfiYfirlit && BrunakerfiYfirlit.reload) BrunakerfiYfirlit.reload(); } catch (_) {}
  }

  // ── gögn ────────────────────────────────────────────────────────────────────
  async function load(coId) {
    const sb = SB(); if (!sb) return null;
    const coR = await sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,simi,farsimi,netfang,customer_base_id,"tengiliður"').eq('id', coId).single();
    const co = (coR && coR.data) || { id: coId, nafn: '?' };
    // samningar: bæði á STAÐINN og á keðjuna (customer_base — t.d. Center Hótel
    // á einn samning fyrir öll hótelin)
    const samOr = 'fyrirtaeki_id.eq.' + coId + (co.customer_base_id ? ',customer_base_id.eq.' + co.customer_base_id : '');
    const [repR, docR, samR] = await Promise.all([
      sb.from('brunakerfi_skyrslur').select('id,year,uttekt_nr,status,doc_id,data,updated_at').eq('fyrirtaeki_id', coId).order('updated_at', { ascending: false }),
      sb.from('customer_documents').select('id,year,doc_type,invoice_number,vidskiptategund,drive_file_id,storage_path,doc_date,source,notes,is_duplicate,amount,stolpi_stada').in('doc_type', ['brunakerfi', 'reikningur']).eq('fyrirtaeki_id', coId).order('year', { ascending: false }),
      sb.from('customer_documents').select('id,fyrirtaeki_id,drive_file_id,storage_path,doc_date,customer_name,notes,is_duplicate').eq('doc_type', 'samningur').or(samOr).order('id', { ascending: false })
    ]);
    let note = '';
    // Þögnin hér er rétt (17.09.2026): LESTUR á ársnótu úr hlöðnum stillingum;
    // bregðist hann er nótan tóm og ekkert er skrifað yfir hana héðan.
    try { let m = (window.AppSettings && AppSettings.path && AppSettings.path('brunakerfi_co_notes')) || {}; if (!m || typeof m !== 'object' || Array.isArray(m)) m = {}; note = (m[String(coId)] && m[String(coId)].text) || ''; } catch (_) {}
    // 2026-08-05 (sama "chaos in center" fund og patch 199): tvítök flöguð af
    // eldri hreinsunar-sópun (`is_duplicate`) voru samt teiknuð hér — fellum
    // þau burt, halda þeim gögnum sem aldrei fóru gegnum sópunina (NULL).
    const dropDupes = arr => (arr || []).filter(d => !d.is_duplicate);
    // 2026-09-10 (Agnar: „kanski bara bæta við vali á skýrslu eða reikning").
    // Fyrirspurnin sótti AÐEINS `brunakerfi`, svo reikningur sem var hlaðinn
    // upp handvirkt hvarf sjónum — hann fór í töfluna en ekkert spjald sýndi
    // hann. Nú koma báðar gerðir og eru flokkaðar hér.
    const allirDocs = dropDupes((docR && docR.data) || []);
    const docs = allirDocs.filter(d => (d.doc_type || 'brunakerfi') === 'brunakerfi');
    // 21.09.2026 (Agnar sendi skjámynd af G14 ehf): hér komu ALLIR reikningar félagsins, líka slökkvitækja-úttektin, og
    // „nýjasta skjalið" (dags, svo id) varð sjálfgefið aðal. G14 átti R-107992 (brunakerfi, 80.487 kr) og R-107993 (úttekt,
    // 50.362 kr) sama dag → kaflinn sýndi R-107993 sem BRUNAKERFISREIKNING 2026, og R-106013 fyrir 2024. Nú: reikningur
    // sem er merktur ANNARRI þjónustu (uttekt · bud · slokkvikerfi …) á ekki heima hér. Ómerktir (eldri gögn) fá að fljóta
    // með eins og áður, því annars hyrfu handupphlaðnir reikningar sem aldrei fengu tegund.
    const invDocs = allirDocs.filter(d => d.doc_type === 'reikningur' && (!d.vidskiptategund || d.vidskiptategund === 'brunakerfi'));
    const samningar = dropDupes((samR && samR.data) || []);
    const reports = (repR && repR.data) || [];
    // Reikningur (solur) hverrar skýrslu (patch 291) — svo hann sjáist Í SÖMU LÍNU
    // og skýrslan (📄 Skýrsla · 🧾 Reikningur · 📧 Senda). Best-effort, stöðvar aldrei teikningu.
    if (window.BrunakerfiReikningur && BrunakerfiReikningur.findInvoice) {
      await Promise.all(reports.map(async r => {
        try {
          const saleId = (r.data && r.data.verd && r.data.verd.sale_id) || null;
          r._inv = await BrunakerfiReikningur.findInvoice(coId, r.year, saleId);
          // 02.12.2026: drög sem ENGINN hefur snert síðan þau urðu til (updated_at = created_at) en bera aðra upphæð
          // en línurnar eru rétt af við opnun — þannig losna eldri drög sem sátu föst. Drög sem hefur verið breytt
          // annars staðar eru látin í friði hér; þau fylgja línunum næst þegar línu er breytt.
          if (r._inv && r._inv.status === 'drog' && !r._inv.krafa_sent_at && !r._inv.paid_at) await samstillaDrog(r, { adeinsOhreyft: true });
        } catch (_) { r._inv = null; }
      }));
    }
    return { co, reports, docs, invDocs, samningar, note };
  }

  // Persist the pending note to the company it was TYPED on. Called from the
  // debounce, from close(), and on pagehide so a note typed <1.2s before leaving
  // is never lost — and never lands on the wrong profile.
  function flushNote() {
    clearTimeout(_noteT); _noteT = null;
    const p = _notePending; _notePending = null;
    if (!p || !p.coId) return;
    try {
      if (window.AppSettings && AppSettings.save) {
        AppSettings.save({ brunakerfi_co_notes: { [p.coId]: { text: p.text, t: new Date().toISOString() } } });
      }
    } catch (e) { console.warn('[bkc] note save', e); }
  }
  function saveNote(text) {
    // Capture the company id NOW, at edit time. Reading C.co.id when the timer
    // fired wrote the note to whatever company was open THEN — switching company
    // within 1.2s corrupted the note onto the wrong profile (fix 2026-08-22, S3).
    const coId = (C && C.co) ? String(C.co.id) : null;
    if (!coId) return;
    _notePending = { coId, text };
    clearTimeout(_noteT);
    _noteT = setTimeout(flushNote, 1200);
  }


  // ── Brunastál C: stílblað miðjunnar (30.09.2026) — sömu áferðir og 402/404 ────────────────────────────────
  function injectB274() {
    if (document.getElementById('_bkc-b274')) return;
    const MONO = '"JetBrains Mono",ui-monospace,monospace', SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif', DISPLAY = '"Playfair Display",Georgia,serif';
    const METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
    const SILVER = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
    const PLATE = 'linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%)';
    const RIVET = 'radial-gradient(circle at 35% 30%,#f4f6f8 0%,#aab1bb 40%,#3b3f46 100%)';
    const LINE = 'background:#fff;border-radius:6px;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),inset 0 0 0 1px rgba(20,24,34,.12),0 2px 4px rgba(10,14,22,.14)';
    const P = '#_bkc-overlay .b274 ';
    const r = (sel, css) => sel.split(',').map(x => P + x.trim()).join(',') + '{' + css + '}';
    const st = document.createElement('style'); st.id = '_bkc-b274';
    st.textContent = [
      '#_bkc-overlay ._bkc-grid.b274{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start;font-family:' + SANS + '}',
      r('.b274-k', 'background:#fff;border:1px solid #000;border-radius:14px;overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,.7),0 2px 6px rgba(0,0,0,.3);display:flex;flex-direction:column;margin:0'),
      r('.b274-hd', 'position:relative;background:' + METAL + ';color:#fff;border-bottom:1px solid #000;box-shadow:inset 0 1px 0 rgba(255,255,255,.1);padding:14px 18px 12px;display:flex;align-items:center;gap:14px;flex-wrap:wrap'),
      r('.b274-hd::before,.b274-hd::after', 'content:"";position:absolute;width:7px;height:7px;border-radius:50%;background:' + RIVET + ';box-shadow:0 1px 1px rgba(0,0,0,.7);top:8px'),
      r('.b274-hd::before', 'left:8px'), r('.b274-hd::after', 'right:8px'),
      // 02.10.2026: titillinn í heilli línu, samtalan og „Í vinnslu"-vísirinn hlið við hlið undir (eins og 412 á slökkvitækjum)
      r('.b274-hl', 'display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:6px 10px;min-width:0'),
      r('.b274-hl > .b274-t', 'flex:1 1 100%'),
      r('.b274-vinnsla', 'display:inline-flex!important;align-items:center!important;gap:7px!important;height:26px!important;padding:0 11px 0 9px!important;margin:0!important;border-radius:13px!important;border:1px solid rgba(255,255,255,.16)!important;background:rgba(0,0,0,.35)!important;box-shadow:inset 0 1px 2px rgba(0,0,0,.5)!important;color:#aeb6c4!important;font:700 10.5px/1 ' + MONO + '!important;letter-spacing:.1em!important;text-transform:uppercase!important;white-space:nowrap!important;cursor:pointer!important'),
      r('.b274-vinnsla:hover:not([disabled])', 'color:#fff!important;border-color:rgba(255,255,255,.3)!important'),
      r('.b274-vinnsla[disabled]', 'cursor:default!important'),
      r('.b274-vinnsla i', 'width:8px!important;height:8px!important;border-radius:50%!important;flex:none!important;background:#4a4f59!important;box-shadow:inset 0 1px 1px rgba(0,0,0,.5)!important'),
      r('.b274-vinnsla.on', 'color:#cfe0ff!important;border-color:rgba(127,180,255,.45)!important;box-shadow:inset 0 1px 2px rgba(0,0,0,.5),0 0 14px -2px rgba(80,140,255,.55)!important'),
      r('.b274-vinnsla.on i', 'background:radial-gradient(circle at 40% 35%,#ffffff 0%,#bcd9ff 35%,#5b9bff 100%)!important;box-shadow:0 0 0 3px rgba(127,180,255,.25),0 0 10px 2px rgba(127,180,255,.9)!important'),
      r('.b274-t', 'font-family:' + MONO + ';font-size:11.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#d9dee6;display:flex;align-items:center;gap:9px;white-space:nowrap'),
      r('.b274-led', 'width:8px;height:8px;border-radius:50%;display:inline-block;flex:none'),
      r('.b274-led.g', 'background:#3cc47c;box-shadow:0 0 0 3px rgba(60,196,124,.16),0 0 12px rgba(60,196,124,.8)'),
      r('.b274-led.y', 'background:#f6b545;box-shadow:0 0 0 3px rgba(246,181,69,.18),0 0 12px rgba(246,181,69,.85)'),
      r('.b274-led.r', 'background:#f0584c;box-shadow:0 0 0 3px rgba(240,88,76,.18),0 0 12px rgba(240,88,76,.85)'),
      r('.b274-tala', 'display:flex;align-items:baseline;gap:10px;white-space:nowrap'),
      r('.b274-tala .n', 'font-family:' + DISPLAY + ';font-size:38px;font-weight:800;line-height:1;letter-spacing:-.02em;color:#fff;text-shadow:0 1px 0 rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.35)'),
      r('.b274-tala .l', 'font-family:' + DISPLAY + ';font-size:16px;font-weight:700;color:#d9dee6'),
      r('.b274-tala .e', 'align-self:center;height:24px;padding:0 8px;border-radius:5px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.08);color:#e8e2d4;font:600 11.5px var(--mono,monospace);cursor:pointer'),
      r('.b274-hm', 'display:flex;flex-direction:column;gap:6px;margin-left:8px;min-width:0'),
      r('.b274-stika', 'display:flex;gap:3px;height:8px;width:280px;max-width:100%'),
      r('.b274-stika i', 'display:block;border-radius:4px;box-shadow:inset 0 1px 0 rgba(255,255,255,.4);min-width:4px'),
      r('.b274-legend', 'font-family:' + MONO + ';font-size:11px;font-weight:500;color:#d5dbe6;display:flex;gap:10px;flex-wrap:wrap;align-items:center'),
      r('.b274-legend b', 'font-weight:700;color:#fff'),
      r('.b274-legend i', 'width:6px;height:6px;border-radius:50%;display:inline-block;margin-right:5px'),
      r('.b274-plotur', 'align-items:flex-start;font-family:' + MONO),
      r('.b274-hr', 'margin-left:auto;display:flex;flex-direction:column;align-items:flex-end;justify-content:space-between;align-self:stretch;gap:6px'),   // platan efst í horninu, takkarnir neðst
      r('.b274-hd-h .b274-plotur', 'margin-left:auto;align-items:flex-end;text-align:right'),
      r('.b274-hd:not(.b274-hd-h) .b274-plata.dokk', 'position:absolute;top:10px;right:22px'),   // B23: Skoðað-platan í hægra hornið, óháð umbroti
      r('.b274-hd:not(.b274-hd-h) .b274-hr', 'align-self:center;justify-content:flex-end'),   // hægra spjald: plöturnar út í kant
      r('.b274-hd-h .b274-hr', 'flex-basis:100%;flex-direction:row;justify-content:flex-end;align-self:auto;margin-left:0'),
      r('.b274-hb', 'display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end'),   // 16.12.2026: á síma (514 px spjald) skarst „Búa til skoðunarskýrslu“ af — takkarnir brotna nú í aðra röð
      r('.b274-plata', 'display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:3px;border:1px solid rgba(20,24,34,.12);background:' + SILVER + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 1px 2px rgba(0,0,0,.12);color:#11141c;font-family:' + MONO + ';font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;flex:none'),
      r('.b274-plata i', 'width:5px;height:5px;border-radius:50%;display:inline-block;background:#8f98a8'),
      r('.b274-plata.ok i', 'background:#1f9d57'), r('.b274-plata.vinnsla i', 'background:#4f74dc'), r('.b274-plata.vantar i', 'background:#e25555'), r('.b274-plata.vantar', 'color:#b42318'),
      r('.b274-plata.til', 'height:26px;padding:0 11px;gap:7px;cursor:pointer;border:1px solid #02140a;background:linear-gradient(145deg,#010d05 0%,#06331a 22%,#0e5a2e 48%,#06331a 76%,#010d05 100%);color:#eafff2;font-size:11px;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 1px 3px rgba(0,0,0,.5)'),
      r('.b274-plata.til:hover', 'filter:brightness(1.2)'),
      // 29.12.2026 (Agnar: „afhverju er þessi bara grár en ekki grænn"): sama græna málmplata og malmur í 412 á slökkvitækjahliðinni.
      r('.b274-plata.greitt', 'border:1px solid rgba(52,168,98,.55);background:linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 10px -5px rgba(22,140,72,.65)'),
      r('.b274-plata.greitt i', 'background:#4ade80;box-shadow:0 0 6px rgba(74,222,128,.8)'),
      r('.b274-plata.til .b274-hak', 'color:#39ff88;font-size:14px;font-weight:900;line-height:1;text-shadow:0 0 5px rgba(57,255,136,.95),0 0 11px rgba(57,255,136,.6)'),
      // 02.12.2026 (Agnar: „allan svona leiðbeiningatexta má gera mun ljósari, maður ruglast á að það sé búið að skrifa
      // eitthvað þarna"): leiðbeiningatexti í reitum er ljós, grannur og skáletraður — skrifaður texti er dökkur og feitari
      r('.b274-note::placeholder,.b274-metainn::placeholder,._bkc-vin::placeholder,.dd-date-text::placeholder,.b274-afslinn::placeholder', 'color:#b4bbc7!important;font-weight:400!important;font-style:italic!important;opacity:1!important'),
      r('.b274-plata.dokk', 'height:30px;font-size:12px;background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);border-color:#000;color:#eef1f4;box-shadow:inset 0 1px 0 rgba(255,255,255,.14)'),
      r('.b274-silfur,.b274-malmur', 'height:36px!important;min-height:0!important;padding:0 14px!important;border-radius:4px!important;font-family:' + SANS + '!important;font-size:13px!important;font-weight:600!important;display:inline-flex;align-items:center;gap:7px'),
      r('.b274-silfur', 'background:' + SILVER + '!important;border:1px solid rgba(20,24,34,.16)!important;color:#1f2530!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1)!important;text-shadow:none'),
      r('.b274-malmur', 'background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)!important;border:1px solid #000!important;color:#eef1f4!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 2px 6px rgba(0,0,0,.45)!important'),
      r('.b274-stal', 'background:#e2e6ec;background-image:' + PLATE + ';padding:10px 10px 16px;display:flex;flex-direction:column;gap:10px'),
      r('.b274-rod', 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:0 4px'),
      r('.b274-sp', 'flex:1'),
      r('.b274-merki', 'font-family:' + MONO + ';font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#3a4250'),
      r('.b274-hint', 'font-size:12px;color:#525b6b'),
      r('.b274-rammi', 'background:#fff;border-radius:8px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(20,24,34,.12),0 2px 4px rgba(10,14,22,.14)'),
      r('.b274-tomt', LINE + ';padding:34px 18px;text-align:center;font-size:13px;color:#59606c;display:flex;flex-direction:column;gap:14px;align-items:center'),
      r('.b274-ar', LINE + ';padding:4px 12px'),
      r('.b274-lina', LINE + ';display:flex;align-items:center;gap:8px;min-height:38px;padding:4px 8px 4px 12px;font-size:12.5px;color:#3a4250;flex-wrap:wrap'),
      r('.b274-ll', 'font-weight:600;color:#2b313c;flex:none'),
      r('.b274-lv', 'flex:1;min-width:120px;color:#1f2530;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'),
      r('.b274-thri', 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px'),
      r('.b274-rl', 'font-family:' + MONO + ';font-size:10.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#3a4250;margin-bottom:6px;display:flex;align-items:center;gap:8px;padding:0 2px'),
      r('.b274-rl small', 'font-family:' + SANS + ';font-weight:400;letter-spacing:0;text-transform:none;color:#6b7483;font-size:11.5px'),
      r('.b274-reitur', 'background:#eef1f6;border:1px solid rgba(20,24,34,.14);border-radius:8px;box-shadow:inset 0 2px 5px rgba(0,0,0,.18);padding:10px 12px;font-size:13px;color:#141822;min-height:40px'),
      r('.b274-reitur.mono', 'font-family:' + MONO), r('.b274-reitur.tomt', 'color:#6b7483'),
      // 27.11.2026: Skoðunaraðili / Framkvæmd eru innsláttarreitir — sama útlit og kassinn var, en ritanlegir
      r('input.b274-metainn', 'display:block;width:100%;height:40px;margin:0;font-family:' + SANS + ';font-size:13px;line-height:1.3;font-weight:600;color:#141822;outline:0;-webkit-appearance:none;appearance:none;cursor:text'),
      r('input.b274-metainn.mono', 'font-family:' + MONO),
      r('input.b274-metainn:hover', 'border-color:rgba(20,24,34,.34)'),
      r('input.b274-metainn:focus', 'border-color:#2a78d6;box-shadow:inset 0 2px 5px rgba(0,0,0,.12),0 0 0 3px rgba(42,120,214,.22);background:#fff'),
      r('label.b274-rl', 'cursor:pointer'),
      r('select.b274-metainn', 'display:block;width:100%;height:40px;margin:0;font-family:' + SANS + ';font-size:13px;line-height:1.3;font-weight:600;color:#141822;outline:0;cursor:pointer'),
      r('select.b274-metainn:focus', 'border-color:#2a78d6;background:#fff'),
      // dagsreiturinn kemur vafinn í umgjörð 149 (DD/MM/ÁÁÁÁ-texti + 📅) — sama áferð og hæð og hinir reitirnir
      r('.b274-thri > div', 'min-width:0'),   // á síma (1fr 1fr) ýtti eðlisbreidd dagsreitsins Skoðunaraðila niður í 102 px
      r('.b274-thri .dd-date-wrap', 'display:flex;width:100%;min-width:0;height:40px'),
      r('.b274-thri .dd-date-wrap input.dd-date-text', 'width:100%;min-width:0;height:40px;background:#eef1f6;border:1px solid rgba(20,24,34,.14);border-right:0;border-radius:4px 0 0 4px;box-shadow:inset 0 2px 5px rgba(0,0,0,.18);padding:10px 12px;font-family:' + MONO + ';font-size:13px;font-weight:600;color:#141822'),
      r('.b274-thri .dd-date-wrap input.dd-date-text:focus', 'border-color:#2a78d6;background:#fff'),
      r('.b274-thri .dd-date-wrap button.dd-date-btn', 'height:40px;border:1px solid rgba(20,24,34,.14);border-radius:0 4px 4px 0;background:#dfe4ec'),
      r('.b274-note', 'background:#eef1f6!important;border:1px solid rgba(20,24,34,.14)!important;border-radius:8px!important;box-shadow:inset 0 2px 5px rgba(0,0,0,.18)!important;color:#141822!important;font-family:' + SANS + '!important;font-size:13px!important;min-height:56px!important;width:100%;padding:10px 12px!important;resize:vertical'),
      r('.b274-hero', LINE + ';padding:4px 12px 10px'),
      r('.b274-hero ._bkc-new', 'margin-top:8px'),
      // línur reiknings: ritillinn sem tafla með málmhaus
      r('.b274-linur', 'background:#fff;border-radius:8px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(20,24,34,.12),0 2px 4px rgba(10,14,22,.14);display:flex;flex-direction:column'),
      r('.b274-linur > div', 'display:flex;flex-direction:column'),
      r('.b274-linur > div > div:first-child', 'font-family:' + MONO + '!important;font-size:10.5px!important;font-weight:700!important;letter-spacing:.12em;text-transform:uppercase;color:#525b6b!important;padding:8px 12px 4px!important'),
      r('.b274-linur ._bkc-vh', 'grid-template-columns:minmax(0,1fr) 40px 66px 78px 40px 40px 84px 20px;gap:6px;background:linear-gradient(180deg,#2b2f37,#15171c);color:#eef1f4;font-family:' + MONO + ';font-size:10.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;padding:0 12px;height:34px;align-items:center;border-bottom:1px solid #000'),
      r('.b274-linur ._bkc-vr', 'grid-template-columns:minmax(0,1fr) 40px 66px 78px 40px 40px 84px 20px;gap:6px;padding:7px 10px;border-bottom:1px solid #edf0f4'),
      r('.b274-linur ._bkc-vteg', 'display:inline-flex;align-items:center;justify-content:center;height:22px;padding:0 8px;border-radius:3px;border:1px solid #000;background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);color:#eef1f4;font-family:' + MONO + ';font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;box-shadow:inset 0 1px 0 rgba(255,255,255,.14)'),
      r('.b274-linur ._bkc-vvsk', 'font-family:' + MONO + ';font-size:12px;color:#5b6472;text-align:right'),
      r('.b274-linur ._bkc-vin[data-vk="qty"]', 'text-align:center;padding:0 4px'),
      r('.b274-undir', 'display:flex;gap:18px;justify-content:flex-end;flex-wrap:wrap'),
      r('.b274-undir .afsl b', 'color:#b42318'),
      r('.b274-afslinn', 'width:72px;height:26px;border:1px solid rgba(20,24,34,.14);border-radius:4px;background:#eef1f6;box-shadow:inset 0 2px 5px rgba(0,0,0,.18);font:700 12px ' + MONO + ';text-align:right;padding:0 6px;margin:0 2px 0 4px;color:#b42318'),
      r('.b274-linur ._bkc-vin', 'height:28px;border:1px solid rgba(20,24,34,.14);border-radius:6px;background:#eef1f6;box-shadow:inset 0 2px 5px rgba(0,0,0,.18);font-family:' + MONO + ';font-size:12px;padding:0 8px'),
      r('.b274-linur ._bkc-vin[data-vk="name"]', 'font-family:' + SANS + ';font-weight:600;font-size:12px;background:#fff;box-shadow:none;border-color:transparent;text-overflow:ellipsis;padding:0 4px'),
      r('.b274-linur ._bkc-vin[data-vk="name"]:focus', 'border-color:rgba(20,24,34,.3);background:#fff'),
      r('.b274-linur ._bkc-vsum', 'font-family:' + MONO + ';font-size:12px;font-weight:700;color:#11141c'),
      r('.b274-linur ._bkc-vx', 'border:0;background:transparent;color:#b9c0c9;font-size:13px'), r('.b274-linur ._bkc-vx:hover', 'color:#b42318;background:#fdeeee'),
      r('.b274-linur [data-vadd]', 'margin:8px 12px 10px!important;align-self:flex-start'),
      r('.b274-linur .b274-baeta', 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 12px 10px'),
      r('.b274-linur .b274-baeta [data-vadd]', 'margin:0!important'),
      r('.b274-linur .b274-baeta [data-vvinna]', 'margin:0!important;height:33px!important;min-height:0!important;padding-top:0!important;padding-bottom:0!important;line-height:1!important'),
      r('.b274-linur select.b274-lidval', 'appearance:none;-webkit-appearance:none;field-sizing:content;width:auto;max-width:150px;text-align:center;cursor:pointer;box-sizing:border-box;height:33px!important;min-height:0!important;padding-top:0!important;padding-bottom:0!important;line-height:1!important'),   // þemað þvingar 42 px með !important
      r('.b274-linur button._bkc-vteg', 'cursor:pointer;font-family:' + MONO + ';font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase'),
      r('.b274-linur button._bkc-vteg._vinna', 'background:linear-gradient(145deg,#2a2e35 0%,#5b616c 24%,#8d939d 47%,#a7adb6 53%,#5c626d 76%,#2b2f36 100%);border-color:#22262c;color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.55)'),   // Agnar: dökkur silfurmálmur, hvítir stafir
      r('.b274-linur button._bkc-vteg._vara', 'background:linear-gradient(145deg,#171001 0%,#3d2b05 20%,#8a6410 43%,#d3ab4e 53%,#5a3f07 74%,#171001 100%);border-color:rgba(190,150,60,.5);color:#fff'),
      r('.b274-nytt', 'color:#845400'),
      // 04.10.2026 (Agnar, S26 á 95 %: Liður klemmdist í „Samantekt …" og SKÝRSLA-merkið klipptist). Átta dálkar með
      // föstum breiddum (368 px + bil) komast ekki fyrir í ~430 px. Línan svarar EIGIN breidd (gámafyrirspurn — S26
      // segist 980 px breiður svo @media nær ekki): undir 620 px fer Liður í heila röð og tölurnar í röð undir.
      // App-hamurinn blés reitina upp í 16 px / 52 px — tvöfalt auðkenni (P) + !important heldur þeim í töflustærð.
      r('.b274-linur', 'container-type:inline-size'),
      r('.b274-linur ._bkc-vin', 'min-height:28px!important;height:28px!important;font-size:12px!important;line-height:normal!important'),
      r('.b274-linur button._bkc-vteg', 'min-height:0!important;height:22px!important;padding:0 6px!important;font-size:10px!important;letter-spacing:.06em!important;line-height:1!important;max-width:100%;overflow:hidden;text-overflow:clip'),
      r('.b274-linur ._bkc-vx', 'min-height:0!important;height:24px!important;padding:0!important'),
      '@container (max-width:620px){' + [
        r('.b274-linur ._bkc-vh,.b274-linur ._bkc-vr', 'grid-template-columns:40px 76px minmax(0,1fr) 30px 44px max-content 22px!important;grid-template-areas:"nm nm nm nm nm nm nm" "fj tg pr vs af sm x";row-gap:5px!important'),
        ...['nm', 'fj', 'tg', 'pr', 'vs', 'af', 'sm', 'x'].map((a, i) =>
          r('.b274-linur ._bkc-vh > :nth-child(' + (i + 1) + '),.b274-linur ._bkc-vr > :nth-child(' + (i + 1) + ')', 'grid-area:' + a)),
        r('.b274-linur ._bkc-vin[data-vk="name"]', 'font-size:13px!important;padding:0 6px!important'),
        r('.b274-linur ._bkc-vsum', 'text-align:right;white-space:nowrap')
      ].join('') + '}',
      r('.b274-vantar', 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 12px 0;font-family:' + MONO + ';font-size:11px;color:#8a6100;font-weight:700'),
      r('.b274-linur ._bkc-empty', 'padding:14px 12px;text-align:center'),
      r('.b274-linur > div > div[style*="8a6100"]', 'padding:6px 12px 0!important;font-family:' + MONO + ';font-size:11px!important'),
      // samtölur: undirlína + málmstöng
      r('.b274-reikn', 'margin:0!important;max-width:none!important;display:flex;flex-direction:column;gap:6px'),
      r('.b274-reikn > div', 'display:flex;justify-content:flex-end!important;gap:10px;padding:0 4px!important;font-family:' + MONO + ';font-size:11.5px;color:#5b6472'),
      r('.b274-reikn .b274-undir b', 'margin-left:4px'),
      r('.b274-reikn > div b', 'color:#1f2530;font-weight:700'),
      r('.b274-reikn ._big', 'justify-content:space-between!important;align-items:center;background:' + METAL + ';border:1px solid #000!important;border-radius:8px;padding:10px 18px!important;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.1);margin-top:4px;font-size:11px!important;font-weight:700;letter-spacing:.14em;text-transform:uppercase'),
      r('.b274-reikn ._big span:last-child', 'font-family:' + DISPLAY + ';font-size:30px;font-weight:800;letter-spacing:0;text-transform:none;text-shadow:0 1px 0 rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.35)'),
      r('.b274-inv', LINE + ';padding:8px 12px;font-size:13px'),
      '#_bkc-overlay .b274 .b274-inv #_bkr-status{border:0!important;padding:0!important;margin:0!important;box-shadow:none!important;background:transparent!important}',
      '#_bkc-overlay .b274 .b274-inv:not(:has(#_bkr-status)),#_bkc-overlay .b274 .b274-inv:has(#_bkr-inv:empty){display:none!important}',
      r('.b274-fotur', 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:0 2px'),
      r('.b274-vidbot', 'font-size:12px;font-weight:600;color:#1f2530;text-decoration:underline;text-decoration-color:rgba(20,24,34,.35);text-underline-offset:3px;white-space:nowrap'),   // 494: tengill, ekki takki — engir bláir litir
      r('.b274-vidbot:hover', 'color:#b42318;text-decoration-color:#b42318'),
      // B26: blaðið í spjaldinu — sama útlit og A4-blaðið (R_CSS úr 273 gildir á ._bksr), skrunar innan spjalds
      r('.b274-blad', 'padding:22px 26px 18px;max-height:78vh;overflow:auto;position:relative'),
      // blaðstíllinn (R_CSS úr 273) endurtekinn með forgangi — 402-reglur fyrirtækjasíðunnar (töflur, reitir) mega ekki leka inn í blaðið
      "#_bkc-overlay .b274-blad ._bksr{font-family:Helvetica,Arial,sans-serif!important;color:#16181c!important;font-size:11.5px!important;line-height:1.45!important}\n#_bkc-overlay .b274-blad ._bksr table{border-collapse:collapse!important;width:100%!important}\n#_bkc-overlay .b274-blad ._bksr ._sec{break-inside:avoid!important;page-break-inside:avoid!important}\n#_bkc-overlay .b274-blad ._bksr ._hd{display:flex!important;justify-content:space-between!important;align-items:flex-end!important;border-bottom:2.5px solid #16181c!important;padding-bottom:8px!important}\n#_bkc-overlay .b274-blad ._bksr ._hd img{height:44px!important}\n#_bkc-overlay .b274-blad ._bksr ._hd ._t1{font-size:9px!important;text-align:right!important}\n#_bkc-overlay .b274-blad ._bksr ._hd ._t1 b{font-weight:700!important}\n#_bkc-overlay .b274-blad ._bksr ._hd ._t2{font-size:15px!important;font-weight:800!important;text-align:right!important;letter-spacing:.02em!important}\n#_bkc-overlay .b274-blad ._bksr ._hd ._t3{font-size:11.5px!important;font-weight:700!important;text-align:right!important;color:#c93c1d!important;letter-spacing:.03em!important}\n#_bkc-overlay .b274-blad ._bksr ._cust td{padding:2px 0!important;font-size:12px!important;border:0!important}\n#_bkc-overlay .b274-blad ._bksr ._cust td:first-child{color:#555!important;width:150px!important}\n#_bkc-overlay .b274-blad ._bksr ._cust td:last-child{font-weight:700!important}\n#_bkc-overlay .b274-blad ._bksr ._rt th{background:#16181c!important;color:#fff!important;font-size:10px!important;font-weight:700!important;text-align:left!important;padding:4px 8px!important;border:1px solid #16181c!important}\n#_bkc-overlay .b274-blad ._bksr ._rt td{border:1px solid #c9ccd2!important;padding:4px 8px!important;font-size:11.5px!important}\n#_bkc-overlay .b274-blad ._bksr ._lt th{background:#eef0f3!important;color:#16181c!important;font-size:9px!important;font-weight:700!important;text-align:left!important;padding:4px 6px!important;border:1px solid #c9ccd2!important}\n#_bkc-overlay .b274-blad ._bksr ._lt td{border:1px solid #c9ccd2!important;padding:3.5px 6px!important;font-size:10.5px!important}\n#_bkc-overlay .b274-blad ._bksr ._num{text-align:center!important}\n#_bkc-overlay .b274-blad ._bksr h3{font-size:11px!important;font-weight:800!important;letter-spacing:.03em!important;margin:14px 0 5px!important;text-transform:uppercase!important}\n#_bkc-overlay .b274-blad ._bksr h4{font-size:11.5px!important;font-weight:800!important;margin:0 0 3px!important}\n#_bkc-overlay .b274-blad ._bksr ._sig{display:grid!important;grid-template-columns:1fr 1fr 1.4fr!important;gap:26px!important;margin-top:8px!important}\n#_bkc-overlay .b274-blad ._bksr ._sig ._ln{border-top:1px solid #444!important;padding-top:3px!important;font-size:8px!important;color:#666!important}\n#_bkc-overlay .b274-blad ._bksr ._sig ._v{font-size:10.5px!important;font-weight:700!important;padding-bottom:3px!important;min-height:15px!important}\n#_bkc-overlay .b274-blad ._bksr ._legal{font-size:7.5px!important;color:#666!important;margin-top:7px!important}\n#_bkc-overlay .b274-blad ._bksr ._costrip{border-top:1px solid #c9ccd2!important;margin-top:6px!important;padding-top:4px!important;font-size:8px!important;font-weight:600!important;text-align:center!important;color:#16181c!important}",
      // #19 (Agnar: „skýrslan hafi eitthvað færst til"): þemareglur 230 (.view table{display:block} · border-radius:14px · hvítur grunnur · letur) tóku töflurnar í blaðinu — hörð endurstilling, sama og 386 gerir fyrir sitt blað
      '#_bkc-overlay .b274-blad ._bksr table{display:table!important;overflow:visible!important;max-width:none!important;width:100%!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;margin:0!important;font-family:inherit!important;table-layout:auto!important}',
      '#_bkc-overlay .b274-blad ._bksr thead{display:table-header-group!important}#_bkc-overlay .b274-blad ._bksr tbody{display:table-row-group!important}#_bkc-overlay .b274-blad ._bksr tfoot{display:table-footer-group!important}#_bkc-overlay .b274-blad ._bksr tr{display:table-row!important;background:transparent!important}',
      '#_bkc-overlay .b274-blad ._bksr td,#_bkc-overlay .b274-blad ._bksr th{display:table-cell!important;background:transparent!important;box-shadow:none!important;border-radius:0!important;height:auto!important;line-height:1.45!important;vertical-align:top!important;font-family:inherit!important;color:inherit}',
      '#_bkc-overlay .b274-blad ._bksr ._rt th{background:#16181c!important;color:#fff!important}#_bkc-overlay .b274-blad ._bksr ._lt th{background:#eef0f3!important;color:#16181c!important}',
      '#_bkc-overlay .b274-blad ._bksr ._cust td:first-child{color:#555!important}#_bkc-overlay .b274-blad ._bksr ._num{text-align:center!important}',
      r('.b274-blad ._bksr td,.b274-blad ._bksr th', 'background:transparent;box-shadow:none;border-radius:0;height:auto;line-height:1.45;vertical-align:top'),
      r('.b274-blad ._bksr table', 'background:transparent;box-shadow:none;border-radius:0;margin:0'),
      r('.b274-blad ._bksr ._hd img', 'display:inline-block;height:40px!important'),
      r('.b274-blad ._bksr ._hd img', 'height:40px'),
      r('.b274-blad._aflaest td[data-bk],.b274-blad._aflaest td[data-cv],.b274-blad._aflaest td[data-hv],.b274-blad._aflaest td[data-hk],.b274-blad._aflaest td[data-meta],.b274-blad._aflaest td[data-rv],.b274-blad._aflaest [data-txt]', 'cursor:pointer;position:relative;background:#fffbea;box-shadow:inset 0 0 0 1px #e0a93e'),
      r('.b274-blad._aflaest td[data-bk]:hover,.b274-blad._aflaest td[data-cv]:hover,.b274-blad._aflaest td[data-hv]:hover,.b274-blad._aflaest td[data-hk]:hover,.b274-blad._aflaest td[data-meta]:hover,.b274-blad._aflaest [data-txt]:hover', 'background:#fff3c4'),
      r('.b274-pop', 'position:absolute;left:50%;top:100%;transform:translateX(-50%);z-index:5;display:inline-flex;align-items:center;gap:2px;padding:3px;border-radius:6px;background:' + METAL + ';border:1px solid #000;box-shadow:0 10px 24px -8px rgba(0,0,0,.6);margin-top:2px'),
      r('.b274-pop button', 'all:unset;cursor:pointer;width:34px;height:34px;border-radius:4px;background:' + SILVER + ';color:#11141c;font:800 20px ' + SANS + ';display:inline-flex;align-items:center;justify-content:center;box-shadow:inset 0 1px 0 rgba(255,255,255,.9)'),
      r('.b274-pop button:active', 'filter:brightness(.92)'),
      r('.b274-pop b', 'min-width:34px;text-align:center;font-family:' + MONO + ';font-size:15px;font-weight:700;color:#fff'),
      r('.b274-dbinn', 'width:52px;height:24px;border:1px solid #e0a93e;border-radius:4px;background:#fff;font:700 12px ' + MONO + ';text-align:center;padding:0 4px'),
      r('.b274-bladhint', 'position:sticky;bottom:0;margin:12px -26px -18px;padding:8px 26px;background:#fff8dc;border-top:1px solid #e0a93e;font:600 12px ' + SANS + ';color:#7a4f06'),
      r('._bkc-act,._bkc-act._ghost,._bkc-new,.b274-linur ._bkc-vin,.b274-reitur,.b274-note', 'border-radius:4px!important'),   // B23: ferkantaðra, í stíl við plöturnar
      r('.b274-stong', 'height:44px!important;font-size:14px!important;padding:0 18px!important'),
      r('.b274-p', 'display:inline-flex;align-items:center;height:20px;padding:0 7px;margin-left:8px;border-radius:3px;background:rgba(255,255,255,.12);font-family:' + MONO + ';font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#d5dbe6'),
      r('.b274-ny', 'width:auto!important;margin:0!important;padding:0 12px!important;height:32px;font-size:12.5px!important;border-radius:4px!important'),
      r('.b274-graenn', 'height:36px!important;min-height:0!important;padding:0 14px!important;border-radius:4px!important;font-family:' + SANS + '!important;font-size:13px!important;font-weight:700!important;display:inline-flex;align-items:center;gap:7px;background:linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%)!important;border:1px solid rgba(52,168,98,.55)!important;color:#fff!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 14px -5px rgba(22,140,72,.65),0 2px 5px rgba(0,0,0,.3)!important;text-shadow:0 1px 1px rgba(0,0,0,.55)'),
      // 27.11.2026 (Agnar, símaskjámynd: „geturðu þjappað þessu betur saman"): í símaham stöfluðust plöturnar, línufjöldinn
      // og Vista-takkinn hægra megin hver í sína röð og hausinn varð 230 px. Nú: titill · tala + Í vinnslu + takkar í einni
      // röð · plöturnar í einni röð undir (mælt 120 px). Spjaldið svarar EIGIN breidd (síminn segist 980 px). AÐEINS símahamur:
      // á tölvu er spjaldið líka um 590 px (tveir dálkar í 1440) og þar stendur uppsetningin frá 02.10.2026 óbreytt.
      r('.b274-k', 'container:b274k / inline-size'),
      '@container b274k (max-width:640px){' + ['html[data-viewmode="mobile"] ', 'body.appmode '].map(F => [
        ['.b274-hd-h', 'gap:8px 12px;padding:12px 16px 10px'],
        ['.b274-hd-h .b274-hl', 'display:contents'],
        ['.b274-hd-h .b274-hr', 'order:1;flex:0 1 auto;margin-left:auto;align-self:center;flex-direction:row;justify-content:flex-end'],
        ['.b274-hd-h .b274-plotur', 'order:2;flex:1 1 100%;flex-direction:row;flex-wrap:wrap;align-items:center;gap:6px 8px;margin-left:0;text-align:left']
      ].map(x => F + P + x[0] + '{' + x[1] + '}').join('')).join('') + '}',
      // 16.12.2026 (Agnar, tölva ~1.970 px: „það mætti þétta aðeins efra svæðið þarna"): hausarnir tveir voru flex-vafningur
      // sem setti hvern hluta í eigin röð (Vinnuhamur/PDF einir neðst, plöturnar staflaðar hægra megin) — 238/232 px á 1.440.
      // Nú sama þriggja raða grind í báðum: titill + plata/vísir · tala + takkar · stika+merki / plötur í einni röð.
      // Aðeins útlit — sömu hnútar, auðkenni og hlustarar. Undir 480 px stendur fyrri uppsetningin óbreytt (sími í 390 px er ~514 px spjald og fær grindina líka).
      '@container b274k (min-width:480px){' + [
        ['.b274-hd', 'display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:14px;row-gap:8px;align-items:center;align-content:space-between'],
        ['.b274-hd:not(.b274-hd-h) .b274-hl,.b274-hd:not(.b274-hd-h) .b274-hr,.b274-hd-h .b274-hl', 'display:contents'],
        ['.b274-hd .b274-t', 'grid-column:1;grid-row:1;min-width:0;white-space:normal;letter-spacing:.12em'],
        ['.b274-hd .b274-tala', 'grid-column:1;grid-row:2'],
        ['.b274-hd:not(.b274-hd-h) .b274-plata.dokk', 'position:static;grid-column:2;grid-row:1;justify-self:end'],
        ['.b274-hd:not(.b274-hd-h) .b274-hb', 'grid-column:2;grid-row:2;justify-self:end'],
        ['.b274-hd:not(.b274-hd-h) .b274-hm', 'grid-column:1/-1;grid-row:3;margin-left:0'],
        ['.b274-hd:not(.b274-hd-h) .b274-stika', 'width:100%'],
        ['.b274-hd:not(.b274-hd-h) .b274-legend', 'gap:3px 12px'],
        ['.b274-hd-h .b274-vinnsla', 'grid-column:2;grid-row:1;justify-self:end'],
        ['.b274-hd-h .b274-plotur', 'grid-column:1/-1;grid-row:3;flex-direction:row;flex-wrap:wrap;align-items:center;gap:6px 8px;margin-left:0;text-align:left'],
        ['.b274-hd-h .b274-hr', 'grid-column:1/-1;grid-row:4;flex-direction:row;justify-content:flex-end;align-self:auto;margin:0']
      ].map(x => r(x[0], x[1])).join('') + '}',
      // nógu breitt (~1.900 px skjár): takkarnir hægra megin við töluna, eins og vinstra megin
      '@container b274k (min-width:760px){' + r('.b274-hd-h .b274-hr', 'grid-column:2;grid-row:2') + '}',
      // mjórra (sími / þröngt): einn dálkur
      '@media (max-width:1100px){#_bkc-overlay ._bkc-grid.b274{grid-template-columns:1fr}' + P + '.b274-thri{grid-template-columns:1fr 1fr}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  // 16.12.2026: málmhausarnir tveir jafnháir þegar spjöldin standa hlið við hlið (Agnar: „þétta aðeins efra svæðið").
  // Aðeins min-height á hausnum — engin gögn. Mælt í útlitspixlum (offsetHeight, óháð zoomi 333). Endurmælt þegar
  // BREIDD grindarinnar breytist (ekki hæð, svo min-height vekur ekki nýja mælingu).
  let _jhRO = null, _jhBreidd = -1;
  function jafnaHausa(w) {
    const grind = w && w.querySelector('._bkc-grid.b274');
    if (!grind) return;
    const jafna = () => {
      const hs = [...grind.querySelectorAll(':scope > .b274-k > .b274-hd')];
      hs.forEach(h => { h.style.minHeight = ''; });
      if (hs.length !== 2 || Math.abs(hs[0].getBoundingClientRect().top - hs[1].getBoundingClientRect().top) > 2) return;   // staflað (einn dálkur): hvor með sína hæð
      const m = Math.max(hs[0].offsetHeight, hs[1].offsetHeight);
      hs.forEach(h => { if (h.offsetHeight < m) h.style.minHeight = m + 'px'; });
    };
    requestAnimationFrame(jafna);
    if (!window.ResizeObserver) return;
    if (_jhRO) _jhRO.disconnect();
    _jhBreidd = -1;
    _jhRO = new ResizeObserver(ent => {
      const b = Math.round(ent[0].contentRect.width);
      if (b === _jhBreidd) return;
      _jhBreidd = b; jafna();
    });
    _jhRO.observe(grind);
  }

  // ── teikning ────────────────────────────────────────────────────────────────
  function render() {
    const ov = ensureOverlay();
    const w = document.getElementById('_bkc-wrap');
    const co = C.co;
    if (_arFelag !== co.id) { _arFelag = co.id; _arOpid = {}; _arMeira = {}; _foldVal = {}; _addOpid = false; }
    document.getElementById('_bkc-topname').textContent = co.nafn || '';
    const simi = co.simi || co.farsimi || '';
    const docIds = new Set(C.reports.map(r => r.doc_id).filter(Boolean));
    const oldDocs = C.docs.filter(d => !docIds.has(d.id));
    const newest = C.reports[0] || null;

    // ── STAÐA EFTIR ÁRI (07.09.2026) — eins og Ársskoðun: eitt ár = ein blokk, skýrsla-lína + reikningur-lína,
    //    grænn punktur = til, brotinn gulur = vantar. Skýrslur úr appinu og eldri Drive-skjöl í SÖMU röð, nýjast efst.
    const MONS = ['jan', 'feb', 'mar', 'apr', 'maí', 'jún', 'júl', 'ágú', 'sep', 'okt', 'nóv', 'des'];
    const NOW = new Date().getFullYear();
    const yrSet = new Set([NOW]);
    C.reports.forEach(r => { if (+r.year) yrSet.add(+r.year); });
    oldDocs.forEach(d => { if (+d.year) yrSet.add(+d.year); });
    const yrs = [...yrSet].sort((a, b) => b - a);
    const invLabel = inv => !inv ? '' : inv.paid_at ? 'greiddur' : inv.krafa_sent_at ? 'sendur' : (inv.invoiced_at || inv.status === 'final') ? 'stofnaður' : 'drög';
    // 21.09.2026 (Agnar: „damn ugly and confusing" — skjámynd af síma): hver lína bar fullt heiti + dagsetningu + uppruna +
    // mánaðarval + Opna + Senda + × í einni bendu, og öll ár stóðu opin. Nú: stutt heiti (fullt heiti í title), það sem er
    // notað daglega (Opna · Senda · Halda áfram) sést, það sjaldgæfa (mánuður · aftengja · breyta) er bak við ⋯ á árinu, og
    // eldri ár eru samanfelld í eina línu. ENGINN takki hvarf og engin virkni breyttist — sömu data-eigindi, sömu hlustarar.
    const sj = html => '<span class="_bkc-sj">' + html + '</span>';   // sjaldgæft: sést aðeins þegar ⋯ ársins er opið
    const dot = ok => '<span class="_bkc-dot ' + (ok ? 'ok' : 'miss') + '"></span>';
    const tag = t => '<span class="_bkc-tag" title="' + t + '">' + (t === 'SKÝRSLA' ? '📄' : '🧾') + '</span>';
    const hetjaHefurGogn = C.reports.some(r => +r.year === NOW) || oldDocs.some(d => +d.year === NOW);
    const yearBlocks = yrs.map(y => {
      const reps = C.reports.filter(r => +r.year === y);
      const docs = oldDocs.filter(d => +d.year === y);
      const invSkjol = (C.invDocs || []).filter(d => +d.year === y);
      const fin = reps.find(r => r.status === 'final') || null;
      const draft = reps.find(r => r.status !== 'final') || null;
      const inv = (fin && fin._inv) || (draft && draft._inv) || null;
      const hasRep = !!fin || docs.length > 0;
      let pill, pc;
      const hasInv = !!inv || invSkjol.length > 0;   // tengt reikningsskjal ER reikningur — punkturinn sagði áður „vantar" við hliðina á því
      if (fin && inv && inv.paid_at) { pill = 'Lokið · greitt'; pc = 'ok'; }
      else if (fin && hasInv) { pill = 'Lokið'; pc = 'ok'; }
      else if (fin) { pill = 'Vantar reikning'; pc = 'warn'; }
      else if (draft) { pill = 'Í vinnslu'; pc = 'warn'; }
      else if (docs.length && hasInv) { pill = 'Skýrsla og reikningur'; pc = 'ok'; }
      else if (docs.length) { pill = 'Vantar reikning'; pc = 'warn'; }
      else if (y === NOW) { pill = 'Óskoðað'; pc = 'miss'; }
      else { pill = 'Ekkert skráð'; pc = 'miss'; }
      // skýrsla-lína
      let rep = '';
      if (fin) {
        const doc = fin.doc_id ? C.docs.find(d => d.id === fin.doc_id) : null;
        const url = doc ? (driveUrl(doc.drive_file_id) || storageUrl(doc.storage_path)) : '';
        const v = verdOf(fin);
        rep += '<span class="_bkc-yrtxt" title="Brunakerfisskýrsla ' + esc(fin.year || y) + ' · úttekt ' + esc(fin.uttekt_nr || '—') + ' · breytt ' + esc(String(fin.updated_at || '').slice(0, 10)) + (v.lines ? ' · ' + v.lines + ' verðlínur' : '') + '"><b>Skýrsla</b> · úttekt ' + esc(fin.uttekt_nr || '—') + '</span>' +
          // 30.09.2026: opnast í skjalaglugganum (sama mót og Ársskoðun), ekki nýjum
          // flipa. Innfelldur rammi í vinstri dálknum var prófaður sama dag og
          // tekinn út aftur — Agnar: „hrædilegt". Vafrinn límir SITT PDF-viðmót
          // (tækjastika, smámyndadálkur, 56% aðdráttur) inn í hannað spjald og
          // #toolbar=0 er hunsað í Chrome, svo útlitið verður aldrei okkar.
          // Í fullum glugga er sama viðmót í lagi — þar er skjalið erindið.
          (url ? '<button type="button" class="_bkc-act _ghost" data-repview="' + esc(url) + '" data-repname="úttekt ' + esc(fin.uttekt_nr || '') + '" title="Opna skýrsluna">📄 Skýrsla</button>' : '') +
          '<button type="button" class="_bkc-act" data-send="' + fin.id + '" style="background:#0f766e" title="Senda skýrslu og/eða reikning í tölvupósti">📧 Senda</button>' +
          sj('<button type="button" class="_bkc-act _ghost" data-open="' + fin.id + '">✏️ Breyta</button>');
      }
      if (draft) {
        rep += (rep ? '<br>' : '') + '<span class="_bkc-yrtxt"><b>Drög</b> · úttekt ' + esc(draft.uttekt_nr || '—') + ' · breytt ' + esc(String(draft.updated_at || '').slice(0, 10)) + '</span>' +
          '<button type="button" class="_bkc-act _ghost" data-open="' + draft.id + '">Halda áfram</button>' +
          '<button type="button" class="_bkc-act _x" data-del="' + draft.id + '" title="Eyða drögunum">×</button>';
      }
      docs.forEach(d => {
        const url = driveUrl(d.drive_file_id) || storageUrl(d.storage_path);
        const curMon = d.doc_date ? +String(d.doc_date).slice(5, 7) : 0;
        const monSel = '<select class="_bkc-monsel" data-doc="' + d.id + '" data-year="' + esc(d.year) + '" title="Mánuður skoðunar — vistast strax" ' +
          'style="border:1px solid ' + (curMon ? '#a9dcbd' : '#d0d4da') + ';border-radius:8px;padding:5px 6px;font:inherit;font-size:12px;background:' + (curMon ? '#f2faf5' : '#fff') + '">' +
          '<option value="">mán?</option>' + MONS.map((m, i) => '<option value="' + (i + 1) + '"' + (curMon === i + 1 ? ' selected' : '') + '>' + m + '</option>').join('') + '</select>';
        rep += (rep ? '<br>' : '') + '<span class="_bkc-yrtxt" title="Brunakerfisskýrsla ' + esc(d.year || y) + ' (PDF) · ' + esc(d.doc_date ? fmtDags(d.doc_date) : 'mánuð vantar') + (d.source ? ' · ' + esc(d.source) : '') + '"><b>Skýrsla</b>' + (curMon ? ' · ' + MONS[curMon - 1] + '.' : '') + '</span>' + (curMon ? sj(monSel) : monSel) +
          (url ? '<a class="_bkc-act _ghost" href="' + esc(url) + '" target="_blank" rel="noopener">Opna</a>' : '') +
          (url ? '<button type="button" class="_bkc-act" data-docsend="' + d.id + '" data-sendkind="brunakerfi" style="background:#0f766e" title="Senda í tölvupósti">📧 Senda</button>' : '') +
          sj('<button type="button" class="_bkc-act _x" data-docdel="' + d.id + '" title="Aftengja þetta skjal (röng skrá) — skráin sjálf helst í Drive">× aftengja</button>');
      });
      if (!rep) rep = '<span class="_bkc-yrmiss">' + (y === NOW ? 'engin skoðunarskýrsla enn — ＋ Ný skoðunarskýrsla hér að neðan' : 'vantar skýrslu') + '</span>';
      // ── reikningur-lína ────────────────────────────────────────────────
      // 2026-09-10 (Agnar: „reyna að hafa þetta eins stílhreint og skýrt og
      // hægt er"). Fyrri útgáfa límdi saman texta og skjöl og gat sagt
      // „enginn reikningur skráður í appinu" og talið upp reikning Í SÖMU
      // LÍNU. Nú er byggt upp úr bitum: vanti-textinn birtist AÐEINS þegar
      // ekkert er til. Ein staðhæfing per línu.
      const invBitar = [];
      if (inv) {
        const lab = invLabel(inv);
        const owner = (fin && fin._inv === inv) ? fin : draft;
        // Handtengdur reikningur má alltaf vera aftengjanlegur — annars situr
        // röng tenging föst og eina leiðin til baka er að láta forrita hana burt.
        const handtengt = !!(window.BrunakerfiReikningur && BrunakerfiReikningur.getInvLink && BrunakerfiReikningur.getInvLink(C.co.id, y));
        invBitar.push('<span class="_bkc-yrtxt"><b>' + esc(inv.num || 'reikningur') + '</b>' + (inv.samtals ? ' · ' + fmtKr(+inv.samtals) : '') + ' · <span class="_bkc-invst _' + lab + '">' + lab + '</span></span>' +
          (owner ? '<button type="button" class="_bkc-act _ghost" data-invpdf="' + owner.id + '" title="Opna reikninginn (PDF)">🧾 Reikningur</button>' : '') +
          (handtengt ? sj('<button type="button" class="_bkc-act _x" data-invunlink="' + y + '" title="Aftengja handtengda reikninginn — reikningurinn sjálfur helst óbreyttur">× aftengja</button>') : ''));
      }
      if (invSkjol.length) {
        const nafnA = d => d.invoice_number || ('Reikningur ' + (d.year || y));
        // Aðal = það sem Agnar valdi; annars nýjasta skjalið (dags, svo id).
        const valid = adalReikn(C.co.id, y);
        const radad = invSkjol.slice().sort((a, b) => String(b.doc_date || '').localeCompare(String(a.doc_date || '')) || b.id - a.id);
        const d = radad.find(x => x.id === valid) || radad[0];
        const u = driveUrl(d.drive_file_id) || storageUrl(d.storage_path);
        // Eitt skjal: nafnið feitletrað. Fleiri: nafnið ER valið — listi í
        // stað auka-raða, svo línan sé alltaf ein og takkarnir einir.
        const heiti = invSkjol.length > 1
          ? '<select class="_bkc-adalsel" data-year="' + y + '" title="' + invSkjol.length + ' reikningsskjöl á árinu — veldu aðal" style="border:1px solid #d0d4da;border-radius:8px;padding:5px 7px;font:inherit;font-size:12.5px;font-weight:700;background:#fff">' +
              radad.map(x => '<option value="' + x.id + '"' + (x.id === d.id ? ' selected' : '') + '>' + esc(nafnA(x)) + '</option>').join('') + '</select>'
          : '<b>' + esc(nafnA(d)) + '</b>';
        invBitar.push('<span class="_bkc-yrtxt" title="' + esc(nafnA(d)) + ' (PDF)' + (d.doc_date ? ' · ' + esc(fmtDags(d.doc_date)) : '') + '">' + heiti + '</span>' +
          (u ? '<a class="_bkc-act _ghost" href="' + esc(u) + '" target="_blank" rel="noopener">Opna</a>' : '') +
          (u ? '<button type="button" class="_bkc-act _ghost" data-docsend="' + d.id + '" data-sendkind="reikningur" title="Senda reikninginn í tölvupósti">📧 Senda</button>' : '') +
          sj('<button type="button" class="_bkc-act _x" data-docdel="' + d.id + '" title="Aftengja þetta skjal — skráin sjálf helst í Drive">× aftengja</button>'));
      }
      // Vanti-textinn er VARASVAR — hann á aldrei að standa við hliðina á
      // reikningi sem er til.
      if (!invBitar.length) {
        invBitar.push('<span class="_bkc-yrmiss">' + (fin ? 'vantar reikning — stofnast með „Stofna drög" í stöðulínunni efst' : draft ? 'kemur þegar skýrslan er kláruð' : 'enginn reikningur skráður') + '</span>');
      }
      // `<br>` gerir EKKERT inni í _bkc-yrbody — hún er flex-kassi, svo tveir
      // reikningar sama árs runnu saman í eina línu sem vafðist í miðju
      // („R-107260 … R-107337 … Senda ×"). Hver færsla fær sína eigin röð.
      const invHtml = invBitar.length > 1
        ? invBitar.map(x => '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;width:100%">' + x + '</div>').join('')
        : invBitar.join('');
      {
      }
      // Opið sjálfgefið: líðandi ár og nýjasta árið með gögnum. Val notandans (smellur á hausinn) lifir yfir endurteikningar.
      const nyjastMedGogn = yrs.find(a => C.reports.some(r => +r.year === a) || oldDocs.some(d => +d.year === a));
      const opid = y === NOW ? true : ((y in _arOpid) ? _arOpid[y] : (y === nyjastMedGogn && !hetjaHefurGogn));
      const _html = '<div class="_bkc-yr' + (opid ? '' : ' _lokad') + (_arMeira[y] ? ' _meira' : '') + '" data-ar="' + y + '">' +
        '<div class="_bkc-yrhd" data-arhaus="' + y + '" title="Smelltu til að ' + (opid ? 'fella saman' : 'opna') + '"><span class="_bkc-yrlbl _' + pc + '">' + y + '</span><span class="_bkc-st _bkc-pill _' + pc + '">' + pill + '</span>' + (reps.length + docs.length > 1 ? '<small>' + (reps.length + docs.length) + ' skýrslur</small>' : '') +
          '<span class="_bkc-yrsp"></span><button type="button" class="_bkc-meira" data-armeira="' + y + '" title="Sjaldgæfar aðgerðir: breyta mánuði · aftengja skjal · breyta skýrslu">⋯</button><span class="_bkc-ork">▾</span></div>' +
        '<div class="_bkc-yrrow">' + dot(hasRep) + tag('SKÝRSLA') + '<div class="_bkc-yrbody">' + rep + '</div></div>' +
        '<div class="_bkc-yrrow">' + dot(hasInv) + tag('REIKNINGUR') + '<div class="_bkc-yrbody">' + invHtml + '</div></div>' +
      '</div>';
      // hasInv: hetjan teiknaði reikningsröð sjálf (invBitar). 291 les þetta og
      // sleppir sinni eigin röð — sjá athugasemdina við #_bkc-heroinv hér að neðan.
      return { y, html: _html, pill, pc, fin, draft, hasInv: !!inv, hefur: !!(fin || draft || docs.length), skjol: docs, skjalInv: invSkjol };
    });
    // 21.09.2026 (Agnar: „similar approach as slökkvikerfi"): skoðun ÁRSINS er aðalatriðið efst — eitt spjald með stöðu,
    // skýrslu, reikningi og EINNI aðalaðgerð (sama mynstur og 🍳 í 386). Sagan er aukaatriði fyrir neðan, samanfelld.
    const hetja = yearBlocks.find(b => b.y === NOW) || null;
    // 30.11.2026 (Agnar, Center Hótel – Grandi: „fyrirtæki sem voru skoðuð fyrr á árinu í gamla kerfinu, þá kemur inn … eins og það
    // sé eftir að skoða, en mætti uppfæra stöðuna þarna, svo það verði ekki ruglingur"): skýrsluskjal ÁRSINS úr eldra kerfi
    // (customer_documents, engin röð í brunakerfi_skyrslur) og reikningsskjal ársins (t.d. Stólpa-reikningur) ERU skoðun ársins.
    // Hausinn vinstra megin sagði það þegar („Skýrsla og reikningur"), en plöturnar hægra megin, tóma blaðið og takkarnir sögðu
    // „Skýrsla vantar · enginn reikningur · Byrja skoðun". Nú segir allt sömu sögu. Gamla skjalið er EKKI dregið inn í rammann
    // (ákvörðun Agnars 30.09.2026 stendur) — aðeins staðan og takki sem opnar það. App-skýrsla ársins gengur alltaf fyrir.
    const eldra = (function () {
      if (C.reports.some(r => +r.year === NOW)) return null;
      const sk = ((hetja && hetja.skjol) || [])[0] || null, inv = (hetja && hetja.skjalInv) || [];
      if (!sk && !inv.length) return null;
      const bk0 = ((window.AppSettings && AppSettings.path && AppSettings.path('brunakerfi_customers')) || {})[String(C.co.id)];
      const sid = bk0 && typeof bk0 === 'object' && String(bk0.last_inspected || '').slice(0, 4) === String(NOW) ? String(bk0.last_inspected).slice(0, 10) : '';
      // áskriftarkortið ber skoðunardaginn; skjalið sjálft ber oft aðeins mánuðinn (1. dag mánaðar) — þá sést mánuður/ár
      const dm = sk && /^\d{4}-\d{2}/.test(String(sk.doc_date || '')) ? String(sk.doc_date).slice(5, 7) + '/' + String(sk.doc_date).slice(0, 4) : '';
      const upph = inv.reduce((t, d) => t + (+d.amount || 0), 0);
      return { sk, inv, url: sk ? (driveUrl(sk.drive_file_id) || storageUrl(sk.storage_path)) : '', dagsTxt: sid ? fmtDags(sid) : dm, upph,
        invNr: inv.map(d => d.invoice_number || 'reikningur').join(' + '),
        invTxt: inv.length ? inv.map(d => d.invoice_number || 'reikningur').join(' + ') + (upph ? ' · ' + fmtKr(upph) : '') + (inv.every(d => d.stolpi_stada === 'greitt') ? ' · greitt' : '') : '' };
    })();
    const fyrriAr = yearBlocks.filter(b => b.y !== NOW);
    const yearRows = fyrriAr.map(b => b.html).join('');
    const addFileStrip =
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px dashed #d7dade;font-size:12.5px;color:#59606c">' +
        '＋ Bæta við:' +
        '<select id="_bkc-addkind" style="border:1px solid #d0d4da;border-radius:8px;padding:6px 8px;font:inherit;font-size:12.5px">' +
          '<option value="brunakerfi">Skýrslu</option><option value="reikningur">Reikningi</option>' +
        '</select>' +
        '<select id="_bkc-addyear" style="border:1px solid #d0d4da;border-radius:8px;padding:6px 8px;font:inherit;font-size:12.5px">' +
          (function () { const y = new Date().getFullYear(); let o = ''; for (let i = Ar.kassaLok(); i >= y - 6; i--) o += '<option' + (i === y ? ' selected' : '') + '>' + i + '</option>'; return o; })() +
        '</select>' +
        '<label class="_bkc-act _ghost" style="cursor:pointer">📎 Velja PDF<input type="file" id="_bkc-addfile" accept="application/pdf" style="display:none"></label>' +
        // Reikningur sem er ÞEGAR til í appinu þarf enga skrá — bara númer.
        // Reiturinn birtist aðeins þegar „Reikningi" er valið, svo röndin sé
        // jafn stutt og áður í daglegri notkun.
        '<span id="_bkc-linkwrap" style="display:none;align-items:center;gap:6px">' +
          '<span style="color:#9aa2ae">eða tengja nr.</span>' +
          '<input id="_bkc-linknum" type="text" placeholder="R-000651" style="width:104px;border:1px solid #d0d4da;border-radius:8px;padding:6px 8px;font:inherit;font-size:12.5px">' +
          '<button type="button" class="_bkc-act _ghost" id="_bkc-linkgo">🔗 Tengja</button>' +
        '</span>' +
        '<span id="_bkc-addstatus" style="color:#8b93a1"></span>' +
      '</div>';

    // Skýrslan sem liggur efst í vinstri dálknum: LOKIÐ-skýrsla ársins fyrst,
    // annars nýjasta skjalið sem á sér slóð.
    let skyrslaSrc = '', skyrslaNafn = '';
    (function () {
      const finNow = C.reports.find(r => +r.year === NOW && r.status === 'final') || C.reports.find(r => r.status === 'final');
      const doc = finNow && finNow.doc_id ? C.docs.find(d => d.id === finNow.doc_id) : null;
      if (doc) { skyrslaSrc = driveUrl(doc.drive_file_id) || storageUrl(doc.storage_path); skyrslaNafn = 'úttekt ' + (finNow.uttekt_nr || finNow.year || ''); }
      // 30.09.2026 (Agnar: „tharft ekkert ad syna gomlu tegundina · bara nyja toma
      // fyrir naestu skodun"). Hér var áður varaleið sem greip nýjasta INNFLUTTA
      // skjalið úr Drive. Þau eru gömul, skönnuð og bera hvorki verð né reiti —
      // spjaldið sýndi þau samt og hausinn bar bara ártal. Þau eru ekki lengur
      // dregin hingað; sé engin app-skýrsla til stendur reiturinn tilbúinn fyrir
      // NÆSTU skoðun í staðinn. Gömlu skjölin eru áfram öll undir „Fyrri ár".
    })();

    // verð / reikningsyfirlit
    // 01.10.2026: „Þar af nýtt" stýrir vörulínunum (273 samraemaNytt) — vistað aðeins ef línur breyttust
    try {
      const _bks = window.BrunakerfiSkyrsla;
      if (_bks && _bks.samraemaNytt) C.reports.forEach(r => {
        if (!(r && r.data)) return;
        // „Þar af nýtt" — og (27.11.2026) skoðunarlínur ólokinna draga fylgja talda búnaðinum strax við opnun;
        // lokin skýrsla er aldrei snert við hleðslu, svo sendir reikningar haggast ekki. Drög sem bera ENGA línu eru
        // heldur ekki fyllt við það eitt að opna félagið (gömul, yfirgefin drög) — þau fyllast við fyrstu talningu.
        const medSk = r.status !== 'final' && !!(r.data.verd && Array.isArray(r.data.verd.linur) && r.data.verd.linur.length);
        const samr = _bks.samraemaNytt(C.co, r, medSk);
        const rodun = _bks.radaLinum ? _bks.radaLinum(r.data.verd && r.data.verd.linur) : false;    // skoðun → vörur → vinna → akstur
        if (!samr && !rodun) return;
        // lykkjuvörn: SAMA niðurstaða er ekki vistuð aftur innan mínútu (t.d. ef vistun festist ekki og næsta
        // endurteikning les gömlu línurnar á ný) — annars gæti hver endurteikning vakið nýja skrift
        const sig = JSON.stringify(((r.data.verd && r.data.verd.linur) || []).map(l => [l.name, l.qty]));
        const f = _nyttSamr[r.id];
        if (f && f.sig === sig && Date.now() - f.t < 60000) return;
        _nyttSamr[r.id] = { sig, t: Date.now() };
        vistaSidar(r);
      });
    } catch (_) {}
    // 23.10.2026: óloki drög þessa árs sýna línuritilinn þótt engar línur séu komnar — „＋ Byrja skoðun" stofnar nú tóm drög án þess að
    // opna formið, og ritillinn (fastar línur, ＋ Vara/Þjónusta/Vinna) er þá eina leiðin til að setja verð á keyptan hlut héðan.
    const verds = C.reports.map(r => ({ r, v: verdOf(r) })).filter(x => x.v.lines > 0 || (x.r.status !== 'final' && +x.r.year === NOW));
    const verdSum = verds.reduce((a, x) => a + x.v.total, 0);
    // 30.09.2026 (Agnar: „þetta er hræðileg samantektar reikningagerð"). Spjaldið
    // sýndi EINA tölu per úttekt og ekkert annað — hvorki hvað var rukkað né hvað
    // vantaði, og engin leið héðan til að bæta við lið. Nú fylgja línurnar með og
    // ritillinn er einum smelli í burtu. Taflan heldur sér óbreytt að öðru leyti
    // svo breiddin haggist ekki (Stöðugt viðmót).
    const linurOf = (r) => ((r.data && r.data.verd && r.data.verd.linur) || []);
    // Akstur gleymdist kerfisbundið af því að liðurinn var ekki til í verðlistanum
    // (lagað í 273 sama dag). Merkjum þær skýrslur sem hann vantar enn á — það er
    // eina leiðin til að sjá gömlu skýrslurnar sem fóru út án hans.
    const vantarAkstur = (r) => !linurOf(r).some(l => /akstur/i.test(String(l.name || '')));
    const vantarSkyrsla = (r) => !linurOf(r).some(l => /sk[ýy]rslu|samantekt/i.test(String(l.name || '')));
    // B29 (Agnar 30.09: „virðist ekki virka að láta Akstur og Vinnu vera fasta línu"): föstu línurnar (link 'fast' í
    // verðlistanum, sama geymsla og 273 priceItems) bætast ekki sjálfkrafa á skýrslu sem þegar á línur — hér er þeim boðið.
    const verdlisti = (function () {
      let l = null;
      try { l = window.AppSettings && AppSettings.path && AppSettings.path('brunakerfi_verdlisti'); } catch (_) {}
      if (!l) { try { l = JSON.parse(localStorage.getItem('brunakerfi_verdlisti') || 'null'); } catch (_) {} }
      return (l && Array.isArray(l.items)) ? l.items : (Array.isArray(l) ? l : []);
    })();
    const normN = x => String(x || '').toLowerCase().replace(/[^a-záðéíóúýþæö0-9]+/g, ' ').trim();
    // 01.10.2026 (Agnar: „velja Vöru eða þjónustu lið" · „tenging við þar af nýtt"). Tegund línu kom ÁÐUR aðeins
    // úr ágiskun á heitinu („skynjari" → Vara). Nú ber línan sína tegund (l.teg, úr verðlistanum eða valin hér) —
    // ágiskunin er aðeins fyrir eldri línur. Smellur á merkið skiptir á milli Vöru og Þjónustu.
    const BKS = window.BrunakerfiSkyrsla || {};
    const tegLinu = (l) => {
      const n = String(l.name || '');
      if (l.teg === 'vara' || l.teg === 'thjonusta') return l.teg;
      if (l.teg === 'vinna') return 'thjonusta';   // 01.10.2026: vinnulína er þjónusta á reikningnum, merkið segir Vinna
      if (!n.trim()) return 'thjonusta';
      return BKS.tegAgiskun ? BKS.tegAgiskun(n) : (/n[ýy]r|uppsett|skynjari|skipt/i.test(n) ? 'vara' : 'thjonusta');
    };
    const tegMerki = (l) => {
      const n = String(l.name || '');
      if (/akstur/i.test(n)) return 'Akstur';
      if (/sk[ýy]rslu|samantekt/i.test(n)) return 'Skýrsla';
      if (l.teg === 'vinna') return 'Vinna';
      return tegLinu(l) === 'vara' ? 'Vara' : (/^\s*vinna/i.test(n) ? 'Vinna' : 'Skoðun');
    };
    const verdlistiTeg = (function () {
      try { if (BKS.verdlistiMedTegund) return BKS.verdlistiMedTegund(); } catch (_) {}
      return verdlisti.map(it => ({ name: it.name, price: num(it.price) || 0, link: it.link || '', teg: it.teg || tegLinu({ name: it.name }) }));
    })();
    // 02.10.2026 (Agnar: „bæta við annari ótengdri vöru, sem ég get skrifað sjálfur og ráðið verðinu"): neðst í
    // listanum er lína utan verðlistans — tegundin föst (Vara/Þjónusta), heiti og verð skrifuð í línuna sjálfa.
    const lidaVal = (teg, merki) => {
      const lidir = verdlistiTeg.map((it, ix) => ({ it, ix })).filter(x => x.it.name && x.it.teg === teg);
      return '<select class="_bkc-act _ghost b274-lidval" data-vlid="' + teg + '" title="Bæta við ' + merki.toLowerCase() + ' úr verðlistanum — eða skrifa sjálf/ur">' +
        '<option value="">＋ ' + merki + '</option>' +
        lidir.map(x => '<option value="' + x.ix + '">' + esc(x.it.name) + ' · ' + fmtKr(x.it.price) + '</option>').join('') +
        '<option value="ny">✎ Önnur ' + merki.toLowerCase() + ' — skrifa heiti og verð sjálf/ur</option></select>';
    };
    // „Þar af nýtt" í skýrslunni × vara tengd „Nýtt: …" í verðlistanum → lína sem vantar eða magn sem stemmir ekki
    // „Reykskynjari optískur XP95" = „Optiskur Reykskynjari XP95": orðaröð og broddstafir skipta ekki máli
    const lidLykill = x => normN(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ð/g, 'd').replace(/þ/g, 'th').replace(/æ/g, 'ae').split(' ').filter(Boolean).sort().join(' ');
    const nyttSemVantar = (r) => {
      let ur = [];
      try { ur = BKS.nyttLinur ? BKS.nyttLinur(C.co, r) : []; } catch (_) { ur = []; }
      const linur = linurOf(r);
      return ur.map(nl => {
        const ix = linur.findIndex(l => lidLykill(l.name) === lidLykill(nl.name));
        if (ix < 0) return { ny: true, nl };
        return (num(linur[ix].qty) || 0) !== (num(nl.qty) || 0) ? { ny: false, nl, ix, var: num(linur[ix].qty) || 0 } : null;
      }).filter(Boolean);
    };
    const fastarSemVantar = (r) => {
      const heiti = linurOf(r).map(l => normN(l.name));
      const ur = verdlisti.filter(it => it.link === 'fast' && it.name && heiti.indexOf(normN(it.name)) < 0).map(it => ({ name: it.name, price: num(it.price) != null ? String(num(it.price)) : '' }));
      if (!verdlisti.length) { if (vantarAkstur(r)) ur.push({ name: 'Akstur', price: '3000' }); if (vantarSkyrsla(r)) ur.push({ name: 'Samantekt og gerð skoðunarskýrslu', price: '16670' }); }
      return ur;
    };
    // Ritill, ekki tafla: hver lína er reitir sem má breyta beint hér.
    // fall (27.11.2026) svo línurnar megi endurteikna á staðnum þegar búnaður er talinn á blaðinu — sjá endurteiknaLinur
    const smidaVerdHtml = () => verds.length ?
      verds.map(x =>
        '<div data-vrep="' + esc(x.r.id) + '">' +
        '<div style="font-size:11.5px;font-weight:800;color:#59606c;padding:2px 0 8px">' +
          esc(x.r.uttekt_nr || '—') + ' · ' + esc(x.r.year || '') +
          (x.r.status === 'final' ? '' : ' <span style="color:#8a6100">(drög)</span>') +
        '</div>' +
        '<div data-avrep="' + esc(x.r.id) + '"></div>' +   // 09.12.2026: afsláttarhópur félagsins (554)
        '<div class="_bkc-vh"><span>Liður</span><span style="text-align:right">Fj.</span><span>Tegund</span><span style="text-align:right">Per stk</span><span style="text-align:right">Vsk</span><span style="text-align:right">Afsl.</span><span style="text-align:right">Samtals</span><span></span></div>' +
        linurOf(x.r).map((l, i) =>
          '<div class="_bkc-vr">' +
            '<input class="_bkc-vin" data-vk="name" data-vi="' + i + '" value="' + esc(l.name || '') + '" title="' + esc(l.name || '') + '" placeholder="Lýsing">' +
            '<input class="_bkc-vin" data-vk="qty" data-vi="' + i + '" inputmode="numeric" value="' + esc(l.qty == null ? '' : l.qty) + '" style="text-align:center">' +
            '<button type="button" class="_bkc-vteg' + (tegLinu(l) === 'vara' ? ' _vara' : '') + (tegMerki(l) === 'Vinna' ? ' _vinna' : '') + '" data-vteg="' + i + '" title="Tegund línu — smelltu til að skipta: Skoðun → Vara → Vinna">' + tegMerki(l) + '</button>' +
            '<input class="_bkc-vin" data-vk="price" data-vi="' + i + '" inputmode="decimal" value="' + esc(l.price == null ? '' : fmtInn(l.price)) + '" style="text-align:right">' +
            '<span class="_bkc-vvsk">' + VAT_PCT + '%</span>' +
            '<input class="_bkc-vin" data-vk="afsl" data-vi="' + i + '" inputmode="decimal" placeholder="0" value="' + esc(l.afsl == null ? '' : l.afsl) + '" style="text-align:center;color:#b3341a;font-weight:700">' +
            '<span class="_bkc-vsum" data-vsum="' + i + '">' + fmtKr(vLina(l)) + '</span>' +
            '<button type="button" class="_bkc-vx" data-vdel="' + i + '" title="Eyða línunni">✕</button>' +
          '</div>').join('') +
        // B25 (Agnar 30.09): sjálfgefnu línurnar — vanti þær er einn smellur í að bæta þeim við (verð úr verðlistanum), ekki bara viðvörun
        (function () { const fv = fastarSemVantar(x.r); return fv.length ? '<div class="b274-vantar"><span>Fastar línur sem vantar:</span>' +
          fv.map(it => '<button type="button" class="_bkc-act _ghost" data-vfn="' + esc(it.name) + '" data-vfp="' + esc(it.price) + '" title="Bæta við ' + esc(it.name) + ' ×1 á verðlistaverði">＋ ' + esc(it.name) + ' ×1</button>').join('') + '</div>' : ''; })() +
        (function () { const nv = nyttSemVantar(x.r); return nv.length ? '<div class="b274-vantar b274-nytt"><span>Þar af nýtt:</span>' +
          nv.map(v => v.ny
            ? '<button type="button" class="_bkc-act _ghost" data-vnn="' + esc(v.nl.name) + '" data-vnq="' + esc(v.nl.qty) + '" data-vnp="' + esc(v.nl.price) + '" data-vnt="' + esc(v.nl.teg || 'vara') + '" title="Bæta við ' + esc(v.nl.name) + ' × ' + esc(v.nl.qty) + ' (nýtt í skýrslunni)">＋ ' + esc(v.nl.name) + ' ×' + esc(v.nl.qty) + '</button>'
            : '<button type="button" class="_bkc-act _ghost" data-vnu="' + v.ix + '" data-vnq="' + esc(v.nl.qty) + '" title="Skýrslan segir ' + esc(v.nl.qty) + ' ný — línan segir ' + v.var + '">↻ ' + esc(v.nl.name) + ': ' + v.var + ' → ' + esc(v.nl.qty) + '</button>').join('') + '</div>' : ''; })() +
        '<div class="b274-baeta">' +
          '<button type="button" class="_bkc-act _ghost" data-vadd="1">＋ Auð lína</button>' +
          lidaVal('vara', 'Vara') + lidaVal('thjonusta', 'Þjónusta') +
          // 01.10.2026 (Agnar: „vantar eiginlega að setja inn + vinna"): vinnuliðir reikningsins eru frjáls lýsing
          // („Bæta við skynjurum í bakhús 3 stk í 11m hæð") — ágiskun á heitinu gerði þá að Vöru og færði línuna í Vörur
          '<button type="button" class="_bkc-act _ghost" data-vvinna="1" title="Ný vinnulína — skrifaðu lýsinguna; tímaverð úr verðlistanum">＋ Vinna</button>' +
        '</div>' +
        '</div>').join('')
      // 30.09.2026 (Agnar: „skil ekki alveg hvað er í gangi þarna"). Textinn sagði
      // ALLTAF „smelltu á ✏️ Kostnaðarliðir" — en sá takki er aðeins teiknaður þegar
      // app-skýrsla er til (newest). Á félagi sem á bara innflutt PDF úr Drive vísaði
      // hann því á takka sem var hvergi á skjánum. Verðlínur búa inni í app-skýrslu;
      // skannað skjal ber engar. Textinn segir það núna í stað þess að gefa fyrirmæli
      // sem ekki er hægt að fylgja.
      : (newest
          ? '<div class="_bkc-empty">Engar verðlínur enn — smelltu á „✏️ Kostnaðarliðir" hér fyrir neðan.</div>'
          : (eldra && eldra.sk
              ? '<div class="_bkc-empty">Skoðun ' + NOW + ' var gerð í eldra kerfi' + (eldra.invTxt ? ' — reikningur ' + esc(eldra.invTxt) : '') + '. Engar línur hér; skjölin eru í „Skjöl og viðhengi“ hér fyrir neðan.</div>'
              : '<div class="_bkc-empty">Útreikningarnir bíða í skoðunarskýrslunni.<br><button type="button" class="_bkc-act" id="_bkc-verdny" style="background:#141619;margin-top:9px">＋ Byrja skoðun ' + NOW + '</button></div>'));
    const verdHtml = smidaVerdHtml();

    // búnaðarskrá úr nýjustu skýrslu
    let bunHtml = '<div class="_bkc-empty">Engin skýrsla enn — búnaðarskráin fyllist sjálfkrafa úr fyrstu skoðunarskýrslu.</div>';
    if (newest && newest.data && newest.data.bunadur) {
      const s = newest.data;
      const rows = (s.bunadur || []).map((b, i) => {
        const sam = (+b.iLagi || 0) + (+b.ekki || 0);
        if (!sam && !(+b.vantar || 0)) return '';
        return '<tr><td style="font-weight:600">' + esc(b.label || BUN_LABELS[i] || '') + '</td>' +
          '<td style="text-align:center;font-weight:700">' + sam + '</td>' +
          '<td style="text-align:center;color:#1f8a4c">' + (b.iLagi || 0) + '</td>' +
          '<td style="text-align:center;color:' + ((+b.ekki || 0) > 0 ? '#c93c1d;font-weight:700' : '#16181c') + '">' + (b.ekki || 0) + '</td>' +
          '<td style="text-align:center;color:' + ((+b.vantar || 0) > 0 ? '#b07a10;font-weight:700' : '#16181c') + '">' + (b.vantar || 0) + '</td></tr>';
      }).join('');
      const st = s.stod || {};
      bunHtml =
        '<table class="_bkc-tbl"><thead><tr><th>Búnaður</th><th style="text-align:center">Samtals</th><th style="text-align:center">Í lagi</th><th style="text-align:center">Ekki</th><th style="text-align:center">Vantar</th></tr></thead><tbody>' +
        (rows || '<tr><td colspan="5" class="_bkc-empty">Engir teljarar skráðir í skýrslunni.</td></tr>') + '</tbody></table>' +
        '<div style="font-size:12px;color:#59606c;margin-top:8px;line-height:1.6">' +
          (st.gerd ? '<b>Kerfisgerð:</b> ' + esc(st.gerd) + (st.fjoldi ? ' · ' + esc(st.fjoldi) + ' rásir/slaufur' : '') + '<br>' : '') +
          (st.tegund ? '<b>Tegund búnaðar:</b> ' + esc(st.tegund) + '<br>' : '') +
          (st.fjargaesla ? '<b>Fjargæsla:</b> ' + esc(st.fjargaesla) : '') +
        '</div>';
    }

    // ── MIÐJAN Í BRUNASTÁLI C (30.09.2026, Agnar: „hannað þessa síðu betur, verðútreikningarnir kjánalegir og hrátt …
    // svipuðum gír og ársskoðun úttekt · efri og neðri eiga að vera eins, miðjan mismunandi eftir tegund úttektar")
    // Sama umgjörð og slökkvitækja-úttektin (403/404): tvö stálspjöld hlið við hlið — vinstra = skoðunin og blaðið
    // sjálft (ramminn ÓSNERTUR, Agnar: „ekki breyta skjalinu sjálfu sem er innan í rammanum"), hægra = skýrsla og
    // reikningur með reitum og línum reiknings sem tafla. SÖMU auðkenni og hlustanir og áður (#_bkc-note, #_bkc-new,
    // #_bkc-heroinv, [data-vrep], ._bkc-reikn, #_bkc-vlist, #_bkc-repbig, #_bkc-addtog …) — aðeins umgjörðin er ný.
    // Mockup: Design-strigi spjald K (scratchpad k/mockup-K-brunakerfi.html).
    const repNow = C.reports.find(r => +r.year === NOW && r.status === 'final') || C.reports.find(r => +r.year === NOW) || null;
    // „Í vinnslu"-vísirinn (02.10.2026, Agnar: „just some blue light indicator that this is work in process … have it in
    // both sides"): sama lítla plata og á slökkvitækja-hliðinni (165/412). Sama heimild og hakið á Brunakerfis skoðun
    // (385/388): brunakerfi_customers[fid].in_progress_year = árið, -1 = handvirkt slökkt. Drög ársins → logar og læst.
    // Aðeins fyrir fyrirtæki á áskriftarlistanum — vistun utan hans myndi búa til færslu og setja það þögult í þjónustu.
    const bkSt = ((window.AppSettings && AppSettings.path && AppSettings.path('brunakerfi_customers')) || {})[String(C.co.id)];
    const vHand = !!(bkSt && typeof bkSt === 'object' && (window.Ar && Ar.iVinnslu ? Ar.iVinnslu(bkSt.in_progress_year, Math.max(+String(bkSt.last_inspected || '').slice(0, 4) || 0, ...C.reports.filter(r => r.status === 'final').map(r => +r.year || 0))) : +bkSt.in_progress_year === NOW));
    const vDrog = !vHand && !!(repNow && repNow.status !== 'final');
    const vinnslaVisir = () => (bkSt == null && !vDrog) ? '' :
      '<button type="button" class="b274-vinnsla' + (vHand || vDrog ? ' on' : '') + '" data-bkc-vinnsla="' + (vHand ? 'af' : 'a') + '"' + (vDrog ? ' disabled' : '') +
      ' aria-pressed="' + (vHand || vDrog) + '" title="' + (vDrog ? 'Í vinnslu — skýrsla ársins er hafin' : vHand ? 'Í vinnslu — smelltu til að taka af' : 'Merkja í vinnslu') + '"><i aria-hidden="true"></i>Í vinnslu</button>';
    const meta = (repNow && repNow.data && repNow.data.meta) || {};
    // 29.11.2026 (Agnar: „lesa einingarnar úr öllum 2026 … þær eiga ekkert að breytast"): einingafjöldinn og búnaðarstikan
    // koma úr BESTU skýrslu sem ber búnað (nýrra ár fyrst, final fyrir drögum) — ekki endilega repNow, sem getur verið tóm
    // drög líðandi árs. repNow stýrir áfram titli, dags og „í vinnslu"-vísi. Þannig hverfur talan ekki þegar drög bætast efst.
    const bunSum = (r) => ((r && r.data && Array.isArray(r.data.bunadur)) ? r.data.bunadur : []).reduce((t, b) => t + (+((b || {}).iLagi) || 0) + (+((b || {}).ekki) || 0), 0);
    const einRep = C.reports.filter((r) => bunSum(r) > 0).sort((a, b) => (+b.year - +a.year) || ((b.status === 'final' ? 1 : 0) - (a.status === 'final' ? 1 : 0)))[0] || repNow;
    const bun = ((einRep && einRep.data && einRep.data.bunadur) || []).map((x, i) => ({ label: x.label || BUN_LABELS[i] || '', n: (+x.iLagi || 0) + (+x.ekki || 0) })).filter(x => x.n > 0);
    const einingar = bun.reduce((t, x) => t + x.n, 0);
    // 09.10.2026 (Agnar: „leyfa mér að setja inn 91 einingar frá einhverjum stað svo það sjáist á rauða bannerinum og á
    // yfirlitssíðunni"): einingafjöldi ÁSKRIFTARKORTSINS (brunakerfi_customers[fid].unit_count) — sama tala og rauða flísin
    // (386) og Kerfin-taflan (385/388) lesa þegar engin skýrsla er til. Skýrslan gengur fyrir þegar hún er til; þá sést
    // kortstalan í titlinum á ✎ og ≠ ef hún stangast á. Ritun aðeins fyrir félag á áskriftarlistanum (sjá vinnslaVisir).
    const askriftEin = bkSt && typeof bkSt === 'object' && +bkSt.unit_count > 0 ? +bkSt.unit_count : 0;
    const einSyn = einingar || askriftEin;
    const einL = einingar ? 'einingar í kerfinu' : askriftEin ? 'einingar · áskriftarkort' : 'engin skoðun enn';
    const einTakki = bkSt == null ? '' : '<button type="button" class="e" data-bkc-einingar="' + askriftEin + '" title="' + esc((askriftEin ? 'Áskriftarkort: ' + askriftEin + ' einingar' : 'Enginn einingafjöldi á áskriftarkorti') + (einingar && askriftEin && einingar !== askriftEin ? ' · skýrslan segir ' + einingar : '') + ' — smelltu til að breyta') + '">✎' + (einingar && askriftEin && einingar !== askriftEin ? ' ≠' : '') + '</button>';
    const litur = l => /reyk/i.test(l) ? '#38bdf8' : /hita/i.test(l) ? '#f97316' : /handbo/i.test(l) ? '#2563eb' : /bj[öo]ll|s[íi]ren/i.test(l) ? '#dc2626' : /rafhl/i.test(l) ? '#f6b545' : '#9ca3af';
    const stika = bun.length
      ? '<div class="b274-stika" role="img" aria-label="' + esc(bun.map(x => x.label + ' ' + x.n).join(', ')) + '">' + bun.map(x => '<i style="flex:' + x.n + ';background:' + litur(x.label) + '"></i>').join('') + '</div>' +
        '<div class="b274-legend">' + bun.map(x => '<span><i style="background:' + litur(x.label) + '"></i>' + esc(x.label) + ' <b>' + x.n + '</b></span>').join('') + '</div>'
      : '';
    const pc = hetja ? hetja.pc : 'miss';
    const pillTxt = hetja ? hetja.pill : 'Óskoðað';
    const led = pc === 'ok' ? 'g' : pc === 'warn' ? 'y' : 'r';
    const bladHtml = (repNow && repNow.data && window.BrunakerfiSkyrsla && BrunakerfiSkyrsla.renderSheet) ? (function () { try { return BrunakerfiSkyrsla.renderSheet(co, repNow); } catch (e) { console.warn('[bkc] renderSheet', e); return ''; } })() : '';
    const repUrl = (function () { const d = repNow && repNow.doc_id ? C.docs.find(x => x.id === repNow.doc_id) : null; return d ? (driveUrl(d.drive_file_id) || storageUrl(d.storage_path)) : ''; })();
    const hasVerd = verds.length > 0;
    const anVsk = verds.reduce((t, x) => t + x.v.sum, 0);
    const afslSum = verds.reduce((t, x) => t + (x.v.afsl || 0), 0);
    const reikn = repNow && repNow._inv ? repNow._inv : null;
    // 02.12.2026 (Agnar, örvamynd: sama uppsetning og í slökkvitækjaþjónustunni): „Reikningur <ár> — R-… · upphæð · staða"
    const reiknFyrir = reikn ? 'Reikningur ' + NOW + ' — ' + (reikn.num || 'reikningur') + ' · ' : '';
    const reiknEftir = reikn ? ' · ' + invLabel(reikn) : '';
    const reiknTxt = reikn ? reiknFyrir + fmtKr(+reikn.samtals || 0) + reiknEftir : (eldra && eldra.invTxt ? eldra.invTxt : (hetja && hetja.hasInv ? 'reikningsskjal tengt' : 'enginn reikningur'));
    const reiknPc = reikn ? (reikn.paid_at || reikn.krafa_sent_at ? 'ok' : 'vinnsla') : ((eldra && eldra.inv.length) || (hetja && hetja.hasInv) ? 'ok' : 'vantar');
    const skyrslaPc = repNow ? (repNow.status === 'final' ? 'ok' : 'vinnsla') : (eldra && eldra.sk ? 'ok' : 'vantar');
    const skyrslaTxt = repNow ? ('Skýrsla ' + NOW + ' — ' + (repNow.status === 'final' ? 'til' : 'drög')) : (eldra && eldra.sk ? 'Skýrsla ' + NOW + ' · eldra kerfi' : 'Skýrsla ' + NOW + ' vantar');
    const reitur = (lbl, val, mono, tomt) => '<div><div class="b274-rl">' + lbl + '</div><div class="b274-reitur' + (mono ? ' mono' : '') + (tomt ? ' tomt' : '') + '">' + val + '</div></div>';
    // 27.11.2026 (Agnar: „ég get ekkert breytt skoðunaraðili" · „vill ekki þessar helv læsingar út um allt"):
    //   • Skoðunaraðili og Framkvæmd voru kassar sem LITU ÚT eins og reitir en voru fastur texti. Nú eru þeir reitir
    //     sem skrifað er í beint — vistast á skýrsluna (data.meta), engin aflæsing.
    //   • Drög eru ALLTAF opin á blaðinu. Aðeins lokin (send) skýrsla heldur aflæsingarhnappnum, því breyting á henni
    //     kallar á nýtt PDF — og sé reitunum hér breytt á lokinni skýrslu birtist „Uppfæra PDF" við hlið þeirra.
    const erLokid = !!(repNow && repNow.status === 'final');
    // 27.11.2026, síðar sama dag (Agnar: „engar læsingarrr" · „vill bara að þetta virki alltaf"): aflæsingin er farin
    // ALLS STAÐAR — lokin skýrsla er líka opin. Breyting á henni vistast eins og annað og „↻ Uppfæra PDF" birtist.
    const opid = !!repNow;
    const madurNofn = (function () {
      const s = []; const baeta = n => { n = String(n || '').trim(); if (n && s.indexOf(n) < 0) s.push(n); };
      try { const u = window.UttektUndirritun || {}; baeta(u.skodunaradili); (u.listi || []).forEach(baeta); } catch (_) {}
      C.reports.forEach(r => baeta(r && r.data && r.data.meta && r.data.meta.madur));
      return s;
    })();
    const reiturInn = (lbl, k, val, type, auka) => '<div><label class="b274-rl" for="_bkc-meta-' + k + '">' + lbl + '</label>' +
      '<input class="b274-reitur b274-metainn' + (type === 'date' ? ' mono' : '') + '" id="_bkc-meta-' + k + '" data-metak="' + k + '" type="' + type + '" value="' + esc(val || '') + '" autocomplete="off"' + (auka || '') + '></div>';
    // 02.12.2026 — sömu reitir og í slökkvitækjaþjónustunni: Skoðunaraðili · Framkvæmd (mánuður) · Dags., svo
    // Upplýsingar um úttekt · Athugasemdir á skýrslu · Texti á reikning á undan línum reiknings.
    const MANUDIR = ['Janúar', 'Febrúar', 'Mars', 'Apríl', 'Maí', 'Júní', 'Júlí', 'Ágúst', 'September', 'Október', 'Nóvember', 'Desember'];
    const framkvMan = (function () { const f = +meta.framkv; if (f >= 1 && f <= 12) return f; const m = String(meta.dags || '').match(/^\d{4}-(\d{2})/); return m ? +m[1] : 0; })();
    // 02.12.2026 (Agnar: „þetta er svo óskýrt, er búið að gera reikning eða ekki"): staðan sögð berum orðum
    const reiknStadaHtml = inv => {
      const n = esc(inv.num || ''), kr = fmtKr(+inv.samtals || 0);
      if (inv.paid_at) return '<b>Reikningur ' + n + ' er greiddur</b> · ' + kr + '.';
      if (inv.krafa_sent_at) return '<b>Reikningur ' + n + ' er sendur</b> · ' + kr + ' · ógreiddur.';
      if (inv.invoiced_at || inv.status === 'final') return '<b>Reikningur ' + n + ' er stofnaður en ósendur</b> · ' + kr + ' — krafan er send úr Kröfu yfirliti.';
      return '<b>Reikningur er ekki farinn út.</b> Drög ' + n + ' · <span id="_bkc-drogkr">' + kr + '</span> bíða og fylgja línunum hér fyrir ofan. Krafan er send úr Kröfu yfirliti.';
    };
    const textaReitur = (lbl, smatt, k, val, ph) => '<div><label class="b274-rl" for="_bkc-txt-' + k + '">' + lbl + (smatt ? ' <small>' + smatt + '</small>' : '') + '</label>' +
      '<textarea class="_bkc-note b274-note" rows="' + (k === 'samantekt' ? 4 : 2) + '" id="_bkc-txt-' + k + '" data-txtk="' + k + '" placeholder="' + esc(ph) + '">' + esc(val || '') + '</textarea></div>';
    w.innerHTML =
      '<div class="_bkc-cust">' +
        '<div class="_bkc-custL">' +
          '<div class="_bkc-nafn">' + esc(co.nafn || '') + '</div>' +
          '<div class="_bkc-sub">' + (co.kennitala ? 'kt. ' + esc(fmtKt(co.kennitala)) + ' · ' : '') + esc(co.heimilisfang || '') + '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' +
            (simi ? '<a class="_bkc-chip" href="tel:' + esc(String(simi).replace(/\s+/g, '')) + '">📞 ' + esc(simi) + '</a>' : '') +
            (co.netfang ? '<a class="_bkc-chip" href="mailto:' + esc(co.netfang) + '">✉️ ' + esc(co.netfang) + '</a>' : '') +
            (co['tengiliður'] ? '<span class="_bkc-chip" style="cursor:default">👤 ' + esc(co['tengiliður']) + '</span>' : '') +
            '<span class="_bkc-chip" id="_bkc-openco">🏢 Fyrirtækjaspjald →</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<nav aria-label="Brunakerfisþjónusta" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 0 12px">' +
        '<button type="button" class="_bkc-act b274-malmur" aria-current="page">Ársskoðun</button>' +
        '<button type="button" class="_bkc-act _ghost" id="_bkc-utkall" style="border:1px solid #d36844;font-weight:800">＋ Útköll og aukaverk</button>' +
        (window.Thjonustubok?.takki(co.id,'brunakerfi')||'') +
      '</nav>' +
      (window.BrunakerfiTeikn ? BrunakerfiTeikn.takki(co.id, 'bk593-rond _bkc-hakatakki') : '') +   // 593: haka við á hæðunum — sést aðeins þar sem teikningar með skynjurum eru til
      '<div class="_bkc-grid b274">' +
        // ── VINSTRA: skoðunin og blaðið ──
        '<section class="b274-k">' +
          '<header class="b274-hd">' +
            '<div class="b274-hl">' +
              '<div class="b274-t"><i class="b274-led ' + led + '"></i>Brunakerfis skoðun ' + NOW + ' · ' + esc(pillTxt) + '</div>' +
              '<div class="b274-tala"><span class="n">' + (einSyn || '—') + '</span><span class="l">' + einL + '</span>' + einTakki + '</div>' +
            '</div>' +
            '<div class="b274-hm">' + stika + '</div>' +
            '<div class="b274-hr">' +
              (meta.dags ? '<span class="b274-plata dokk">📅 Skoðað ' + esc(fmtDags(meta.dags)) + '</span>' : (eldra && eldra.sk && eldra.dagsTxt ? '<span class="b274-plata dokk" title="Skoðað í eldra kerfi — skýrslan er í skjölum">Skoðað ' + esc(eldra.dagsTxt) + '</span>' : '')) +
              '<div class="b274-hb">' +
                // (🔓 Aflæsa skýrslu / 🔒 Læsa skýrslu stóð hér til 27.11.2026 — tekið út að ósk Agnars: engar læsingar)
                // 01.10.2026 (Agnar): „Í skýrslu" úr Línum reiknings færður hingað og heitir „Vinnuhamur" — opnar skýrsluna
                // í vinnuham (verðlistaval, efni úr innkaupum). Sami [data-open]-hlustari og áður.
                // „Skoðunarskýrsla"/„Halda áfram" (efst í Skýrslu og reikningi) gerði það sama og var fjarlægt (Agnar) —
                // Vinnuhamur opnar því skýrslu ÁRSINS ef hún er til, annars þá nýjustu.
                ((repNow || newest) ? '<button type="button" class="_bkc-act b274-silfur" data-open="' + esc((repNow || newest).id) + '" title="Opna skýrsluna í vinnuham — þar eru verðlistaval og efni úr innkaupum">✏️ Vinnuhamur</button>' : '') +
                (repUrl ? '<button type="button" class="_bkc-act b274-silfur" data-repview="' + esc(repUrl) + '" data-repname="úttekt ' + esc((repNow && repNow.uttekt_nr) || '') + '" title="Opna PDF-skýrsluna">📄 PDF</button>' : '') +
              '</div>' +
            '</div>' +
          '</header>' +
          '<div class="b274-stal">' +
            '<div class="b274-rod"><span class="b274-merki">Skýrslan' + (skyrslaNafn ? ' · ' + esc(skyrslaNafn) : '') + '</span>' +
              (repNow ? '<span class="b274-plata ' + skyrslaPc + '"><i></i>' + (repNow.status === 'final' ? 'Lokið' : 'Drög') + '</span>' : '') +
              '<span class="b274-sp"></span><span class="b274-hint"' + (bladHtml && opid ? ' title="Smelltu beint á blaðið til að breyta: dagsetningu, tölu í búnaðaryfirlitinu (+ / −), dB-reit, „Í lagi / Ekki í lagi“ eða samantektina. Vistast sjálfkrafa."' : '') + '>' + (bladHtml ? 'Smelltu á reit á blaðinu til að breyta — vistast sjálfkrafa' : 'Blaðið er vinnuformið — reitirnir fyllast í skýrslunni sjálfri') + '</span></div>' +
            // ramminn: ÓBREYTTUR (sama iframe, sömu breytur) — eða tómt blað sem býður í næstu skoðun
            (bladHtml ?
              // (gulur borði .b274-bladhint neðst í blaðinu tók út 16.12.2026 — sama vísbending stendur í línunni fyrir ofan;
              //  nánari skýringin er nú title á henni)
              '<div class="b274-rammi b274-blad' + (opid ? ' _aflaest' : '') + '" id="_bkc-blad">' + bladHtml + '</div>'
            : skyrslaSrc ?
              '<div class="b274-rammi">' +
                '<iframe id="_bkc-repframe" src="' + esc(skyrslaSrc) + '#toolbar=0&navpanes=0&scrollbar=0&view=FitH" title="Brunakerfisskýrsla" ' +
                  'style="width:100%;height:78vh;min-height:520px;border:0;background:#fff;display:block"></iframe>' +
              '</div>'
            : eldra && eldra.sk ?
              '<div class="b274-tomt">' +
                '<div><b>Skoðað ' + NOW + (eldra.dagsTxt ? ' (' + esc(eldra.dagsTxt) + ')' : '') + ' í eldra kerfi.</b> Skýrslan er í skjölum' + (eldra.invNr ? ', reikningur ' + esc(eldra.invNr) : '') + '.</div>' +
                (eldra.url ? '<button type="button" class="_bkc-act b274-silfur" data-repview="' + esc(eldra.url) + '" data-repname="' + NOW + '" title="Opna skýrsluna úr eldra kerfi">Opna skýrsluna</button>' : '') +
              '</div>'
            : '<div class="b274-tomt">' +
                '<div>Tóm skoðunarskýrsla bíður — búnaðaryfirlit, mælingar og kostnaðarliðir.</div>' +
                '<button type="button" class="_bkc-act b274-malmur" id="_bkc-repny">＋ Byrja skoðun ' + NOW + '</button>' +
              '</div>') +
            // 30.09.2026 (Agnar: „ekki setja skýrslurnar þarna, bara fyrir neðan"): fyrri ár, skjöl og samningar búa í
            // „Skjöl og viðhengi" neðar á síðunni (199/403) — hér er aðeins skoðun ársins og ein aðgerð: ný skýrsla.
            '<div class="b274-rod" style="margin-top:2px"><span class="b274-hint">Fyrri ár, skjöl og samningar eru í „Skjöl og viðhengi“ hér fyrir neðan.</span><span class="b274-sp"></span>' +
              '<button type="button" class="_bkc-new b274-ny' + (hetja && hetja.hefur ? ' _litid' : '') + '" id="_bkc-new">' + (hetja && hetja.hefur ? '＋ Önnur skoðunarskýrsla' : '＋ Ný skoðunarskýrsla ' + NOW) + '</button>' +
            '</div>' +
            '<section id="_bkc-thjonustusaga"></section>' +
          '</div>' +
        '</section>' +
        // ── HÆGRA: skýrsla og reikningur ──
        '<section class="b274-k">' +
          '<header class="b274-hd b274-hd-h">' +
            '<div class="b274-hl">' +
              '<div class="b274-t"><i class="b274-led y"></i>Skýrsla og reikningur ' + NOW + '</div>' +
              '<div class="b274-tala"><span class="n">' + (hasVerd ? fmtKr(verdSum).replace(/ kr$/, '') : '—') + '</span><span class="l">kr með vsk</span></div>' +
              vinnslaVisir() +
            '</div>' +
            '<div class="b274-hm b274-plotur">' +
              // 02.12.2026 (Agnar: „dark green metal og neon checkmark, svo maður sjái strax að hún sé til … gott að geta opnað
              // hana þaðan sem er raunverulega skráð"): lokin skýrsla fær græna málmplötu með neonhaki; smellur opnar skjalið
              // sem er vistað á félaginu (sama skjal og „PDF"-takkinn vinstra megin).
              (repNow && repNow.status === 'final'
                ? '<span role="button" tabindex="0" class="b274-plata til"' + (repUrl ? ' data-repview="' + esc(repUrl) + '" data-repname="úttekt ' + esc(repNow.uttekt_nr || '') + '" title="Skýrslan er til — smelltu til að opna hana (PDF)"' : ' title="Skýrslan er til"') + '><b class="b274-hak">✓</b>' + esc(skyrslaTxt) + '</span>'
                : '<span class="b274-plata ' + skyrslaPc + '"><i></i>' + esc(skyrslaTxt) + '</span>') +
              '<span class="b274-plata ' + reiknPc + (reikn && invLabel(reikn) !== 'drög' ? ' greitt' : '') + '" id="_bkc-reiknplata"' + (reikn ? ' data-fyrir="' + esc(reiknFyrir) + '" data-eftir="' + esc(reiknEftir) + '"' : '') + '><i></i>' + esc(reiknTxt) + '</span>' +
              '<span class="b274-hint">' + (hasVerd ? verds.reduce((t, x) => t + x.v.lines, 0) + ' línur' : 'engar verðlínur') + (einingar ? ' · ' + einingar + ' einingar' : '') + '</span>' +
            '</div>' +
            // aðgerðir ársins — sömu data-eigindi og hetju-raðirnar báru (data-send · data-invpdf · data-open), víringin óbreytt
            '<div class="b274-hr"><div class="b274-hb">' +
              // 02.12.2026 (Agnar, rauður kassi á plötunni „Skýrsla … lokið": „Gera skýrslu!"): einn takki sem býr til
              // skýrsluna (PDF) úr blaðinu eins og það er núna — sama leið og „Ljúka & vista PDF" í vinnuham.
              // Sama röð og heiti og í slökkvitækjaþjónustunni (Agnar 02.12.2026: „Reyndu að fylgja sömu verkferli"):
              //   Vista óklárað · Endurreikna verð · Búa til skoðunarskýrslu ✓<ár>
              (repNow && hasVerd ? '<button type="button" class="_bkc-act b274-silfur" id="_bkc-vista" title="Vista verðlínurnar núna">💾 Vista óklárað</button>' : '') +
              (repNow ? '<button type="button" class="_bkc-act b274-silfur" id="_bkc-endurreikna" title="Setur skoðunarlínur og fastar línur upp á nýtt úr búnaðinum og verðlistanum — línur sem þú skrifaðir sjálfur standa">↻ Endurreikna verð</button>' : '') +
              (repNow ? '<button type="button" class="_bkc-act b274-graenn" id="_bkc-geraskyrslu" title="Býr til skýrsluna (PDF) úr blaðinu eins og það er núna' + (repNow.status === 'final' ? ' — kemur í stað eldra PDF-skjalsins' : '') + '. Reikningurinn verður til á „Klára — búa til reikning“ neðst.">📄 Búa til skoðunarskýrslu' + (repNow.status === 'final' ? '<span class="b274-p">✓ ' + NOW + '</span>' : '') + '</button>' : '') +
              // 📄 Búa til úttektarskýrslu · <ár> vantar. (Opna skýrsluna sem er til = „Vinnuhamur" við hlið Aflæsa skýrslu —
              // „Skoðunarskýrsla"/„Halda áfram" hér gerði það sama og var tekinn út 01.10.2026 að ósk Agnars.)
              (repNow ? ''
                : eldra && eldra.sk
                  ? '<button type="button" class="_bkc-act b274-silfur" id="_bkc-nyhaus" title="Skoðun ' + NOW + ' er þegar til úr eldra kerfi — þetta býr til nýja skýrslu í appinu">Ný skoðunarskýrsla</button>'
                  : '<button type="button" class="_bkc-act b274-malmur" id="_bkc-nyhaus" title="Ný skoðunarskýrsla ' + NOW + '">📄 Búa til úttektarskýrslu<span class="b274-p">· ' + NOW + ' vantar</span></button>') +
            '</div></div>' +
          '</header>' +
          '<div class="b274-stal">' +
            '<div class="b274-thri">' +
              (repNow
                ? reiturInn('Skoðunaraðili', 'madur', meta.madur, 'text', ' list="_bkc-madur-dl" placeholder="Nafn skoðunaraðila"') +
                  '<datalist id="_bkc-madur-dl">' + madurNofn.map(n => '<option value="' + esc(n) + '">').join('') + '</datalist>' +
                  '<div><label class="b274-rl" for="_bkc-meta-framkv">Framkvæmd</label><select class="b274-reitur b274-metainn" id="_bkc-meta-framkv" data-metak="framkv" title="Mánuðurinn sem skoðunin var framkvæmd í">' +
                    MANUDIR.map((m, ix) => '<option value="' + (ix + 1) + '"' + (framkvMan === ix + 1 ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></div>' +
                  reiturInn('Dags.', 'dags', String(meta.dags || '').slice(0, 10), 'date', '')
                : reitur('Skoðunaraðili', 'skráð í skýrslunni', false, true) + reitur('Framkvæmd', eldra && eldra.sk && eldra.dagsTxt ? esc(eldra.dagsTxt) : '—', true, !(eldra && eldra.sk && eldra.dagsTxt))) +
              (repNow ? '' : reitur('Úttekt nr.', meta.nr ? esc(meta.nr) : ((repNow && repNow.uttekt_nr) ? esc(repNow.uttekt_nr) : '—'), true, !(meta.nr || (repNow && repNow.uttekt_nr)))) +
            '</div>' +
            (erLokid ? '<div class="b274-rod" id="_bkc-pdfupp-rod"' + (_bladBreytt && !_aflaest ? '' : ' style="display:none"') + '><span class="b274-hint">Lokinni skýrslu var breytt — PDF-skjalið er enn það gamla.</span><span class="b274-sp"></span><button type="button" class="_bkc-act b274-graenn" id="_bkc-pdfupp">↻ Uppfæra PDF</button></div>' : '') +
            (repNow ? textaReitur('Upplýsingar um úttekt', 'fer á skýrsluna sem „Samantekt skoðunar“', 'samantekt', repNow.data.samantekt, 'Stutt lýsing á úttektinni og því sem var gert…') +
              (window.BrunakerfiSjalf ? '<div class="b274-rod"><button type="button" class="_bkc-act _ghost" id="_bkc-semja">↻ Semja texta úr skýrslunni</button><span class="b274-hint">' + (erLokid ? 'Skýrslan er lokin, textinn fer ekki á hana fyrr en ýtt er' : 'Skrifast sjálfur þar til þú breytir honum') + '</span></div>' : '') +
              (repNow.status==='final'?'<div class="b274-rod"><button type="button" class="_bkc-act _ghost" id="_bkc-bok-samantekt">Sækja samantekt í þjónustubók →</button><span class="b274-hint">Úr vistaðri skýrslu</span></div>':'') +
              textaReitur('Athugasemdir á skýrslu', 'ein í hverja línu · sést á skýrslunni, ekki á reikningnum', 'abend', repNow.data.abend, 't.d. Mælt er með að skipta út gömlum reykskynjurum') +
              '<div class="b274-rod"><label class="b274-merki" for="_bkc-txt-texti">Texti á reikning</label><input class="b274-reitur b274-metainn" style="flex:1;min-width:0" id="_bkc-txt-texti" data-txtk="texti" type="text" autocomplete="off" value="' + esc((repNow.data.verd && typeof repNow.data.verd.texti === 'string') ? repNow.data.verd.texti : ((repNow._inv && repNow._inv.athugasemdir) || '')) + '" placeholder="Sést sem „Vegna …“ lína á reikningnum">' + (window.BrunakerfiSjalf ? '<button type="button" class="_bkc-act _ghost" id="_bkc-semjar">Tillaga</button>' : '') + '</div>' : '') +
            '<div><div class="b274-rl">Minnispunktur <small>vistast sjálfkrafa, sést á öllum tækjum</small></div>' +
              '<textarea class="_bkc-note b274-note" id="_bkc-note" placeholder="t.d. Lykill í hólfi hjá húsverði · hringja á undan…">' + esc(C.note) + '</textarea></div>' +
            // línur reiknings — ritillinn (sömu [data-vrep]-blokkir) sem tafla
            '<div class="b274-rod" style="margin-top:2px"><span class="b274-merki">Línur reiknings</span>' +
              (verds.some(x => vantarAkstur(x.r)) ? '<span class="b274-plata vantar"><i></i>Akstur vantar</span>' : '') +
              '<span class="b274-sp"></span>' +
              '<button type="button" class="_bkc-act _ghost" id="_bkc-vlist">🏷 Verðlisti</button>' +
            '</div>' +
            '<div class="b274-linur">' + verdHtml + '</div>' +
            (hasVerd ? '<div class="_bkc-reikn b274-reikn">' +
              '<div class="b274-undir"><span>Án vsk <b>' + fmtKr(anVsk) + '</b></span><span>Vsk ' + VAT_PCT + '% <b>' + fmtKr(anVsk * VAT_PCT / 100) + '</b></span>' + '<span class="afsl"><label>Afsláttur á heild <input class="b274-afslinn" data-vafsl="' + esc(verds[0].r.id) + '" value="' + (afslSum > 0 ? fmtInn(afslSum) : '') + '" placeholder="0" inputmode="decimal" title="Krónur m. vsk — eða prósenta, t.d. 10%"> kr</label></span>' + '</div>' +
              '<div class="_big"><span>Samtals með vsk</span><span>' + fmtKr(verdSum) + '</span></div>' +
            '</div>' : '') +
            '<div class="b274-inv"><div id="_bkc-heroinv" data-hasinv="' + (hetja && hetja.hasInv ? '1' : '') + '"></div></div>' +
            '<div class="b274-fotur">' +
              '<span class="b274-hint">' + (repNow && repNow._inv ? reiknStadaHtml(repNow._inv) : repNow && repNow.status === 'final' ? 'Reikningurinn stofnast úr lokinni skýrslu.' : repNow ? 'Drög þar til skýrslan er kláruð.' : (eldra && eldra.sk ? 'Skoðað ' + NOW + ' í eldra kerfi' + (eldra.invTxt ? ' · reikningur ' + esc(eldra.invTxt) : '') + '.' : 'Engin skoðun ' + NOW + ' enn.')) + '</span>' +
              // 02.11.2026 (494): frjáls búðarsala við hlið skoðunarinnar — snertir aldrei úttektarreikninginn
              '<a href="#" class="b274-vidbot" id="_bkc-vidbotkarfa" title="Rukka það sem gleymdist eða smásölu í leiðinni sem sjálfstæða búðarsölu — úttektarreikningurinn er ósnertur">Gera viðbótarreikning</a>' +
              '<span class="b274-sp"></span>' +
              (repNow && repNow.status === 'final' ? '<button type="button" class="_bkc-act _ghost" data-send="' + repNow.id + '" title="Senda skýrslu og/eða reikning í tölvupósti">📧 Senda</button>' : '') +
              (repNow && repNow._inv && !repNow._inv.krafa_sent_at && !repNow._inv.paid_at ? '<button type="button" class="_bkc-act _ghost" id="_bkc-ikrofur" title="Opna Kröfu yfirlit — þar er krafan send">Kröfu yfirlit →</button>' : '') +
              (repNow && repNow._inv
                // 02.10.2026 (Agnar: „drögin eiga ekki lengur við … það er fyrir og ég get ekki klárað nýja reikninginn"):
                // ósend, ógreidd drög má ógilda héðan — þá stofnast nýr reikningur úr línunum eins og þær eru núna
                ? (repNow._inv.status === 'drog' && !repNow._inv.krafa_sent_at && !repNow._inv.paid_at
                    ? '<button type="button" class="_bkc-act _ghost" data-invogilda="' + repNow.id + '" title="Eyðir reikningsdrögunum (ógilt, afturkræft). Línurnar hér standa og „Klára — búa til reikning“ býr til ný.">Eyða drögunum</button>' +
                      // 02.12.2026 (Agnar: „á meðan það er ekki búið að senda drögin, þá væri gott að geta uppfært drög"): drögin
                      // fylgja línunum og textanum sjálfkrafa — þessi takki gerir það sama strax og SEGIR hvað gerðist
                      '<button type="button" class="_bkc-act _ghost" id="_bkc-uppfdrog" title="Setur línurnar og textann hér á reikningsdrögin núna">Uppfæra drög</button>' : '') +
                  '<button type="button" class="_bkc-act b274-malmur b274-stong" data-invpdf="' + repNow.id + '">🧾 Opna reikning ' + esc(repNow._inv.num || '') + '</button>'
                : repNow && repNow.status === 'final'
                  ? '<button type="button" class="_bkc-act b274-graenn b274-stong" id="_bkc-reiknbar">✓ Klára skoðun — búa til reikning</button>'
                  : repNow
                    ? '<button type="button" class="_bkc-act b274-graenn b274-stong" id="_bkc-klara">✓ Klára skoðun — búa til reikning</button>'
                    : (eldra && eldra.sk ? '' : '<button type="button" class="_bkc-act b274-graenn b274-stong" id="_bkc-nyfotur">＋ Búa til úttektarskýrslu ' + NOW + '</button>')) +
            '</div>' +
          '</div>' +
        '</section>' +
      '</div>';
    injectB274();
    jafnaHausa(w);
    window.ThjonustuSaga?.mount(w.querySelector('#_bkc-thjonustusaga'),+co.id,'brunakerfi',{reports:C.reports,openSale:openInvoicePdf});

    // víring
    // Ritillinn: innsláttur uppfærir línuna og heildartölurnar Á STAÐNUM (enginn
    // endurteikning meðan skrifað er — Stöðugt viðmót), og vistast 0,9 sek síðar.
    const vordurTeg = (l) => l.teg || ((window.BrunakerfiSkyrsla && BrunakerfiSkyrsla.tegAgiskun) ? BrunakerfiSkyrsla.tegAgiskun(l.name) : 'thjonusta');
    const viraLinur = () => w.querySelectorAll('[data-vrep]').forEach(blokk => {
      const rep = C.reports.find(r => String(r.id) === blokk.dataset.vrep); if (!rep) return;
      const linur = () => ((rep.data && rep.data.verd && rep.data.verd.linur) || []);
      // 09.12.2026 (554): afsláttarhópur félagsins sést í spjaldinu; takkinn fyllir AÐEINS auða afsláttarreiti á skoðunarlínum.
      // Ekkert er skrifað við opnun — aðeins þegar smellt er á takkann.
      const vordurEl = blokk.querySelector('[data-avrep]');
      // Aðeins þar sem línurnar eiga enn eftir að verða að reikningi: skýrsla þessa árs sem ber engan reikning eða ósend drög.
      // Lokin skýrsla með stofnaðan, sendan eða greiddan reikning fær hvorki borða né takka — takkinn breytti þá línum
      // skýrslu sem stemmdi ekki lengur við útgefinn reikning.
      const reiknLaest = (i) => !!(i && (i.status !== 'drog' || i.invoiced_at || i.krafa_sent_at || i.paid_at));
      // Lokin skýrsla sem ber sale_id en reikningurinn fannst ekki (leitin brást) telst líka læst — „fannst ekki" er ekki „enginn reikningur"
      const reiknOviss = rep.status === 'final' && !!(rep.data && rep.data.verd && rep.data.verd.sale_id) && !rep._inv;
      const vordurVirkur = +rep.year === NOW && !reiknLaest(rep._inv) && !reiknOviss;
      const vordurTeikna = () => {
        if (!vordurEl || !vordurVirkur) return;
        if (!window.AfslattarVordur) { vordurEl.textContent = 'Afsláttarvörðurinn er ekki hlaðinn — sannreyndu afsláttinn á línunum.'; return; }
        AfslattarVordur.festa(vordurEl, { fid: co.id, kerfi: 'brunakerfi', linur: linur, teg: vordurTeg,
          eftirFyllingu: (n, vm) => { render(); vistaSidar(rep); toast('Afsláttur ' + String(vm.pct).replace('.', ',') + ' % settur á ' + n + (n === 1 ? ' línu' : ' línur')); } });
      };
      vordurTeikna();
      const uppfaeraTolur = () => {
        blokk.querySelectorAll('[data-vsum]').forEach(sp => {
          const l = linur()[+sp.dataset.vsum]; if (l) sp.textContent = fmtKr(vLina(l));
        });
        const heild = C.reports.map(r => verdOf(r)).filter(v => v.lines > 0);
        const box = w.querySelector('._bkc-reikn');
        if (box) {
          const an = heild.reduce((a, v) => a + v.sum, 0), med = heild.reduce((a, v) => a + v.total, 0), af = heild.reduce((a, v) => a + (v.afsl || 0), 0);
          const b = box.querySelectorAll('.b274-undir b'), big = box.querySelector('._big span:last-child');
          if (b[0]) b[0].textContent = fmtKr(an);
          if (b[1]) b[1].textContent = fmtKr(an * VAT_PCT / 100);
          if (b[2]) b[2].textContent = '−' + fmtKr(af);
          if (big) big.textContent = fmtKr(med);
        }
      };
      blokk.querySelectorAll('[data-vk]').forEach(inp => inp.addEventListener('input', () => {
        const l = linur()[+inp.dataset.vi]; if (!l) return;
        l[inp.dataset.vk] = (inp.dataset.vk === 'name' || num(inp.value) == null) ? inp.value : String(num(inp.value));   // geymt hreint, birt með punkti
        uppfaeraTolur(); vordurTeikna(); vistaSidar(rep);
      }));
      // 05.10.2026: `change` endursneið AÐEINS töluna (þúsundapunkt) og vistaði ekki — og af því
      // vistunin hékk eingöngu á `input` með 900 ms töf átti papp 365 (sem sendir blur/change/
      // focusout á reitinn í fókus við lokun síðu) ekkert til að kveikja. Nú vistar `change` strax,
      // á ALLA reiti línunnar, svo venjulega leiðin — ferskur lestur og samruni — nái yfir nær allt
      // og keepalive-lokunin sé aðeins öryggisnetið.
      blokk.querySelectorAll('[data-vk]').forEach(inp => inp.addEventListener('change', () => {
        if (inp.dataset.vk === 'price' && num(inp.value) != null) inp.value = fmtInn(inp.value);
        if (_vistT) { clearTimeout(_vistT); _vistT = null; }
        const b = _vistBid; _vistBid = {};
        Object.keys(b).forEach(k => vistaVerdlinur(b[k]));
      }));
      blokk.querySelectorAll('[data-vdel]').forEach(b => b.addEventListener('click', async () => {
        const l = linur()[+b.dataset.vdel]; if (!l) return;
        if (!confirm('Eyða línunni „' + (l.name || '') + '"?')) return;
        try { if (BKS.merkjaSleppt) BKS.merkjaSleppt(rep.data.verd, l); } catch (_) {}   // eydd skoðunarlína kemur ekki aftur við næstu talningu
        linur().splice(+b.dataset.vdel, 1);
        render(); vistaSidar(rep);
      }));
      // B25: fastar línur úr verðlistanum (sama geymsla og 273 priceItems: AppSettings 'brunakerfi_verdlisti' → localStorage → grunnverð)
      blokk.querySelectorAll('[data-vfn]').forEach(b => b.addEventListener('click', () => {
        rep.data = rep.data || {}; rep.data.verd = rep.data.verd || {}; rep.data.verd.linur = rep.data.verd.linur || [];
        rep.data.verd.linur.push({ name: b.dataset.vfn, qty: '1', price: b.dataset.vfp || '', afsl: '' });
        render(); vistaSidar(rep);
      }));
      // 01.10.2026: tegund línu (Vara ↔ Þjónusta), vöru-/þjónustuliður úr verðlista, „Þar af nýtt"-tillögur
      const tilLinur = () => { rep.data = rep.data || {}; rep.data.verd = rep.data.verd || {}; rep.data.verd.linur = rep.data.verd.linur || []; return rep.data.verd.linur; };
      blokk.querySelectorAll('[data-vteg]').forEach(b => b.addEventListener('click', () => {
        const l = linur()[+b.dataset.vteg]; if (!l) return;
        // Skoðun → Vara → Vinna → Skoðun. Heiti sem byrjar á „Vinna" er Vinna hvort sem er — þaðan beint í Vöru.
        const m = tegMerki(l);
        l.teg = m === 'Vara' ? 'vinna' : m === 'Vinna' ? (/^\s*vinna/i.test(String(l.name || '')) ? 'vara' : 'thjonusta') : 'vara';
        render(); vistaSidar(rep);
      }));
      blokk.querySelectorAll('[data-vlid]').forEach(sel => sel.addEventListener('change', () => {
        if (sel.value === 'ny') {
          // ótengd lína: autt heiti og verð, bendillinn beint í heitið
          const ny = { name: '', qty: '1', price: '', afsl: '', teg: sel.dataset.vlid === 'thjonusta' ? 'thjonusta' : 'vara' };
          tilLinur().push(ny);
          render(); vistaSidar(rep); skrifaI(ny);
          return;
        }
        const it = verdlistiTeg[+sel.value]; if (!it) return;
        tilLinur().push({ name: it.name, qty: '1', price: String(it.price), afsl: '', teg: it.teg });
        render(); vistaSidar(rep);
      }));
      blokk.querySelectorAll('[data-vnn]').forEach(b => b.addEventListener('click', () => {
        tilLinur().push({ name: b.dataset.vnn, qty: b.dataset.vnq || '1', price: b.dataset.vnp || '', afsl: '', teg: b.dataset.vnt || 'vara' });
        render(); vistaSidar(rep);
      }));
      blokk.querySelectorAll('[data-vnu]').forEach(b => b.addEventListener('click', () => {
        const l = linur()[+b.dataset.vnu]; if (!l) return;
        l.qty = b.dataset.vnq || l.qty;
        render(); vistaSidar(rep);
      }));
      // Ný lína: bendillinn fer beint í lýsinguna (á síma opnast lyklaborðið við línuna sem var búin til)
      const skrifaI = (lina) => {
        const ix = linur().indexOf(lina); if (ix < 0) return;
        const inp = w.querySelector('[data-vrep="' + rep.id + '"] [data-vk="name"][data-vi="' + ix + '"]');
        if (inp) { try { inp.focus({ preventScroll: true }); inp.scrollIntoView({ block: 'nearest' }); } catch (_) {} }
      };
      const add = blokk.querySelector('[data-vadd]');
      if (add) add.addEventListener('click', async () => {
        rep.data = rep.data || {}; rep.data.verd = rep.data.verd || {};
        rep.data.verd.linur = rep.data.verd.linur || [];
        const ny = { name: '', qty: '1', price: '', afsl: '' };
        rep.data.verd.linur.push(ny);
        render(); vistaSidar(rep); skrifaI(ny);
      });
      const vinna = blokk.querySelector('[data-vvinna]');
      if (vinna) vinna.addEventListener('click', () => {
        const vl = verdlistiTeg.find(it => /^\s*vinna/i.test(String(it.name || '')));
        const ny = { name: '', qty: '1', price: vl && vl.price ? String(vl.price) : '', afsl: '', teg: 'vinna' };
        tilLinur().push(ny);
        render(); vistaSidar(rep); skrifaI(ny);
      });
    });
    viraLinur();
    // 27.11.2026 (Agnar: „og láta síðan verðið uppfærast strax"): þegar búnaður er talinn á blaðinu eru línur reiknings
    // og samtölurnar endurteiknaðar Á STAÐNUM — ekki eftir 0,9 sek vistunartöf og ferskan lestur. Blaðið sjálft er
    // ósnert (＋/− glugginn helst opinn), svo hægt er að smella áfram.
    const endurteiknaLinur = () => {
      const box = w.querySelector('.b274-linur'); if (!box) return;
      box.innerHTML = smidaVerdHtml(); viraLinur();
      const heild = C.reports.map(r => verdOf(r)).filter(v => v.lines > 0);
      const an = heild.reduce((a, v) => a + v.sum, 0), med = heild.reduce((a, v) => a + v.total, 0);
      const rb = w.querySelector('._bkc-reikn');
      if (rb) {
        const b = rb.querySelectorAll('.b274-undir b'), big = rb.querySelector('._big span:last-child');
        if (b[0]) b[0].textContent = fmtKr(an);
        if (b[1]) b[1].textContent = fmtKr(an * VAT_PCT / 100);
        if (big) big.textContent = fmtKr(med);
      }
      const hd = w.querySelector('.b274-hd-h');
      if (hd) {
        const n = hd.querySelector('.b274-tala .n'); if (n) n.textContent = fmtKr(med).replace(/ kr$/, '');
        const hi = hd.querySelector('.b274-plotur .b274-hint');
        if (hi) {
          const ein = ((repNow && repNow.data && repNow.data.bunadur) || []).reduce((t, x) => t + (x.hidden ? 0 : (+x.iLagi || 0) + (+x.ekki || 0)), 0);
          hi.textContent = heild.reduce((t, v) => t + v.lines, 0) + ' línur' + (ein ? ' · ' + ein + ' einingar' : '');
        }
      }
    };
    const repNy = w.querySelector('#_bkc-repny');
    if (repNy) repNy.addEventListener('click', () => { const b = w.querySelector('#_bkc-new'); if (b) b.click(); });
    const verdNy = w.querySelector('#_bkc-verdny');
    if (verdNy) verdNy.addEventListener('click', () => { const b = w.querySelector('#_bkc-new'); if (b) b.click(); });
    const repBig = w.querySelector('#_bkc-repbig');
    if (repBig) repBig.addEventListener('click', () => openDocViewer({ title: 'Brunakerfisskýrsla ' + skyrslaNafn, src: skyrslaSrc }));
    w.querySelectorAll('[data-repview]').forEach(b => b.addEventListener('click', () => {
      openDocViewer({ title: 'Brunakerfisskýrsla ' + (b.dataset.repname || ''), src: b.dataset.repview });
    }));
    w.querySelector('#_bkc-note').addEventListener('input', e => { C.note = e.target.value; saveNote(e.target.value); });
    w.querySelector('#_bkc-openco').addEventListener('click', () => {
      close();
      if (window._openCompanySafe) window._openCompanySafe(+co.id);
      else if (window.App && App.switchView) App.switchView('companies');
    });
    w.querySelector('#_bkc-new').addEventListener('click', async (e) => {
      const B = window.BrunakerfiSkyrsla;
      // 23.10.2026 (Agnar: byrja skoðun opnaðist alltaf í vinnuham og „sloknaði" ef farið var til baka): drögin stofnuð strax og
      // prófíllinn endurhlaðinn — línur reiknings (fastar línur, ＋ Vara/Þjónusta/Vinna) birtast hér; vinnuhamurinn er á „Halda áfram".
      if (B && B.stofnaDrog) {
        const b = e.currentTarget; if (b.disabled) return; b.disabled = true;
        /* ÁRAMÓT (30.12.2026): skoðun sem hófst í desember er ólokin í janúar. Spurt er áður en önnur tóm skýrsla verður til við hlið hennar. */
        const fyrri = eldriDrog(C.reports, NOW);
        if (fyrri && (window.Confirm && Confirm.show ? await Confirm.show('Skoðun ' + fyrri.year + ' er hafin en ekki lokið. Halda áfram með hana?', { okText: 'Halda áfram með ' + fyrri.year, cancelText: 'Byrja nýja ' + NOW }) : confirm('Skoðun ' + fyrri.year + ' er hafin en ekki lokið. Halda áfram með hana?'))) {
          b.disabled = false; const op = w.querySelector('[data-open="' + fyrri.id + '"]');
          if (op) op.click(); else B.openForm(co, fyrri);
          return;
        }
        try {
          const r = await B.stofnaDrog(co);
          toast(r.nytt ? 'Skoðun hafin — bættu við línum reiknings hér, eða opnaðu skýrsluna með „Halda áfram"' : 'Skoðun ársins er þegar hafin — drögin eru hér fyrir neðan');
          await reload();
        } catch (err) {
          b.disabled = false;
          toast('Gat ekki hafið skoðunina: ' + ((err && err.message) || err), true);
        }
        return;
      }
      if (B && B.openForm) B.openForm(co, null);
    });
    // 30.09.2026: haus- og fótaðgerðir hægra spjaldsins — sömu leiðir og hnapparnir sem fyrir voru
    const vistaNu = w.querySelector('#_bkc-vista');
    if (vistaNu) vistaNu.addEventListener('click', () => { if (_vistT) { clearTimeout(_vistT); _vistT = null; } const b = _vistBid; _vistBid = {}; Object.keys(b).forEach(k => vistaVerdlinur(b[k])); if (!Object.keys(b).length && repNow) vistaVerdlinur(repNow); });
    // 494 (02.11.2026): „Gera viðbótarreikning" opnar körfuna — sjálfstæð búðarsala, óbeint tengd skoðuninni
    const callBtn=w.querySelector('#_bkc-utkall');
    if(callBtn)callBtn.addEventListener('click',async()=>{
      if(callBtn.disabled)return;
      if(!window.VidbotKarfa?.open||!window.Thjonustubok?.utkallUndirbun)return toast('Útkallsvinnuborðið er ekki hlaðið — endurhladdu síðuna.',true);
      callBtn.disabled=true;let preset=null;
      try{preset=await window.Thjonustubok.utkallUndirbun(co.id)}catch(e){toast('Fyrri færsla náðist ekki: '+(e?.message||e),true);callBtn.disabled=false;return}
      callBtn.disabled=false;if(!callBtn.isConnected||C.co?.id!==co.id)return;
      const report=repNow?.id?String(repNow.uttekt_nr||repNow.year):null;
      await window.VidbotKarfa.open(co.id,{co,year:NOW,mode:'utkall',preset,report,
        onReport:report?async(work,sala)=>{
          if(C.co?.id!==co.id||!callBtn.isConnected)throw new Error('Félagið hefur breyst; yfirfarðu skýrsluna handvirkt.');
          if(_bladT||_vistT)throw new Error('Óvistaðar breytingar á ársskoðun — vistaðu þær fyrst.');
          const sb=SB(),fresh=await sb.from('brunakerfi_skyrslur').select('data,updated_at').eq('id',repNow.id).eq('fyrirtaeki_id',co.id).maybeSingle();
          if(fresh.error||!fresh.data)throw fresh.error||new Error('Skýrslan fannst ekki.');
          const d=fresh.data.data||{},marker='Reikn. '+sala.num,old=String(d.samantekt||'');
          if(!old.includes(marker)){
            const line=work.dags.split('-').reverse().join('.')+' — Útkall / aukaverk: '+work.text+(work.hours>0?' · '+work.hours+' klst.':'')+' ('+marker+')';
            const next={...d,samantekt:[old.trim(),line].filter(Boolean).join('\n')};
            let q=sb.from('brunakerfi_skyrslur').update({data:next,updated_at:new Date().toISOString()}).eq('id',repNow.id).eq('fyrirtaeki_id',co.id);
            if(fresh.data.updated_at)q=q.eq('updated_at',fresh.data.updated_at);
            const res=await q.select('id').maybeSingle();if(res.error||!res.data)throw res.error||new Error('Skýrslunni var breytt annars staðar.');
            repNow.data.samantekt=next.samantekt;
          }else repNow.data.samantekt=old;
          const ta=w.querySelector('[data-txtk="samantekt"]');if(ta)ta.value=repNow.data.samantekt;
          _bladBreytt=true;const pdf=w.querySelector('#_bkc-pdfupp-rod');if(pdf)pdf.style.display='';
          toast('Samantekt uppfærð. Yfirfarðu skýrsluna og veldu „Uppfæra PDF“ eða „Búa til skoðunarskýrslu“.');
        }:null
      });
    });
    const importSummary=w.querySelector('#_bkc-bok-samantekt');
    if(importSummary&&repNow)importSummary.addEventListener('click',()=>window.Thjonustubok?.urSkyrslu(co.id,repNow.id));
    const vbk = w.querySelector('#_bkc-vidbotkarfa');
    if (vbk) vbk.addEventListener('click', e => { e.preventDefault(); if (window.VidbotKarfa && VidbotKarfa.open) VidbotKarfa.open(co.id, { co, year: NOW }); else toast('Körfu-pappinn (494) er ekki hlaðinn', true); });
    ['#_bkc-nyhaus', '#_bkc-nyfotur'].forEach(id => { const b = w.querySelector(id); if (b) b.addEventListener('click', () => { const n = w.querySelector('#_bkc-new'); if (n) n.click(); }); });
    const uppfDrog = w.querySelector('#_bkc-uppfdrog');
    if (uppfDrog && repNow) uppfDrog.addEventListener('click', async () => {
      if (uppfDrog.disabled) return; uppfDrog.disabled = true;
      try {
        if (_vistT) { clearTimeout(_vistT); _vistT = null; const bb = _vistBid; _vistBid = {}; await Promise.all(Object.keys(bb).map(k => vistaVerdlinur(bb[k]))); }
        const r = await samstillaDrog(repNow, { hljott: true });
        const n = (r && r.num) || '';
        if (r && r.stada === 'uppfaert') toast('Drög ' + n + ' uppfærð ✓ · ' + fmtKr(r.samtals));
        else if (r && r.stada === 'eins') toast('Drög ' + n + ' eru uppfærð ✓ — sömu línur og texti og hér · ' + fmtKr(r.samtals));
        else if (r && r.stada === 'ekki-drog') toast('Reikningur ' + n + ' er ekki lengur ósend drög — honum er ekki breytt héðan', true);
        else if (r && r.stada === 'engar-linur') toast('Engar línur með verði til að setja á drögin', true);
        else if (!r || r.stada !== 'villa') toast('Engin reikningsdrög tengd þessari skýrslu', true);
      } finally { uppfDrog.disabled = false; }
    });
    const iKrofur = w.querySelector('#_bkc-ikrofur');
    if (iKrofur) iKrofur.addEventListener('click', () => { close(); try { if (window.App && App.switchView) App.switchView('krofu-yfirlit'); } catch (_) {} });
    // „Endurreikna verð": skoðunarlínur og fastar línur upp á nýtt úr búnaði og verðlista (273 endurreikna)
    const endurr = w.querySelector('#_bkc-endurreikna');
    if (endurr && repNow) endurr.addEventListener('click', () => {
      const B = window.BrunakerfiSkyrsla; if (!(B && B.endurreikna)) { toast('Skýrslupappinn (273) er ekki hlaðinn', true); return; }
      if (!confirm('Endurreikna verð úr búnaðinum og verðlistanum?\n\nSkoðunarlínur og fastar línur eru settar upp á nýtt. Línur sem þú skrifaðir sjálfur standa.')) return;
      let n = 0; try { n = B.endurreikna(co, repNow); } catch (e) { toast('Endurreikningur tókst ekki: ' + ((e && e.message) || e), true); return; }
      if (!n) { toast('Enginn búnaður talinn enn — teldu búnaðinn á blaðinu fyrst', true); return; }
      render(); vistaSidar(repNow);
    });
    // „Klára skoðun — búa til reikning" á ólokinni skýrslu: skýrslan er búin til og reikningsdrögin með (273 finalize)
    const klara = w.querySelector('#_bkc-klara');
    if (klara && repNow) klara.addEventListener('click', async () => {
      if (klara.disabled) return;
      // Lásinn er tekinn Á UNDAN fyrsta await: lesturinn á afsláttarhópnum er netkall og tvísmellur á meðan kláraði skoðunina tvisvar
      const heiti = klara.textContent; klara.disabled = true;
      // 09.12.2026 (554): afsláttarhópur félagsins er sannreyndur áður en reikningsdrögin verða til — ábending, aldrei læsing
      const vvKlara = athugaBk(repNow, true);
      try {
        const afslEl = (nr) => Array.from(w.querySelectorAll('[data-vrep="' + repNow.id + '"] [data-vk="afsl"]')).filter(e => !nr || nr.indexOf(+e.dataset.vi) >= 0);
        if (window.AfslattarVordur) vvKlara.push(...(await AfslattarVordur.vidvorun(co.id, 'brunakerfi', (repNow.data && repNow.data.verd && repNow.data.verd.linur) || [], { teg: vordurTeg, el: afslEl })));
        else vvKlara.push({ t: 'Afsláttarhópur félagsins var ekki sannreyndur', nanar: 'Afsláttarvörðurinn er ekki hlaðinn — athugaðu afsláttinn á línunum.' });
      } catch (_) { vvKlara.push({ t: 'Afsláttarhópur félagsins var ekki sannreyndur', nanar: 'Athugaðu afsláttinn á línunum.' }); }
      let aframKlara = true;
      try { aframKlara = !window.Vidvaranir || await Vidvaranir.spyrja('bk:' + co.id, vvKlara, { titill: 'Áður en skoðun er kláruð', afram: 'Klára samt' }); } catch (_) { aframKlara = true; }
      if (!aframKlara) { klara.disabled = false; return; }   // „Laga fyrst": takkinn opnast aftur
      klara.textContent = 'Klára skoðun…';
      try {
        if (_vistT) { clearTimeout(_vistT); _vistT = null; const bb = _vistBid; _vistBid = {}; await Promise.all(Object.keys(bb).map(k => vistaVerdlinur(bb[k]))); }
        if (_bladT) { clearTimeout(_bladT); _bladT = null; }
        await vistaBlad(repNow);
        if (!(window.BrunakerfiSkyrsla && BrunakerfiSkyrsla.rebuildPdf)) throw new Error('skýrslupappinn (273) er ekki hlaðinn');
        const ok = await BrunakerfiSkyrsla.rebuildPdf(co, repNow);
        if (!ok) throw new Error('skýrslan varð ekki til');
      } catch (e) { toast('Skoðunin kláraðist EKKI: ' + ((e && e.message) || e), true); klara.disabled = false; klara.textContent = heiti; return; }
      _bladBreytt = false; setTimeout(reload, 1500);   // reikningsdrögin stofnast rétt á eftir skýrslunni
    });
    const reiknBar = w.querySelector('#_bkc-reiknbar');
    if (reiknBar) reiknBar.addEventListener('click', () => {
      // 291 á stofnunina (＋ Stofna drög í #_bkr-inv) — stöngin smellir á hann; sé hann ókominn (291 leitar enn) segjum það
      const mk = w.querySelector('#_bkr-make');
      if (mk) mk.click(); else toast('Reikningsleitin er ekki búin — reyndu aftur eftir andartak', true);
    });
    // ── B26: aflæsing blaðsins ──
    const afl = w.querySelector('#_bkc-aflaesa');
    if (afl) afl.addEventListener('click', async () => {
      if (_aflaest) {
        _aflaest = false;
        if (_bladT) { clearTimeout(_bladT); _bladT = null; await vistaBlad(repNow); }
        if (_bladBreytt && repNow && repNow.status === 'final' && window.BrunakerfiSkyrsla && BrunakerfiSkyrsla.rebuildPdf) {
          if (confirm('Uppfæra PDF-skýrsluna með breytingunum? (endurgerir skjalið og reikningsdrögin ef þau vantar)')) {
            afl.disabled = true; afl.textContent = '⏳ Endurgeri PDF…';
            await BrunakerfiSkyrsla.rebuildPdf(co, repNow);
          }
        }
        _bladBreytt = false; reload(); return;
      }
      _aflaest = true; render();
    });
    // ── 27.11.2026: Skoðunaraðili og Framkvæmd — skrifað beint í reitina, vistast á skýrsluna, engin aflæsing ──
    const merkjaLykil = k => { if (repNow) (repNow._bladLyklar = repNow._bladLyklar || {})[k] = 1; };
    const DAGS_RE = /^20\d\d-\d\d-\d\d$/;   // dagsreitur sendir hálfslegið ártal (0002-…) meðan skrifað er — því er hafnað
    const isoUrTexta = t => {   // DD/MM/ÁÁÁÁ · DD.MM.ÁÁÁÁ · D-M-ÁÁ → ÁÁÁÁ-MM-DD ('' ef ekki raunverulegur dagur)
      const m = String(t || '').trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/); if (!m) return '';
      const dd = +m[1], mm = +m[2], yy = m[3].length === 2 ? 2000 + (+m[3]) : +m[3];
      const dt = new Date(yy, mm - 1, dd);
      if (dt.getFullYear() !== yy || dt.getMonth() !== mm - 1 || dt.getDate() !== dd) return '';
      return yy + '-' + String(mm).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
    };
    const synaDags = () => {
      const dg = String((repNow && repNow.data && repNow.data.meta && repNow.data.meta.dags) || '');
      const pl = w.querySelector('.b274-hr .b274-plata.dokk'); if (pl && dg) pl.textContent = '📅 Skoðað ' + fmtDags(dg);
      const ri = w.querySelector('[data-metak="dags"]'); if (!ri) return;
      // 149 sýnir dagsreitinn sem DD/MM/ÁÁÁÁ-textareit við hliðina á falda ISO-reitnum — báðir uppfærðir
      const tx = ri.parentElement && ri.parentElement.querySelector('.dd-date-text');
      if (document.activeElement !== ri) ri.value = dg.slice(0, 10);
      if (tx && document.activeElement !== tx) { tx.value = dg ? fmtDags(dg) : ''; tx.classList.remove('invalid'); }
      // Framkvæmd fylgir mánuði dagsetningarinnar þar til hún er valin sérstaklega
      const fs = w.querySelector('[data-metak="framkv"]'); if (fs && dg && !(repNow.data.meta && repNow.data.meta.framkv)) fs.value = String(+dg.slice(5, 7));
    };
    // blaðið endurteiknað á staðnum — hlustarinn hangir á #_bkc-blad sjálfu og lifir það af
    const synaBlad = () => {
      const bl = w.querySelector('#_bkc-blad'); const B = window.BrunakerfiSkyrsla;
      if (!bl || !repNow || !B || !B.renderSheet) return;
      let html = ''; try { html = B.renderSheet(co, repNow); } catch (_) { return; }
      if (!html) return;
      const hint = bl.querySelector('.b274-bladhint'); const st = bl.scrollTop;
      bl.innerHTML = html; if (hint) bl.appendChild(hint); bl.scrollTop = st;
    };
    if (repNow) w.querySelectorAll('[data-metak]').forEach(inp => {
      const k = inp.dataset.metak;
      const setja = () => {
        const dd = repNow.data = repNow.data || {}; dd.meta = dd.meta || {};
        const v = k === 'dags' ? String(inp.value || '').slice(0, 10) : String(inp.value || '').trim();
        if (k === 'dags' && !DAGS_RE.test(v)) return false;   // tóm eða hálfslegin dagsetning er ekki vistuð
        if (String(dd.meta[k] || '') === v) return false;
        dd.meta[k] = k === 'framkv' ? (+v || null) : v; merkjaLykil(k); return true;
      };
      inp.addEventListener('input', () => { if (setja()) vistaBladSidar(repNow); });
      inp.addEventListener('change', () => {
        if (setja()) vistaBladSidar(repNow);
        synaBlad(); if (k === 'dags') synaDags();
        if (_bladT) { clearTimeout(_bladT); _bladT = null; vistaBlad(repNow); }
      });
    });
    // 02.12.2026: Upplýsingar um úttekt · Athugasemdir á skýrslu · Texti á reikning — skrifað beint, vistast sjálfkrafa
    if (repNow) w.querySelectorAll('[data-txtk]').forEach(ta => {
      const k = ta.dataset.txtk;
      ta.addEventListener('input', () => {
        const dd = repNow.data = repNow.data || {};
        if (k === 'texti') { dd.verd = dd.verd || { linur: [] }; dd.verd.texti = String(ta.value || ''); vistaSidar(repNow); return; }
        dd[k] = String(ta.value || ''); merkjaLykil(k); vistaBladSidar(repNow);
      });
      ta.addEventListener('change', () => {
        if (k === 'texti') { if (_vistT) { clearTimeout(_vistT); _vistT = null; const bb = _vistBid; _vistBid = {}; Object.keys(bb).forEach(x => vistaVerdlinur(bb[x])); } return; }
        synaBlad();
        if (_bladT) { clearTimeout(_bladT); _bladT = null; vistaBlad(repNow); }
      });
    });
    // 595: textarnir samdir úr skýrslunni — aðeins þegar ýtt er; reikningstextinn fer ALDREI sjálfkrafa inn (Agnar 05.10.2026)
    const semjaIReit = (id, reitur, texti) => { const b = w.querySelector(id), t = w.querySelector(reitur); if (b && t && repNow) b.addEventListener('click', () => {
      const v = texti(repNow.data); if (!v) { toast('Skýrslan er enn tóm, enginn texti til að semja', true); return; }
      if (String(t.value || '').trim() && t.value !== v && t.value !== repNow.data.samSjalf && !confirm('Skrifa yfir textann sem er í reitnum?')) return;
      t.value = v; if (id === '#_bkc-semja') repNow.data.samSjalf = v; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true }));
    }); };
    semjaIReit('#_bkc-semja', '#_bkc-txt-samantekt', d => BrunakerfiSjalf.texti(d));
    semjaIReit('#_bkc-semjar', '#_bkc-txt-texti', d => BrunakerfiSjalf.reikningstexti(d));
    // „Gera skýrslu" (haus) og „Uppfæra PDF" (röndin sem birtist eftir breytingu) fara SÖMU leið: óvistað skolast
    // fyrst, svo er skýrslan búin til úr blaðinu eins og það er (273 rebuildPdf = Ljúka & vista PDF).
    [w.querySelector('#_bkc-pdfupp'), w.querySelector('#_bkc-geraskyrslu')].forEach(hn => {
      if (!hn || !repNow) return;
      const heiti = hn.textContent;
      hn.addEventListener('click', async () => {
        if (hn.disabled) return;
        if (window.Vidvaranir && !(await Vidvaranir.spyrja('bk:' + co.id, athugaBk(repNow, false), { titill: 'Áður en skýrslan er búin til', afram: 'Búa til skýrslu samt' }))) return;
        hn.disabled = true; hn.textContent = 'Bý til skýrslu…';
        try {
          if (_vistT) { clearTimeout(_vistT); _vistT = null; const bb = _vistBid; _vistBid = {}; await Promise.all(Object.keys(bb).map(k => vistaVerdlinur(bb[k]))); }
          if (_bladT) { clearTimeout(_bladT); _bladT = null; }
          await vistaBlad(repNow);
          if (!(window.BrunakerfiSkyrsla && BrunakerfiSkyrsla.rebuildPdf)) throw new Error('skýrslupappinn (273) er ekki hlaðinn');
          const ok = await BrunakerfiSkyrsla.rebuildPdf(co, repNow, { anReiknings: true });
          if (!ok) throw new Error('skýrslan varð ekki til');
        } catch (e) { toast('Skýrslan varð EKKI til: ' + ((e && e.message) || e), true); hn.disabled = false; hn.textContent = heiti; return; }
        _bladBreytt = false; reload();
      });
    });
    const blad = w.querySelector('#_bkc-blad._aflaest');
    if (blad && repNow) {
      const d = repNow.data;
      const lokaPop = () => { const p = blad.querySelector('.b274-pop'); if (p) p.remove(); };
      const tolur = () => { const n = (d.bunadur || []).reduce((t, x) => t + (x.hidden ? 0 : (+x.iLagi || 0) + (+x.ekki || 0)), 0); const el = w.querySelector('.b274-tala .n'); if (el) el.textContent = n || '—'; };
      blad.addEventListener('click', e => {
        const td = e.target.closest('td'); if (!td || !blad.contains(td)) { if (!e.target.closest('.b274-pop')) lokaPop(); return; }
        if (e.target.closest('.b274-pop')) return;
        // dagsetning skoðunar → dagsval (beint á blaðinu)
        if (td.dataset.meta === 'dags' && !td.querySelector('input')) {
          if (!d.meta) d.meta = {};
          // TEXTAREITUR (DD/MM/ÁÁÁÁ), ekki type=date: papp 149 vefur hvern dagsreit í eigin umgjörð og FÆRIR hann í DOM-inu —
          // reiturinn missti þá fókus um leið og hann birtist og ritillinn lokaðist áður en nokkuð var skrifað (mælt 27.11).
          const inp = document.createElement('input'); inp.type = 'text'; inp.inputMode = 'numeric'; inp.placeholder = 'DD/MM/ÁÁÁÁ'; inp.maxLength = 10;
          inp.value = d.meta.dags ? fmtDags(d.meta.dags) : ''; inp.className = 'b274-dbinn'; inp.style.width = '112px'; inp.style.textAlign = 'left';
          td.textContent = ''; td.appendChild(inp); inp.focus(); try { inp.select(); } catch (_) {}
          let buid = false;
          const lok = () => {
            if (buid) return; buid = true;
            const hratt = String(inp.value || '').trim();
            const v = isoUrTexta(hratt);
            const breytt = DAGS_RE.test(v) && v !== String(d.meta.dags || '').slice(0, 10);
            if (hratt && !DAGS_RE.test(v)) toast('Dagsetningin skildist ekki — skrifaðu DD/MM/ÁÁÁÁ', true);
            if (breytt) { d.meta.dags = v; merkjaLykil('dags'); }
            td.textContent = fmtDags(d.meta.dags) || '—';
            if (breytt) { synaDags(); vistaBladSidar(repNow); }
          };
          inp.addEventListener('blur', lok);
          inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') inp.blur(); });
          return;
        }
        // samantekt skoðunar → frjáls texti (beint á blaðinu)
        const stx = e.target.closest('[data-txt="samantekt"]');
        if (stx && !stx.querySelector('textarea')) {
          const ta = document.createElement('textarea'); ta.value = String(d.samantekt || ''); ta.className = 'b274-dbinn';
          ta.style.cssText = 'width:100%;min-height:72px;resize:vertical;font:inherit;line-height:1.5;padding:6px 8px';
          stx.textContent = ''; stx.appendChild(ta); ta.focus();
          const lok = () => {
            const v = String(ta.value || '').trim(); const breytt = v !== String(d.samantekt || '').trim();
            if (breytt) { d.samantekt = v; merkjaLykil('samantekt'); const rt = w.querySelector('[data-txtk="samantekt"]'); if (rt && document.activeElement !== rt) rt.value = v; }
            stx.innerHTML = d.samantekt ? esc(d.samantekt).replace(/\n/g, '<br>') : '<span style="color:#9aa1ac">Smelltu til að lýsa úttektinni…</span>';
            if (breytt) vistaBladSidar(repNow);
          };
          ta.addEventListener('blur', lok);
          return;
        }
        // búnaðartala → +/−
        if (td.dataset.bk) {
          const tr = td.closest('tr[data-bi]'); const bi = +tr.dataset.bi, k = td.dataset.bk; const row = d.bunadur && d.bunadur[bi]; if (!row) return;
          lokaPop();
          const pop = document.createElement('span'); pop.className = 'b274-pop';
          pop.innerHTML = '<button type="button" data-d="-1" aria-label="Lækka">−</button><b>' + (+row[k] || 0) + '</b><button type="button" data-d="1" aria-label="Hækka">+</button>';
          td.appendChild(pop);
          pop.addEventListener('click', ev => {
            const b = ev.target.closest('button[data-d]'); if (!b) return;
            ev.stopPropagation();
            row[k] = Math.max(0, (+row[k] || 0) + (+b.dataset.d));
            pop.querySelector('b').textContent = row[k];
            td.firstChild.nodeValue = String(row[k]);
            const sam = tr.querySelector('[data-bsam]'); if (sam) sam.textContent = (+row.iLagi || 0) + (+row.ekki || 0);
            tolur();
            // verðlínurnar fylgja talningunni STRAX (í minni) og sjást um leið; vistunin ber þær með (br.linur)
            try { if (BKS.samraemaNytt && BKS.samraemaNytt(co, repNow, true)) { merkjaLykil('linur'); endurteiknaLinur(); } } catch (_) {}
            vistaBladSidar(repNow);
          });
          return;
        }
        // reyklúgur / reyklosun → hak
        if (td.dataset.rv) {
          d.reyklosun = d.reyklosun === td.dataset.rv ? '' : td.dataset.rv;
          td.closest('tr').querySelectorAll('td[data-rv]').forEach(x => { x.innerHTML = d.reyklosun === x.dataset.rv ? '<span style="font-weight:800">x</span>' : ''; });
          merkjaLykil('reyklosun'); vistaBladSidar(repNow); return;
        }
        // stöðvarprófun → hak
        if (td.dataset.cv) {
          const ci = +td.closest('tr[data-ci]').dataset.ci; const c = d.stod && d.stod.checks && d.stod.checks[ci]; if (!c) return;
          c.st = c.st === td.dataset.cv ? '' : td.dataset.cv;
          td.closest('tr').querySelectorAll('td[data-cv]').forEach(x => { x.innerHTML = c.st === x.dataset.cv ? '<span style="font-weight:800">x</span>' : ''; });
          vistaBladSidar(repNow); return;
        }
        // hljóðmæling → hak / dB
        if (td.dataset.hv) {
          const hi = +td.closest('tr[data-hi]').dataset.hi; const h = d.hljod && d.hljod[hi]; if (!h) return;
          h.st = h.st === td.dataset.hv ? '' : td.dataset.hv;
          td.closest('tr').querySelectorAll('td[data-hv]').forEach(x => { x.innerHTML = h.st === x.dataset.hv ? '<span style="font-weight:800">x</span>' : ''; });
          vistaBladSidar(repNow); return;
        }
        if (td.dataset.hk === 'db' && !td.querySelector('input')) {
          const hi = +td.closest('tr[data-hi]').dataset.hi; const h = d.hljod && d.hljod[hi]; if (!h) return;
          const inp = document.createElement('input'); inp.type = 'text'; inp.inputMode = 'decimal'; inp.value = h.db || ''; inp.className = 'b274-dbinn';
          td.textContent = ''; td.appendChild(inp); inp.focus();
          const lok = () => { h.db = String(inp.value || '').trim(); td.textContent = h.db === '' ? '—' : h.db; vistaBladSidar(repNow); };
          inp.addEventListener('change', lok); inp.addEventListener('blur', lok);
          inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') inp.blur(); });
          return;
        }
      });
    }
    // B30: afsláttur á heildina — kr m. vsk; „10%" → krónur af brúttó
    w.querySelectorAll('[data-vafsl]').forEach(inp => inp.addEventListener('change', () => {
      const r = C.reports.find(x => String(x.id) === inp.dataset.vafsl); if (!r) return;
      const raw = String(inp.value || '').trim();
      let af = 0;
      if (/%\s*$/.test(raw)) { const pct = num(raw.replace('%', '')) || 0; const gross = verdOf(Object.assign({}, r, { data: Object.assign({}, r.data, { verd: Object.assign({}, r.data.verd, { afslattur: 0 }) }) })).total; af = Math.round(gross * Math.min(100, Math.max(0, pct)) / 100); }
      else af = Math.max(0, Math.round(num(raw) || 0));
      r.data = r.data || {}; r.data.verd = r.data.verd || {}; r.data.verd.afslattur = String(af);
      render(); vistaSidar(r);
    }));
    const vl = w.querySelector('#_bkc-vlist');
    if (vl) vl.addEventListener('click', () => {
      if (window.BrunakerfiSkyrsla && BrunakerfiSkyrsla.openPriceEditor) BrunakerfiSkyrsla.openPriceEditor(null);
    });
    // hliðarspjöld (samningur · búnaðarskrá · verð): smellur á haus fellir saman / opnar. Val notandans lifir yfir endurteikningar.
    w.querySelectorAll('._bkc-fold').forEach((k, i) => {
      if (i in _foldVal) k.classList.toggle('_saman', _foldVal[i]);
      const h = k.querySelector('[data-fold]'); if (h) h.addEventListener('click', () => { _foldVal[i] = !k.classList.contains('_saman'); k.classList.toggle('_saman', _foldVal[i]); });
    });
    const at = w.querySelector('#_bkc-addtog'), aw = w.querySelector('#_bkc-addwrap');
    if (at && aw) { if (_addOpid) { aw.style.display = ''; at.style.display = 'none'; } at.addEventListener('click', () => { _addOpid = true; aw.style.display = ''; at.style.display = 'none'; }); }
    // árshaus: fella saman / opna · ⋯: sýna sjaldgæfu aðgerðirnar. Hreint útlit — flettir klasa, engin endurteikning, engin skrif.
    w.querySelectorAll('[data-arhaus]').forEach(h => h.addEventListener('click', e => {
      if (e.target.closest('[data-armeira]')) return;
      const y = +h.dataset.arhaus, yr = h.closest('._bkc-yr'); if (!yr || yr.closest('._bkc-hero')) return;
      const lokast = !yr.classList.contains('_lokad');
      yr.classList.toggle('_lokad', lokast); _arOpid[y] = !lokast;
    }));
    w.querySelectorAll('[data-armeira]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      const y = +b.dataset.armeira, yr = b.closest('._bkc-yr'); if (!yr) return;
      _arMeira[y] = !yr.classList.contains('_meira'); yr.classList.toggle('_meira', _arMeira[y]);
    }));
    w.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => {
      const r = C.reports.find(x => x.id === b.dataset.open);
      if (r && window.BrunakerfiSkyrsla) BrunakerfiSkyrsla.openForm(co, r);
    }));
    w.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Eyða þessum drögum?')) return;
      // 17.09.2026: .delete() kastar ekki — catch-ið keyrði aldrei. Áður hlóðst
      // spjaldið bara upp á nýtt með drögin enn á sínum stað og enga skýringu.
      const del = await SB().from('brunakerfi_skyrslur').delete().eq('id', b.dataset.del);
      if (del && del.error) {
        console.warn('[bkc] eyða drögum', del.error);
        alert('Drögin eyddust EKKI — þau eru enn í listanum.\n\n' + (del.error.message || ''));
        try { if (window.logProblem) window.logProblem('bkc_drog_delete_failed', String(del.error.message || del.error).slice(0, 160)); } catch (_) {}
        return;
      }
      reload();
    }));
    // „Í vinnslu"-vísirinn — víxlar in_progress_year á EINU fyrirtæki (eins og 388 merkjaVinnslu) og les til baka.
    w.querySelectorAll('[data-bkc-vinnsla]').forEach(b => b.addEventListener('click', async () => {
      const AS = window.AppSettings; if (!AS || !AS.save || !AS.path || !C || !C.co) return;
      const fid = String(C.co.id), ar = new Date().getFullYear(), gildi = b.dataset.bkcVinnsla === 'af' ? -1 : ar;
      const sent = { in_progress_year: gildi };
      const fyrir = (AS.path('brunakerfi_customers') || {})[fid];
      if (fyrir != null && typeof fyrir !== 'object') sent.co_id = +fid;
      b.disabled = true;
      const svar = await AS.save({ brunakerfi_customers: { [fid]: sent } });
      const nu = (AS.path('brunakerfi_customers') || {})[fid] || {};
      if (svar === false || +nu.in_progress_year !== gildi) { b.disabled = false; if (window.Toast && Toast.show) Toast.show('⚠ Vistaðist ekki — reyndu aftur'); return; }
      reload();
    }));
    // ✎ Einingafjöldi áskriftarkortsins — sama skrif og 147 saveOne (þröngt: aðeins þetta félag, co_id með ef eldra `true`-snið).
    w.querySelectorAll('[data-bkc-einingar]').forEach(b => b.addEventListener('click', async () => {
      const AS = window.AppSettings; if (!AS || !AS.save || !AS.path || !C || !C.co) return;
      const fid = String(C.co.id);
      const fyrir = (AS.path('brunakerfi_customers') || {})[fid];
      if (fyrir == null) { if (window.Toast && Toast.show) Toast.show('Félagið er ekki á áskriftarlista brunakerfa — bættu því við fyrst'); return; }
      const svarTxt = window.prompt('Einingafjöldi brunakerfisins (áskriftarkort) — sést á rauðu flísinni og í Kerfin-töflunni þar til skýrsla er til:', b.dataset.bkcEiningar || '');
      if (svarTxt == null) return;
      const n = parseInt(String(svarTxt).replace(/[^0-9]/g, ''), 10);
      if (!(n >= 0)) { if (window.Toast && Toast.show) Toast.show('Skrifaðu heila tölu'); return; }
      const sent = { unit_count: n }; if (typeof fyrir !== 'object') sent.co_id = +fid;
      b.disabled = true;
      const svar = await AS.save({ brunakerfi_customers: { [fid]: sent } });
      const nu = (AS.path('brunakerfi_customers') || {})[fid] || {};
      if (svar === false || +nu.unit_count !== n) { b.disabled = false; if (window.Toast && Toast.show) Toast.show('⚠ Vistaðist ekki — reyndu aftur'); return; }
      // Rauða flísin (386) teiknast ekki aftur af sjálfu sér — uppfæra textann á staðnum.
      try { const tu = document.querySelector('#_sks-tabs ._sks-tab[data-flipi="bru"] ._sks-tu'); if (tu) { const sk = (tu.textContent.match(/skoðað .*$/) || [''])[0]; tu.textContent = [n ? n + (n === 1 ? ' eining' : ' einingar') : 'Brunaviðvörunarkerfi', sk].filter(Boolean).join(' · '); } } catch (_) {}
      if (window.Toast && Toast.show) Toast.show('✓ ' + n + ' einingar skráðar á áskriftarkortið');
      reload();
    }));
    // 📧 Senda — brunakerfisskýrsla (+ reikningur) ársins gegnum póst-ritilinn (254).
    w.querySelectorAll('[data-send]').forEach(b => b.addEventListener('click', () => {
      const r = C.reports.find(x => x.id === b.dataset.send);
      if (r) sendReport(r);
    }));
    // 🧾 Reikningur — opnar reikning skýrslunnar sem PDF/prent (sama lína og skýrslan).
    w.querySelectorAll('[data-invpdf]').forEach(b => b.addEventListener('click', async () => {
      const r = C.reports.find(x => x.id === b.dataset.invpdf);
      if (!(r && r._inv)) return;
      // 02.12.2026: óvistaðar línur skolast fyrst og ósend drög eru rétt af, svo reikningurinn sem opnast sé sá sem
      // línurnar segja — ekki sá sem varð til þegar skýrslunni var lokið
      try {
        if (_vistT) { clearTimeout(_vistT); _vistT = null; const bb = _vistBid; _vistBid = {}; await Promise.all(Object.keys(bb).map(k => vistaVerdlinur(bb[k]))); }
        await samstillaDrog(r, { hljott: true });
      } catch (_) {}
      openInvoicePdf(r._inv);
    }));
    // Ógilda drög sem passa ekki lengur — aðeins status 'drog', engin krafa, ógreitt (skilyrt í skriftinni sjálfri).
    // Skýrslan er lesin fersk og aðeins sale_id/sale_num tekið af henni; línurnar snertast ekki.
    w.querySelectorAll('[data-invogilda]').forEach(b => b.addEventListener('click', async () => {
      const sb = SB();
      const r = C.reports.find(x => x.id === b.dataset.invogilda), inv = r && r._inv;
      if (!inv || !sb) return;
      if (!confirm('Eyða reikningsdrögunum ' + (inv.num || '') + '?\n\nLínurnar hér standa óbreyttar. „Klára — búa til reikning“ býr til ný drög úr þeim.')) return;
      b.disabled = true;
      try {
        const v = await sb.from('solur').update({ status: 'void' }).eq('id', inv.id).eq('status', 'drog').is('krafa_sent_at', null).is('paid_at', null).select('id');
        if (v.error) throw v.error;
        if (!(v.data || []).length) { toast('Drögin breyttust ekki — þau eru ekki lengur ósend drög.', true); b.disabled = false; return; }
        const f = await sb.from('brunakerfi_skyrslur').select('data').eq('id', r.id).single();
        if (f.error) throw f.error;
        const d = f.data.data || {};
        if (d.verd && String(d.verd.sale_id) === String(inv.id)) {
          delete d.verd.sale_id; delete d.verd.sale_num;
          const u = await sb.from('brunakerfi_skyrslur').update({ data: d, updated_at: new Date().toISOString() }).eq('id', r.id);
          if (u.error) throw u.error;
        }
        if (r.data && r.data.verd && String(r.data.verd.sale_id) === String(inv.id)) { delete r.data.verd.sale_id; delete r.data.verd.sale_num; }
        toast('Drögunum ' + (inv.num || '') + ' eytt — „Klára — búa til reikning“ býr til ný úr línunum');
        reload();
      } catch (e) { toast('Ógildingin tókst ekki: ' + ((e && e.message) || e), true); b.disabled = false; }
    }));
    // 📧 Senda — stakt eldra skjal / samningur.
    w.querySelectorAll('[data-docsend]').forEach(b => b.addEventListener('click', async () => {
      const id = +b.dataset.docsend, kind = b.dataset.sendkind || 'brunakerfi';
      const d = C.docs.find(x => x.id === id) || C.samningar.find(x => x.id === id);
      if (!d) return;
      const fbase = kind === 'samningur' ? 'Þjónustusamningur' : ('Brunakerfisskýrsla' + (d.year ? ' ' + d.year : ''));
      const att = await docAttachment(d, fbase + '.pdf');
      if (!att) { alert('Engin skrá fylgir þessu skjali — ekkert að senda.'); return; }
      if (window.ReceiptSender && ReceiptSender.sendDoc) {
        ReceiptSender.sendDoc(Object.assign({ kodi: 'SV-08', kind: kind, to: co.netfang || '', nafn: co.nafn || '', ar: d.year || '', stadur: co.nafn || '' }, att));
      }
    }));
    // mánuður skoðunar á eldra skjali → doc_date (vistast strax)
    w.querySelectorAll('._bkc-monsel').forEach(sel => sel.addEventListener('change', async () => {
      const mo = +sel.value, yr = +sel.dataset.year;
      if (!mo || !yr) return;
      try {
        const r = await SB().from('customer_documents').update({ doc_date: yr + '-' + String(mo).padStart(2, '0') + '-01' }).eq('id', +sel.dataset.doc);
        if (r.error) throw r.error;
        reload();
        try { if (window.BrunakerfiYfirlit && BrunakerfiYfirlit.reload) BrunakerfiYfirlit.reload(); } catch (_) {}
      } catch (e) { alert('Vistun mistókst: ' + (e.message || e)); }
    }));
    // 🗑 aftengja rangt skjal (röðin fer, skráin sjálf helst í Drive)
    // 🔗 Tengja / aftengja reikning á ársnótu. Geymslan er 291 — EITT fall,
    // ekki afrit, svo stöðulínan efst og ársblokkin segi alltaf það sama.
    w.querySelectorAll('._bkc-adalsel').forEach(sel => sel.addEventListener('change', async () => {
      await setAdalReikn(C.co.id, +sel.dataset.year, +sel.value);
      reload();
    }));
    // Gerðin ræður því hvað röndin býður: skrá (PDF) eða númer.
    const kindSel = w.querySelector('#_bkc-addkind');
    const linkWrap = w.querySelector('#_bkc-linkwrap');
    if (kindSel && linkWrap) {
      const syncKind = () => { linkWrap.style.display = kindSel.value === 'reikningur' ? 'inline-flex' : 'none'; };
      kindSel.addEventListener('change', syncKind); syncKind();
    }
    const linkGo = w.querySelector('#_bkc-linkgo');
    if (linkGo) linkGo.addEventListener('click', async () => {
      const BR = window.BrunakerfiReikningur;
      const st = w.querySelector('#_bkc-addstatus');
      if (!BR || !BR.setInvLink || !BR.findSaleByNum) { if (st) st.textContent = 'Reikningstengingin er ekki tiltæk.'; return; }
      const y = +(w.querySelector('#_bkc-addyear') || {}).value || new Date().getFullYear();
      const raw = (w.querySelector('#_bkc-linknum') || {}).value || '';
      if (!String(raw).trim()) { if (st) st.textContent = 'Sláðu inn reikningsnúmer.'; return; }
      if (st) st.textContent = 'Leita…';
      const sale = await BR.findSaleByNum(raw);
      if (!sale) { if (st) st.textContent = 'Reikningur „' + String(raw).trim() + '" fannst ekki.'; return; }
      await BR.setInvLink(C.co.id, y, { id: sale.id, num: sale.num });
      if (st) st.textContent = '🔗 ' + (sale.num || '') + ' tengdur við ' + y;
      reload();
    });
    w.querySelectorAll('[data-invunlink]').forEach(b => b.addEventListener('click', async () => {
      const BR = window.BrunakerfiReikningur; if (!BR || !BR.setInvLink) return;
      const y = +b.dataset.invunlink;
      if (!confirm('Aftengja reikninginn af brunakerfi ' + y + '?\n(Reikningurinn sjálfur helst óbreyttur — bara tengingin fer.)')) return;
      await BR.setInvLink(C.co.id, y, null);
      reload();
    }));
    w.querySelectorAll('[data-docdel]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Aftengja þetta skjal af fyrirtækinu?\n(Skráin sjálf helst óbreytt í Drive — bara tengingin fer.)')) return;
      // 11.09.2026: „Aftengja" EYDDI skráningunni (customer_documents.delete) þótt textinn lofaði að aðeins
      // tengingin færi — og eydd röð skráðist svo aftur í næsta Drive-sópi (sbr. R-107802). Nú er röðin
      // AFTENGD: pör sem vísa í hana losuð eins og í 199 (tómt par fer, annars hafnar FK-in), staður og
      // kúnni tekin af, needs_site = true svo hún birtist í „Tengja stað"-biðröðinni, og lesið til baka.
      // Vörður: tools/audit-aftengja-eydir.cjs.
      try {
        const sb = SB(), did = +b.dataset.docdel;
        const pr = await sb.from('document_pairs').select('id,report_doc_id,invoice_doc_id')
          .or('report_doc_id.eq.' + did + ',invoice_doc_id.eq.' + did);
        if (pr.error) throw pr.error;
        for (const p of (pr.data || [])) {
          const keepRep = String(p.report_doc_id) === String(did) ? null : p.report_doc_id;
          const keepInv = String(p.invoice_doc_id) === String(did) ? null : p.invoice_doc_id;
          const res = (keepRep == null && keepInv == null)
            ? await sb.from('document_pairs').delete().eq('id', p.id)
            : await sb.from('document_pairs').update({ report_doc_id: keepRep, invoice_doc_id: keepInv,
                status: keepInv == null ? 'vantar_reikning' : 'vantar_skyrslu', matched_by: 'manual_unlink' }).eq('id', p.id);
          if (res.error) throw res.error;
        }
        const cur = await sb.from('customer_documents').select('notes').eq('id', did).maybeSingle();
        if (cur.error) throw cur.error;
        const nu = new Date();
        const dags = String(nu.getDate()).padStart(2, '0') + '/' + String(nu.getMonth() + 1).padStart(2, '0') + '/' + nu.getFullYear();
        const r = await sb.from('customer_documents').update({
          fyrirtaeki_id: null, customer_base_id: null, needs_site: true,
          notes: ((cur.data && cur.data.notes) ? cur.data.notes + ' · ' : '') + 'Aftengt af ' + (co.nafn || ('#' + co.id)) + ' ' + dags
        }).eq('id', did).select('id,fyrirtaeki_id');
        if (r.error) throw r.error;
        if (!r.data || !r.data.length || r.data[0].fyrirtaeki_id != null) throw new Error('las til baka — tengingin fór ekki af');
        reload();
        try { if (window.BrunakerfiYfirlit && BrunakerfiYfirlit.reload) BrunakerfiYfirlit.reload(); } catch (_) {}
      } catch (e) { alert('Tókst ekki: ' + (e.message || e)); }
    }));
    // ＋ bæta við samningi: PDF → storage + customer_documents (doc_type samningur)
    const addSamn = w.querySelector('#_bkc-addsamn');
    if (addSamn) addSamn.addEventListener('change', async () => {
      const f = addSamn.files && addSamn.files[0]; if (!f) return;
      const st = w.querySelector('#_bkc-samnstatus');
      if (st) st.textContent = 'Hleð upp…';
      try {
        const sb = SB();
        const safe = f.name.replace(/[^\w.\-]+/g, '_');
        const path = 'brunakerfi-skyrslur/' + co.id + '/samningar/' + Date.now() + '_' + safe;
        const up = await sb.storage.from('samningar').upload(path, f, { contentType: f.type || 'application/pdf', upsert: false });
        if (up.error) throw up.error;
        const ins = await sb.from('customer_documents').insert({
          doc_type: 'samningur', fyrirtaeki_id: co.id, year: null,
          storage_path: 'samningar/' + path, customer_name: (co.nafn || '') + ' — þjónustusamningur',
          source: 'app', found_by: 'manual-upload', notes: 'Handvirkt viðhengt: ' + f.name
        });
        if (ins.error) throw ins.error;
        document.dispatchEvent(new CustomEvent('customer-doc-written'));
        if (st) st.textContent = '';
        reload();
      } catch (e) {
        if (st) st.textContent = '';
        alert('Upphleðsla mistókst: ' + (e.message || e));
      }
    });
    // ＋ bæta við skjali: PDF af tækinu → storage + customer_documents röð
    const addFile = w.querySelector('#_bkc-addfile');
    if (addFile) addFile.addEventListener('change', async () => {
      const f = addFile.files && addFile.files[0]; if (!f) return;
      const yr = +(w.querySelector('#_bkc-addyear') || {}).value || new Date().getFullYear();
      const st = w.querySelector('#_bkc-addstatus');
      if (st) st.textContent = 'Hleð upp…';
      try {
        const sb = SB();
        const safe = f.name.replace(/[^\w.\-]+/g, '_');
        const path = 'brunakerfi-skyrslur/' + co.id + '/uploads/' + Date.now() + '_' + safe;
        const up = await sb.storage.from('samningar').upload(path, f, { contentType: f.type || 'application/pdf', upsert: false });
        if (up.error) throw up.error;
        const ins = await sb.from('customer_documents').insert({
          // Gerðin er VALIN, ekki gefin. Áður var allt skráð sem `brunakerfi`,
          // svo reikningur sem var hengdur á lenti í skýrslu-línunni.
          doc_type: ((w.querySelector('#_bkc-addkind') || {}).value === 'reikningur' ? 'reikningur' : 'brunakerfi'),
          fyrirtaeki_id: co.id, year: yr,
          storage_path: 'samningar/' + path, customer_name: co.nafn || null,
          source: 'app', found_by: 'manual-upload', notes: 'Handvirkt viðhengt: ' + f.name
        });
        if (ins.error) throw ins.error;
        document.dispatchEvent(new CustomEvent('customer-doc-written'));
        if (st) st.textContent = '';
        reload();
        try { if (window.BrunakerfiYfirlit && BrunakerfiYfirlit.reload) BrunakerfiYfirlit.reload(); } catch (_) {}
      } catch (e) {
        if (st) st.textContent = '';
        alert('Upphleðsla mistókst: ' + (e.message || e));
      }
    });

    // 🧾 stöðulína: „Brunakerfi <ár>: LOKIÐ ✓ · Reikningur: …" (patch 291) —
    // fire-and-forget, síðan teiknast óbreytt þótt 291 vanti/mistakist.
    try { if (window.BrunakerfiReikningur && BrunakerfiReikningur.decorateProfile) BrunakerfiReikningur.decorateProfile(C, w); } catch (_) {}
  }

  try {
    window.addEventListener('pagehide', skolaBkcVidLokun);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') skolaBkcVidLokun(); });
  } catch (_) {}

  async function open(coId, opts) {
    opts = opts || {};
    flushNote();
    const ov = ensureOverlay();
    ov.style.display = 'block';
    document.body.style.overflow = 'hidden';
    const same = !!(C && C.co && +C.co.id === +coId && document.getElementById('_bkc-wrap') && document.getElementById('_bkc-wrap').children.length && !document.getElementById('_bkc-wrap').textContent.includes('Hleð…'));
    if (same && !opts.force) return;
    // 27.11.2026: annað félag opnað → óvistað blað fyrra félagsins skolast FYRST (vistunin les C.co), og aflæsing /
    // „PDF úrelt"-merkið fylgja ekki með yfir á næsta félag
    if (!(C && C.co && +C.co.id === +coId)) {
      if (_bladT && _bladBid) { clearTimeout(_bladT); _bladT = null; try { await vistaBlad(_bladBid); } catch (_) {} }
      _aflaest = false; _bladBreytt = false;
    }
    const gen = ++_bkcGen;
    if (!opts.keepScroll) {
      document.getElementById('_bkc-wrap').innerHTML = '<div style="padding:50px;text-align:center;color:#8b93a1">Hleð…</div>';
    }
    try { C = await load(coId); } catch (e) { console.warn('[bkc] load', e); C = null; }
    if (gen !== _bkcGen) return;
    if (!C) { document.getElementById('_bkc-wrap').innerHTML = '<div style="padding:50px;text-align:center;color:#c93c1d">Náði ekki í gögn.</div>'; return; }
    render();
    if (!opts.keepScroll) ov.scrollTop = 0;
    saekjaHokin();
  }
  // Nýjasta skýrsla fyrra árs, ólokin og hreyfð innan 90 daga, sé engin komin á þessu ári (sama regla og 553 og 593).
  function eldriDrog(reports, ar) {
    if ((reports || []).some(r => +r.year === ar)) return null;
    const r = (reports || []).filter(x => +x.year === ar - 1).sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0];
    return r && r.status !== 'final' && Date.now() - (Date.parse(r.updated_at) || 0) < 90 * 864e5 ? r : null;
  }
  async function reload() { if (C && C.co) open(C.co.id, { force: true, keepScroll: true }); }

  // ── röð-smellur á yfirlitinu (capture → víkur 272-hegðuninni) ──────────────
  function watch() {
    const v = document.getElementById('view-brunakerfi-yfirlit');
    if (!v) { setTimeout(watch, 900); return; }
    if (v.__bkcWatched) return;
    v.__bkcWatched = true;
    v.addEventListener('click', e => {
      const tr = e.target.closest('tr._bky-row');
      if (!tr) return;
      // hlekkir (ár-punktar) og hnappar (📋/🏷 o.fl.) halda sinni hegðun
      if (e.target.closest('a,button')) return;
      e.preventDefault(); e.stopPropagation();
      open(+tr.dataset.id);
    }, true);
  }
  function boot() { watch(); setTimeout(watch, 2500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  // openDocViewer er fluttur út svo 291 (reikningslínan) noti SAMA glugga —
  // annars yrðu tvö ólík mót fyrir sama verk í sama spjaldi.
  window.BrunakerfiFyrirtaeki = { open, reload, openDocViewer };
  console.log('[patch-274] Brunakerfi þjónustusíða fyrirtækis installed');
})();
/* === END BRUNAKERFI ÞJÓNUSTUSÍÐA === */
