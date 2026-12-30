/* === SLÖKKVIKERFIS SKOÐUN — þriðji þjónustuflokkurinn, sér síða (2026-09-21) ===
 *
 * Ósk Agnars: „start slökkvikerfi as a page and base on the look of ársskoðun. We might later
 * combine them 3 and just the tab that switch."
 *
 * ÚTLITIÐ er Ársskoðunar (153): dökkt málmband í haus, ár-reitir með LED, punktalínu-nóta,
 * stöðupillur. GEYMSLAN er það ekki: 153 býr í jsonb-blobbi (arsskodun_customers) með
 * `steps_<ár>` sem lyklanöfn; hér er ein röð per kerfi í `slokkvikerfi` og ein röð per skoðun í
 * `slokkvikerfi_skodanir` með skrefin sem dálka (sql/2026-09-21_slokkvikerfi.sql). Síðan les
 * sýnina `v_slokkvikerfi_yfirlit` og skrifar AÐEINS í `slokkvikerfi` (nóta, mánuður, nýtt kerfi).
 *
 * Snertir hvorki 153/187 (vörðuð lína) né 272. Sameining flokkanna þriggja síðar: allt sem er
 * flokks-háð er í FLOKKUR-hlutnum efst, restin er almenn.
 *
 * Skoðun er ALLTAF einu sinni á ári → engin tíðni, enginn Tíðni-dálkur. Enginn Akstur-dálkur;
 * breið Nóta í staðinn. Verð lá ekki fyrir 21.09 → „⚠ vantar", aldrei gisk.
 *
 * View `view-slokkvikerfi`, slug `#slokkvikerfi`. Public: window.Slokkvikerfi = { open, reload }.
 *
 * 21.09.2026 (síðar): Agnar vill brunaviðvörunarkerfið inn á sama hátt („það kerfi er ekki nægilega gott")
 * og að flokkarnir þrír virki eins. Síðan er því VERKSMIÐJA: window.Thjonustuskra.buaTil(FLOKKUR) býr til
 * eina síðu per flokk. Raðirnar bera alltaf SÖMU dálkanöfn og v_slokkvikerfi_yfirlit; flokkur sem á ekki þá
 * sýn gefur `saekja()` sem skilar röðum í því sniði (sjá 388-brunakerfi-skra.js). Valkvæmt per flokk:
 *   saekja() · vista(rod, patch) → {ok, villa} · opna(rod) · nytt (false = enginn takki) · skref ·
 *   rodTakki(rod) → HTML (aukatakki undir nafninu, 04.12.2026) · navEftir · felaSjalfgefid · verdHaus · verdTomt · verdKpi (false = ekkert „Verð vantar"-spjald) · tomt
 * Valkvæmt per röð: ar_slod {ár: slóð} (ár-reitur verður hlekkur) · verd_fast (upphæð í Verð-dálki) ·
 *   utan_lista (ekki á áskriftarlista flokksins).
 */
(() => {
  if (window.Thjonustuskra) return;

  const UPPHAFS_HASH = (location.hash || '').replace(/^#/, '');   // lesið við hleðslu skriftunnar, á undan ræsingu appsins

  function buaTil(FLOKKUR) {
  const THBOK_TEG = ({ brunaskra: 'brunakerfi', slokkvikerfi: 'slokkvikerfi' })[FLOKKUR.key] || null;   // 584-thjonustubok.js
  const VIEW_ID = 'view-' + FLOKKUR.key;
  const NAV_KEY = FLOKKUR.key;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Maí', 'Jún', 'Júl', 'Ágú', 'Sep', 'Okt', 'Nóv', 'Des'];
  const MON_FULL = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
  const SKREF = FLOKKUR.skref || [['skodad_at', 'Skoðað'], ['skyrsla_at', 'Skýrsla'], ['send_at', 'Send'], ['reikningur_at', 'Reikningur']];
  const ROOT = '_sk-root-' + FLOKKUR.key;
  const LS = FLOKKUR.key + '_sia_v1';   // gamall localStorage-lykill — aðeins einskiptis flutningur (Vidmot.flytja)
  // 15.10.2026 (regla Agnars): sía/röðun býr í Vidmot (472) — eitt val fyrir allar vélar, nýjasta ræður. Staða gagna
  // býr áfram á þjóninum í töflunum. Tafla/spjöld (state.utlit) er viljandi EKKI vistað (sjá hér að neðan).
  const V_SIA = 'skodun.' + FLOKKUR.key + '.sia';
  const THETT_VAL = 'skodun.' + FLOKKUR.key + '.thett';
  const UTLIT = [
    ['tafla', 'Tafla'],
    ['spjold', 'Spjöld'],
    ['thett', 'Þétt spjöld'],
  ];
  try { if (window.Vidmot && Vidmot.flytja) {
    Vidmot.flytja(V_SIA, LS, v => { if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined; const o = Object.assign({}, v); delete o.utlit; return Object.keys(o).length ? o : undefined; });
    localStorage.removeItem(LS);
  } } catch (_) {}

  const state = Object.assign({ stada: 'allt', man: 0, leit: '', postnr: '', felaUr: FLOKKUR.felaSjalfgefid !== false, sort: 'man', dir: 1 }, lesaSiu());
  // Geymum aðeins beinlínis valin þétt spjöld, fyrir hvern flokk. Tafla og venjuleg spjöld fylgja áfram sjálfgefnu útliti við endurhleðslu.
  // 24.12.2026 (regla Agnars 15.10.): valið býr í Vidmot (472) — eins á öllum vélum. Það er lesið við teikningu, ekki við hleðslu: stillingar
  // þjónsins eru ekki komnar þá. Gamli lykillinn í vafranum er aðeins lesinn sem upphafsgildi.
  delete state.utlit;
  function thettValid() {
    let gamalt = false;
    try { gamalt = localStorage.getItem(THETT_VAL) === '1'; } catch (_) {}
    try { return window.Vidmot ? Vidmot.lesa(THETT_VAL, gamalt) === true : gamalt; } catch (_) { return gamalt; }
  }
  let _rows = null, _loading = false, _villa = '';
  // Prófunarfélögin: 1404 „Test fyrirtæki" (fastur prófari lotnanna) og 1988 „PRÓFUN B - NewEmpire ehf." (03.12.2026).
  const PROF_FID = [1404, 1988];
  const erIApp = () => !!(document.body && document.body.classList.contains('appmode'));
  let _loadGen = 0, _lastLoad = 0;
  const CACHE_MS = 60000;

  function SB() { return (window.DB && DB.sb) || null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function toast(m) { if (window.Toast && Toast.show) Toast.show(m); else console.log('[' + FLOKKUR.key + ']', m); }
  // Agnar 21.09 (S26 í appinu): „myndi bara vilja ef ég zooma þá sæi ég meira af töflunni" — taflan er því
  // sjálfgefin, líka í app-ham (þar er html[data-viewmode] alltaf 'mobile', svo hann má ekki ráða). Spjöld aðeins
  // þegar glugginn er í raun mjór (≤ 900 px útlitsbreidd) eða þegar þau eru valin með rofanum.
  function utlit() { return UTLIT.some(([key]) => key === state.utlit) ? state.utlit : thettValid() ? 'thett' : ((window.innerWidth || 1200) <= 900 ? 'spjold' : 'tafla'); }
  function lesaSiu() { try { const s = window.Vidmot ? Vidmot.lesa(V_SIA, null) : null; return (s && typeof s === 'object' && !Array.isArray(s)) ? s : {}; } catch (_) { return {}; } }
  // Aðeins úr smell-/change-hlustara. Alltaf allir sex reitirnir — hluturinn sameinast á þjóninum (deepMerge).
  function vistaSiu() { try { if (window.Vidmot) Vidmot.setja(V_SIA, { stada: state.stada, man: state.man, postnr: state.postnr, felaUr: state.felaUr, sort: state.sort, dir: state.dir }); } catch (_) {} }
  function dm(iso) { if (!iso) return '—'; const p = String(iso).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function fmtKt(kt) { const t = String(kt || '').replace(/\D/g, ''); return t.length === 10 ? t.slice(0, 6) + '-' + t.slice(6) : String(kt || ''); }
  function kr(n) { return Math.round(n).toLocaleString('is-IS') + ' kr'; }

  // ── reglur (ein heimild hver) ────────────────────────────────────────────────
  // Síðasta skoðun: OKKAR lokaða skoðun ræður; annars skoðun fyrri þjónustuaðila.
  function sidast(r) { return r.sidast_okkar || r.fyrri_skodun || null; }
  // Næsta skoðun: SKOÐUNARMÁNUÐURINN ræður þegar hann er skráður (sami mánuður og Skoðun-dálkurinn sýnir);
  // vanti hann → 12 mánuðum eftir síðustu skoðun. 15.10.2026 (Agnar: Center Hótel með Skoðun NÓV og „síðast
  // 01/10/2025" bar „Þessi mánuður" í október) — áður réð síðasta dagsetning og staðan stangaðist á við dálkinn.
  // 28.12.2026: ár skoðunarinnar sem er framundan. fyrsta_ar (549) = fyrsta skoðun er á næsta ári; aðrir flokkar senda það ekki → líðandi ár.
  function skodunarAr(r) { return +r.fyrsta_ar > +r.ar_nu ? +r.fyrsta_ar : +r.ar_nu; }
  function naest(r) {
    if (r.skodunarmanudur) return new Date(skodunarAr(r), r.skodunarmanudur - 1, 1);
    const s = sidast(r);
    if (s) { const d = new Date(s); return new Date(d.getFullYear() + 1, d.getMonth(), 1); }
    return null;
  }
  // ── „Í vinnslu"-hakið (02.10.2026, Agnar: „það vantar líka hökin þarna sem setur stöðuna í vinnslu eins og er í
  //    fyrirtæki í ársskoðun") — sama merking og _ars-tu-toggle í 153: skoðað á staðnum, skýrsla/reikningur eftir.
  //    Geymt á ÞJÓNINUM (fjórar vélar): flokkur sem á sína geymslu gefur FLOKKUR.merkjaVinnslu (388: brunakerfi_customers);
  //    annars AppSettings[`<flokkur>_vinnsla`] = { [kerfi_id]: ár | -1 }. -1 = handvirkt slökkt (sama regla og 153).
  const VINNSLA_LYKILL = FLOKKUR.key + '_vinnsla';
  // 2. skoðun ársins (slökkvikerfi, 30.12.2026) á sitt eigið hak; annars stæði hakið frá þeirri fyrri áfram.
  const vinnslaGildi = r => +r.ar_nu + (+r.umferd > 1 ? +r.umferd / 100 : 0);
  function merktVinnsla(r) {
    if (r.merkt_vinnsla != null) return !!r.merkt_vinnsla;
    const AS = window.AppSettings, m = (AS && AS.path && AS.path(VINNSLA_LYKILL)) || {};
    return +m[String(r.kerfi_id)] === vinnslaGildi(r);
  }
  async function setjaVinnslu(r, on) {
    if (FLOKKUR.merkjaVinnslu) return FLOKKUR.merkjaVinnslu(r, on);
    const AS = window.AppSettings;
    if (!AS || !AS.save || !AS.path) return { ok: false, villa: 'Stillingageymslan (AppSettings) er ekki hlaðin' };
    const gildi = on ? vinnslaGildi(r) : -1;
    const svar = await AS.save({ [VINNSLA_LYKILL]: { [String(r.kerfi_id)]: gildi } });
    if (svar === false) return { ok: false, villa: 'Vistun stillinga mistókst' };
    const nu = (AS.path(VINNSLA_LYKILL) || {})[String(r.kerfi_id)];
    return +nu === gildi ? { ok: true } : { ok: false, villa: 'Gildið í stillingunum stemmir ekki við það sem var sent' };
  }
  // Hakið situr fremst í Staða-reitnum. Ekkert hak þegar skoðun ársins er rukkuð (Búið) eða kerfið er úr þjónustu —
  // þá heldur tómur reitur plássinu svo stöðuplöturnar standi í beinni línu.
  // 02.10.2026 (Agnar: „leyfðu mér að merkja líka það sem er í vinnslu og á eftir að rukka"): Órukkað fær hakið líka,
  // líka utan þjónustu — skýrslan er komin en reikningurinn í smíðum. Þar er hakið aðeins handvirkt (skýrsla ársins er
  // lokið, ekki drög), svo það kemur ekki sjálfkrafa á og læst eins og á drögum.
  const erOrukkad = s => s.k === 'orukkad' || !!s.orukkad;
  function vinnslaHak(r, s) {
    const ork = erOrukkad(s);
    // utan_lista: brunakerfi geymir merkið á áskriftarröðinni (388) — fyrirtæki utan lista á enga röð að merkja
    if (s.k === 'buid' || s.k === 'ur' || (!r.i_thjonustu && (!ork || r.utan_lista))) return '<span class="_sk-vchk-tom" aria-hidden="true"></span>';
    const hand = merktVinnsla(r), drog = !ork && !!r.skodun_id && !hand;
    const t = ork
      ? (hand ? 'Í vinnslu — reikningurinn er í smíðum; smelltu til að hreinsa' : 'Merkja sem Í vinnslu (reikningur eftir)')
      : drog ? 'Í vinnslu — skýrsla ársins er hafin' : hand ? 'Í vinnslu (skýrslugerð) — smelltu til að hreinsa' : 'Merkja sem Í vinnslu (skýrsla/reikningur eftir)';
    return '<button type="button" class="_sk-vchk' + (hand || drog ? ' on' : '') + '" data-vinnsla="' + r.kerfi_id + '"' + (drog ? ' disabled' : '') + ' aria-pressed="' + (hand || drog) + '" title="' + t + '" aria-label="' + t + '">' +
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg></button>';
  }
  function stada(r) {
    const skodad = !!(r.skodad_at || r.skyrsla_at || r.skodun_status === 'final');
    // Órukkað kemur Á UNDAN þjónustustöðunni: skoðun ársins án reiknings er ógreidd vinna hvort sem fyrirtækið
    // er enn í þjónustu eða ekki (mælt 21.09: Hlíðasmári 15 bar skýrslu 2026 en sást aðeins sem „Ekki á áskriftarlista").
    if (skodad && !r.reikningur_at) {
      const vidb = r.i_thjonustu ? '' : r.utan_lista ? ' · ekki á lista' : ' · úr þjónustu';
      // Merkt „Í vinnslu" (hakið): staðan segir það, en röðin telst ÁFRAM órukkuð (orukkad: true) — KPI, Órukkað-sían
      // og „felst aldrei" — svo ógreidd vinna týnist ekki þótt reikningurinn sé í smíðum.
      if (merktVinnsla(r)) return { k: 'vinnsla', t: 'Í vinnslu · órukkað' + vidb, c: 'work', o: 2, orukkad: true };
      return { k: 'orukkad', t: 'Órukkað' + vidb, c: 'late', o: 0 };
    }
    if (!r.i_thjonustu) return { k: 'ur', t: r.utan_lista ? 'Ekki á áskriftarlista' : 'Úr þjónustu', c: 'off', o: 9 };
    if (skodad && r.reikningur_at) return { k: 'buid', t: 'Búið ' + r.ar_nu + (+r.umferd > 1 ? ' · ' + r.umferd + '. skoðun' : ''), c: 'done', o: 5 };
    if (r.skodun_id || merktVinnsla(r)) return { k: 'vinnsla', t: 'Í vinnslu', c: 'work', o: 2 };
    const n = naest(r), nu = new Date(), m0 = new Date(nu.getFullYear(), nu.getMonth(), 1);
    if (!n) return { k: 'oskrad', t: 'Mánuð vantar', c: 'skip', o: 1 };
    if (n < m0) return { k: 'fram', t: 'Fram yfir · ' + MON[n.getMonth()] + ' ' + n.getFullYear(), c: 'late', o: 1 };
    if (n.getTime() === m0.getTime()) return { k: 'nu', t: 'Þessi mánuður', c: 'skip', o: 3 };
    return { k: 'framundan', t: 'Framundan · ' + MON[n.getMonth()] + ' ' + n.getFullYear(), c: 'plan', o: 4 };
  }
  // Verð: samtala kostnaðarlína skoðunar ársins, annars samningsverð kerfisins. null = vantar.
  function verd(r) {
    if (r.verd_fast != null) return +r.verd_fast;
    if (FLOKKUR.key !== 'slokkvikerfi') return null;
    // EIN formúla: 386 á útreikninginn (línur × afsl., skýrslugerð, akstur, heildarafsláttur). Án vsk.
    const S6 = window.SlokkvikerfiSkyrsla;
    if (S6 && S6.summa) { const su = S6.summa(r.kostnadur || {}); if (su != null) return su; }
    return r.verd_an_vsk != null ? +r.verd_an_vsk : null;
  }
  function arin() { return Ar.kassar(); }   // í desember er næsta ár síðasti kassinn; r.ar_nu er áfram líðandi ár

  // ── gögn ────────────────────────────────────────────────────────────────────
  // 29.12.2026: DB.sb verður til eftir innskráningarathugunina (~1 s). Opnist síðan beint á #brunaskra sótti listinn á undan,
  // féll á „Engin tenging" og stóð á „0 kerfi" þar til skipt var um síðu. Mælt þrisvar í röð á lifandi síðu.
  async function bidaTengingar() { for (let i = 0; i < 150 && !SB(); i++) await new Promise(r => setTimeout(r, 100)); }
  async function load() {
    await bidaTengingar();
    if (FLOKKUR.saekja) return await FLOKKUR.saekja();
    const sb = SB(); if (!sb) throw new Error('Engin tenging við gagnagrunn');
    // Blaðsíðað: PostgREST sker hljóðlaust við 1000 raðir (audit-pagination).
    const BLS = 1000; let ut = [];
    for (let fra = 0; ; fra += BLS) {
      const { data, error } = await sb.from(FLOKKUR.syn).select('*').order('kerfi_id').range(fra, fra + BLS - 1);
      if (error) throw new Error(error.message || String(error));
      ut = ut.concat(data || []);
      if (!data || data.length < BLS) break;
    }
    return ut;
  }
  async function reload(opts) {
    opts = opts || {};
    const force = opts === true || opts.force;
    if (!force && _rows && (Date.now() - _lastLoad) < CACHE_MS) { render(); return; }
    const gen = ++_loadGen;
    _loading = true; _villa = '';
    // 01.10.2026: fyrsta teikningin má sýna „Sæki…" — endurtekin opnun má EKKI
    // tæma síðuna (Agnar: hopp við síusmell / bak / hash). Stale svar hunsað.
    if (_rows == null) render();
    try {
      const rows = await load();
      if (gen !== _loadGen) return;
      // 04.12.2026 (Agnar strikaði yfir prófraðirnar í Slökkvikerfi í appi Binna): í öppunum sjást prófunarfélögin
      // ekki — hvorki í listanum né í talningunum. Skrifstofuvefurinn sýnir þau áfram (lotur prófa þar). Ekkert eytt.
      _rows = erIApp() ? rows.filter(r => PROF_FID.indexOf(+r.fyrirtaeki_id) < 0) : rows;
      _lastLoad = Date.now();
    } catch (e) {
      if (gen !== _loadGen) return;
      _villa = (e && e.message) || String(e);
      _rows = _rows || [];
      console.warn('[slokkvikerfi] load', e);
    }
    _loading = false;
    if (gen !== _loadGen) return;
    if (opts.quiet && !_villa) {
      const v = document.getElementById(VIEW_ID);
      if (!(v && v.classList.contains('active'))) return;
    }
    render();
  }
  // 18.12.2026 (Agnar: flipi á Kröfu yfirliti sem sýnir allt sem er í vinnslu þvert á þjónustur):
  // gagna-helmingur reload() (176) klofinn út ÁN render()-kallsins — síður sem lesa AÐRA flokka en
  // sinn eigin (166-krofu-yfirlit.js) eiga ekki að teikna inn í falda sýn þessa flokks í leiðinni.
  async function radir() {
    if (_rows == null || (Date.now() - _lastLoad) >= CACHE_MS) {
      try {
        const rows = await load();
        _rows = erIApp() ? rows.filter(r => PROF_FID.indexOf(+r.fyrirtaeki_id) < 0) : rows;
        _lastLoad = Date.now();
      } catch (e) {
        console.warn('[thjonustuskra] radir', FLOKKUR.key, e);
        // 18.12.2026 (leiðrétt eftir ráðgjöf netvordur): án geymds svars (fyrsta sókn
        // mistekst) má villan EKKI gleypast í [] — 166's "Í vinnslu"-flipi myndi þá sýna
        // "ekkert í vinnslu" í stað villuboðs. Með geymt svar (bakgrunns-endurnýjun
        // mistekst) er öruggt að skila gamla svarinu þegjandi, eins og reload() gerir annars.
        if (_rows == null) throw e;
      }
    }
    return _rows || [];
  }
  // Vistun les svarið áður en „✓" er sagt (skill heidarlegt-vidmot): uppfærslan skilar röðinni
  // og gildið er borið saman við það sem var sent. RLS sem þegir skilar tómu fylki → villa.
  async function vistaKerfi(kerfiId, patch) {
    if (FLOKKUR.vista) { const rod0 = (_rows || []).find(x => x.kerfi_id === kerfiId); try { return await FLOKKUR.vista(rod0, patch); } catch (e) { return { ok: false, villa: (e && e.message) || String(e) }; } }
    const sb = SB(); if (!sb) return { ok: false, villa: 'Engin tenging' };
    const sendur = Object.assign({}, patch, { updated_by: (window.CurrentUser && CurrentUser.name) || 'app' });
    const { data, error } = await sb.from(FLOKKUR.tafla).update(sendur).eq('id', kerfiId).select('id,' + Object.keys(patch).join(','));
    if (error) return { ok: false, villa: error.message || String(error) };
    const rod = data && data[0];
    if (!rod) return { ok: false, villa: 'Þjónninn skilaði engri röð' };
    const stemmir = Object.keys(patch).every(k => String(rod[k] == null ? '' : rod[k]) === String(patch[k] == null ? '' : patch[k]));
    return stemmir ? { ok: true, rod } : { ok: false, villa: 'Gildið á þjóninum stemmir ekki við það sem var sent' };
  }

  // ── síun og röðun ───────────────────────────────────────────────────────────
  function filteredSorted() {
    const q = state.leit.trim().toLowerCase();
    const ut = (_rows || []).map(r => ({ r, s: stada(r) })).filter(x => {
      const r = x.r;
      if (state.felaUr && !r.i_thjonustu && !erOrukkad(x.s)) return false;   // órukkað felst aldrei
      if (state.stada !== 'allt' && x.s.k !== state.stada && !(state.stada === 'orukkad' && x.s.orukkad)) return false;
      if (state.man && r.skodunarmanudur !== state.man) return false;
      if (state.postnr && String(r.postnumer || '') !== state.postnr) return false;
      if (q && [r.nafn, r.heiti, r.tegund, r.nota, r.heimilisfang, r.kennitala].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    const gildi = x => {
      const r = x.r;
      switch (state.sort) {
        case 'postnr': return String(r.postnumer || '');
        case 'nafn': return String(r.nafn || '').toLowerCase();
        case 'nota': return String(r.nota || '').toLowerCase();
        case 'heim': return (String(r.postnumer || '') + ' ' + String(r.heimilisfang || '')).toLowerCase();   // póstnúmerið stendur fremst í reitnum
        case 'ar': return String(sidast(r) || '');
        case 'skref': return SKREF.filter(s => r[s[0]]).length;
        case 'ein': return r.einingar || 0;
        case 'verd': return verd(r) || 0;
        case 'stada': return x.s.o;
        default: return r.skodunarmanudur || 99;
      }
    };
    ut.sort((a, b) => { const p = gildi(a), q2 = gildi(b); return (p > q2 ? 1 : p < q2 ? -1 : String(a.r.nafn).localeCompare(String(b.r.nafn), 'is')) * state.dir; });
    return ut;
  }

  // ── teikning ────────────────────────────────────────────────────────────────
  // 16.12.2026 (Agnar, tilvísunarmyndir: „þrem skynjurum/perum á hverju ári, sem nemur, skýrslu og reikning,
  // og hvort sé staðfest par"): brunaskra-flokkurinn (388) sendir ar_nemur/ar_med_reikningur/ar_stadfest á
  // hverri röð — aðrir flokkar (slökkvikerfi, úðakerfi) gera það ekki og halda því gömlu einnar-peru pillunni.
  // 18.12.2026 (Agnar: „Kerfin" á eiga að nota sömu kassa og Fyrirtæki í þjónustu): hvort skoðunarmánuður
  // yfirstandandi árs sé kominn/liðinn — SAMA próf og arHtml notar fyrir ._yr.now/.penda, deilt hér svo
  // arHtml3 (brunakerfi, langflest ár á #brunaskra) fái sama rautt/gult-mat en ekki sér eintak af prófinu.
  // 18.12.2026 (leiðrétt eftir ráðgjöf elon-musk): var <= (lét yfirstandandi OG ótilgreindan
  // mánuð teljast "kominn"/rautt) — á skjön við RAFKERFI.md 2.1 (187 yrCls: notDue=!(_im<_curMonth)
  // → "ágúst er enn gull"). Rétt: AÐEINS strangt LIÐINN mánuður (_im>0 && _im<curMonth) telst kominn;
  // ótilgreindur mánuður og yfirstandandi mánuður eru BÆÐI enn gult/pending, ekki rautt.
  function kominnMan(r) { return !!r.skodunarmanudur && skodunarAr(r) === +r.ar_nu && (new Date().getMonth() + 1) > r.skodunarmanudur; }
  function arHtml3(r) {
    const medSkyrslu = (r.ar_med_skyrslu || []).map(Number);
    const medReikn = (r.ar_med_reikningur || []).map(Number);
    const stadfest = (r.ar_stadfest || []).map(Number);
    const askrift = +r.einingar_askrift || 0;
    return '<span class="_sk-yrs _sk-yrs3">' + arin().map(y => {
      const hasSkyrsla = medSkyrslu.indexOf(y) >= 0;
      const hasReikn = medReikn.indexOf(y) >= 0;
      // 18.12.2026 (leiðrétt eftir ráðgjöf): ytri kassalitur — SAMA merking og ._yr (RAFKERFI.md 2.1):
      // bæði skýrsla og reikningur = grænt (both). now/penda eiga EINGÖNGU við þegar ENGIN skýrsla er
      // til (nákvæmlega eins og arHtml, sem aðeins nær því greinarskili þegar `med.indexOf(y) < 0`) —
      // annars myndi ár með skýrslu en án reiknings (hasSkyrsla && !hasReikn) ranglega lýsast rautt/gult.
      // „stadfest" (parað skjal) er SITT EIGIÐ merki — heldur sinni rönd óháð kassalitnum hér.
      const boxCls = (hasSkyrsla && hasReikn) ? 'both'
        : (!hasSkyrsla && y === skodunarAr(r) && r.i_thjonustu) ? (kominnMan(r) ? 'now' : 'penda') : '';
      const nemurTal = (r.ar_nemur && r.ar_nemur[y] != null) ? +r.ar_nemur[y] : null;
      // 16.12.2026 (code review): askrift er NÚVERANDI áskriftarstærð — 388 geymir enga sögu um hana. Að bera
      // eldri ár saman við hana myndi merkja ár sem stemmdu fullkomlega á sínum tíma sem „stemmir ekki" ef
      // kerfið hefur stækkað/minnkað síðan. Samanburðurinn á því aðeins við hjá ári ársins sjálfs.
      const stemmir = y === r.ar_nu && nemurTal != null && askrift > 0 ? nemurTal === askrift : null;
      const nemurCls = nemurTal == null ? '' : (stemmir === false ? ' warn' : ' on');
      const nemurTt = nemurTal == null ? 'Nemur — gögn vantar ' + y
        : 'Nemur ' + nemurTal + (y === r.ar_nu && askrift > 0 ? ' af ' + askrift + ' á áskrift' : '') + (stemmir === false ? ' — stemmir EKKI við áskrift' : stemmir === true ? ' — stemmir við áskrift' : '');
      const erStadfest = stadfest.indexOf(y) >= 0;
      const slod = r.ar_slod && r.ar_slod[y];
      const tt = y + (erStadfest ? ' · staðfest par' : '') + ' — ' + nemurTt + ' · skýrsla ' + (hasSkyrsla ? 'já' : 'nei') + ' · reikningur ' + (hasReikn ? 'já' : 'nei');
      const innra = '<span class="_sk-yr3-y">' + String(y).slice(2) + '</span>' +
        '<span class="_sk-yr3-dots">' +
          '<i class="d-n' + nemurCls + '" title="Nemur"></i>' +
          '<i class="d-s' + (hasSkyrsla ? ' on' : '') + '" title="Skýrsla"></i>' +
          '<i class="d-r' + (hasReikn ? ' on' : '') + '" title="Reikningur"></i>' +
        '</span>';
      const cls = '_sk-yr3' + (boxCls ? ' ' + boxCls : '') + (erStadfest ? ' stadfest' : '');
      return slod
        ? '<a class="' + cls + '" href="' + esc(slod) + '" target="_blank" rel="noopener" title="' + esc(tt) + '">' + innra + '</a>'
        : '<span class="' + cls + '" title="' + esc(tt) + '">' + innra + '</span>';
    }).join('') + '</span>';
  }
  function arHtml(r) {
    if (r.ar_nemur) return arHtml3(r);
    const med = (r.ar_med_skyrslu || []).map(Number);
    const fyrriAr = r.fyrri_skodun ? +String(r.fyrri_skodun).slice(0, 4) : 0;
    return '<span class="_sk-yrs">' + arin().map(y => {
      let cls = '', tt = y > r.ar_nu ? y + ' — næsta ár, ekki komið að skoðun' : 'Ekki í þjónustu þetta ár';
      if (med.indexOf(y) >= 0) { cls = (y === r.ar_nu && r.reikningur_at) ? ' lit both' : ' lit on'; tt = 'Skoðunarskýrsla ' + y + (cls.indexOf('both') > 0 ? ' · reikningur' : '') + (y === r.ar_nu && +r.umferd > 1 && r.skodun_status !== 'final' ? ' · ' + r.umferd + '. skoðun eftir' : ''); }
      else if (y === fyrriAr) { cls = ' on'; tt = 'Skoðað ' + dm(r.fyrri_skodun) + ' af ' + (r.fyrri_adili || 'öðrum þjónustuaðila'); }
      else if (y === skodunarAr(r) && r.i_thjonustu) {
        const kominn = kominnMan(r);
        cls = kominn ? ' now' : ' penda';
        // 18.12.2026: kominnMan() má núna skila false líka þegar skodunarmanudur er ósettur
        // (sjá athugasemd við fallið) — MON_FULL[-1] væri "undefined" í tooltip-textanum.
        tt = kominn ? 'Skoðun ' + y + ' vantar' : (r.skodunarmanudur ? 'Skoðun ' + y + ' er í ' + MON_FULL[r.skodunarmanudur - 1] : 'Skoðun ' + y + ' vantar — mánuður ósettur');
      }
      const slod = r.ar_slod && r.ar_slod[y];
      return slod ? '<a class="_sk-yr' + cls + '" href="' + esc(slod) + '" target="_blank" rel="noopener" title="' + esc(tt) + ' — opna skýrsluna">' + String(y).slice(2) + '</a>'
        : '<span class="_sk-yr' + cls + '" title="' + esc(tt) + '">' + String(y).slice(2) + '</span>';
    }).join('') + '</span>';
  }
  function skrefHtml(r) {
    return '<span class="_sk-skref">' + SKREF.map(s => '<i class="' + (r[s[0]] ? 'on' : '') + '" title="' + s[1] + (r[s[0]] ? ' ' + dm(r[s[0]]) : ' — ekki búið') + '">' + s[1].slice(0, 2) + '</i>').join('') + '</span>';
  }
  // 09.10.2026 — einingafjöldi kerfisins (FLOKKUR.einingar): talan úr nýjustu skoðunarskýrslu (sama og haus 274), annars áskriftarkortið.
  function einHtml(r) {
    if (r.einingar == null) return '<span class="_sk-mono" style="color:#94a3b8">—</span>';
    const ur = r.einingar_ar ? 'úr skoðun ' + r.einingar_ar : 'úr áskriftarkorti (engin skýrsla)';
    const misr = r.einingar_ar && r.einingar_askrift && r.einingar_askrift !== r.einingar ? ' · áskriftarkort segir ' + r.einingar_askrift : '';
    return '<span class="_sk-mono' + (r.einingar_ar ? '' : ' _sk-ein-askrift') + '" title="' + esc(r.einingar + ' einingar ' + ur + misr) + '">' + r.einingar + (misr ? ' <span class="_sk-ein-misr" aria-hidden="true">≠</span>' : '') + '</span>';
  }
  // 16.12.2026 (Agnar: „ég vill sjá einhverjar tölur þarna … skýrslan sem er ósend, upphæð síðasta árs, eða áætlaðar
  // tekjur"): r.virdi_heimild (388, brunakerfi) segir hvaðan talan er sótt þegar raunreikningur ársins vantar enn.
  // Merkt með ≈ og titli svo áætlun lesist aldrei sem staðfestur reikningur — sama regla og „Áætlað virði" annars staðar.
  const VERD_HEIMILD_T = { aaetlun: 'áætlun — síðasti reikningur fyrra árs', drog: 'drög — úr óskilaðri skýrslu ársins', handvirk: 'handvirk áætlun' };
  function verdHtml(r) {
    const v = verd(r);
    if (v == null && FLOKKUR.verdTomt != null) return '<span class="_sk-mono" style="color:#94a3b8">' + esc(FLOKKUR.verdTomt) + '</span>';
    if (v == null) return '<span class="_sk-vantar" title="Ekkert verð skráð — reikningsdrög verða til án upphæðar">⚠ vantar</span>';
    const h = r.virdi_heimild && VERD_HEIMILD_T[r.virdi_heimild];
    if (h) return '<span class="_sk-mono _sk-verd-aaetl" title="' + esc(kr(v) + ' — ' + h) + '">≈ ' + kr(v) + '</span>';
    return '<span class="_sk-mono">' + kr(v) + '</span>';
  }

  // ATH: <table> ber data-_pm-status-done="1" — 00-legacy.js (enhanceStatusCells) setur annars tækja-
  // fellilista (Active / Í geymslu / Ónýtt) ofan í hvern „Staða“-dálk og skrifar í uttaeki.status
  // á gildinu í dálki 0 (hér póstnúmer). Sama gildra og 272 og 153 lentu í.
  function render() {
    const root = document.getElementById(ROOT); if (!root) return;
    const syn = utlit();
    const thett = syn === 'thett';
    const vEl = document.getElementById(VIEW_ID);
    if (vEl) {
      vEl.classList.toggle('_sk-spjold', syn !== 'tafla');
      vEl.classList.toggle('_sk-thett', thett);
    }
    if (_rows == null) { root.innerHTML = '<div class="_sk-tomt">Sæki…</div>'; return; }
    const allt = (_rows || []).map(r => ({ r, s: stada(r) }));
    const virk = allt.filter(x => x.r.i_thjonustu);
    const grunnur = state.felaUr ? allt.filter(x => x.r.i_thjonustu || erOrukkad(x.s)) : allt;
    const tel = f => virk.filter(f).length;
    const arNu = (_rows[0] && _rows[0].ar_nu) || new Date().getFullYear();
    const th = (k, t, extra) => '<th data-sort="' + k + '"' + (extra || '') + '>' + t + (state.sort === k ? '<span class="_sk-sa">' + (state.dir > 0 ? '▲' : '▼') + '</span>' : '') + '</th>';
    const ST = [['allt', 'Allt'], ['fram', 'Fram yfir'], ['nu', 'Þessi mánuður'], ['vinnsla', 'Í vinnslu'], ['orukkad', 'Órukkað'], ['framundan', 'Framundan'], ['buid', 'Búið']];
    const pn = {}; (_rows || []).forEach(r => { if (r.postnumer) pn[r.postnumer] = 1; });
    const sia = filteredSorted();

    const kpis = '<div class="_sk-kpis" data-sk-section="kpis">' +
        kpi('Kerfi í þjónustu', virk.length) + kpi('Skoðað ' + arNu, tel(x => x.r.skodad_at || x.r.skyrsla_at)) +
        kpi('Á gjalddaga / fram yfir', tel(x => x.s.k === 'nu' || x.s.k === 'fram'), true) +
        kpi('Skoðað en órukkað', allt.filter(x => erOrukkad(x.s)).length, true) + (FLOKKUR.verdKpi === false ? '' : kpi('Verð vantar', tel(x => verd(x.r) == null), true)) +
      '</div>';
    const stoduSia = '<div class="_sk-sia" data-sk-section="stada">' + ST.map(s => { const n = s[0] === 'allt' ? grunnur.length : s[0] === 'orukkad' ? allt.filter(x => erOrukkad(x.s)).length : grunnur.filter(x => x.s.k === s[0]).length; return '<button class="_sk-chip' + (state.stada === s[0] ? ' on' : '') + '" data-st="' + s[0] + '">' + s[1] + '<b>' + n + '</b></button>'; }).join('') + '</div>';
    const manadaSia = '<div class="_sk-sia" data-sk-section="manudur"><button class="_sk-chip' + (state.man === 0 ? ' on' : '') + '" data-m="0">Allir mánuðir</button>' +
        MON.map((m, i) => { const n = tel(x => x.r.skodunarmanudur === i + 1); return '<button class="_sk-chip' + (state.man === i + 1 ? ' on' : '') + (n ? '' : ' tom') + '" data-m="' + (i + 1) + '">' + m + (n ? '<b>' + n + '</b>' : '') + '</button>'; }).join('') + '</div>';
    const leit = '<div class="_sk-sia" data-sk-section="leit"><input id="_sk-leit" class="_sk-inp" aria-label="Leita að fyrirtæki, kerfi eða nótu" placeholder="Leita að fyrirtæki, kerfi eða nótu" value="' + esc(state.leit) + '">' +
        '<select id="_sk-postnr" class="_sk-inp" style="max-width:150px"><option value="">Öll póstnúmer</option>' + Object.keys(pn).sort().map(p => '<option' + (state.postnr === p ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select>' +
        '<label class="_sk-lbl"><input type="checkbox" id="_sk-fela"' + (state.felaUr ? ' checked' : '') + '> Fela þau sem eru úr þjónustu</label>' +
        '<span class="_sk-sp"></span><span class="_sk-lbl">' + sia.length + ' af ' + allt.length + '</span></div>';

    sameina(root,
      '<div class="_sk-hd"><h1>' + (FLOKKUR.takn ? FLOKKUR.takn + ' ' : '') + FLOKKUR.titill + ' <small>' + arNu + '</small></h1><span class="_sk-sp"></span>' +
        '<span class="_sk-utlit" role="group" aria-label="Útlit">' + UTLIT.map(([key, label]) =>
          '<button type="button" class="_sk-btn' + (syn === key ? ' on' : '') + '" data-utlit="' + key +
          '" aria-pressed="' + (syn === key) + '">' + label + '</button>').join('') + '</span>' + (THBOK_TEG && window.Thjonustubok ? '<button class="_sk-btn" id="_sk-bok">📘 Þjónustubækur</button>' : '') + '<button class="_sk-btn" id="_sk-prenta">🖨 Prenta lista</button>' + (FLOKKUR.nytt === false ? '' : '<button class="_sk-btn _sk-pri" id="_sk-nytt">＋ Nýtt kerfi</button>') + '</div>' +
      (_villa ? '<div class="_sk-villa">⚠ Náði ekki í gögnin: ' + esc(_villa) + ' <button class="_sk-btn" id="_sk-aftur">Reyna aftur</button></div>' : '') +
      (thett
        ? leit + stoduSia + '<details class="_sk-thett-yfirlit" data-sk-details><summary>Mánuðir og yfirlit</summary>' + manadaSia + kpis + '</details>'
        : kpis + stoduSia + manadaSia + leit) +
      // 02.10.2026 (Agnar: „allt of stórt bil ennþá þarna, síðan á póstnúmerið að vera fyrir framan heimilisfangið"):
      // Póstur-dálkurinn er farinn — póstnúmerið stendur fremst í Heimilisfangi eins og á Ársskoðun.
      // 24.12.2026: hver dálkur ber klasa og breiddirnar búa á EINUM stað, í stílblaðinu hér neðar (col._sk-c-…).
      '<div class="_sk-tblwrap"><table class="_sk-tbl" data-_pm-status-done="1"><colgroup>' + ['nafn', 'nota', 'heim', 'ar', 'man', 'skref'].concat(FLOKKUR.einingar ? ['ein'] : [], ['verd', 'stada']).map(k => '<col class="_sk-c-' + k + '">').join('') + '</colgroup>' +
        '<thead><tr>' + th('nafn', 'Fyrirtæki · kerfi') + th('nota', 'Nóta') + th('heim', 'Heimilisfang') + th('ar', 'Ár', ' style="text-align:center"') + th('man', 'Skoðun') + th('skref', 'Skref ' + arNu) + (FLOKKUR.einingar ? th('ein', 'Einingar', ' style="text-align:right"') : '') + th('verd', FLOKKUR.verdHaus || 'Verð') + th('stada', 'Staða') + '</tr></thead><tbody>' +
        (sia.map(x => { const r = x.r; const aukaTk = FLOKKUR.rodTakki ? FLOKKUR.rodTakki(r) : ''; return '<tr class="_sk-row' + (r.i_thjonustu ? '' : ' ur') + '" data-fid="' + r.fyrirtaeki_id + '" data-kid="' + r.kerfi_id + '">' +
          '<td><span class="_sk-co">' + esc(r.nafn) + (r.i_arsskodun ? '&nbsp;<span class="_sk-svc" title="Líka í ársskoðun slökkvitækja">🧯</span>' : '') + '</span>' +
            '<span class="_sk-undir">' + (r.kennitala ? '<span class="_sk-kt">kt. ' + esc(fmtKt(r.kennitala)) + '</span>' : '') + '<span class="_sk-kerfi">' + esc(r.heiti) + (r.tegund ? ' · ' + esc(r.tegund) : '') + '</span></span>' + aukaTk + '</td>' +
          '<td class="_sk-notacell"><textarea class="_sk-nota" rows="1" data-kid="' + r.kerfi_id + '" title="' + esc(r.nota || '') + '" placeholder="· · · · · · · ·">' + esc(r.nota || '') + '</textarea><span class="_sk-notast" data-st="' + r.kerfi_id + '"></span></td>' +
          '<td><span class="_sk-addr">' + (r.postnumer ? '<span class="_sk-post">' + esc(r.postnumer) + '</span> ' : '') + esc(r.heimilisfang || '') + '</span></td>' +
          '<td style="text-align:center">' + arHtml(r) + '<span class="_sk-sidast">síðast ' + dm(sidast(r)) + '</span></td>' +
          // 15.10.2026 (Agnar: „Skoðun strax hægra megin við árs-boxin, á undan Skref, í báðum listum"): Ár · Skoðun · Skref.
          '<td><select class="_sk-man" data-kid="' + r.kerfi_id + '" title="Skoðunarmánuður"><option value="">—</option>' + MON.map((m, i) => '<option value="' + (i + 1) + '"' + (r.skodunarmanudur === i + 1 ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></td>' +
          '<td>' + skrefHtml(r) + '</td>' + (FLOKKUR.einingar ? '<td style="text-align:right">' + einHtml(r) + '</td>' : '') + '<td>' + verdHtml(r) + '</td>' +
          '<td><span class="_sk-stcell">' + vinnslaHak(r, x.s) + '<span class="_sk-st _sk-st--' + x.s.c + '">' + esc(x.s.t) + '</span></span></td></tr>'; }).join('') ||
          '<tr><td colspan="' + (FLOKKUR.einingar ? 9 : 8) + '" class="_sk-tomt">' + (allt.length ? 'Ekkert kerfi passar við síuna.' : (FLOKKUR.tomt || 'Ekkert slökkvikerfi skráð enn — smelltu á „＋ Nýtt kerfi".')) + '</td></tr>') +
        '</tbody>' + samtolHtml(sia) + '</table></div>' +
      '<div class="_sk-cards">' + (sia.length ? sia.map(x => kortHtml(x, thett)).join('') :
        '<div class="_sk-tomt">' + esc(allt.length ? 'Ekkert kerfi passar við síuna.' : (FLOKKUR.tomt || 'Ekkert kerfi skráð.')) + '</div>') +
      samtolKort(sia) + '</div>');
  }

  function kortHtml({ r, s: stada }, thett) {
    return '<div class="_sk-card _sk-row' + (r.i_thjonustu ? '' : ' ur') + '" data-fid="' + r.fyrirtaeki_id + '" data-kid="' + r.kerfi_id + '">' +
        '<div class="_sk-cardhd"><div class="_sk-cardnafn"><span class="_sk-co">' + esc(r.nafn) + (r.i_arsskodun ? ' <span class="_sk-svc" title="Líka í ársskoðun slökkvitækja">🧯</span>' : '') + '</span>' +
          '<span class="_sk-kerfi">' + esc(r.postnumer || '') + (r.heimilisfang ? ' · ' + esc(r.heimilisfang) : '') + '</span>' +
          '<span class="_sk-kerfi">' + esc(r.heiti) + (r.tegund ? ' · ' + esc(r.tegund) : '') + '</span>' + (FLOKKUR.rodTakki ? FLOKKUR.rodTakki(r) : '') + '</div>' +
          '<span class="_sk-stcell">' + vinnslaHak(r, stada) + '<span class="_sk-st _sk-st--' + stada.c + '">' + esc(stada.t) + '</span></span></div>' +
         (thett ? '<div class="_sk-thett-adgerd"><button type="button" class="_sk-btn _sk-opna" data-sk-opna>Opna skoðun</button></div>' +
           '<details class="_sk-thett-info" data-sk-details><summary>Nánar</summary>' : '') +
        '<div class="_sk-cardlina"><label>Skoðun</label><select class="_sk-man" data-kid="' + r.kerfi_id + '" title="Skoðunarmánuður"><option value="">— mánuð vantar —</option>' + MON_FULL.map((m, i) => '<option value="' + (i + 1) + '"' + (r.skodunarmanudur === i + 1 ? ' selected' : '') + '>' + m + '</option>').join('') + '</select>' +
          '<span class="_sk-cardsidast">síðast ' + dm(sidast(r)) + '</span></div>' +
        '<div class="_sk-cardlina">' + arHtml(r).replace('<span class="_sk-sidast">', '<span class="_sk-sidast" style="display:none">') + skrefHtml(r) + (FLOKKUR.einingar ? '<span class="_sk-sp"></span><span class="_sk-ein-k">' + einHtml(r) + ' ein.</span>' : '') + '<span class="_sk-sp"></span>' + verdHtml(r) + '</div>' +
        '<div class="_sk-notacell"><textarea class="_sk-nota" rows="2" data-kid="' + r.kerfi_id + '" placeholder="Nóta…">' + esc(r.nota || '') + '</textarea><span class="_sk-notast"></span></div>' +
         (thett ? '</details>' : '') + '</div>';
  }
  // 11.12.2026 (Agnar, Brunakerfis skoðun: „og setja líka samtölur á brunakerfisþjónustuna"): samtölur neðst í töflunni fyrir
  // raðirnar í síunni — fjöldi kerfa, einingar og verð/reikningar (aðeins raðir sem hafa tölu; hinar taldar sér).
  function samtol(sia) {
    let ein = 0, einN = 0, kr = 0, krN = 0;
    sia.forEach(x => { const r = x.r; if (r.einingar != null && isFinite(+r.einingar)) { ein += +r.einingar; einN++; } const v = verd(r); if (v != null && isFinite(v)) { kr += v; krN++; } });
    return { n: sia.length, ein, einN, kr: Math.round(kr), krN };
  }
  const iskS = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  function samtolHtml(sia) {
    if (!sia.length) return '';
    const t = samtol(sia), vsk = FLOKKUR.verdVsk ? ' ' + FLOKKUR.verdVsk : '';
    const tt = 'Samtals fyrir ' + t.n + ' kerfi í síunni · ' + (FLOKKUR.verdHaus || 'Verð') + ': ' + iskS(t.kr) + ' kr' + vsk + ' á ' + t.krN + ' kerfum (' + (t.n - t.krN) + ' án tölu)' + (FLOKKUR.einingar ? ' · einingar ' + t.ein + ' á ' + t.einN + ' kerfum' : '');
    return '<tfoot><tr class="_sk-samtals" title="' + esc(tt) + '" style="font-weight:700">' +
      '<td colspan="6" style="text-align:right;padding-right:12px">Samtals · ' + t.n + ' kerfi í síunni</td>' +
      (FLOKKUR.einingar ? '<td style="text-align:right"><span class="_sk-mono">' + iskS(t.ein) + '</span></td>' : '') +
      '<td><span class="_sk-mono">' + iskS(t.kr) + ' kr</span>' + (vsk ? '<small style="display:block;font-weight:500;opacity:.75">' + esc(vsk.trim()) + ' · ' + t.krN + ' af ' + t.n + '</small>' : '') + '</td><td></td></tr></tfoot>';
  }
  function samtolKort(sia) {
    if (!sia.length) return '';
    const t = samtol(sia), vsk = FLOKKUR.verdVsk ? ' ' + FLOKKUR.verdVsk : '';
    return '<div class="_sk-card _sk-samtals" style="font-weight:700"><div class="_sk-cardlina"><span>Samtals · ' + t.n + ' kerfi</span><span class="_sk-sp"></span>' +
      (FLOKKUR.einingar ? '<span class="_sk-mono">' + iskS(t.ein) + ' ein.</span><span class="_sk-sp"></span>' : '') +
      '<span class="_sk-mono">' + iskS(t.kr) + ' kr' + esc(vsk) + '</span></div></div>';
  }
  // ── sameina: í stað root.innerHTML = … (24.09.2026, Agnar: „þegar ég ýti á filter-mánuðina hoppar allt út um allt“)
  //   Hver smellur á síu endurskrifaði alla rótina: haus, KPI, síuraðir, tafla og spjöld — nýir hnútar, skrunstaða
  //   glötuð, og pappar sem skreyta hnútana (392 útlit, 405 emoji-strípun, 409 titill, 313 litir) þurftu tif til að ná
  //   þeim aftur → blikk og hopp. Nú er nýja HTML-ið borið saman við tréð sem er til og aðeins því breytt sem breyttist:
  //   textar/klasar/eigindi uppfærð í sömu hnútum, raðir lyklaðar á data-kid, kerfisklasar annarra pappa haldast.
  const HALDA_KLASA = /^(_s4\d\d-|b40\w+-|_pe-|_cc313|_b4)/;
  const HALDA_EIGIND = /^(style|data-cc313|data-s4|data-b40|data-_pm-status-done)/;
  function anEmoji(t) { try { return String(t || '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim(); } catch (_) { return String(t || '').trim(); } }
  function lykill(n) {
    if (n.nodeType !== 1) return n.nodeType === 3 ? '#t' : '#o';
    return n.tagName + '|' + (n.id || '') + '|' + (n.getAttribute('data-kid') || n.getAttribute('data-m') || n.getAttribute('data-st') || n.getAttribute('data-sort') || n.getAttribute('data-utlit') || n.getAttribute('data-sk-section') || '');
  }
  function sameinaHnut(na, nb) {
    if (na.nodeType === 3) { if (na.nodeValue !== nb.nodeValue && anEmoji(na.nodeValue) !== anEmoji(nb.nodeValue)) na.nodeValue = nb.nodeValue; return; }
    if (na.nodeType !== 1) return;
    for (const at of [...nb.attributes]) { if (at.name !== 'class' && na.getAttribute(at.name) !== at.value) na.setAttribute(at.name, at.value); }
    for (const at of [...na.attributes]) {
      if (at.name === 'open' && nb.hasAttribute('data-sk-details')) continue;
      if (at.name !== 'class' && !nb.hasAttribute(at.name) && !HALDA_EIGIND.test(at.name)) na.removeAttribute(at.name);
    }
    const halda = [...na.classList].filter(k => HALDA_KLASA.test(k));
    const nyr = (nb.getAttribute('class') || '').trim();
    const vill = ((nyr ? nyr + ' ' : '') + halda.join(' ')).trim();
    if (na.className !== vill) na.className = vill;
    const tag = na.tagName;
    const virkt = document.activeElement === na;
    if (tag === 'TEXTAREA') { if (!virkt && na.value !== nb.value) na.value = nb.value; return; }
    if (tag === 'INPUT') { if (nb.type === 'checkbox' || nb.type === 'radio') { if (na.checked !== nb.checked) na.checked = nb.checked; } else if (!virkt && na.value !== nb.value) na.value = nb.value; return; }
    if (tag === 'SELECT') { sameinaBorn(na, nb); if (!virkt && na.value !== nb.value) na.value = nb.value; return; }
    sameinaBorn(na, nb);
  }
  function sameinaBorn(a, b) {
    const A = [...a.childNodes], B = [...b.childNodes];
    let ai = 0;
    for (const nb of B) {
      const lk = lykill(nb);
      let f = -1;
      for (let j = ai; j < A.length && j < ai + 40; j++) { if (A[j] && lykill(A[j]) === lk) { f = j; break; } }
      if (f < 0) { a.insertBefore(nb.cloneNode(true), A[ai] || null); continue; }
      for (let j = ai; j < f; j++) { if (A[j]) { a.removeChild(A[j]); A[j] = null; } }
      ai = f + 1;
      sameinaHnut(A[f], nb);
    }
    for (let j = ai; j < A.length; j++) if (A[j] && A[j].parentNode === a) a.removeChild(A[j]);
  }
  function sameina(root, html) {
    const tpl = document.createElement('template'); tpl.innerHTML = html;
    const sx = window.scrollX, sy = window.scrollY;
    const skrun = [];
    try { root.querySelectorAll('*').forEach(e => { if (e.scrollTop || e.scrollLeft) skrun.push([e, e.scrollTop, e.scrollLeft]); }); } catch (_) {}
    if (!root.firstElementChild || root.firstElementChild.classList.contains('_sk-tomt')) { root.innerHTML = html; return; }
    try { sameinaBorn(root, tpl.content); } catch (e) { root.innerHTML = html; return; }
    skrun.forEach(([e, t, l]) => { if (e.isConnected) { if (e.scrollTop !== t) e.scrollTop = t; if (e.scrollLeft !== l) e.scrollLeft = l; } });
    if (window.scrollY !== sy || window.scrollX !== sx) window.scrollTo(sx, sy);
  }
  function kpi(t, n, warn) { return '<div class="_sk-kpi' + (warn && n ? ' warn' : '') + '"><small>' + t + '</small><b>' + n + '</b></div>'; }

  // ── prentun á síaða listanum ────────────────────────────────────────────────
  function prenta() {
    const sia = filteredSorted();
    const win = window.open('', '_blank'); if (!win) { toast('Leyfðu sprettiglugga til að prenta.'); return; }
    win.document.write('<!doctype html><html lang="is"><head><meta charset="utf-8"><title>' + FLOKKUR.titill + '</title><style>body{font-family:system-ui,Arial,sans-serif;padding:18px;color:#0f172a}h1{font-size:18px;margin:0 0 10px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{padding:5px 7px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top}th{background:#f1f5f9;font-size:9.5px;text-transform:uppercase;letter-spacing:.04em}</style></head><body>' +
      '<h1>' + FLOKKUR.titill + ' — ' + new Date().toLocaleDateString('is-IS') + ' (' + sia.length + ')</h1><table><thead><tr><th>Póstur</th><th>Fyrirtæki</th><th>Kerfi</th><th>Heimilisfang</th><th>Skoðun</th><th>Síðast</th><th>Staða</th><th>Nóta</th></tr></thead><tbody>' +
      sia.map(x => { const r = x.r; return '<tr><td>' + esc(r.postnumer || '') + '</td><td><b>' + esc(r.nafn) + '</b></td><td>' + esc(r.heiti) + (r.tegund ? ' · ' + esc(r.tegund) : '') + '</td><td>' + esc(r.heimilisfang || '') + '</td><td>' + (r.skodunarmanudur ? MON_FULL[r.skodunarmanudur - 1] : '') + '</td><td>' + dm(sidast(r)) + '</td><td>' + esc(x.s.t) + '</td><td>' + esc(r.nota || '') + '</td></tr>'; }).join('') +
      '</tbody></table><script>window.onload=function(){window.print()}<\/script></body></html>');
    win.document.close();
  }

  // ── ＋ Nýtt kerfi ───────────────────────────────────────────────────────────
  function nyttKerfi() {
    const bak = document.createElement('div'); bak.className = '_sk-bak';
    bak.innerHTML = '<div class="_sk-modal"><h2>' + (FLOKKUR.takn ? FLOKKUR.takn + ' ' : '') + 'Nýtt slökkvikerfi</h2>' +
      '<label>Fyrirtæki (nafn eða kennitala)</label><input class="_sk-inp" id="_skn-leit" placeholder="Byrjaðu að skrifa…" autocomplete="off"><div id="_skn-nid" class="_skn-nid"></div>' +
      '<div id="_skn-valid" class="_skn-valid"></div>' +
      '<div class="_skn-2"><div><label>Heiti kerfis</label><input class="_sk-inp" id="_skn-heiti" value="Eldhús"></div><div><label>Tegund</label><input class="_sk-inp" id="_skn-teg" placeholder="t.d. Amerex vökvakerfi"></div></div>' +
      '<div class="_skn-2"><div><label>Skoðunarmánuður</label><select class="_sk-inp" id="_skn-man"><option value="">— veldu —</option>' + MON_FULL.map((m, i) => '<option value="' + (i + 1) + '">' + m + '</option>').join('') + '</select></div><div><label>Fyrri þjónustuaðili (ef einhver)</label><input class="_sk-inp" id="_skn-fyrri"></div></div>' +
      '<label>Nóta</label><textarea class="_sk-inp" id="_skn-nota" rows="2"></textarea>' +
      '<div class="_skn-err" id="_skn-err"></div><div class="_skn-ft"><button class="_sk-btn" id="_skn-haetta">Hætta við</button><button class="_sk-btn _sk-pri" id="_skn-vista">Skrá kerfi</button></div></div>';
    document.body.appendChild(bak);
    let valid = null, t = null;
    const $ = id => bak.querySelector('#' + id);
    const loka = () => bak.remove();
    bak.addEventListener('click', e => { if (e.target === bak) loka(); });
    $('_skn-haetta').onclick = loka;
    $('_skn-leit').addEventListener('input', () => {
      clearTimeout(t); const q = $('_skn-leit').value.trim(); if (q.length < 2) { $('_skn-nid').innerHTML = ''; return; }
      t = setTimeout(async () => {
        const sb = SB(); if (!sb) return;
        const hrein = q.replace(/[%,()]/g, ' ');
        const { data, error } = await sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang').or('nafn.ilike.%' + hrein + '%,kennitala.ilike.%' + hrein.replace(/\s/g, '') + '%').limit(8);
        if (error) { $('_skn-nid').innerHTML = '<div class="_skn-err">' + esc(error.message) + '</div>'; return; }
        $('_skn-nid').innerHTML = (data || []).map(f => '<button class="_skn-f" data-id="' + f.id + '" data-nafn="' + esc(f.nafn) + '"><b>' + esc(f.nafn) + '</b><span>' + esc(fmtKt(f.kennitala)) + ' · ' + esc(f.heimilisfang || '') + '</span></button>').join('') || '<div class="_sk-lbl">Ekkert fyrirtæki fannst. Stofnaðu það fyrst í „Allir viðskiptavinir".</div>';
      }, 250);
    });
    $('_skn-nid').addEventListener('click', e => {
      const b = e.target.closest('._skn-f'); if (!b) return;
      valid = { id: +b.dataset.id, nafn: b.dataset.nafn };
      $('_skn-valid').innerHTML = '✓ ' + esc(valid.nafn); $('_skn-nid').innerHTML = ''; $('_skn-leit').value = valid.nafn;
    });
    $('_skn-vista').onclick = async () => {
      const err = $('_skn-err'); err.textContent = '';
      if (!valid) { err.textContent = 'Veldu fyrirtæki úr listanum.'; return; }
      if (!$('_skn-heiti').value.trim()) { err.textContent = 'Heiti kerfis vantar.'; return; }
      const sb = SB(); if (!sb) { err.textContent = 'Engin tenging.'; return; }
      $('_skn-vista').disabled = true;
      const rod = { fyrirtaeki_id: valid.id, heiti: $('_skn-heiti').value.trim(), tegund: $('_skn-teg').value.trim() || null,
        skodunarmanudur: +$('_skn-man').value || null, fyrri_adili: $('_skn-fyrri').value.trim() || null, nota: $('_skn-nota').value.trim() || null,
        thjonustuadili: 'Brunahólf slökkvitæki ehf', updated_by: (window.CurrentUser && CurrentUser.name) || 'app' };
      const { data, error } = await sb.from(FLOKKUR.tafla).insert(rod).select('id,fyrirtaeki_id,heiti');
      $('_skn-vista').disabled = false;
      if (error || !data || !data[0]) { err.textContent = 'Skráðist ekki: ' + ((error && error.message) || 'þjónninn skilaði engri röð'); return; }
      toast('✓ ' + valid.nafn + ' · ' + data[0].heiti + ' skráð í ' + FLOKKUR.titill);
      loka(); reload(true);
    };
    setTimeout(() => $('_skn-leit').focus(), 50);
  }

  // ── atburðir (ein hlustun á rótinni) ────────────────────────────────────────
  function wire(v) {
    v.addEventListener('click', e => {
      const t = e.target;
      const vb = t.closest('[data-vinnsla]');
      if (vb) {
        e.stopPropagation();
        if (vb.disabled) return;
        const kid = +vb.dataset.vinnsla, r = (_rows || []).find(x => x.kerfi_id === kid); if (!r) return;
        const on = !merktVinnsla(r);
        vb.disabled = true;
        setjaVinnslu(r, on).then(svar => {
          if (svar && svar.ok) { r.merkt_vinnsla = on; render(); }
          else { vb.disabled = false; toast('⚠ Vistaðist ekki: ' + ((svar && svar.villa) || 'óþekkt villa')); }
        }, err => { vb.disabled = false; toast('⚠ Vistaðist ekki: ' + ((err && err.message) || err)); });
        return;
      }
      const c = t.closest('[data-st]'); if (c && c.classList.contains('_sk-chip')) { state.stada = c.dataset.st; vistaSiu(); return render(); }
      const m = t.closest('[data-m]'); if (m) { state.man = +m.dataset.m; vistaSiu(); return render(); }
      const s = t.closest('th[data-sort]'); if (s) { if (state.sort === s.dataset.sort) state.dir = -state.dir; else { state.sort = s.dataset.sort; state.dir = 1; } vistaSiu(); return render(); }
      const ub = t.closest('[data-utlit]');
      if (ub) {
        state.utlit = ub.dataset.utlit;
        try { if (window.Vidmot && thettValid() !== (state.utlit === 'thett')) Vidmot.setja(THETT_VAL, state.utlit === 'thett'); } catch (_) {}
        return render();
      }
      if (t.id === '_sk-nytt') return nyttKerfi();
      if (t.id === '_sk-bok') { if (THBOK_TEG && window.Thjonustubok) Thjonustubok.leita(THBOK_TEG); return; }
      if (t.id === '_sk-prenta') return prenta();
      if (t.id === '_sk-aftur') return reload(true);
      const opnaTakki = t.closest('[data-sk-opna]');
      if (!opnaTakki && t.closest('._sk-nota,._sk-man,a,button,select,textarea,input,summary')) return;
      if (!opnaTakki && t.closest('._sk-thett-info')) return;
      const row = t.closest('._sk-row'); if (!row) return;
      const fid = +row.dataset.fid;
      if (FLOKKUR.opna) {
        const kerfi = (_rows || []).find(x => utlit() === 'thett' ? +x.kerfi_id === +row.dataset.kid : x.fyrirtaeki_id === fid);
        return FLOKKUR.opna(kerfi || { fyrirtaeki_id: fid });
      }
      window.__slokkvikerfiOpna = { fid, kid: +row.dataset.kid || null, at: Date.now() };   // 386 les: opna 🍳-flipann á prófílnum
      if (window._openCompanySafe) window._openCompanySafe(fid);
      else if (window.App && App.switchView) App.switchView('companies');
    });
    v.addEventListener('input', e => { if (e.target.id === '_sk-leit') { state.leit = e.target.value; const pos = e.target.selectionStart; render(); const n = v.querySelector('#_sk-leit'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} } } });
    v.addEventListener('change', async e => {
      const t = e.target;
      if (t.id === '_sk-postnr') { state.postnr = t.value; vistaSiu(); return render(); }
      if (t.id === '_sk-fela') { state.felaUr = t.checked; vistaSiu(); return render(); }
      if (t.classList.contains('_sk-nota')) {
        const kid = +t.dataset.kid, st = t.parentNode.querySelector('._sk-notast'), gildi = t.value.trim() || null;
        if (st) { st.textContent = '…'; st.className = '_sk-notast'; }
        const sv = await vistaKerfi(kid, { nota: gildi });
        const r = (_rows || []).find(x => x.kerfi_id === kid);
        if (sv.ok) { if (r) r.nota = gildi; if (st) { st.textContent = '✓ vistað'; st.className = '_sk-notast ok'; setTimeout(() => { if (st.textContent === '✓ vistað') st.textContent = ''; }, 2500); } }
        else { if (st) { st.textContent = '⚠ vistaðist ekki'; st.className = '_sk-notast villa'; st.title = sv.villa; } toast('⚠ Nótan vistaðist ekki: ' + sv.villa); }
        return;
      }
      if (t.classList.contains('_sk-man')) {
        const kid = +t.dataset.kid, gildi = +t.value || null;
        const sv = await vistaKerfi(kid, { skodunarmanudur: gildi });
        if (sv.ok) {
          const r = (_rows || []).find(x => x.kerfi_id === kid);
          if (r) r.skodunarmanudur = gildi;
          // sama regla og v_thjonusta_stada: fyrsti skoðunarmánuður á eða eftir upphafsdegi þjónustunnar
          if (r && r.fyrsta_ar && r.fra && gildi) r.fyrsta_ar = +String(r.fra).slice(0, 4) + (gildi < +String(r.fra).slice(5, 7) ? 1 : 0);
          toast('✓ Skoðunarmánuður vistaður');
          render();
        } else { toast('⚠ Mánuðurinn vistaðist ekki: ' + sv.villa); }
      }
    });
  }

  // ── view + tenging (sama mynstur og 272) ────────────────────────────────────
  function ensureView() {
    let v = document.getElementById(VIEW_ID); if (v) return v;
    v = document.createElement('div'); v.id = VIEW_ID; v.className = 'view';
    v.style.cssText = 'min-height:100vh;background:#eef1f5';   // ENGIN inline display — sjá open()
    const V = '#' + VIEW_ID + ' ';
    const TH = '#' + VIEW_ID + '._sk-thett ';
    const SPJ = '#' + VIEW_ID + '._sk-spjold ';   // spjaldahamur: klasi á sýninni (sjá utlit())
    v.innerHTML = '<style>' + [
      // Sérhæfnin: þemareglan `html[data-bstal-banner][data-thm-preset] body.appmode .view.active:not(#view-field):not(#view-counter):not(#view-workshop)`
      // neglir width:100vw!important með ÞRJÚ auðkenni (mælt 21.09) — auðkenni sýnarinnar er því endurtekið fjórum sinnum.
      'html.app-page-zoomed body.appmode ' + '#' + VIEW_ID + '#' + VIEW_ID + '#' + VIEW_ID + '#' + VIEW_ID + '.view.active,html.app-page-zoomed[data-viewmode="mobile"] ' + '#' + VIEW_ID + '#' + VIEW_ID + '#' + VIEW_ID + '#' + VIEW_ID + '.view.active{width:calc(100vw / var(--app-page-zoom))!important;max-width:calc(100vw / var(--app-page-zoom))!important}',
      '#' + VIEW_ID + '{min-width:0;max-width:100%;box-sizing:border-box}',
      V + '._sk-root{width:100%;max-width:min(1500px,100%);min-width:0;box-sizing:border-box;margin:0 auto;padding:18px 18px 60px;font-family:var(--ui,system-ui,sans-serif);color:var(--ink,#0f172a)}',
      V + '._sk-hd{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}',
      V + '._sk-hd h1{margin:0;font-size:20px;font-weight:800;letter-spacing:-.01em;color:#0f172a!important;background:rgba(255,255,255,.92);border-radius:8px;padding:5px 12px}' + V + '._sk-hd small{font-weight:500;color:#64748b;font-size:13px}',
      V + '._sk-sp{flex:1}',
      V + '._sk-btn{border:1px solid #d8dde6;background:#fff;color:#0f172a;border-radius:8px;padding:8px 12px;font:600 12.5px var(--ui,system-ui);cursor:pointer}',
      V + '._sk-btn:hover{border-color:#9aa3b2}',
      V + '._sk-utlit{display:inline-flex}' + V + '._sk-utlit ._sk-btn{border-radius:0;margin-left:-1px}' + V + '._sk-utlit ._sk-btn:first-child{border-radius:8px 0 0 8px;margin-left:0}' + V + '._sk-utlit ._sk-btn:last-child{border-radius:0 8px 8px 0}' + V + '._sk-utlit ._sk-btn.on{color:#fff;background:linear-gradient(180deg,#3a3d45 0%,#1b1d22 100%);border-color:#000}',
      V + '._sk-pri{color:#fff;background:linear-gradient(145deg,#d84f4a 0%,#b0201b 42%,#6e100d 72%,#9c1d18 100%);border-color:#4d0a08;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.25)}',
      V + '._sk-villa{background:#fff0ed;border:1px solid #fca5a5;color:#8a1d12;border-radius:8px;padding:9px 12px;margin-bottom:12px;font-size:13px}',
      V + '._sk-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:12px}',
      V + '._sk-kpi{background:#fff;border:1px solid #e2e6ee;border-radius:10px;padding:10px 12px}',
      V + '._sk-kpi small{display:block;font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:#64748b}',
      V + '._sk-kpi b{font-family:var(--mono,ui-monospace,monospace);font-size:24px;font-weight:700}' + V + '._sk-kpi.warn b{color:#b0201b}',
      V + '._sk-sia{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-bottom:8px}',
      V + '._sk-chip{border:1px solid #d8dde6;background:#fff;border-radius:99px;padding:4px 10px;font:600 12px var(--ui,system-ui);color:#3a4250;cursor:pointer}',
      V + '._sk-chip b{font-family:var(--mono,monospace);font-weight:700;margin-left:5px;opacity:.85}',
      V + '._sk-chip.on{color:#fff;background:linear-gradient(180deg,#3a3d45 0%,#1b1d22 100%);border-color:#000}',
      V + '._sk-chip.tom{opacity:.4}',
      V + '._sk-inp{border:1px solid #d8dde6;border-radius:8px;padding:8px 10px;font:13px var(--ui,system-ui);background:#fff;color:#0f172a;max-width:280px;width:100%;box-sizing:border-box}',
      V + '._sk-lbl{font-size:12px;color:#64748b;display:inline-flex;gap:5px;align-items:center}',
      V + '._sk-tblwrap{container:sktbl/inline-size;max-width:100%;overflow-x:auto;background:#fff;border:1px solid #e2e6ee;border-radius:10px}',
      // sama málmband og Ársskoðun; 245 málar `.view table th` ljósgrátt með !important
      // 24.12.2026 (Reikningur og Staða sáust ekki í 1440 px, og ársmerkin, 196 px, lágu ofan á mánuðinum): fram að 1450 px
      // eru dálkarnir með föstu efni (ár, mánuður, skref, upphæð, staða) jafnbreiðir efninu og nafn · nóta · heimilisfang
      // deila afganginum. Yfir því gildir reglan frá 02.10: fastar breiddir og Staða tekur afganginn, ekkert bil á milli dálka.
      V + 'table._sk-tbl{display:table!important;width:100%;min-width:1096px!important;border-collapse:collapse;table-layout:fixed}',
      V + 'col._sk-c-nafn{width:18.8%}' + V + 'col._sk-c-heim{width:12.4%}' + V + 'col._sk-c-ar{width:204px}' + V + 'col._sk-c-man{width:66px}' +
        V + 'col._sk-c-skref{width:' + (SKREF.length * 27 + 13) + 'px}' + V + 'col._sk-c-ein{width:64px}' + V + 'col._sk-c-verd{width:96px}' + V + 'col._sk-c-stada{width:182px}',
      '@container sktbl (min-width:1450px){' + V + 'col._sk-c-nafn{width:240px}' + V + 'col._sk-c-nota{width:' + (FLOKKUR.einingar ? 210 : 250) + 'px}' + V + 'col._sk-c-heim{width:190px}' +
        V + 'col._sk-c-ar{width:216px}' + V + 'col._sk-c-man{width:86px}' + V + 'col._sk-c-skref{width:' + (SKREF.length * 31 + 17) + 'px}' + V + 'col._sk-c-ein{width:96px}' + V + 'col._sk-c-verd{width:116px}' + V + 'col._sk-c-stada{width:auto}}',
      V + 'table._sk-tbl thead{display:table-header-group!important}' + V + 'table._sk-tbl tbody{display:table-row-group!important}' + V + 'table._sk-tbl tr{display:table-row!important}',
      V + 'table._sk-tbl thead tr{background:linear-gradient(180deg,#3a3d45 0%,#2a2d33 45%,#1b1d22 100%)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.12),inset 0 -1px 0 #000!important}',
      V + 'table._sk-tbl th{background:transparent!important;color:#f0f2f5!important;text-shadow:0 1px 1px rgba(0,0,0,.4)!important;border:0!important;text-transform:uppercase!important;font-weight:700!important;padding:11px 12px;font-size:10.5px;letter-spacing:.15em;text-align:left;cursor:pointer;white-space:nowrap}',
      V + '._sk-sa{color:rgba(255,255,255,.5);margin-left:4px}',
      V + 'table._sk-tbl tbody td{padding:7px 12px;border-top:1px solid #eceff4;line-height:1.25;font-size:13px;vertical-align:middle}',
      V + 'table._sk-tbl tbody tr._sk-row{cursor:pointer}' + V + 'table._sk-tbl tbody tr._sk-row:hover{background:#f7f9fd}',
      V + '._sk-row.ur{opacity:.55}',
      V + '._sk-co{display:block;font-size:13px;font-weight:600}' + V + '._sk-svc{font-size:12px}',
      V + '._sk-kt{display:block;font-family:var(--mono,monospace);font-size:10px;color:#64748b;line-height:1.2}',
      V + '._sk-kerfi{display:block;font-size:11.5px;color:#64748b;margin-top:1px}',
      // 03.10.2026 (samræming við Fyrirtæki í þjónustu): kt og kerfi á EINNI línu undir nafninu — raðirnar tvær línur eins og á Ársskoðun
      V + 'table._sk-tbl ._sk-undir{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}' + V + 'table._sk-tbl ._sk-undir ._sk-kt,' + V + 'table._sk-tbl ._sk-undir ._sk-kerfi{display:inline;margin:0}' + V + 'table._sk-tbl ._sk-undir ._sk-kt + ._sk-kerfi::before{content:" · "}',
      V + '._sk-post{font-family:var(--mono,monospace);font-size:11px;font-weight:700;color:#64748b}',
      V + '._sk-addr{display:block;font-size:12.5px;white-space:normal;overflow-wrap:break-word}',
      V + '._sk-mono{font-family:var(--mono,monospace);font-size:12px}',
      // 16.12.2026: áætluð tala (≈) — ekki staðfestur reikningur. Dauf/skáletruð svo hún lesist aldrei sem raunreikningur.
      V + '._sk-verd-aaetl{color:#92622a;font-style:italic}',
      V + '._sk-notacell{position:relative}',
      // breið nóta: punktalína eins og ferðanótan í 153, en tvær línur
      V + 'table._sk-tbl td textarea._sk-nota{overflow:hidden;resize:none!important;display:block;width:100%;height:24px!important;min-height:24px!important;white-space:nowrap;text-overflow:ellipsis;border:0!important;border-bottom:1px dotted #c3c9d3!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;color:#3a4250;font:12.5px/1.35 var(--ui,system-ui);padding:2px!important;box-sizing:border-box}',
      V + 'table._sk-tbl td textarea._sk-nota::placeholder{color:#c7ccd6;letter-spacing:.14em}',
      V + 'table._sk-tbl td textarea._sk-nota:focus{overflow:auto;height:72px!important;white-space:normal;position:relative;z-index:3;box-shadow:0 6px 18px rgba(20,30,45,.18)!important;outline:none;border-bottom:1px solid #2f5fe0!important;background:#fff!important;color:#0f172a}',
      V + '._sk-notast{position:absolute;right:12px;bottom:2px;font-size:10px;color:#64748b}' + V + '._sk-notast.ok{color:#1c7a45}' + V + '._sk-notast.villa{color:#b0201b;font-weight:700}',
      V + 'table._sk-tbl select._sk-man{-webkit-appearance:none;appearance:none;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;font:12px var(--mono,ui-monospace,monospace)!important;color:#3a4250!important;cursor:pointer;padding:2px 0!important;margin:0!important;min-height:0!important;height:auto!important;width:100%;max-width:100%}',
      V + '._sk-yrs{display:inline-flex;gap:4px;justify-content:center}',
      V + '._sk-sidast{display:block;font-size:10px;color:#94a3b8;margin-top:3px;font-family:var(--mono,monospace)}',
      V + '._sk-yr{display:inline-flex;align-items:center;justify-content:center;gap:4px;width:46px;height:20px;border-radius:6px;font-family:var(--mono,monospace);font-size:11px;font-weight:700;color:#aab3c0;background:#f4f6f9;border:1px solid #e7eaf0}',
      V + 'a._sk-yr{text-decoration:none;cursor:pointer}',
      V + '._sk-yr::before{content:"";width:6px;height:6px;border-radius:50%;background:rgba(0,0,0,.14);flex:none}',
      V + '._sk-yr.lit::before{background:#37c47e;box-shadow:0 0 5px rgba(55,196,126,.8)}',
      V + '._sk-yr.on{color:#3a4250;background:#e7ebf2;border-color:#d8dde6}',
      V + '._sk-yr.now{color:#fff;background:linear-gradient(145deg,#d84f4a 0%,#b0201b 42%,#6e100d 72%,#9c1d18 100%);border-color:#4d0a08;box-shadow:inset 0 1.5px 0 rgba(255,255,255,.25)}',
      V + '._sk-yr.both{color:#fff;background:linear-gradient(145deg,#1c7a45 0%,#0f4f2b 42%,#062815 72%,#0c3f22 100%);border-color:#041c0e}' + V + '._sk-yr.both::before{background:#7df0b4}',
      V + '._sk-yr.penda{color:#fff8e6;background:linear-gradient(150deg,#8a6410,#8f6a0c 44%,#5a3f08);border-color:rgba(255,220,130,.45)}',
      // 16.12.2026: þrjár-peru árspillan (brunaskra eingöngu) — nemur/skýrsla/reikningur undir ártalinu, gullrammi þegar árið er „staðfest par".
      V + '._sk-yr3{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;width:46px;height:30px;border-radius:6px;font-family:var(--mono,monospace);background:#f4f6f9;border:1px solid #e7eaf0;box-sizing:border-box;padding:3px 0}',
      V + 'a._sk-yr3{text-decoration:none;cursor:pointer}',
      V + '._sk-yr3-y{font-size:11px;font-weight:700;color:#aab3c0;line-height:1}',
      V + '._sk-yr3-dots{display:flex;gap:3px}',
      V + '._sk-yr3-dots i{width:5px;height:5px;border-radius:50%;background:rgba(0,0,0,.14);display:block}',
      V + '._sk-yr3-dots i.on{background:#37c47e;box-shadow:0 0 4px rgba(55,196,126,.75)}',
      V + '._sk-yr3-dots i.warn{background:#d79a1e;box-shadow:0 0 4px rgba(215,154,30,.75)}',
      V + '._sk-yr3.stadfest{border-color:#37c47e;box-shadow:inset 0 0 0 1px rgba(55,196,126,.4)}' + V + '._sk-yr3.stadfest ._sk-yr3-y{color:#1c7a45}',
      V + '._sk-skref{display:inline-flex;gap:3px}',
      V + '._sk-ein-askrift{color:#94a3b8}' + V + '._sk-ein-misr{font-size:10px;color:#b45309;margin-left:2px}' + V + '._sk-ein-k{font:600 12px var(--mono,monospace)}',
      V + '._sk-skref i{font-style:normal;font:700 9.5px var(--mono,monospace);letter-spacing:.04em;text-transform:uppercase;width:24px;height:20px;border-radius:5px;display:inline-flex;align-items:center;justify-content:center;color:#aab3c0;background:#f4f6f9;border:1px solid #e7eaf0}',
      V + '._sk-skref i.on{color:#fff;background:linear-gradient(145deg,#1c7a45,#0c3f22);border-color:#041c0e}',
      V + '._sk-vantar{font-size:11.5px;font-weight:600;color:#8a5c04;background:#fbeac6;border:1px solid rgba(217,146,6,.5);border-radius:6px;padding:2px 7px;white-space:nowrap}',
      V + '._sk-st{display:inline-flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:600;padding:4px 10px;border-radius:7px;white-space:nowrap;min-height:26px;box-sizing:border-box;color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.35)}',
      V + '._sk-st--work{background:linear-gradient(145deg,#2a4c8f 0%,#183363 45%,#0a1a3a 75%,#122750 100%);border:1px solid #060f24}',
      // „Í vinnslu"-hakið — sama form og ._chk í 153 (hringur 24px, blár málmur þegar á)
      V + '._sk-stcell{display:inline-flex;align-items:center;gap:8px}',
      V + '._sk-vchk,' + V + '._sk-vchk-tom{flex:none;width:24px;height:24px;box-sizing:border-box}',
      V + '._sk-vchk{display:inline-flex;align-items:center;justify-content:center;margin:0;padding:0;border-radius:50%;border:1px solid #c3cad6;background:#fff;color:#aab3c0;cursor:pointer;box-shadow:none}',
      V + '._sk-vchk:hover{border-color:#8f98a8;color:#5b6472}',
      V + '._sk-vchk.on{border-color:#060f24;color:#fff;background:linear-gradient(145deg,#2a4c8f 0%,#183363 45%,#0a1a3a 75%,#122750 100%);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.28),0 2px 6px -2px rgba(10,25,60,.6)}',
      V + '._sk-vchk[disabled]{cursor:default;opacity:.7}',
      V + '._sk-vchk:focus-visible{outline:2px solid #2f5fe0;outline-offset:2px}',
      V + '._sk-st--done{background:linear-gradient(145deg,#1c7a45 0%,#0f4f2b 42%,#062815 72%,#0c3f22 100%);border:1px solid #041c0e}',
      V + '._sk-st--plan{background:linear-gradient(145deg,#5a86e0 0%,#2f5fe0 42%,#1a3a8c 72%,#2d55c4 100%);border:1px solid #12296b}',
      V + '._sk-st--late{background:linear-gradient(145deg,#d84f4a 0%,#b0201b 42%,#6e100d 72%,#9c1d18 100%);border:1px solid #4d0a08}',
      V + '._sk-st--skip{color:#fff8e6;background:linear-gradient(150deg,#8a6410,#8f6a0c 44%,#5a3f08);border:1px solid rgba(255,220,130,.45)}',
      V + '._sk-st--off{color:#64748b;background:#f4f6f9;border:1px solid #e7eaf0;text-shadow:none}',
      V + '._sk-tomt{text-align:center;color:#64748b;padding:26px!important;font-size:13px}',
      V + '._sk-cards{display:none}',   // birt með klasanum _sk-spjold á sýninni
      V + '._sk-card{background:#fff;border:1px solid #e2e6ee;border-radius:10px;padding:11px 12px;cursor:pointer}',
      V + '._sk-cardhd{display:flex;gap:8px;align-items:flex-start;justify-content:space-between}',
      V + '._sk-cardnafn{min-width:0;flex:1}',
      V + '._sk-cardlina{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px}' + V + '._sk-cardlina label{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#64748b}' + V + '._sk-cardsidast{font-size:12px;color:#64748b;font-family:var(--mono,monospace)}',
      V + '._sk-card select._sk-man{border:1px solid #d8dde6!important;border-radius:8px!important;background:#fff!important;color:#0f172a!important;font:600 14px var(--ui,system-ui)!important;padding:6px 10px!important;min-width:170px;max-width:100%;height:auto!important}',
      V + '._sk-card ._sk-notacell{margin-top:10px}',
      V + '._sk-card textarea._sk-nota{display:block;width:100%;box-sizing:border-box;resize:none!important;border:1px solid #d8dde6!important;border-radius:8px!important;background:#fbfcfd!important;color:#0f172a!important;font:14px/1.4 var(--ui,system-ui)!important;padding:8px 10px!important;min-height:52px;box-shadow:none!important;margin:0!important}',
      V + '._sk-card textarea._sk-nota:focus{outline:none;border-color:#2f5fe0!important;background:#fff!important}',
      V + '._sk-card ._sk-notast{position:static;display:block;text-align:right;min-height:14px}',
      V + '._sk-cardnota{font-size:12.5px;color:#3a4250;margin-top:6px;border-left:2px solid #d8dde6;padding-left:8px}',
      V + '._sk-cardft{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:8px}',
      ...[SPJ].map(P => [
        P + '._sk-tblwrap{display:none!important}',
        // 340 px (24.12.2026): spjaldtölva í 834 px fær tvo dálka; 430 px skildu eftir einn, 15.600 px langa síðu
        P + '._sk-cards{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:12px}',
        P + '._sk-root{padding:12px 12px 140px}',
        P + '._sk-hd h1{font-size:26px}',
        P + '._sk-btn{font-size:17px;padding:12px 16px;min-height:48px}',
        P + '._sk-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}' + P + '._sk-kpi small{font-size:13px}' + P + '._sk-kpi b{font-size:30px}',
        P + '._sk-chip{font-size:16px;padding:9px 14px;min-height:44px}',
        P + '._sk-inp{font-size:17px;padding:12px 14px;min-height:50px;max-width:none}' + P + '._sk-lbl{font-size:15px}' + P + '._sk-lbl input{width:22px;height:22px}',
        P + '._sk-card{padding:16px}' + P + '._sk-co{font-size:20px!important;line-height:1.25!important}' + P + '._sk-kerfi{font-size:15px!important;margin-top:3px}',
        P + '._sk-st{font-size:15px;min-height:36px;padding:6px 12px;white-space:normal;text-align:center;max-width:46%}',
        P + '._sk-cardlina label{font-size:14px}' + P + '._sk-cardsidast{font-size:14px}',
        P + '._sk-card select._sk-man{font-size:18px!important;min-height:48px;padding:8px 12px!important}',
        P + '._sk-yr{width:64px;height:30px;font-size:15px}' + P + '._sk-yr3{width:64px;height:38px}' + P + '._sk-yr3-y{font-size:15px}' + P + '._sk-yr3-dots i{width:7px;height:7px}' + P + '._sk-skref i{width:38px;height:30px;font-size:12.5px}' + P + '._sk-vantar,' + P + '._sk-mono{font-size:15px}',
        P + '._sk-card textarea._sk-nota{font-size:17px!important;min-height:64px;padding:10px 12px!important}' + P + '._sk-notast{font-size:13px}'
      ].join('')),
      V + '._sk-utlit{max-width:100%;flex-wrap:wrap}' + V + '._sk-utlit ._sk-btn{min-width:0;line-height:1.2}',
      TH + '._sk-cards{grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:8px}',
      '@media (pointer:coarse){' + TH + '._sk-cards{grid-template-columns:minmax(0,1fr)}}',
      TH + '._sk-card{min-width:0;padding:12px;overflow-wrap:anywhere}',
      TH + '._sk-cardhd{flex-wrap:wrap}' + TH + '._sk-cardnafn{flex:1 1 160px}',
      TH + '._sk-card ._sk-co{font-size:17px!important}',
      TH + '._sk-card ._sk-kerfi{font-size:13px!important;white-space:normal;overflow-wrap:anywhere}',
      TH + '._sk-cardhd ._sk-st{max-width:100%;min-height:0;font-size:12px;padding:5px 8px}',
      TH + '._sk-thett-adgerd{display:flex;justify-content:flex-end;margin-top:8px}',
      TH + '._sk-opna{font-size:14px;min-height:44px;padding:7px 12px;background:#924419;color:#fff;border-color:#723311}' +
        TH + '._sk-opna:hover{background:#743512}',
      TH + '._sk-thett-info{margin-top:4px;border-top:1px solid rgba(100,116,139,.25)}',
      TH + '._sk-thett-yfirlit{margin:0 12px 8px}' +
        TH + '._sk-thett-yfirlit ._sk-kpis{grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr))!important}',
      TH + '._sk-thett-yfirlit summary,' + TH + '._sk-thett-info summary{box-sizing:border-box;cursor:pointer;min-height:44px;padding:12px 5px;font-size:14px;font-weight:700}',
      TH + '._sk-thett-yfirlit summary{color:inherit}',
      TH + '._sk-utlit ._sk-btn{padding-inline:9px!important;font-size:14px;min-height:44px}',
      TH + '[data-sk-section="leit"]::before,' + TH + '[data-sk-section="stada"]::before{display:none}',
      TH + '[data-sk-section="leit"] #_sk-leit{flex:1 0 100%;max-width:100%}',
      '@media (max-width:900px){' + V + '._sk-root{padding:12px 10px 60px}' + V + '._sk-inp{max-width:none}}',
      '._sk-bak{position:fixed;inset:0;background:rgba(10,14,22,.55);z-index:9000;display:flex;align-items:flex-start;justify-content:center;padding:6vh 12px;overflow:auto}',
      '._sk-modal{background:#fff;border-radius:14px;padding:18px 20px;width:100%;max-width:560px;font-family:var(--ui,system-ui,sans-serif);color:#0f172a}',
      '._sk-modal h2{margin:0 0 12px;font-size:17px}._sk-modal label{display:block;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:#64748b;margin:10px 0 3px}',
      '._sk-modal ._sk-inp{border:1px solid #d8dde6;border-radius:8px;padding:8px 10px;font:13px system-ui;width:100%;box-sizing:border-box;background:#fff;color:#0f172a}',
      '._sk-modal ._sk-btn{border:1px solid #d8dde6;background:#fff;border-radius:8px;padding:8px 14px;font:600 13px system-ui;cursor:pointer}',
      '._sk-modal ._sk-pri{color:#fff;background:#b0201b;border-color:#4d0a08}',
      '._skn-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}._skn-ft{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}',
      '._skn-f{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid #eceff4;background:#fff;padding:7px 4px;cursor:pointer;font:13px system-ui}._skn-f:hover{background:#f7f9fd}._skn-f span{display:block;font-size:11px;color:#64748b}',
      '._skn-valid{font-size:12.5px;color:#1c7a45;font-weight:600;margin-top:4px}._skn-err{color:#b0201b;font-size:12.5px;font-weight:600;margin-top:8px}'
    ].join('') + '</style><div id="' + ROOT + '" class="_sk-root"></div>';
    document.body.appendChild(v);
    wire(v);
    return v;
  }
  function open() {
    ensureView();
    // Klasa-stýrt eins og kjarninn (.view{display:none} / .view.active{display:block}). 272-mynstrið setti
    // inline display:block á eigin sýn; _openCompanySafe (js/mapfix.js) fjarlægir AÐEINS .active, svo síðan
    // sat áfram sýnileg undir prófílnum eftir raðarsmell (mælt 21.09). Runtime-sýnir sem nota inline block
    // (153, 272) eru faldar á þeirra eigin máta.
    document.querySelectorAll('.view,[id^="view-"]').forEach(x => { x.classList.remove('active'); if (x.id !== VIEW_ID && x.style.display === 'block') x.style.display = 'none'; });
    const v = document.getElementById(VIEW_ID); v.style.display = ''; v.classList.add('active');
    document.querySelectorAll('.vnav-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-view') === NAV_KEY));
    try { localStorage.setItem('lastView', NAV_KEY); } catch (_) {}
    try { if ((location.hash || '').replace(/^#/, '') !== NAV_KEY) history.replaceState(null, '', '#' + NAV_KEY); } catch (_) {}
    if (_rows == null) reload();
    else if (!_loading && Date.now() - _lastLoad > 60000) reload({ quiet: true });
  }
  function injectSidebar() {
    const nav = document.querySelector('nav.view-nav, .view-nav');
    if (!nav) { setTimeout(injectSidebar, 600); return; }
    if (nav.querySelector('[data-view="' + NAV_KEY + '"]')) return;
    // Klóna „Brunakerfi yfirlit"-hnappinn svo bygging/stílun sé eins og flokkarnir standi saman.
    const ref = (FLOKKUR.navEftir && nav.querySelector('[data-view="' + FLOKKUR.navEftir + '"]')) || nav.querySelector('[data-view="brunayfirlit"]') || nav.querySelector('[data-view="brunakerfi"]') || nav.querySelector('.vnav-btn[data-view]');
    if (!ref) { setTimeout(injectSidebar, 600); return; }
    const btn = ref.cloneNode(true);
    btn.setAttribute('data-view', NAV_KEY);
    btn.classList.remove('active');
    btn.removeAttribute('style');
    const tn = [...btn.childNodes].reverse().find(n => n.nodeType === 3 && n.textContent.trim());
    if (tn) tn.textContent = ' ' + FLOKKUR.titill;
    else { const s = [...btn.querySelectorAll('span')].reverse().find(x => x.textContent.trim()); if (s) s.textContent = FLOKKUR.titill; else btn.appendChild(document.createTextNode(' ' + FLOKKUR.titill)); }
    btn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (window.App && App.switchView) App.switchView(NAV_KEY); else open(); });
    if (ref.parentNode) ref.parentNode.insertBefore(btn, ref.nextSibling);
  }
  function patchSwitchView() {
    if (!window.App) { setTimeout(patchSwitchView, 150); return; }
    if (window.App['_tjsPatched_' + FLOKKUR.key]) return;
    const orig = window.App.switchView;
    window.App.switchView = function (view) {
      if (view === NAV_KEY) { open(); return; }
      const r = orig ? orig.apply(this, arguments) : undefined;
      try { const v = document.getElementById(VIEW_ID); if (v) v.classList.remove('active'); } catch (_) {}
      return r;
    };
    for (const k in orig) { try { window.App.switchView[k] = orig[k]; } catch (_) {} }
    window.App['_tjsPatched_' + FLOKKUR.key] = true;
  }
  function boot() {
    injectSidebar(); setTimeout(injectSidebar, 1800); patchSwitchView();
    // Djúptenging (#<lykill>) við KALDA hleðslu: appið velur sína eigin upphafssíðu EFTIR að þessi pappi
    // ræsist og tók síðuna af aftur (mælt 21.09 — #brunaskra opnaðist stundum ekki). Slóðin er því elt í
    // nokkrar sekúndur: á meðan hash-ið er enn okkar og sýnin er ekki virk er hún opnuð á ný. Hættir um leið
    // og notandinn fer annað (hash breytist) eða tíminn er liðinn.
    if (UPPHAFS_HASH === NAV_KEY) {
      let n = 0, sed = false;
      const elta = () => {
        const h = (location.hash || '').replace(/^#/, '');
        // Ræsing appsins endurskrifar óþekkta slóð í #sala (mælt 21.09: #brunaskra → #sala) — það telst EKKI
        // vera val notandans. Allt annað (notandinn smellti sig annað) stöðvar eltinguna.
        if (h !== NAV_KEY && h !== '' && h !== 'sala') return;
        const v = document.getElementById(VIEW_ID);
        const virk = !!(v && v.classList.contains('active'));
        if (virk) sed = true;
        // Eftir fyrstu ~5 s er hætt að endurheimta síðu sem hefur þegar sést: þá er brottför líklegast notandinn
        // sjálfur (smellti á Sölu) en ekki ræsing appsins.
        else if (sed && n > 8) return;
        else if (window.App && App.switchView) App.switchView(NAV_KEY); else open();
        if (++n < 20) setTimeout(elta, 600);
      };
      setTimeout(elta, 300);
    }
    window.addEventListener('hashchange', () => {
      if ((location.hash || '').replace(/^#/, '') !== NAV_KEY) return;
      const v = document.getElementById(VIEW_ID);
      if (v && v.classList.contains('active') && _rows) return;
      open();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  console.log('[patch-385] þjónustuskrá: ' + FLOKKUR.titill);
  // 18.12.2026: skrá þessa þjónustu í sameiginlega skrá — EIN leið fyrir utanaðkomandi síðu (166) að
  // lesa öll FJÓGUR kerfi (slökkvikerfi/brunakerfi/vatnsúðakerfi/stigleiðsla) án þess að 388/549 þurfi
  // að breytast (þau kalla hvort eð er buaTil(FLOKKUR) sjálf — skráningin gerist því gagnsæ fyrir þau).
  window.Thjonustuskra.skrar = window.Thjonustuskra.skrar || {};
  // 18.12.2026 (leiðrétt eftir ráðgjöf kodafraedingur): verdVsk MEÐ í skráningunni — 166 má
  // ALDREI giska á vsk-grunn út frá FLOKKUR.key (lyklarnir eru 'slokkvikerfi'/'brunaskra'/
  // 'kerfi-vatnsudakerfi'/'kerfi-stigleidsla', ekki mannamálsheitin — sbr. kóðinn hér rétt
  // fyrir ofan sem notar FLOKKUR.verdVsk, ekki FLOKKUR.key, í sömu ástæðu).
  window.Thjonustuskra.skrar[FLOKKUR.key] = { titill: FLOKKUR.titill, radir, stada, verd, verdVsk: FLOKKUR.verdVsk || null };
  return { open, reload: () => reload(true), _stada: stada, _naest: naest };
  }   // buaTil

  window.Thjonustuskra = { buaTil };
  window.Slokkvikerfi = buaTil({ key: 'slokkvikerfi', titill: 'Slökkvikerfis skoðun', takn: '',
    syn: 'v_slokkvikerfi_yfirlit', tafla: 'slokkvikerfi', navEftir: 'brunayfirlit' });
})();
/* === END SLÖKKVIKERFIS SKOÐUN === */
