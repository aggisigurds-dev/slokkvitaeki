/* === BRUNAKERFI SKOÐUNARSKÝRSLA v2 — eyðublað + A4 skýrsla + PDF + verð (2026-07-21) ===
 *
 * Byggt NÁKVÆMLEGA eftir hönnunarpakka Agnars:
 *   Documents/--Design síður--/…/design_handoff_brunakerfi/ (README.md = spec,
 *   „Brunakerfi Úttekt.dc.html" = frumgerð, reference/original-skodunarskyrsla.pdf).
 *
 * Opnast innan úr Brunakerfi yfirlit (patch 272): „📋 Skýrsla"-hnappur á röð.
 * Vinnusvæði ↔ Skýrsla (A4). Reiknireglur úr README (verða að stemma):
 *   samtals = iLagi + ekki (vantar EKKI með) · nytt = „Þar af nýtt" (hluti af samtals, telst ekki aukalega)
 *   · mældAh = rýmd × % / 100
 *   áætluðEnding = mældAh / (i1/1000) · lágmarksRýmd = 1.25×(i1/1000)×ending + 0.5×(i2/1000)
 *
 * V2 viðbætur (ósk Agnars 2026-07-21):
 *   • „✅ Ljúka & vista PDF" teiknar skýrsluna sem ALVÖRU PDF (jsPDF vektor,
 *     sama leið og patch 233 — EKKI html2canvas) → samningar-bucket +
 *     customer_documents (doc_type=brunakerfi) → græni árpunkturinn og skjölin
 *     á fyrirtækjaspjaldinu.
 *   • VERÐ-spjald: línur úr verðlista (magn × einingaverð → samtals + VSK 24%),
 *     verðlistinn er breytanlegur (🏷 ritill) og geymist í app_settings
 *     (`brunakerfi_verdlisti`) — grunnlisti úr verdlisti.pdf / patch 150.
 *     Verðin fara EKKI á prentuðu skýrsluna.
 *   • Sjálfvirk vistun (2,5s debounce) í brunakerfi_skyrslur + localStorage
 *     spegill sem öryggisnet í netlausum kjöllurum.
 *
 * Gögn: tafla `brunakerfi_skyrslur` (data jsonb = handoff-líkanið; eldri v1-drög
 * eru færð sjálfkrafa yfir). Public: window.BrunakerfiSkyrsla = { openFlow, openForm }
 *
 * 30.12.2026: skýrslan fær útlit samninganna (604 Skjalasnið). nyttHtml() smíðar skjalið úr SAMA líkani (model()) og gamla blaðið;
 * forskoðunin sýnir það í ramma og PDF-ið er teiknað úr því. Gamla leiðin (reportInner() og jsPDF-smiðurinn gamlaPdfBlob()) stendur
 * óbreytt sem varaleið: vanti 604, sé neyðarrofinn á (app_settings.skjalasnid.gamalt) eða bregðist teikningin kemur hún í staðinn og
 * atvikið fer í logProblem. Vistun, sending og prentun stoppa aldrei á útlitinu. Verð, drög og reikningar eru ósnert.
 */
(() => {
  if (window.__bkSkyrslaInstalled) return;
  window.__bkSkyrslaInstalled = true;

  const BUCKET = 'samningar', FOLDER = 'brunakerfi-skyrslur';
  const LOGO_PATH = '/img/brunaholf-logo.png';
  const FOOT_1 = 'Afrit af skoðunarskýrslunni verður sent eldvarnareftirliti slökkviliðs ef kallað er eftir því.';
  const FOOT_2 = 'Skoðað er samkvæmt nýjustu leiðbeiningum um sjálfvirka brunaviðvörun útg. af HMS 6.038.';
  const FOOT_CO = 'Brunahólf slökkvitæki ehf. · Helluhrauni 10, 220 Hafnarfjörður · kt. 600508-0400 · Sími 565 4080';
  const HMS_HINT = 'Viðmið HMS: lágmark 65 dB í almennum rýmum, 75 dB í svefnherbergjum.';

  const BUN_LABELS = ['Stjórnstöð', 'Boðbúnaður', 'Reykskynjarar', 'Hitaskynjarar', 'Handboðar', 'Bjöllur / Sírenur', 'Rafhlöður'];
  const HLJOD_LABELS = ['Mesti hljóðst. 1M frá hljóðgjöfum', 'Mesti umhverfishávaði', 'Hljóðst. bjöllu með umhverfishávaða', 'Minnsti hljóðst. bjöllu í húsi', 'Hljóðst. í svefnherbergi'];
  const CHECK_LABELS = ['Spenna: 24V', 'Spenna: 230V', 'Staða rása í stöð', 'Staða bjöllurása/slaufu', 'Brunaboð frá öllum rásum', 'Lampaprófun', 'Innri væla í stöð'];
  // Stöðulína reyklúga (mál #1249, gamla Drive-sniðið hafði hana): data.reyklosun = '' | 'ok' | 'fail' | 'na'.
  // Óvalin línan prentast ekki — eldri skýrslur breytast því ekki þótt PDF-ið sé endurgert.
  const REYK_HEITI = 'Reyklúgur / reyklosun';
  const REYK_OPTS = [['ok', 'Í lagi'], ['fail', 'Í ólagi'], ['na', 'Á ekki við']];
  // röðun í skýrslu + lista (README); fellivalið sýnir algengasta fyrst (frumgerð)
  const FL_ORDER = ['Stjórnstöð', 'Boðbúnaður', 'Reykskynjarar', 'Hitaskynjarar', 'Handboðar', 'Bjöllur / Sírenur', 'Rafhlöður', 'Annað', 'Hljóðstyrksmælingar', 'Yfirlitsmynd'];
  const FL_SELECT = ['Reykskynjarar', 'Hitaskynjarar', 'Handboðar', 'Bjöllur / Sírenur', 'Stjórnstöð', 'Boðbúnaður', 'Rafhlöður', 'Hljóðstyrksmælingar', 'Yfirlitsmynd', 'Annað'];
  const TEG_LIST = ['Vantar', 'Er ekki til staðar', 'Laus frá lofti', 'Of nálægt loftræstingu', 'Virkar ekki', 'Díóða virkar ekki', 'Skemmdur / óhreinn', 'Rangt staðsettur', 'Hulinn', 'Vantar á yfirlitsmynd', 'Hljóðstyrksmæling', 'Annað'];

  const VAT_PCT = 24;
  // Grunnverðlisti (verdlisti.pdf 2026-07-21 = sami og patch 150) — notaður þegar
  // enginn breyttur listi er til í app_settings.brunakerfi_verdlisti.
  const BASE_PRICES = [
    ['Samantekt og gerð skoðunarskýrslu', 16670], ['Skoðun á aðalafli og varaafli', 1210],
    ['Skoðun á aðalstöð brunaviðvörunarkerfis', 10080], ['Skoðun á bjöllum / sírenum', 1210],
    ['Skoðun á boðbúnaði / úthringibúnaði', 4040], ['Skoðun á gaumljósi', 1210],
    ['Skoðun á geislaskynjara', 15190], ['Skoðun á handboðum', 1210],
    ['Skoðun á hitaskynjunarstreng', 9810], ['Skoðun á inngangsstýringu fyrir úðakerfi', 2020],
    ['Skoðun á logaskynjurum', 1750], ['Skoðun á NH3 (ammóníak) skynjara', 15190],
    ['Skoðun á prentarabúnaði', 950], ['Skoðun á rakaþéttum handboðum', 1480],
    ['Skoðun á reyk- hitaskynjurum að 6m hæð', 1210], ['Skoðun á reyk- hitaskynjurum 6-9m hæð', 2020],
    ['Skoðun á reyk- hitaskynjurum yfir 9m hæð', 4040], ['Skoðun á reyklosunarstöð', 10080],
    ['Skoðun á reyksogsop í reyksogskerfi', 4040], ['Skoðun á reyksogsstöð', 10080],
    ['Skoðun á segullæsingu', 1210], ['Skoðun á skynjara ofan lofts', 4040],
    ['Skoðun á stjórnstöð slökkvikerfis', 10080], ['Skoðun á stokkaskynjara', 8740],
    ['Skoðun á stýrieiningum fyrir inn- og útgangsmerki', 2020],
    ['Skoðun á útgangsstýringu fyrir glugga', 2020], ['Skoðun á útgangsstýringu fyrir hurðaaflæsingar', 2020],
    ['Skoðun á útgangsstýringu fyrir loftræsingu', 2020], ['Skoðun á útgangsstýringu fyrir reyklúgur', 2020],
    ['Skoðun á útgangsstýringu fyrir reyksog', 2020], ['Skoðun á útstöð brunaviðvörunakerfis', 2420],
    ['Skoðun á viðvörunarsökkli með sírenu', 680], ['Skoðun á yfirlitsmynd og þjónustubók', 1750],
    // 30.09.2026 (Agnar: „ég þarf að geta sett inn fleirri kostnaðarliði þarna …
    // Akstur skýrslugerð, og efniskostnaðinn úr emailunum"). Verðlistinn taldi 33
    // liði og ALLIR nema einn voru „Skoðun á …" — það var engin leið til að rukka
    // fyrir að keyra á staðinn, því liðurinn var ekki til. Taxtarnir hér eru
    // Slökkvitækis eigin, lesnir af reikningum 106989/106990/107074 (vörunúmer
    // 200 = 3.000 og 198 = 13.200). Skýrslugerðin er þegar til sem „Samantekt og
    // gerð skoðunarskýrslu"; efnið kemur um 📦 Efni úr innkaupum neðar í sama hluta.
    ['Akstur', 3000], ['Vinna pr. klst.', 13200]
  ];

  // Þjónustuliðir sem VERÐA að vera í boði, hvað sem vistaði listinn segir.
  // Ástæðan: vistaður listi LEYSIR BASE_PRICES AF HÓLMI (sjá priceItems), svo það
  // dugði ekki að bæta þeim hér við — listinn á þjóninum frá 23.09.2026 hefði
  // haldið áfram að vera án Aksturs. Þeir eru því felldir inn við lestur ef þá
  // vantar, og lenda á þjóninum næst þegar verðlistinn er vistaður.
  const THJONUSTU_LIDIR = [
    { name: 'Akstur', price: 3000, link: 'fast' },
    { name: 'Vinna pr. klst.', price: 13200, link: '' }
  ];

  // „Tengist skýrslu" — lyklarnir sem verðlista-lína getur fylgt (ósk Agnars
  // 2026-07-21, örvarnar á skjámyndinni): magnið kemur þá sjálfkrafa úr
  // búnaðaryfirliti skýrslunnar (samtals = í lagi + ekki í lagi).
  const LINK_OPTS = [
    ['', '— ekki tengt —'], ['fast', 'Föst lína (alltaf 1×)'],
    ['stjornstod', 'Stjórnstöð'], ['bodbunadur', 'Boðbúnaður'],
    ['reykskynjarar', 'Reykskynjarar'], ['hitaskynjarar', 'Hitaskynjarar'],
    ['reykhita', 'Reyk+hitaskynjarar (samtals)'], ['handbodar', 'Handboðar'],
    ['bjollur', 'Bjöllur / Sírenur'], ['rafhlodur', 'Rafhlöður']];
  const LINK_IX = { stjornstod: 0, bodbunadur: 1, reykskynjarar: 2, hitaskynjarar: 3, handbodar: 4, bjollur: 5, rafhlodur: 6 };
  const DEFAULT_LINKS = {
    'Samantekt og gerð skoðunarskýrslu': 'fast',
    'Skoðun á aðalafli og varaafli': 'fast',
    'Skoðun á aðalstöð brunaviðvörunarkerfis': 'stjornstod',
    'Skoðun á bjöllum / sírenum': 'bjollur',
    'Skoðun á boðbúnaði / úthringibúnaði': 'bodbunadur',
    'Skoðun á handboðum': 'handbodar',
    'Skoðun á reyk- hitaskynjurum að 6m hæð': 'reykhita',
    // Akstur er FÖST lína (1×) — hann var að gleymast á hverri einustu skýrslu og
    // það er nákvæmlega kvörtunin. Magninu má breyta í línunni eins og öllu öðru.
    'Akstur': 'fast'
  };

  // 01.10.2026 (Agnar: „tenging við þar af nýtt — þegar það er t.d. nýr reykskynjari þá reiknar útreikningsforritið
  // verðið á nýjum reykskynjara miðað við Reykskynjari Vara í verðlista … Column um tegundir … velja Vöru eða
  // þjónustu lið"). Verðlista-liður getur nú tengst „Nýtt: <búnaður>" — magnið kemur þá úr „Þar af nýtt"-reitnum
  // (t.d. Optiskur Reykskynjari XP95 × fjöldi nýrra reykskynjara) — og ber TEGUND: Þjónusta eða Vara.
  const NYTT = 'nytt:';
  const NYTT_GRUNNUR = [['stjornstod', 'Stjórnstöð'], ['bodbunadur', 'Boðbúnaður'], ['reykskynjarar', 'Reykskynjarar'],
    ['hitaskynjarar', 'Hitaskynjarar'], ['reykhita', 'Reyk+hitaskynjarar'], ['handbodar', 'Handboðar'],
    ['bjollur', 'Bjöllur / Sírenur'], ['rafhlodur', 'Rafhlöður']];
  const TEG_OPTS = [['thjonusta', 'Þjónusta'], ['vara', 'Vara']];
  // Eldri vistaðir liðir bera enga tegund: „Skoðun á …", Akstur, Vinna, Samantekt … eru þjónusta, annað er vara.
  function tegAgiskun(name) { return /^\s*(\+|sko[ðd]un|akstur|vinna|samantekt|yfirfer|pr[óo]fun|uppsetning|eftirlit|þjónust)/i.test(String(name || '')) ? 'thjonusta' : 'vara'; }
  const erNytt = (link) => String(link || '').indexOf(NYTT) === 0;

  let S = null, _dirty = false, _autoT = null, _pricelist = null;
  // 21.09.2026 (úttekt): úreldingarvörður verðlistans — sjá savePriceItems.
  let _pricelistAsOf = '', _verdlistiUreltur = false; const _minarVistanir = [];
  let _reports = null, _repAt = 0, _logoData = null;
  // true meðan 274 teiknar blaðið á skjánum (renderSheet) — þá birtist Samantekt-reiturinn
  // alltaf (líka tómur, svo megi smella og skrifa); í prentun/PDF birtist hann aðeins með texta.
  let _sheetMode = false;

  function SB() { return (window.DB && DB.sb) || null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function num(v) { const s = String(v == null ? '' : v).replace(/\s/g, '').replace(/\.(?=\d{3}(?:[.,]|$))/g, '').replace(',', '.'); const n = parseFloat(s); return isFinite(n) ? n : null; }   // 30.09.2026: 16.670 = 16670 (þúsundapunktur), 1,5 = 1.5
  // Birting í reit: heiltala með þúsundapunkti (16.670), tugabrot með kommu; ótölulegt óbreytt.
  function fmtInn(v) { const n = num(v); if (n == null) return String(v == null ? '' : v); return Number.isInteger(n) ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : String(n).replace('.', ','); }
  function fmt(n, d) { return (n === null || !isFinite(n)) ? '—' : (Math.round(n * 100) / 100).toFixed(d); }
  function fmtKr(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr'; }
  function fmtKt(kt) { const d = String(kt || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 6) + '-' + d.slice(6) : (kt || ''); }
  function fmtDags(iso) { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  function toast(msg, bad) {
    let t = document.getElementById('_bks-toast');
    if (!t) { t = document.createElement('div'); t.id = '_bks-toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:12000;padding:11px 20px;border-radius:99px;font-weight:800;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.35);transition:opacity .3s;opacity:1;background:' + (bad ? '#b91c1c' : '#14532d') + ';color:#fff';
    clearTimeout(t._h); t._h = setTimeout(() => { t.style.opacity = '0'; }, 2600);
  }

  // ── líkan (handoff README) ──────────────────────────────────────────────────
  function blank(co, nr) {
    return {
      meta: { nr: nr || '', dags: new Date().toISOString().slice(0, 10), stadur: 'Hafnarfjörður',
        madur: 'Brynjar' // Default for new fire-alarm inspections; existing signed records keep their stored inspector.
       },
      customer: { nafn: co.nafn || '', kt: fmtKt(co.kennitala), heimili: co.heimilisfang || '',
        umbedid: '', tengi: co['tengiliður'] || co.tengilidur || '' },
      bunadur: BUN_LABELS.map(label => ({ label, iLagi: 0, ekki: 0, vantar: 0, nytt: 0 })).concat(defaultBunadurRows()),
      hljod: HLJOD_LABELS.map(label => ({ label, db: '', st: '' })),
      stod: { gerd: 'Rása', fjoldi: '', fjargaesla: '', tegund: '', teiknud: '',
        checks: CHECK_LABELS.map(label => ({ label, st: '' })) },
      raf: { staerd: '', rymd: '', pct: '100', argerd: '', spenna: '', i1: '', i2: '', ending: '12' },
      aths: [],
      cNew: { fl: 'Reykskynjarar', numer: '', svaedi: '', teg: 'Vantar', lysing: '' },
      abend: '',
      samantekt: '',
      reyklosun: '',
      verd: { linur: [] }
    };
  }

  // v1-drög (fyrsta útgáfa 273, 2026-07-21 fyrr um daginn) → v2-líkan
  function migrate(d, co) {
    if (!d || !d.info) return d;
    const b = blank(co || { nafn: '' }, (d.info && d.info.uttekt_nr) || '');
    const i = d.info || {};
    b.meta = { nr: i.uttekt_nr || '', dags: i.dags || b.meta.dags, stadur: i.stadur || 'Hafnarfjörður', madur: i.skodunarmadur || b.meta.madur };
    b.customer = { nafn: i.vidskiptavinur || '', kt: i.kennitala || '', heimili: i.adsetur || '', umbedid: i.umbedid_af || '', tengi: i.tengilidur || '' };
    const KEYS = ['stjornstod', 'bodbunadur', 'reykskynjarar', 'hitaskynjarar', 'handbodar', 'bjollur', 'rafhlodur'];
    KEYS.forEach((k, ix) => { const o = (d.bunadur || {})[k] || {}; b.bunadur[ix] = { label: BUN_LABELS[ix], iLagi: o.ok || 0, ekki: o.bad || 0, vantar: o.missing || 0 }; });
    (d.hljod || []).forEach((h, ix) => { if (b.hljod[ix]) { b.hljod[ix].db = h.db || ''; b.hljod[ix].st = h.status === true ? 'ok' : h.status === false ? 'fail' : ''; } });
    const a = d.adalstod || {};
    b.stod.gerd = a.kerfisgerd === 'slaufa' ? 'Slaufu' : 'Rása';
    b.stod.fjoldi = a.fjoldi || ''; b.stod.fjargaesla = a.fjargaesla || ''; b.stod.tegund = a.tegund || ''; b.stod.teiknud = a.teiknud_af || '';
    const CK = ['spenna24', 'spenna230', 'stada_rasa', 'stada_bjollu', 'brunabod', 'lampaprofun', 'innri_vaela'];
    CK.forEach((k, ix) => { const v = (a.checks || {})[k]; if (b.stod.checks[ix]) b.stod.checks[ix].st = v === true ? 'ok' : v === false ? 'fail' : ''; });
    const r = d.rafhl || {};
    b.raf = { staerd: r.staerd || '', rymd: String(num(r.astimplud) || ''), pct: '100', argerd: r.argerd || '',
      spenna: String(num(r.spenna_eftir) || ''), i1: r.i1 || '', i2: r.i2 || '', ending: String(num(r.lagm_ending) || '12') };
    b.aths = (d.aths || []).map(x => ({ fl: x.bunadur || 'Annað', numer: x.numer || '', svaedi: x.svaedi || '', teg: x.athugasemd || 'Annað', lysing: x.lysing || '' }));
    b.abend = (d.abendingar || []).join('\n');
    b.samantekt = d.samantekt || '';
    return b;
  }

  // ── LÍNUSUMMA — ein uppspretta ────────────────────────────────────────────
  // 30.09.2026 (Agnar: „afslatt a hverja linu"). Afslátturinn er PRÓSENTA á
  // línuna. Hún er reiknuð á FIMM stöðum í kerfinu — model() hér, verdOf og
  // spjaldið í 274, buildDraftBody og optsFromReport í 291 — og ef einn þeirra
  // gleymir henni segja skýrslan, spjaldið og reikningurinn sitt hvað um sömu
  // vinnuna. Þess vegna er hún hér og flutt út; hinir kalla í hana.
  function linuAfsl(l) { const a = num(l && l.afsl); return a > 0 ? Math.min(a, 100) : 0; }
  function linuSamtals(l) { return (num(l && l.qty) || 0) * (num(l && l.price) || 0) * (1 - linuAfsl(l) / 100); }
  // Einingaverð eins og það fer Á REIKNINGINN: afslátturinn er BAKAÐUR inn og
  // merktur í lýsingunni (165-venjan sem patch 10 les aftur með bakedMarker).
  // Þannig sést afslátturinn á prentaða reikningnum án þess að tvítelja.
  function linuNettoVerd(l) { return (num(l && l.price) || 0) * (1 - linuAfsl(l) / 100); }
  function linuHeiti(l) { const a = linuAfsl(l); return String((l && l.name) || '') + (a ? ' · −' + String(a).replace('.', ',') + '% afsl.' : ''); }
  window.BrunakerfiVerd = { lina: linuSamtals, afsl: linuAfsl, netto: linuNettoVerd, heiti: linuHeiti };

  // Allar afleiddar stærðir á EINUM stað — vinnusvæði, HTML-skýrsla og PDF nota
  // sama líkanið svo tölurnar geti aldrei orðið ósamhljóða.
  function model() {
    const s = S.data;
    // bunRows helst INDEX-samhliða s.bunadur (LINK_IX + data-sam/data-sv reiða sig
    // á það); faldir liðir (r.hidden) eru áfram með en teljast ekki í heildir.
    const bunRows = s.bunadur.map(r => ({ ...r, nytt: +r.nytt || 0, samtals: (+r.iLagi || 0) + (+r.ekki || 0) }));
    const taeki = bunRows.reduce((a, r) => a + (r.hidden ? 0 : r.samtals), 0);
    const issues = bunRows.reduce((a, r) => a + (r.hidden ? 0 : (+r.ekki || 0) + (+r.vantar || 0)), 0);
    const rymd = num(s.raf.rymd), pct = num(s.raf.pct), i1 = num(s.raf.i1), i2 = num(s.raf.i2), ending = num(s.raf.ending);
    const maeld = rymd !== null && pct !== null ? rymd * pct / 100 : null;
    const aaetlud = maeld !== null && i1 ? maeld / (i1 / 1000) : null;
    const lagRymd = i1 !== null && i2 !== null && ending !== null ? 1.25 * (i1 / 1000) * ending + 0.5 * (i2 / 1000) : null;
    const rafOk = maeld !== null && lagRymd !== null ? maeld >= lagRymd : null;
    const argerd = num(s.raf.argerd);
    const aldur = argerd ? new Date().getFullYear() - argerd : null;
    const athGroups = FL_ORDER.filter(fl => s.aths.some(a => a.fl === fl))
      .map(fl => ({ fl, isHljod: fl === 'Hljóðstyrksmælingar', rows: s.aths.filter(a => a.fl === fl) }));
    const abendList = (s.abend || '').split('\n').map(t => t.trim()).filter(Boolean);
    const linur = (s.verd.linur || []).map(l => ({ ...l, samtals: linuSamtals(l) }));
    const verdSum = linur.reduce((a, l) => a + l.samtals, 0);
    // Afsláttur = kr DREGIÐ AF heildinni m. vsk (sama venja og POS: afsláttur er
    // brúttó-króna, verdTotal er upphæðin sem er raunverulega rukkuð).
    const verdGross = verdSum * (1 + VAT_PCT / 100);
    let verdAfsl = num(s.verd.afslattur) || 0;
    if (verdAfsl < 0) verdAfsl = 0;
    if (verdAfsl > verdGross) verdAfsl = verdGross;
    return {
      bunRows, taeki, issues,
      statusLine: taeki + ' tæki · ' + issues + ' frávik · ' + s.aths.length + ' athugasemdir',
      rafShow: {
        rymd: rymd !== null ? fmt(rymd, 0) + ' Ah' : '—',
        maeld: maeld !== null ? fmt(pct, 0) + ' % — ' + fmt(maeld, 1) + ' Ah' : '—',
        argerd: argerd ? (aldur + ' ára — ' + fmt(argerd, 0)) : '—',
        spenna: s.raf.spenna ? s.raf.spenna + ' Volt' : '—',
        i1: s.raf.i1 ? s.raf.i1 + ' mA' : '—', i2: s.raf.i2 ? s.raf.i2 + ' mA' : '—',
        ending: s.raf.ending ? s.raf.ending + ' klst' : '—',
        aaetlud: aaetlud !== null ? fmt(aaetlud, 2) + ' klst' : '—',
        lag: lagRymd !== null ? fmt(lagRymd, 2) + ' Ah' : '—',
        maeldN: maeld !== null ? fmt(maeld, 1) : '—', aaetludN: fmt(aaetlud, 2), lagN: fmt(lagRymd, 2)
      },
      rafOk,
      rafOkText: rafOk === null ? 'Vantar mælingar' : rafOk ? '✓ Rafhlöður uppfylla lágmarks rýmd' : '✗ Rafhlöður undir lágmarks rýmd',
      athGroups, abendList,
      hasNextPage: s.aths.length > 0 || abendList.length > 0,
      custLine: s.customer.nafn + (s.customer.kt ? ' — kt. ' + s.customer.kt : ''),
      gerdUpper: (s.stod.gerd || 'Rása').toUpperCase(),
      dagsFmt: fmtDags(s.meta.dags),
      linur, verdSum, verdVsk: verdSum * VAT_PCT / 100,
      verdGross, verdAfsl, verdTotal: verdGross - verdAfsl
    };
  }
  function tegBad(teg) { return /vantar|ekki|virkar/i.test(teg); }

  // ── sérsniðinn búnaður (ósk Agnars: „add fields to the report and give it a
  // key so we can connect new price to it") — lyklarnir geymast miðlægt í
  // brunakerfi_verdlisti.custom_bunadur svo verðlistinn geti tengst þeim ──────
  function slugKey(label) {
    return 'c_' + String(label || '').toLowerCase().trim()
      .replace(/[áà]/g, 'a').replace(/[éè]/g, 'e').replace(/[íì]/g, 'i').replace(/[óò]/g, 'o')
      .replace(/[úù]/g, 'u').replace(/ý/g, 'y').replace(/ð/g, 'd').replace(/þ/g, 'th').replace(/æ/g, 'ae').replace(/ö/g, 'o')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  }
  function customBunadurList() {
    let saved = null;
    // Þögnin hér er rétt (17.09.2026): þetta er LESTUR með varaleið — bregðist
    // AppSettings er lesið úr localStorage í næstu línu og að lokum skilað [].
    try { saved = window.AppSettings && AppSettings.path && AppSettings.path('brunakerfi_verdlisti'); } catch (_) {}
    if (!saved) { try { saved = JSON.parse(localStorage.getItem('brunakerfi_verdlisti') || 'null'); } catch (_) {} }
    // AFRIT (ekki lifandi tilvísun í _settings) svo hægt sé að breyta+vista óhætt
    return (saved && Array.isArray(saved.custom_bunadur)) ? saved.custom_bunadur.map(c => ({ ...c })) : [];
  }
  // 17.09.2026: AppSettings.save KASTAR EKKI — hún skilar satt/ósatt. Gamla
  // `try { await AppSettings.save(...) } catch (_) {}` gat því aldrei séð bilun,
  // og liðurinn leit út fyrir að vera vistaður þótt hann lifði aðeins í
  // localStorage-línunni hér fyrir ofan.
  // ATH: AppSettings.save ER saveVordud (patch 85) — hún setur misheppnað skrif
  // í biðröð, reynir á 20 sek fresti og BIRTIR NOTANDANUM aðvörun sjálf. Þess
  // vegna er ENGIN alert hér: hún yrði tvítekning og segði notandanum að reyna
  // aftur handvirkt, sem er rangt ráð. Hér er aðeins skráð og skilað ósatt —
  // sama mynstur og savePriceItems hér að neðan.
  async function saveCustomBunadur(next) {
    try { const raw = JSON.parse(localStorage.getItem('brunakerfi_verdlisti') || '{}'); raw.custom_bunadur = next; localStorage.setItem('brunakerfi_verdlisti', JSON.stringify(raw)); } catch (_) {}
    // deepMerge í patch 85 skiptir ÖLLUM fylkjum út (ekki index-merge) → eyðing virkar
    try {
      if (!(window.AppSettings && AppSettings.save)) throw new Error('AppSettings ekki tiltækt');
      const ok = await AppSettings.save({ brunakerfi_verdlisti: { custom_bunadur: next } });
      if (!ok) throw new Error('AppSettings.save skilaði ósatt');
      return true;
    } catch (e) {
      console.warn('[bks] custom_bunadur save', e);
      try { if (window.logProblem) window.logProblem('bks_custom_bunadur_save_failed', String((e && e.message) || e)); } catch (_) {}
      return false;
    }
  }
  // Skráir sérsniðinn búnaðarlið (fær eigin lykil svo verðlista-lína geti tengst
  // honum). dflt=true → hann birtist SJÁLFGEFIÐ í búnaðaryfirliti nýrra skýrslna.
  async function addCustomBunadur(label, dflt) {
    const key = slugKey(label);
    const list = customBunadurList();
    const ex = list.find(c => c.key === key);
    if (ex) {
      if (dflt && !ex.dflt) { ex.dflt = true; await saveCustomBunadur(list); }
    } else {
      await saveCustomBunadur(list.concat([{ key, label, dflt: !!dflt }]));
    }
    return key;
  }
  // búnaðarraðir sem eiga að birtast sjálfgefið í hverri nýrri skýrslu (dflt)
  function defaultBunadurRows() {
    return customBunadurList().filter(c => c && c.dflt)
      .map(c => ({ label: c.label, iLagi: 0, ekki: 0, vantar: 0, nytt: 0, custom: true, key: c.key }));
  }
  function linkOpts() {
    const cust = customBunadurList();
    return LINK_OPTS.concat(cust.map(c => [c.key, c.label]))
      .concat(NYTT_GRUNNUR.map(o => [NYTT + o[0], 'Nýtt: ' + o[1]]))
      .concat(cust.map(c => [NYTT + c.key, 'Nýtt: ' + c.label]));
  }

  // ── verðlisti (app_settings.brunakerfi_verdlisti, grunnur = BASE_PRICES) ────
  function priceItems() {
    if (_pricelist) return _pricelist;
    let saved = null;
    // Þögnin hér er rétt (17.09.2026): lestur með tveimur varaleiðum —
    // localStorage í næstu línu og BASE_PRICES að lokum. Ekkert getur tapast.
    try { saved = window.AppSettings && AppSettings.path && AppSettings.path('brunakerfi_verdlisti'); } catch (_) {}
    if (!saved) { try { saved = JSON.parse(localStorage.getItem('brunakerfi_verdlisti') || 'null'); } catch (_) {} }
    // 21.09.2026 (úttekt): munum HVAÐA útgáfu listinn í minni var byggður á (sjá savePriceItems).
    _pricelistAsOf = (saved && saved.updated_at) ? String(saved.updated_at) : '';
    _pricelist = (saved && Array.isArray(saved.items) && saved.items.length)
      ? saved.items.map(x => ({ name: x.name || '', price: +x.price || 0,
          // eldri vistaðir listar án tenginga fá sjálfgefnu tengingarnar; tóm
          // tenging sem notandinn valdi sjálfur ('') er virt
          link: x.link != null ? x.link : (DEFAULT_LINKS[x.name] || ''),
          teg: x.teg === 'vara' || x.teg === 'thjonusta' ? x.teg : tegAgiskun(x.name) }))
      : BASE_PRICES.map(p => ({ name: p[0], price: p[1], link: DEFAULT_LINKS[p[0]] || '', teg: 'thjonusta' }));
    // Vantar þjónustulið í vistaða listann? Bæta honum við hér — ekki skrifa á
    // þjóninn. Úreldingarvörðurinn í savePriceItems á að vera eina leiðin sem
    // skrifar, og hann krefst þess að notandinn hafi opnað ritilinn.
    THJONUSTU_LIDIR.forEach(t => {
      if (!_pricelist.some(x => (x.name || '').trim().toLowerCase() === t.name.toLowerCase())) {
        _pricelist.push({ name: t.name, price: t.price, link: t.link, teg: 'thjonusta' });
      }
    });
    return _pricelist;
  }
  // 2026-09-09 (Agnar: „enginn texti má nokkurntíma tínast"): liða-HEITIN í
  // verðlistanum eru innsleginn texti. Áður var þjóns-vistunin gleypt í
  // `catch { console.warn }` á meðan localStorage var þegar skrifað — notandinn
  // fékk „Verðlisti vistaður ✓" og listinn lifði AÐEINS í þessum vafra
  // (CLAUDE.md: localStorage má bara fyrir útlitsval eins vafra). Skilar núna
  // satt/ósatt svo kallarinn geti sagt satt frá.
  // 21.09.2026 (úttekt): `items` er FYLKI og fer upp í heilu lagi — og þetta eru VERÐ sem
  // fara á reikninga. Listinn í minni (_pricelist) er lesinn einu sinni og lifir allan
  // aldur flipans, svo vistun héðan gat skrifað gömul verð yfir breytingu annarrar vélar.
  // Liðirnir hafa ENGIN föst auðkenni (heitið er lykillinn og því má breyta; endurnefning
  // og eyðing+viðbót eru óaðgreinanleg), svo sameining lið-fyrir-lið væri ágiskun. Í staðinn
  // er ÚRELDINGARVÖRÐUR: lesið ferskt af þjóni rétt fyrir vistun, og ef updated_at þar er
  // annað en það sem listinn í minni var byggður á (og ekki okkar eigin vistun) er HÆTT VIÐ
  // — ekkert skrifað, hvorki á þjón né í localStorage — og notandinn látinn vita.
  // Vörðurinn helst lokaður þar til síðan er endurhlaðin (as-of er viljandi EKKI uppfært).
  async function savePriceItems(items) {
    _verdlistiUreltur = false;
    if (window.AppSettings && typeof AppSettings.load === 'function') {
      try { await AppSettings.load(); } catch (_) {}
    }
    let aThjoni = null;
    try { aThjoni = window.AppSettings && AppSettings.path && AppSettings.path('brunakerfi_verdlisti'); } catch (_) {}
    const thjonsTimi = (aThjoni && aThjoni.updated_at) ? String(aThjoni.updated_at) : '';
    if (thjonsTimi && thjonsTimi !== _pricelistAsOf && _minarVistanir.indexOf(thjonsTimi) < 0) {
      _verdlistiUreltur = true;
      // Sjálfgræðandi: næsta opnun verðlistans les ferskt af þjóni (load() er nýbúið) — annars gæti vél sem las
      // listann úr localStorage áður en AppSettings hlóðst setið föst í „úrelt" þótt síðan sé endurhlaðin.
      _pricelist = null;
      console.warn('[bks] verðlisti úreltur — vistun stöðvuð', { a_thjoni: thjonsTimi, i_minni: _pricelistAsOf });
      toast('⚠ Verðlistanum var breytt á annarri vél — ekkert vistað. Lokaðu verðlistanum og opnaðu aftur til að sjá nýju verðin', true);
      return false;
    }
    _pricelist = items;
    // custom_bunadur er lesið EFTIR load() hér að ofan → ferskt af þjóni, ekki úr gömlu skyndiminni
    const payload = { items, custom_bunadur: customBunadurList(), updated_at: new Date().toISOString() };
    _minarVistanir.push(payload.updated_at); // líka vistun sem fer í biðröð og lendir síðar
    try { localStorage.setItem('brunakerfi_verdlisti', JSON.stringify(payload)); } catch (_) {}
    try {
      if (!(window.AppSettings && AppSettings.save)) throw new Error('AppSettings ekki tiltækt');
      const ok = await AppSettings.save({ brunakerfi_verdlisti: payload });
      if (!ok) throw new Error('AppSettings.save skilaði ósatt');
      _pricelistAsOf = payload.updated_at;
      return true;
    } catch (e) {
      console.warn('[bks] verðlisti save', e);
      try { if (window.logProblem) window.logProblem('bks_verdlisti_save_failed', String((e && e.message) || e)); } catch (_) {}
      return false;
    }
  }

  // ── yfirbygging ─────────────────────────────────────────────────────────────
  function ensureOverlay() {
    let ov = document.getElementById('_bks-overlay'); if (ov) return ov;
    ov = document.createElement('div'); ov.id = '_bks-overlay';
    // Klasinn fylgir yfirlaginu sjálfu (style/class/hidden): 276, 386 og 408 loka því eða fella það inn í prófílinn án closeOverlay().
    // Innfelld skýrsla felur EKKI valmyndina, hún hylur þá ekki skjáinn.
    if (typeof MutationObserver === 'function') new MutationObserver(() => {
      const a = ov.style.display === 'block' && !ov.hidden && ov.parentNode === document.body;
      if (document.body.classList.contains('bks-opin') !== a) document.body.classList.toggle('bks-opin', a);
    }).observe(ov, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    ov.innerHTML = '<style>' +
      '#_bks-overlay{position:fixed;inset:0;z-index:9500;background:#e8eaee;overflow-y:auto;display:none;font-family:-apple-system,"Segoe UI",Helvetica,Arial,sans-serif;-webkit-overflow-scrolling:touch;color:#16181c}' +
      '#_bks-overlay *{box-sizing:border-box}' +
      '#_bks-overlay ._bks-top{position:sticky;top:0;z-index:30;background:linear-gradient(180deg,#101216,#191c22);border-bottom:1px solid #2a2e36;color:#fff;display:flex;align-items:center;gap:12px;padding:10px 18px;flex-wrap:wrap}' +
      '#_bks-overlay ._bks-logo{background:#fff;border-radius:8px;padding:3px 10px;display:flex;align-items:center}' +
      '#_bks-overlay ._bks-logo img{height:30px;display:block}' +
      // 27.12.2026 (Agnar, skjáskot): valmyndarhnappurinn lá yfir lógóinu og „← Til baka" í síma meðan skýrslan er opin
      'body.bks-opin :is(#_mnav_btn,#_mobnav_btn,#_slokk_hamb){visibility:hidden!important}' +
      '#_bks-overlay ._bks-ttl{font-size:14.5px;font-weight:700;line-height:1.2}' +
      '#_bks-overlay ._bks-sub{font-size:11px;color:#8b93a1}' +
      '#_bks-overlay ._bks-tbtns{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
      '#_bks-overlay ._bks-hb{padding:7px 12px;border-radius:8px;border:1px solid #33383f;background:#17191d;color:#c9cfda;font:inherit;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;min-height:36px}' +
      '#_bks-overlay ._bks-hb:hover{background:#22262c}' +
      '#_bks-overlay ._bks-hb._on{background:#2a78d6;border-color:#2a78d6;color:#fff;font-weight:700}' +
      '#_bks-overlay ._bks-hb._grn{background:#1f8a4c;border-color:#1f8a4c;color:#fff;font-weight:700}' +
      '#_bks-overlay ._bks-hb._grn:hover{background:#187a41}' +
      '#_bks-overlay input,#_bks-overlay select,#_bks-overlay textarea{font:inherit}' +
      '#_bks-overlay input:focus,#_bks-overlay select:focus,#_bks-overlay textarea:focus{outline:2px solid #2a78d6}' +
      '#_bks-overlay ._bks-wrap{max-width:1340px;margin:0 auto;padding:16px 16px 70px}' +
      // kúnnaspjald (dökkblátt)
      '#_bks-overlay ._bks-cust{background:linear-gradient(135deg,#152740,#1e3a5f);border-radius:14px;padding:16px 18px;margin-bottom:14px;box-shadow:0 2px 8px rgba(10,20,40,.25);display:grid;grid-template-columns:repeat(6,1fr);gap:12px}' +
      '#_bks-overlay ._bks-f label{display:block;font-size:10.5px;font-weight:700;letter-spacing:.05em;color:#9fb4d0;text-transform:uppercase;margin-bottom:4px}' +
      '#_bks-overlay ._bks-f input{width:100%;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.25);border-radius:8px;color:#fff;padding:8px 11px;font-size:13.5px;min-height:38px}' +
      '#_bks-overlay ._bks-f input[type=date]{color-scheme:dark}' +
      '#_bks-overlay ._bks-f._big input{font-size:15px;font-weight:700}' +
      // spjöld
      '#_bks-overlay ._bks-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(480px,1fr));gap:14px;align-items:start}' +
      '#_bks-overlay ._bks-card{background:#fff;border:1px solid #d7dade;border-radius:12px;box-shadow:0 1px 2px rgba(16,20,28,.06);overflow:hidden;margin-bottom:0}' +
      '#_bks-overlay ._bks-ch{background:#141619;color:#fff;font-size:12.5px;font-weight:800;letter-spacing:.04em;padding:9px 14px;display:flex;align-items:center;justify-content:space-between;text-transform:uppercase}' +
      '#_bks-overlay ._bks-ch small{color:#8b93a1;font-weight:700;text-transform:none;letter-spacing:0}' +
      '#_bks-overlay ._bks-body{padding:12px 14px}' +
      '#_bks-overlay ._bks-lbl{font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:#7a8290;margin-bottom:3px}' +
      '#_bks-overlay ._bks-in{border:1px solid #d0d4da;border-radius:8px;background:#fff;color:#16181c;padding:7px 10px;font-size:13.5px;min-height:37px;width:100%}' +
      // búnaðaryfirlit
      '#_bks-overlay ._bks-eqhead,#_bks-overlay ._bks-eqrow{display:grid;grid-template-columns:1fr 92px 92px 92px 70px 92px;gap:6px;align-items:center}' +
      '#_bks-overlay ._bks-eqhead{font-size:10px;font-weight:800;color:#7a8290;text-transform:uppercase;letter-spacing:.04em;padding:2px 0 6px;border-bottom:1px solid #eef0f3}' +
      '#_bks-overlay ._bks-eqrow{padding:6px 0;border-bottom:1px solid #eef0f3}' +
      '#_bks-overlay ._bks-eqrow>span:first-child{font-size:13px;font-weight:700}' +
      '#_bks-overlay ._bks-step{display:inline-flex;align-items:center;gap:5px;justify-content:center}' +
      '#_bks-overlay ._bks-step button{width:24px;height:26px;border-radius:6px;border:1px solid #d0d4da;background:#f6f7f9;color:#334155;font-size:14px;font-weight:800;cursor:pointer;line-height:1;padding:0}' +
      '#_bks-overlay ._bks-step b{min-width:22px;text-align:center;font-size:13px;font-weight:700}' +
      // 05.10.2026 (yfirferð appa, S26): −/+ voru ~14×16 dp — of smáir fyrir fingur. Í appinu 34 px (≈ 25–30 dp).
      'body.appmode #_bks-overlay ._bks-step button{width:34px;height:34px;font-size:17px;border-radius:8px}' +
      'body.appmode #_bks-overlay ._bks-step{gap:6px}' +
      'body.appmode #_bks-overlay ._bks-del{width:32px;height:32px}' +
      '#_bks-overlay ._bks-sam{display:inline-block;min-width:34px;padding:3px 8px;border-radius:7px;background:#141619;color:#fff;font-weight:800;font-size:12.5px;text-align:center}' +
      // athugasemdir
      '#_bks-overlay ._bks-athform{background:#f8f9fb;border:1px solid #eef0f3;border-radius:10px;padding:10px}' +
      '#_bks-overlay ._bks-athrow1{display:grid;grid-template-columns:minmax(140px,1fr) 70px 64px minmax(150px,1fr);gap:8px;margin-bottom:8px}' +
      '#_bks-overlay ._bks-athrow1._hljod{grid-template-columns:minmax(140px,1fr) 138px minmax(150px,1fr)}' +
      '#_bks-overlay ._bks-athrow2{display:flex;gap:8px}' +
      '#_bks-overlay ._bks-add{padding:8px 14px;border-radius:8px;border:0;background:#2a78d6;color:#fff;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;min-height:37px}' +
      '#_bks-overlay ._bks-add:hover{background:#1f63b8}' +
      '#_bks-overlay ._bks-ath{display:flex;align-items:flex-start;gap:8px;padding:7px 9px;border:1px solid #eef0f3;border-radius:9px;margin-top:8px;background:#fff}' +
      '#_bks-overlay ._bks-flchip{padding:3px 8px;border-radius:5px;font-size:10px;font-weight:800;white-space:nowrap;background:#141619;color:#fff;margin-top:1px}' +
      '#_bks-overlay ._bks-del{margin-left:auto;width:24px;height:24px;border-radius:6px;border:1px solid #efb9ab;background:#fff;color:#c93c1d;font-weight:800;cursor:pointer;flex:none;font-size:12px;padding:0}' +
      // aðalstöð + hljóð
      '#_bks-overlay ._bks-chk{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid #eef0f3}' +
      '#_bks-overlay ._bks-chk>span:first-child{font-size:13px;font-weight:600}' +
      '#_bks-overlay ._bks-okbtn,#_bks-overlay ._bks-badbtn{padding:5px 11px;border-radius:7px;font-size:11.5px;font-weight:700;cursor:pointer;border:1px solid #d0d4da;background:#fff;color:#59606c;white-space:nowrap;min-height:32px}' +
      '#_bks-overlay ._bks-okbtn._on{background:#1f8a4c;border-color:#1f8a4c;color:#fff}' +
      '#_bks-overlay ._bks-badbtn._on{background:#c93c1d;border-color:#c93c1d;color:#fff}' +
      '#_bks-overlay ._bks-nabtn._on{background:#59606c;border-color:#59606c;color:#fff}' +
      '#_bks-overlay ._bks-seg button{background:#fff;color:#59606c;border:1px solid #d0d4da;padding:6px 14px;font-size:12px;font-weight:700;cursor:pointer}' +
      '#_bks-overlay ._bks-seg button:first-child{border-radius:7px 0 0 7px}' +
      '#_bks-overlay ._bks-seg button:last-child{border-radius:0 7px 7px 0}' +
      '#_bks-overlay ._bks-seg button._on{background:#16283f;border-color:#16283f;color:#fff}' +
      '#_bks-overlay ._bks-hint{font-size:11px;color:#8b93a1;margin-top:8px}' +
      // rafhlöður
      '#_bks-overlay ._bks-rafgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}' +
      '#_bks-overlay ._bks-rafstrip{background:#f2f4f7;border-radius:10px;padding:10px 12px;margin-top:12px;display:flex;gap:14px;flex-wrap:wrap;align-items:center;font-size:12px}' +
      '#_bks-overlay ._bks-rafstrip b{font-size:13px}' +
      '#_bks-overlay ._bks-rafchip{font-size:12px;font-weight:800;border-radius:8px;padding:5px 12px;border:1px solid #d0d4da;background:#e4e7ec;color:#59606c}' +
      '#_bks-overlay ._bks-rafchip._ok{background:#dcf1e4;color:#166b3a;border-color:#a9dcbd}' +
      '#_bks-overlay ._bks-rafchip._bad{background:#fbe3dd;color:#b3341a;border-color:#efb9ab}' +
      // verð
      // 30.09.2026 (Agnar: „alltof klesst"): raðirnar voru 5px háar með 8px bili.
      // Nú 10px lóðrétt bil, 10px gap og sér dálkur fyrir Afsl.% — sami dálkur og
      // á reikningunum okkar (Afsl.% í Stólpa), svo talan sé á kunnuglegum stað.
      '#_bks-overlay ._bks-vrow{display:grid;grid-template-columns:1fr 72px 116px 78px 122px 32px;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid #eef0f3}' +
      '#_bks-overlay ._bks-vhead{display:grid;grid-template-columns:1fr 72px 116px 78px 122px 32px;gap:10px;font-size:10px;font-weight:800;color:#7a8290;text-transform:uppercase;letter-spacing:.04em;padding-bottom:7px;border-bottom:1px solid #eef0f3}' +
      '#_bks-overlay ._bks-vrow ._bks-in{padding:8px 10px}' +
      '#_bks-overlay ._bks-vafsl{color:#b3341a;font-weight:700}' +
      '#_bks-overlay ._bks-vtot{margin-top:10px;margin-left:auto;max-width:320px;font-size:13px}' +
      '#_bks-overlay ._bks-vtot>div{display:flex;justify-content:space-between;padding:3px 0}' +
      '#_bks-overlay ._bks-vtot ._big{font-size:15.5px;font-weight:800;border-top:2px solid #141619;padding-top:6px;margin-top:3px}' +
      '#_bks-overlay textarea._bks-in{min-height:86px;resize:vertical;line-height:1.5}' +
      '#_bks-overlay ._bks-in::placeholder,#_bks-overlay input::placeholder,#_bks-overlay textarea::placeholder{color:#b4bbc7!important;font-weight:400!important;font-style:italic!important;opacity:1!important}' +
      '#_bks-overlay ._bks-note{background:#eef2f7;border-bottom:1px solid #d7dade;color:#59606c;font-size:12.5px;padding:9px 16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}' +
      '#_bks-overlay ._bks-backbtn{padding:7px 13px;border-radius:8px;border:1px solid #141619;background:#141619;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer}' +
      '#_bks-overlay ._bks-sheetwrap{padding:18px 8px 60px;display:none}' +
      '#_bks-overlay ._bks-sheet{background:#fff;max-width:815px;margin:0 auto;box-shadow:0 10px 34px -12px rgba(15,23,42,.45);padding:34px 38px;color:#16181c}' +
      // 30.12.2026: nýja skjalið (604) er heilt A4-skjal í ramma og ber sinn bakgrunn og spássíur sjálft. !important: 408 setur ramma á blaðið með sértækari reglu.
      '#_bks-overlay ._bks-sheet._nytt{max-width:794px;padding:0!important;background:none!important;border:0!important;border-radius:0!important}#_bks-overlay ._bks-hylki{position:relative;overflow:hidden;width:100%}#_bks-overlay ._bks-ramm{display:block;position:absolute;left:0;top:0;width:794px;border:0;transform-origin:0 0}' +
      '@media (max-width:1000px){#_bks-overlay ._bks-cust{grid-template-columns:1fr 1fr}#_bks-overlay ._bks-grid{grid-template-columns:1fr}#_bks-overlay ._bks-athrow1,#_bks-overlay ._bks-athrow1._hljod{grid-template-columns:1fr 1fr}#_bks-overlay ._bks-sheet{padding:20px 12px}#_bks-overlay ._bks-vrow,#_bks-overlay ._bks-vhead{grid-template-columns:1fr 56px 92px 64px 98px 28px;gap:7px}}' +
      '@media print{body>*{display:none!important}body>#_bks-overlay{display:block!important;position:static;background:#fff;overflow:visible}' +
      '#_bks-overlay ._bks-top,#_bks-overlay ._bks-wrap,#_bks-overlay ._bks-note{display:none!important}' +
      '#_bks-overlay ._bks-sheetwrap{display:block!important;padding:0}' +
      // @page margin:0 (ekkert Chrome-URL/dags-haus) → blaðið sjálft ber 13mm
      // hliðar-spássíur; efri/neðri koma frá thead/tfoot í R_CSS (endurtaka sig)
      '#_bks-overlay ._bks-sheet{box-shadow:none;max-width:none;padding:0 13mm;margin:0}}' +
      '</style>' +
      '<style>' + R_CSS + '</style>' +
      '<div class="_bks-top"></div>' +
      '<div class="_bks-note" style="display:none"><button type="button" class="_bks-backbtn">← Til baka í vinnusvæði</button><span>Skýrslan skiptist sjálfkrafa á A4 síður við prentun — haus og fótur endurtaka sig á hverri síðu.</span></div>' +
      '<div class="_bks-wrap"></div>' +
      '<div class="_bks-sheetwrap"><div class="_bks-sheet"></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('._bks-backbtn').addEventListener('click', () => setMode('work'));
    ov.querySelector('._bks-top').addEventListener('click', async e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const act = b.dataset.act;
      if (act === 'close') return closeOverlay();
      if (act === 'work') return setMode('work');
      if (act === 'report') return setMode('report');
      if (act === 'print') { setMode('report'); setTimeout(() => prenta(), 500); return; }
      if (act === 'save') { try { await saveDraft(); toast('Drög vistuð ✓'); } catch (err) { toast('Villa við vistun: ' + (err.message || err), true); } return; }
      if (act === 'final') {
        // 09.12.2026 (554): lokun skýrslunnar stofnar reikningsdrög (291) — afsláttarhópur félagsins er sannreyndur áður, í sama
        // glugga og á hinum leiðunum. Lásinn er tekinn Á UNDAN lestrinum (netkall) svo tvísmellur ljúki ekki skýrslunni tvisvar.
        // Beri skýrslan þegar reikning verða engin ný drög til og þá er ekki spurt. Ábending, aldrei læsing.
        if (b.disabled) return;
        b.disabled = true;
        let afram = true;
        // 16.12.2026: aðstoð — óútfylltur listi, engar/verðlausar línur, gömul dagsetning, kennitala vantar. Ábending, aldrei læsing.
        try {
          const av = adstodVidvaranir(S && S.data, !!(S && S.data && S.data.verd && S.data.verd.sale_id));
          if (av.length && window.Vidvaranir && Vidvaranir.spyrja) afram = await Vidvaranir.spyrja('bks-adstod:' + (S && S.co && S.co.id), av, { titill: 'Skýrslan er ekki alveg tilbúin', afram: 'Ljúka samt' });
        } catch (_) { afram = true; }
        if (!afram) { b.disabled = false; return; }
        try {
          const tilReikn = !!(S && S.data && S.data.verd && S.data.verd.sale_id);
          if (!tilReikn && window.Vidvaranir && Vidvaranir.spyrja && window.AfslattarVordur && S && S.co && S.co.id != null) {
            const vv = await AfslattarVordur.vidvorun(S.co.id, 'brunakerfi', (S.data.verd && S.data.verd.linur) || [],
              { teg: l => l.teg || tegAgiskun(l.name), el: (nr) => Array.from(document.querySelectorAll('#_bks-verd [data-vk="afsl"]')).filter(e => !nr || nr.indexOf(+e.dataset.vi) >= 0) });
            if (vv.length) afram = await Vidvaranir.spyrja('bks-final:' + S.co.id, vv, { titill: 'Áður en skýrslunni er lokið og reikningsdrög verða til', afram: 'Ljúka samt' });
          }
        } catch (_) { afram = true; }
        if (!afram) { b.disabled = false; return; }   // „Laga fyrst": takkinn opnast aftur
        try { await finalize(b); } finally { b.disabled = false; }   // finalize opnar takkann sjálft nema það hætti snemma
        return;
      }
    });
    window.addEventListener('beforeunload', e => { if (_dirty && S) { e.preventDefault(); e.returnValue = ''; } });
    return ov;
  }

  function setMode(m) {
    const ov = ensureOverlay();
    const work = m !== 'report';
    ov.querySelector('._bks-wrap').style.display = work ? 'block' : 'none';
    ov.querySelector('._bks-note').style.display = work ? 'none' : 'flex';
    ov.querySelector('._bks-sheetwrap').style.display = work ? 'none' : 'block';
    const bW = ov.querySelector('[data-act="work"]'), bR = ov.querySelector('[data-act="report"]');
    if (bW) bW.classList.toggle('_on', work);
    if (bR) bR.classList.toggle('_on', !work);
    if (!work) synaSkyrslu(ov.querySelector('._bks-sheet'));   // 30.12.2026: nýja skjalið í ramma; gamla blaðið til vara
    ov.scrollTop = 0;
  }

  function renderTop() {
    const ov = ensureOverlay();
    ov.querySelector('._bks-top').innerHTML =
      '<div class="_bks-logo"><img src="' + LOGO_PATH + '" alt="Brunahólf" onerror="this.parentNode.style.display=\'none\'"></div>' +
      '<div><div class="_bks-ttl">Brunakerfi — Skoðunarskýrsla</div>' +
      '<div class="_bks-sub"><span id="_bks-stats"></span> <span id="_bks-savenote" style="color:#5f6b7d"></span></div></div>' +
      '<div class="_bks-tbtns">' +
        '<button type="button" class="_bks-hb" data-act="close">← Til baka</button>' +
        '<button type="button" class="_bks-hb _on" data-act="work">Vinnusvæði</button>' +
        '<button type="button" class="_bks-hb" data-act="report">Skýrsla</button>' +
        (window.BrunakerfiTeikn && S && S.co ? BrunakerfiTeikn.takki(S.co.id, '_bks-hb') : '') +   // 593: hæðirnar með skynjurunum
        '<button type="button" class="_bks-hb" data-act="save">💾 Vista drög</button>' +
        '<button type="button" class="_bks-hb _grn" data-act="print">🖨 Prenta / Vista PDF</button>' +
        '<button type="button" class="_bks-hb _grn" data-act="final">✅ Ljúka &amp; vista PDF</button>' +
      '</div>';
    updStats();
  }
  function updStats() {
    const el = document.getElementById('_bks-stats');
    if (el && S) el.textContent = model().statusLine;
  }
  function savedNote(txt) {
    const el = document.getElementById('_bks-savenote');
    if (el) el.textContent = txt || '';
  }

  // ── vinnusvæði ──────────────────────────────────────────────────────────────
  function setPath(path, val) {
    const ks = path.split('.'); let o = S.data;
    for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]];
    o[ks[ks.length - 1]] = val;
  }
  // 595: samantektin fylgir skýrslunni þar til hún er skrifuð í höndunum
  function semjaSamantekt() {
    if (!S || S.status === 'final' || !window.BrunakerfiSjalf || !BrunakerfiSjalf.fylgja(S.data)) return;
    const t = document.querySelector('#_bks-overlay textarea[data-k="samantekt"]'); if (t && document.activeElement !== t) t.value = S.data.samantekt;
  }
  // 595: hökin á teikningunni (593) → „Í lagi“ í opnum drögum. Lokin skýrsla og handslegnar tölur eru aldrei snertar.
  async function saekjaHokin() {
    const s = S; if (!s || !s.data || s.status === 'final' || !window.BrunakerfiSjalf) return;
    const h = await BrunakerfiSjalf.hok(s.co.id); if (!h || S !== s || s.status === 'final' || !BrunakerfiSjalf.beita(s.data, h)) return;
    try { samraemaNyttS(true); } catch (_) {}
    markDirty(); renderWork(); updStats();
  }
  window.addEventListener('bk593:lokad', e => { const o = document.getElementById('_bks-overlay'); if (o && o.style.display === 'block' && S && S.co && +S.co.id === +e.detail.fid) saekjaHokin(); });
  function markDirty() { semjaSamantekt(); _dirty = true; savedNote('· óvistað…'); scheduleAutosave(); }

  function custField(k, label, ph, type, big, span) {
    const v = k.split('.').reduce((o, p) => o[p], S.data);
    return '<div class="_bks-f' + (big ? ' _big' : '') + '" style="grid-column:span ' + (span || 2) + '"><label>' + esc(label) + '</label>' +
      '<input data-k="' + k + '" type="' + (type || 'text') + '" value="' + esc(v || '') + '" placeholder="' + esc(ph || '') + '"></div>';
  }

  function athFormHtml() {
    const c = S.data.cNew;
    const isHljod = c.fl === 'Hljóðstyrksmælingar';
    return '<div class="_bks-athrow1' + (isHljod ? ' _hljod' : '') + '">' +
      '<div><div class="_bks-lbl">Búnaður</div><select class="_bks-in" id="_bks-a-fl">' + FL_SELECT.map(x => '<option' + (x === c.fl ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></div>' +
      (isHljod
        ? '<div><div class="_bks-lbl">Hljóðst. (dB)</div><input class="_bks-in" id="_bks-a-num" inputmode="decimal" value="' + esc(c.numer) + '"></div>'
        : '<div><div class="_bks-lbl">Númer</div><input class="_bks-in" id="_bks-a-num" placeholder="t.d. 1.55" value="' + esc(c.numer) + '"></div>' +
          '<div><div class="_bks-lbl">Svæði</div><input class="_bks-in" id="_bks-a-sv" placeholder="t.d. 6" value="' + esc(c.svaedi) + '"></div>') +
      '<div><div class="_bks-lbl">Athugasemd</div><select class="_bks-in" id="_bks-a-teg">' + TEG_LIST.map(x => '<option' + (x === c.teg ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></div>' +
    '</div>' +
    '<div class="_bks-lbl">Lýsing</div>' +
    '<div class="_bks-athrow2"><input class="_bks-in" id="_bks-a-lys" placeholder="t.d. Engin vöktun í ruslageymslu í kjallara á svæði 6" value="' + esc(c.lysing) + '">' +
    '<button type="button" class="_bks-add" id="_bks-a-add">+ Bæta við</button></div>';
  }

  // ── EFNI ÚR INNKAUPUM (Agnar 30.09.2026) ──────────────────────────────────
  // „1026679 hefur kanski bara verið notað að hluta … mátt hafa þann reikning bara
  //  með útskýringum, svo Binni geti farið inn á úttektina og rennt yfir
  //  kostnaðartölurnar og sett inn."
  //
  // Kostnaðarreikningar frá birgjum bera EININGARVERÐ (fullt verð) og UPPHÆÐ
  // (eftir afslátt birgjans). Afsláttur okkar hjá birgjanum er OKKAR kjör og á
  // ekki að renna til viðskiptavinarins — þess vegna er boðið FULLA verðið.
  // Báðar tölur eru sýndar svo enginn þurfi að giska á hvor er hvor.
  //
  // MAGN ER OPIÐ: reikningur getur verið notaður að hluta (5 keyptir, 3 í þetta
  // hús). Þess vegna er magnreitur á hverri línu og sjálfgefna gildið er keypta
  // magnið — ekki lokað, bara byrjunarpunktur.
  let _efni = null, _efniSaekt = false, _efniVilla = null, _efniOpid = false, _efniOtengd = false;

  async function saekjaEfni() {
    const sb = SB(); if (!sb || !S || !S.co) return;
    _efniSaekt = true; _efniVilla = null;
    try {
      // Tengt þessu félagi, OG ótengdir reikningar síðustu 120 daga — því sá sem
      // vantar er einmitt sá sem enginn náði að tengja (1026679 bar ekkert félag).
      const fra = new Date(Date.now() - 120 * 864e5).toISOString();
      const r = await sb.from('kostnadur')
        .select('id,mottekid_at,seljandi,reikningsnr,upphaed,tilvisun,samantekt,linur,fyrirtaeki_id,flokkur')
        .or('fyrirtaeki_id.eq.' + S.co.id + ',and(fyrirtaeki_id.is.null,mottekid_at.gte.' + fra + ')')
        .order('mottekid_at', { ascending: false }).limit(40);
      if (r.error) throw r.error;
      _efni = (r.data || []).filter(x => Array.isArray(x.linur) ? x.linur.length : (x.linur && String(x.linur).length > 2));
    } catch (e) {
      _efniVilla = (e && e.message) || String(e);
      _efni = [];
    }
  }

  function efniLinur(k) {
    let arr = k.linur;
    if (typeof arr === 'string') { try { arr = JSON.parse(arr); } catch (_) { arr = []; } }
    return Array.isArray(arr) ? arr : [];
  }

  function efniBodyHtml() {
    if (!_efniOpid) {
      return '<div style="margin-top:14px"><button type="button" class="_bks-hb" id="_bks-efni-opna" ' +
        'style="background:#fff;border:1px solid #d0d4da;color:#334155;min-height:37px;border-radius:8px;padding:8px 12px;font-size:12.5px;font-weight:700;cursor:pointer">' +
        '📦 Efni úr innkaupum' + (_efni && _efni.length ? ' · ' + _efni.length : '') + '</button></div>';
    }
    if (!_efniSaekt) return '<div style="margin-top:14px;font-size:12.5px;color:#8b93a1">Sæki innkaup…</div>';
    if (_efniVilla) return '<div style="margin-top:14px;font-size:12.5px;color:#b3341a">Náði ekki í innkaup: ' + esc(_efniVilla) + '</div>';
    if (!_efni || !_efni.length) return '<div style="margin-top:14px;font-size:12.5px;color:#8b93a1;font-style:italic">Engir kostnaðarreikningar fundust á þetta félag eða ótengdir síðustu 120 daga.</div>';

    // 30.09.2026 — FYRSTA ÚTGÁFA SÝNDI 93 LÍNUR og drekkti því sem máli skipti:
    // hver einasti ótengdi reikningur síðustu 120 daga (Veldix, Málning …) flaut
    // með. Sjálfgefið eru því AÐEINS reikningar sem hanga á þessu félagi. Hinir
    // eru á bak við takka — því sá sem vantar er stundum einmitt sá ótengdi
    // (1026679 bar ekkert félag), en hann á ekki að vera fyrir.
    const tengd = _efni.filter(x => x.fyrirtaeki_id != null);
    const otengd = _efni.filter(x => x.fyrirtaeki_id == null);
    const synt = _efniOtengd ? tengd.concat(otengd) : tengd;

    return '<div id="_bks-efni" style="margin-top:16px;border-top:1px dashed #d0d4da;padding-top:12px">' +
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">' +
        '<b style="font-size:13px">📦 Efni úr innkaupum</b>' +
        '<span style="font-size:11.5px;color:#8b93a1">fullt verð án afsláttar birgjans — settu magnið sem fór í þetta hús</span>' +
        '<button type="button" class="_bks-del" id="_bks-efni-loka" style="margin-left:auto">✕</button>' +
      '</div>' +
      (synt.length ? '' : '<div style="font-size:12.5px;color:#8b93a1;font-style:italic;padding:4px 0">Enginn kostnaðarreikningur hangir á þessu félagi.</div>') +
      synt.map((k, ki) => {
        const linur = efniLinur(k).filter(l => !/færslugjald/i.test(String(l.lysing || '')));
        if (!linur.length) return '';
        const otengt = k.fyrirtaeki_id == null;
        return '<div style="border:1px solid #e3e6ea;border-radius:9px;padding:9px 11px;margin-bottom:8px;background:' + (otengt ? '#fffdf5' : '#fff') + '">' +
          '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;font-size:12px;margin-bottom:6px">' +
            '<b>' + esc(k.seljandi || 'Óþekktur seljandi') + '</b>' +
            '<span style="color:#64748b">' + esc(String(k.reikningsnr || '—')) + ' · ' + esc(String(k.mottekid_at || '').slice(0, 10)) + '</span>' +
            (k.tilvisun ? '<span style="color:#64748b">· ' + esc(k.tilvisun) + '</span>' : '') +
            (otengt ? '<span style="font-size:10.5px;font-weight:700;color:#8a5a00;background:#fff3cd;border:1px solid #ffe08a;border-radius:99px;padding:1px 7px">ótengt félagi</span>' : '') +
            (k.flokkur ? '<span style="font-size:10.5px;color:#64748b;border:1px solid #e3e6ea;border-radius:99px;padding:1px 7px">' + esc(k.flokkur) + '</span>' : '') +
          '</div>' +
          (k.samantekt ? '<div style="font-size:11.5px;color:#64748b;margin-bottom:6px">' + esc(k.samantekt) + '</div>' : '') +
          linur.map((l, li) => {
            const magn = num(l.magn) || 0;
            const fullt = num(l.einingarverd) || 0;
            const greitt = num(l.upphaed) || 0;
            const fulltAlls = Math.round(magn * fullt);
            const afsl = Math.round(fulltAlls - greitt);
            return '<div style="display:grid;grid-template-columns:1fr 62px 96px 104px;gap:7px;align-items:center;padding:4px 0;border-top:1px solid #f1f3f5">' +
              '<span style="font-size:12.5px">' + esc(l.lysing || '—') +
                '<span style="display:block;font-size:10.5px;color:#8b93a1">keypt ' + magn + ' · fullt ' + fmtKr(fullt) + '/stk' +
                  (afsl > 0 ? ' · afsl. birgja ' + fmtKr(afsl) : '') + '</span></span>' +
              '<input class="_bks-in" data-ef-magn="' + ki + '_' + li + '" inputmode="numeric" value="' + magn + '" style="text-align:center">' +
              '<span style="text-align:right;font-weight:800;font-size:12.5px">' + fmtKr(fullt) + '</span>' +
              '<button type="button" class="_bks-add" data-ef-add="' + ki + '_' + li + '" style="background:#1f8a4c;font-size:11.5px;padding:6px 8px">＋ Á reikning</button>' +
            '</div>';
          }).join('') +
        '</div>';
      }).join('') +
      (otengd.length ? '<button type="button" class="_bks-hb" id="_bks-efni-otengd" style="background:#fff;border:1px solid #d0d4da;color:#334155;border-radius:8px;padding:7px 11px;font-size:12px;font-weight:700;cursor:pointer">' +
        (_efniOtengd ? '− Fela ótengda reikninga' : '＋ Sýna ótengda reikninga · ' + otengd.length) + '</button>' : '') +
    '</div>';
  }

  function verdBodyHtml() {
    if (S.data.verd && radaLinum(S.data.verd.linur)) markDirty();
    const m = model();
    const items = priceItems();
    return '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:center">' +
      '<button type="button" class="_bks-add" id="_bks-v-auto" title="Reiknar verðlínur úr búnaðaryfirlitinu: tengdir liðir í verðlistanum × talinn búnaður" style="background:#1f8a4c">⚡ Reikna út frá skýrslunni</button>' +
      '<select class="_bks-in" id="_bks-v-pick" style="flex:1;min-width:200px"><option value="">— Bæta við línu úr verðlista —</option>' +
        items.map((it, i) => '<option value="' + i + '">' + esc(it.name) + ' · ' + fmtKr(it.price) + '</option>').join('') + '</select>' +
      '<button type="button" class="_bks-add" id="_bks-v-blank" style="background:#17191d">＋ Auð lína</button>' +
      '<button type="button" class="_bks-hb" id="_bks-v-edit" style="background:#fff;border:1px solid #d0d4da;color:#334155;min-height:37px;border-radius:8px;padding:8px 12px;font-size:12.5px;font-weight:700;cursor:pointer">🏷 Breyta verðlista</button>' +
    '</div>' +
    (m.linur.length ?
      '<div id="_bks-v-vordur"></div>' +   // 09.12.2026: afsláttarhópur félagsins (554) — sést áður en reikningur verður til
      '<div class="_bks-vhead"><span>Liður</span><span style="text-align:center">Magn</span><span style="text-align:right">Einingaverð</span><span style="text-align:center">Afsl.%</span><span style="text-align:right">Samtals án vsk</span><span></span></div>' +
      m.linur.map((l, i) =>
        '<div class="_bks-vrow">' +
          '<input class="_bks-in" data-vk="name" data-vi="' + i + '" value="' + esc(l.name) + '" placeholder="Lýsing línu">' +
          '<input class="_bks-in" data-vk="qty" data-vi="' + i + '" inputmode="numeric" value="' + esc(l.qty) + '" style="text-align:center">' +
          '<input class="_bks-in" data-vk="price" data-vi="' + i + '" inputmode="decimal" value="' + esc(fmtInn(l.price)) + '" style="text-align:right">' +
          '<input class="_bks-in _bks-vafsl" data-vk="afsl" data-vi="' + i + '" inputmode="decimal" placeholder="0" value="' + esc(l.afsl == null ? '' : l.afsl) + '" style="text-align:center" title="Afsláttur á þessa línu, %">' +
          '<span style="text-align:right;font-weight:800;font-size:13px">' + fmtKr(l.samtals) + '</span>' +
          '<button type="button" class="_bks-del" data-vdel="' + i + '">✕</button>' +
        '</div>').join('') +
      '<div class="_bks-vtot">' +
        '<div><span>Samtals án vsk</span><b>' + fmtKr(m.verdSum) + '</b></div>' +
        '<div><span>VSK ' + VAT_PCT + '%</span><b>' + fmtKr(m.verdVsk) + '</b></div>' +
        '<div><span>Afsláttur (kr m. vsk)</span><b><input id="_bks-v-afsl" class="_bks-in" inputmode="numeric" value="' + esc(S.data.verd.afslattur || '') + '" placeholder="0" style="width:100px;text-align:right;padding:4px 8px;font-size:13px;color:#b3341a;font-weight:800"></b></div>' +
        '<div class="_big"><span>Samtals m. vsk</span><span>' + fmtKr(m.verdTotal) + '</span></div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;align-items:center;justify-content:flex-end">' +
        (S.data.verd.sale_num ? '<span style="font-size:12px;font-weight:800;color:#166b3a;background:#dcf1e4;border:1px solid #a9dcbd;border-radius:99px;padding:4px 11px">🧾 Reikningur ' + esc(S.data.verd.sale_num) + ' stofnaður ✓</span>' : '') +
        '<button type="button" class="_bks-add" id="_bks-v-invoice" style="background:#141619">🧾 ' + (S.data.verd.sale_num ? 'Búa til annan reikning' : 'Búa til reikning → Kröfu yfirlit') + '</button>' +
      '</div>'
      : '<div style="font-size:12.5px;color:#8b93a1;font-style:italic;padding:6px 0">Engar línur — veldu liði úr verðlistanum að ofan. Verðin fara ekki á prentuðu skýrsluna.</div>') +
    efniBodyHtml();
  }

  function renderWork() {
    const ov = ensureOverlay(), w = ov.querySelector('._bks-wrap');
    const s = S.data, m = model();
    w.innerHTML =
      '<div class="_bks-cust">' +
        custField('customer.nafn', 'Viðskiptavinur', '', 'text', true, 3) +
        custField('customer.kt', 'Kennitala', '000000-0000', 'text', false, 1) +
        custField('customer.heimili', 'Aðsetur', '', 'text', false, 2) +
        custField('customer.umbedid', 'Umbeðið af', '', 'text', false, 2) +
        custField('customer.tengi', 'Tengiliður á verkstað', '', 'text', false, 2) +
        custField('meta.nr', 'Úttekt nr.', '', 'text', false, 1) +
        custField('meta.dags', 'Dags. skoðunar', '', 'date', false, 1) +
        custField('meta.stadur', 'Staður', '', 'text', false, 3) +
        custField('meta.madur', 'Skoðunarmaður', '', 'text', false, 3) +
      '</div>' +
      '<div class="_bks-grid">' +
        '<div style="display:flex;flex-direction:column;gap:14px">' +
          '<div class="_bks-card"><div class="_bks-ch">Búnaðaryfirlit<small id="_bks-eqsum">' + m.taeki + ' tæki samtals</small></div><div class="_bks-body">' +
            '<div class="_bks-eqhead"><span>Búnaður</span><span style="text-align:center">Í lagi</span><span style="text-align:center">Ekki í lagi</span><span style="text-align:center">Vantar</span><span style="text-align:center">Samtals</span><span style="text-align:center" title="Hve mörg af tækjunum eru ný (sett upp eða skipt út í þessari skoðun)">Þar af nýtt</span></div>' +
            s.bunadur.map((r, i) => {
              const step = (k, col) => '<span class="_bks-step">' +
                '<button type="button" data-si="' + i + '" data-sk="' + k + '" data-sd="-1">−</button>' +
                '<b style="color:' + col + '" data-sv="' + i + ':' + k + '">' + (+r[k] || 0) + '</b>' +
                '<button type="button" data-si="' + i + '" data-sk="' + k + '" data-sd="1">+</button></span>';
              // fela/sýna þennan lið í ÞESSARI skýrslu (birtist ekki í prentun/PDF)
              const hideBtn = '<button type="button" data-eqhide="' + i + '" title="' + (r.hidden ? 'Sýna þennan lið aftur í skýrslunni' : 'Fela þennan lið úr þessari skýrslu') + '" style="border:0;background:none;color:' + (r.hidden ? '#1f8a4c' : '#9aa1ac') + ';font-weight:800;cursor:pointer;font-size:12px;padding:2px 4px;vertical-align:middle">' + (r.hidden ? '↩' : '🚫') + '</button>';
              const delBtn = r.custom ? '<button type="button" data-eqdel="' + i + '" title="Fjarlægja þennan búnað alveg úr skýrslunni" style="border:0;background:none;color:#c93c1d;font-weight:800;cursor:pointer;font-size:11px;padding:2px 4px;vertical-align:middle">✕</button>' : '';
              if (r.hidden) {
                return '<div class="_bks-eqrow" style="opacity:.55">' +
                  '<span style="color:#8b93a1"><span style="text-decoration:line-through">' + esc(r.label) + '</span> ' + hideBtn + delBtn + '</span>' +
                  '<span style="grid-column:2 / span 3;text-align:center;font-size:11px;color:#8b93a1;font-style:italic">falið — birtist ekki í skýrslu</span>' +
                  '<span></span><span></span></div>';
              }
              return '<div class="_bks-eqrow"><span>' + esc(r.label) + ' ' + hideBtn + delBtn + (window.BrunakerfiSjalf && S.status !== 'final' ? BrunakerfiSjalf.merki(r, i) : '') + '</span>' +
                '<span style="text-align:center">' + step('iLagi', '#1f8a4c') + '</span>' +
                '<span style="text-align:center">' + step('ekki', '#c93c1d') + '</span>' +
                '<span style="text-align:center">' + step('vantar', '#b07a10') + '</span>' +
                '<span style="text-align:center"><span class="_bks-sam" data-sam="' + i + '">' + m.bunRows[i].samtals + '</span></span>' +
                '<span style="text-align:center">' + step('nytt', '#3a4250') + '</span></div>';
            }).join('') +
            '<button type="button" id="_bks-eq-add" style="margin-top:10px;padding:7px 14px;border-radius:8px;border:1px dashed #a8b0bb;background:#f8f9fb;color:#334155;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer">＋ Bæta við búnaði úr verðlista</button>' +
            '</div></div>' +
          '<div class="_bks-card"><div class="_bks-ch">Athugasemdir<small id="_bks-athsum">' + s.aths.length + ' skráðar</small></div><div class="_bks-body">' +
            '<div class="_bks-athform" id="_bks-athform">' + athFormHtml() + '</div>' +
            '<div id="_bks-athlist"></div>' +
          '</div></div>' +
          '<div class="_bks-card"><div class="_bks-ch">Samantekt skoðunar<small>skrifast sjálf úr skýrslunni, má breyta</small><button type="button" id="_bks-semja" class="_bks-add" style="margin-left:auto;font-size:12.5px;padding:7px 12px">↻ Semja texta</button></div><div class="_bks-body">' +
            '<textarea class="_bks-in" data-k="samantekt" placeholder="Stutt lýsing á úttektinni og því sem var gert, t.d.: Skipt var um 2 reykskynjara á 3. hæð. Brunaboð bárust frá öllum rásum.">' + esc(s.samantekt || '') + '</textarea>' +
          '</div></div>' +
          '<div class="_bks-card"><div class="_bks-ch">Ábendingar</div><div class="_bks-body">' +
            '<textarea class="_bks-in" data-k="abend" placeholder="Ein ábending í hverja línu, t.d.: Mælt er með að skipta út gömlum reykskynjurum">' + esc(s.abend) + '</textarea>' +
          '</div></div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:14px">' +
          '<div class="_bks-card"><div class="_bks-ch">Aðalstöð</div><div class="_bks-body">' +
            '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:10px;align-items:flex-end">' +
              '<div><div class="_bks-lbl">Kerfisgerð</div><span class="_bks-seg">' +
                '<button type="button" data-gerd="Rása" class="' + (s.stod.gerd === 'Rása' ? '_on' : '') + '">Rása</button>' +
                '<button type="button" data-gerd="Slaufu" class="' + (s.stod.gerd === 'Slaufu' ? '_on' : '') + '">Slaufu</button></span></div>' +
              '<div style="width:120px"><div class="_bks-lbl">Fjöldi rása/slaufa</div><input class="_bks-in" data-k="stod.fjoldi" value="' + esc(s.stod.fjoldi) + '"></div>' +
              '<div style="flex:1;min-width:150px"><div class="_bks-lbl">Tegund búnaðar</div><input class="_bks-in" data-k="stod.tegund" value="' + esc(s.stod.tegund) + '" placeholder="t.d. Junior"></div>' +
            '</div>' +
            s.stod.checks.map((c, i) =>
              '<div class="_bks-chk"><span>' + esc(c.label) + '</span><span style="display:flex;gap:6px">' +
              '<button type="button" class="_bks-okbtn' + (c.st === 'ok' ? ' _on' : '') + '" data-tgp="checks" data-tgi="' + i + '" data-tgv="ok">✓ Í lagi</button>' +
              '<button type="button" class="_bks-badbtn' + (c.st === 'fail' ? ' _on' : '') + '" data-tgp="checks" data-tgi="' + i + '" data-tgv="fail">✗ Ekki í lagi</button></span></div>').join('') +
            '<div class="_bks-chk" style="flex-wrap:wrap"><span>' + esc(REYK_HEITI) + '</span><span style="display:flex;gap:6px">' +
              REYK_OPTS.map(([v, l]) => '<button type="button" class="' + (v === 'ok' ? '_bks-okbtn' : v === 'fail' ? '_bks-badbtn' : '_bks-okbtn _bks-nabtn') + (s.reyklosun === v ? ' _on' : '') + '" data-reyk="' + v + '">' + esc(l) + '</button>').join('') +
            '</span></div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px">' +
              '<div><div class="_bks-lbl">Heiti fjargæsluaðila</div><input class="_bks-in" data-k="stod.fjargaesla" value="' + esc(s.stod.fjargaesla) + '" placeholder="t.d. Öryggismiðstöðin"></div>' +
              '<div><div class="_bks-lbl">Yfirlitsmynd teiknuð af</div><input class="_bks-in" data-k="stod.teiknud" value="' + esc(s.stod.teiknud) + '"></div>' +
            '</div>' +
          '</div></div>' +
          '<div class="_bks-card"><div class="_bks-ch">Hljóðstyrksmælingar</div><div class="_bks-body">' +
            s.hljod.map((h, i) =>
              '<div class="_bks-chk"><span>' + esc(h.label) + '</span><span style="display:flex;gap:6px;align-items:center">' +
              '<input class="_bks-in" data-k="hljod.' + i + '.db" inputmode="decimal" value="' + esc(h.db) + '" placeholder="dB" style="width:66px;text-align:center">' +
              '<button type="button" class="_bks-okbtn' + (h.st === 'ok' ? ' _on' : '') + '" data-tgp="hljod" data-tgi="' + i + '" data-tgv="ok" style="min-width:32px">✓</button>' +
              '<button type="button" class="_bks-badbtn' + (h.st === 'fail' ? ' _on' : '') + '" data-tgp="hljod" data-tgi="' + i + '" data-tgv="fail" style="min-width:32px">✗</button></span></div>').join('') +
            '<div class="_bks-hint">' + esc(HMS_HINT) + '</div>' +
          '</div></div>' +
          '<div class="_bks-card"><div class="_bks-ch">Rafhlöðumælingar</div><div class="_bks-body">' +
            '<div class="_bks-rafgrid">' +
              [['staerd', 'Stærð rafhlaðna', 't.d. 2x12 Volt'], ['rymd', 'Ástimpluð rýmd (Ah)', 't.d. 7'], ['pct', 'Mæld rýmd (%)', '100'],
               ['argerd', 'Árgerð rafhlaðna', 't.d. 2026'], ['spenna', 'Spenna eftir prófun (V)', 't.d. 27'], ['i1', 'Straumur í rafmagnsleysi i₁ (mA)', 't.d. 325'],
               ['i2', 'Straumur í útkalli i₂ (mA)', 't.d. 630'], ['ending', 'Lágmarks ending (klst)', '12']]
              .map(f => '<div><div class="_bks-lbl">' + esc(f[1]) + '</div><input class="_bks-in" data-k="raf.' + f[0] + '" inputmode="decimal" value="' + esc(s.raf[f[0]]) + '" placeholder="' + esc(f[2]) + '"></div>').join('') +
            '</div>' +
            '<div class="_bks-rafstrip" id="_bks-rafstrip"></div>' +
          '</div></div>' +
          '<div class="_bks-card"><div class="_bks-ch">Verð / kostnaðaráætlun<small>fer ekki á prentuðu skýrsluna</small></div><div class="_bks-body" id="_bks-verd">' +
            verdBodyHtml() +
          '</div></div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;justify-content:flex-end;align-items:center;gap:14px;margin-top:16px;flex-wrap:wrap">' +
        '<span class="_bks-hint" style="margin:0">Vistast sjálfkrafa á meðan unnið er.</span>' +
        '<button type="button" class="_bks-add" id="_bks-toreport" style="font-size:14.5px;padding:11px 20px">Skoða skýrslu →</button>' +
      '</div>';
    wireWork(w);
    renderAthList(); updRafStrip();
  }

  function updRafStrip() {
    const el = document.getElementById('_bks-rafstrip'); if (!el || !S) return;
    const m = model();
    el.innerHTML =
      '<span>MÆLD RÝMD <b>' + esc(m.rafShow.maeldN) + '</b> Ah</span>' +
      '<span>ÁÆTLUÐ ENDING <b>' + esc(m.rafShow.aaetludN) + '</b> klst</span>' +
      '<span>LÁGMARKS RÝMD ÞARF <b>' + esc(m.rafShow.lagN) + '</b> Ah</span>' +
      '<span class="_bks-rafchip' + (m.rafOk === null ? '' : m.rafOk ? ' _ok' : ' _bad') + '">' + esc(m.rafOkText) + '</span>';
  }

  function renderAthList() {
    const el = document.getElementById('_bks-athlist'); if (!el || !S) return;
    const sum = document.getElementById('_bks-athsum'); if (sum) sum.textContent = S.data.aths.length + ' skráðar';
    const list = S.data.aths.map((a, i) => ({ ...a, i }))
      .sort((x, y) => FL_ORDER.indexOf(x.fl) - FL_ORDER.indexOf(y.fl) || x.i - y.i);
    el.innerHTML = list.length ? list.map(a => {
      const bad = tegBad(a.teg);
      const hvar = [a.numer && ('nr. ' + a.numer), a.svaedi && ('svæði ' + a.svaedi)].filter(Boolean).join(' · ');
      return '<div class="_bks-ath">' +
        '<span class="_bks-flchip">' + esc(a.fl) + '</span>' +
        '<span style="padding:3px 7px;border-radius:5px;font-size:10px;font-weight:800;white-space:nowrap;margin-top:1px;background:' + (bad ? '#fbe3dd' : '#fdf3d7') + ';color:' + (bad ? '#b3341a' : '#8a6100') + ';border:1px solid ' + (bad ? '#efb9ab' : '#eed9a0') + '">' + esc(a.teg) + '</span>' +
        (hvar ? '<span style="font-size:11px;color:#7a8290;font-weight:700;white-space:nowrap;margin-top:2px">' + esc(hvar) + '</span>' : '') +
        '<span style="font-size:12.5px;line-height:1.4">' + esc(a.lysing || '') + '</span>' +
        '<button type="button" class="_bks-del" data-adel="' + a.i + '">✕</button>' +
      '</div>';
    }).join('') : '<div style="margin-top:10px;font-size:12.5px;color:#8b93a1;font-style:italic">Engar athugasemdir skráðar — bættu við hér að ofan. Þær raðast sjálfkrafa eftir búnaði í skýrslunni.</div>';
    el.querySelectorAll('[data-adel]').forEach(b => b.addEventListener('click', () => {
      S.data.aths.splice(+b.dataset.adel, 1); markDirty(); renderAthList(); updStats();
    }));
  }

  function wireAthForm(w) {
    const form = w.querySelector('#_bks-athform');
    // 2026-09-09 (Agnar: „enginn texti má nokkurntíma tínast"): reitirnir hér
    // skrifuðu í `S.data.cNew` EN kölluðu aldrei markDirty(). cNew er hluti af
    // vistaða líkaninu (blank() býr hann til, openForm les hann aftur), svo
    // hálfskrifuð athugasemd ÁTTI að lifa af — en án markDirty fór hvorki
    // localStorage-spegillinn né 2,5 s sjálfvirka vistunin af stað, og
    // closeOverlay() vistar aðeins `if (_dirty)`. Sá sem sló inn lýsingu og
    // fór til baka án þess að ýta á „+ Bæta við" tapaði henni þegjandi.
    const flSel = form.querySelector('#_bks-a-fl');
    flSel.addEventListener('change', () => {
      S.data.cNew.fl = flSel.value; markDirty();
      form.innerHTML = athFormHtml(); wireAthForm(w);
      form.querySelector('#_bks-a-num').focus();
    });
    const tegSel = form.querySelector('#_bks-a-teg');
    tegSel.addEventListener('change', () => { S.data.cNew.teg = tegSel.value; markDirty(); });
    ['num', 'sv', 'lys'].forEach(k => {
      const inp = form.querySelector('#_bks-a-' + k);
      if (inp) inp.addEventListener('input', () => {
        S.data.cNew[k === 'num' ? 'numer' : k === 'sv' ? 'svaedi' : 'lysing'] = inp.value;
        markDirty();
      });
    });
    const add = form.querySelector('#_bks-a-add');
    add.addEventListener('click', () => {
      const c = S.data.cNew;
      if (!c.lysing.trim() && !c.numer.trim()) return;
      S.data.aths.push({ fl: c.fl, numer: c.numer.trim(), svaedi: c.svaedi.trim(), teg: c.teg, lysing: c.lysing.trim() });
      S.data.cNew = { ...c, numer: '', svaedi: '', lysing: '' };
      markDirty(); form.innerHTML = athFormHtml(); wireAthForm(w);
      renderAthList(); updStats();
      form.querySelector('#_bks-a-lys').focus();
    });
    const lys = form.querySelector('#_bks-a-lys');
    if (lys) lys.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add.click(); } });
  }

  // ⚡ verðlínur úr búnaðaryfirlitinu: tengdir verðlista-liðir × talinn búnaður
  // Magn verðlista-liðar úr búnaðaryfirlitinu. „nytt:<lykill>" les „Þar af nýtt" í stað samtals.
  function magnTengingar(m, link) {
    let svid = 'samtals';
    if (erNytt(link)) { svid = 'nytt'; link = link.slice(NYTT.length); }
    const q = r => (r && !r.hidden) ? (+r[svid] || 0) : 0; // faldir liðir gefa 0
    if (link === 'fast') return svid === 'nytt' ? 0 : 1;
    if (link === 'reykhita') return q(m.bunRows[LINK_IX.reykskynjarar]) + q(m.bunRows[LINK_IX.hitaskynjarar]);
    if (LINK_IX[link] != null) return q(m.bunRows[LINK_IX[link]]);
    // sérsniðinn búnaður: passa á key EÐA slug af heiti raðarinnar
    return q(m.bunRows.find(r => r.key === link || slugKey(r.label) === link));
  }
  function autoVerdLines(adeins) {
    const m = model();
    return priceItems()
      .filter(it => it.link && (!adeins || adeins(it)))
      .map(it => {
        const q = String(magnTengingar(m, it.link));
        const l = { name: it.name, qty: q, price: String(it.price), teg: it.teg || tegAgiskun(it.name), sjalfNytt: erNytt(it.link) ? it.link : undefined };
        // 27.11.2026: skoðunarlína tengd búnaði ber tenginguna, svo hún fylgi teljaranum áfram (og hverfi við 0)
        if (it.link !== 'fast' && !erNytt(it.link)) { l.sjalfLink = it.link; l.sjalfMagn = q; }
        return l;
      })
      .filter(l => +l.qty > 0);
  }
  // 27.11.2026: lína sem notandinn EYÐIR sjálfur kemur ekki aftur við næstu talningu — tengingin er munuð í
  // verd.sleppt. „⚡ Reikna út frá skýrslunni" hreinsar listann; lína sem er sett inn aftur (úr verðlista) líka.
  function linkLinu(l) {
    if (!l) return '';
    if (l.sjalfLink) return l.sjalfLink;
    const it = priceItems().find(x => x.link && x.link !== 'fast' && !erNytt(x.link) && lidLykill(x.name) === lidLykill(l.name));
    return it ? it.link : '';
  }
  function merkjaSleppt(verd, l) {
    const k = linkLinu(l); if (!k || !verd) return;
    if (!Array.isArray(verd.sleppt)) verd.sleppt = [];
    if (verd.sleppt.indexOf(k) < 0) verd.sleppt.push(k);
  }

  // „Þar af nýtt" STÝRIR vörulínunum (Agnar 01.10: „láta útreikningana sækja verðin og uppfærast miðað við fjöldann sem
  // er nýtt"). Vara tengd „Nýtt: X" fær magn = þar af nýtt í X. Fjöldi > 0: lína með sama vöruheiti (orðaröð og
  // broddstafir hunsuð — „Reykskynjari optískur XP95" = „Optiskur Reykskynjari XP95") er tekin yfir og merkt
  // sjalfNytt, annars bætt við á verðlistaverði. Fjöldi 0: AÐEINS merktri línu eytt — handslegnar línur eru aldrei
  // snertar, og skýrslur sem aldrei hafa borið „Þar af nýtt" haldast óbreyttar. Vinnur á S; skilar true ef breytt.
  function lidLykill(x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ð/g, 'd').replace(/þ/g, 'th').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).sort().join(' '); }
  // 02.10.2026 (Agnar: „49 reykskynjarar eru ekki að syncast við útreikningana, þeir eru ennþá 46"): skoðunarlínur
  // tengdar búnaði (t.d. reykhita = reyk- + hitaskynjarar) fylgja nú teljurunum líka — en AÐEINS þegar skýrslan er
  // ritstýrð (medSkodun), aldrei við hleðslu yfir allar skýrslur félagsins, svo sendir reikningar fyrri ára haggast
  // ekki. Handslegin tala heldur sér: lína fylgir búnaðinum meðan qty === sjalfMagn (síðasta sjálfvirka talan).
  // 27.11.2026 (Agnar: „Vinnuhamur uppfærir verðin ekki · ekki heldur í aðal"): áður var engri línu bætt við né eytt —
  // aðeins magni línu sem var þegar til. Ný skýrsla fékk því ENGA skoðunarlínu þótt búnaður væri talinn (26-0017:
  // boðbúnaður 1, handboðar 1, bjöllur 1 — þrjár fastar línur og ekkert annað). Nú: talinn búnaður með tengdan lið í
  // verðlistanum fær línu á verðlistaverði, og sjálfvirk lína sem enginn hefur handbreytt hverfur þegar talið er niður
  // í 0. Lína sem notandinn eyddi sjálfur (verd.sleppt) kemur ekki aftur; handslegið magn stendur.
  // LOKIN skýrsla heldur gömlu reglunni óbreyttri (aðeins magn línu sem er til) — reikningur hennar er þegar farinn
  // út og línum er hvorki bætt við né eytt sjálfkrafa þar.
  function samraemaSkodunS(m, linur, verd) {
    let breytt = false;
    const lokid = !!(S && S.status === 'final');
    const sl = (verd && Array.isArray(verd.sleppt)) ? verd.sleppt : [];
    priceItems().filter(it => it.link && it.link !== 'fast' && !erNytt(it.link)).forEach(it => {
      const n = magnTengingar(m, it.link);
      let ix = linur.findIndex(l => l && l.sjalfLink === it.link);
      if (ix < 0) ix = linur.findIndex(l => l && !l.sjalfNytt && !l.sjalfLink && lidLykill(l.name) === lidLykill(it.name));
      if (n <= 0) {
        if (ix >= 0 && !lokid) {
          const l0 = linur[ix];
          if (l0.sjalfLink === it.link && l0.sjalfMagn != null && (num(l0.qty) || 0) === (num(l0.sjalfMagn) || 0)) { linur.splice(ix, 1); breytt = true; }
        }
        return;
      }
      if (ix < 0) {
        if (lokid || sl.indexOf(it.link) >= 0) return;
        linur.push({ name: it.name, qty: String(n), price: String(it.price), afsl: '', teg: it.teg || tegAgiskun(it.name), sjalfLink: it.link, sjalfMagn: String(n) });
        breytt = true; return;
      }
      const si = sl.indexOf(it.link); if (si >= 0) sl.splice(si, 1);   // línan er komin aftur (sett inn handvirkt) → ekki lengur sleppt
      const l = linur[ix];
      if (l.sjalfLink === it.link && l.sjalfMagn != null && (num(l.qty) || 0) !== (num(l.sjalfMagn) || 0)) return;
      if ((num(l.qty) || 0) !== n || l.sjalfLink !== it.link) { l.qty = String(n); l.sjalfLink = it.link; l.sjalfMagn = String(n); breytt = true; }
    });
    return breytt;
  }
  function samraemaNyttS(medSkodun) {
    const m = model();
    const verd = S.data.verd = S.data.verd || { linur: [] };
    const linur = verd.linur = verd.linur || [];
    let breytt = medSkodun ? samraemaSkodunS(m, linur, verd) : false;
    priceItems().filter(it => erNytt(it.link)).forEach(it => {
      const n = magnTengingar(m, it.link);
      let ix = linur.findIndex(l => l && l.sjalfNytt === it.link);
      if (ix < 0 && n > 0) ix = linur.findIndex(l => l && !l.sjalfNytt && lidLykill(l.name) === lidLykill(it.name));
      if (n > 0) {
        if (ix < 0) { linur.push({ name: it.name, qty: String(n), price: String(it.price), afsl: '', teg: it.teg || 'vara', sjalfNytt: it.link }); breytt = true; }
        else {
          const l = linur[ix];
          if ((num(l.qty) || 0) !== n || l.sjalfNytt !== it.link) { l.qty = String(n); l.sjalfNytt = it.link; if (!l.teg) l.teg = it.teg || 'vara'; breytt = true; }
        }
      } else if (ix >= 0) { linur.splice(ix, 1); breytt = true; }
    });
    if (radaLinum(linur)) breytt = true;
    return breytt;
  }
  // Röð reikningslína (Agnar 01.10: „láta skoðunaratriðin koma saman, nýtt skoðunaratriði kemur neðst í
  // skoðunarröðinni, síðan allar vörur, síðan öll vinna og akstur í lokin"): Skýrsla → skoðun/þjónusta → vörur →
  // vinna → akstur. STÖÐUG röðun: innan hóps heldur hver lína sínu sæti, svo ný lína lendir neðst í sínum hópi.
  // Raðað í geymdu línunum sjálfum — reikningsdrögin (291) og PDF fylgja sömu röð. Skilar true ef röðin breyttist.
  // Nafnlaus lína („＋ Auð lína") bíður neðst þar sem hún var búin til; hún fær sinn hóp þegar hún hefur nafn.
  function linuHopur(l) {
    const n = String((l && l.name) || '');
    if (!n.trim()) return 5;
    // sama flokkun og merkið á línunni í 274 (tegMerki): Akstur · Skýrsla · Vara · Vinna · Skoðun
    if (/akstur/i.test(n)) return 4;
    if (/sk[ýy]rslu|samantekt/i.test(n)) return 0;
    if (l.teg === 'vinna') return 3;   // 01.10.2026: „＋ Vinna" í 274 — frjáls lýsing, tegundin ræður en ekki heitið
    const t = (l.teg === 'vara' || l.teg === 'thjonusta') ? l.teg : tegAgiskun(n);
    if (t === 'vara') return 2;
    return /^\s*vinna/i.test(n) ? 3 : 1;
  }
  function radaLinum(linur) {
    if (!Array.isArray(linur) || linur.length < 2) return false;
    const rodud = linur.map((l, i) => ({ l, i, h: linuHopur(l) })).sort((a, b) => a.h - b.h || a.i - b.i);
    if (rodud.every((x, i) => x.i === i)) return false;
    rodud.forEach((x, i) => { linur[i] = x.l; });
    return true;
  }


  // 🧾 reikningur úr verðlínunum → solur (greitt_med=reikningur) → Kröfu yfirlit;
  // PDF-ið fer sjálfkrafa í reikningsdálk ársins gegnum patch 233. Sama talna-
  // regla og annars staðar: samtals = án-vsk + vsk, vsk tekur afrúnun.
  // 16.12.2026 (Agnar: „Binni lendir alltaf í vesen … festist í drögum, koma 2 reikningar"): aðstoð og viðvaranir.
  // Hreinar aðgerðir (taka gögnin sem breytu) svo hægt sé að prófa þær án viðmóts — sjá window.BrunakerfiSkyrsla.adstod / .linuMunur.
  function linuStada(linur) {
    return (linur || []).map(l => ({ name: String((l && l.name) || ''), qty: String((l && l.qty) == null ? '' : l.qty), price: String((l && l.price) == null ? '' : l.price), afsl: String((l && l.afsl) || '') }));
  }
  function linuMunur(fyrir, eftir) {
    const ut = [], kort = t => (t.length > 30 ? t.slice(0, 29) + '…' : t);
    (eftir || []).forEach(e => {
      const f = (fyrir || []).find(x => x.name === e.name);
      if (!f) { ut.push('+ ' + kort(e.name) + ' (' + e.qty + ' stk)'); return; }
      if (f.qty !== e.qty) ut.push(kort(e.name) + ': ' + f.qty + ' → ' + e.qty + ' stk');
      if (f.price !== e.price) ut.push(kort(e.name) + ': verð ' + f.price + ' → ' + e.price);
    });
    (fyrir || []).forEach(f => { if (!(eftir || []).find(x => x.name === f.name)) ut.push('− ' + kort(f.name)); });
    return ut;
  }
  function adstodVidvaranir(d, tilReikn, nu) {
    const v = [];
    d = d || {};
    const checks = (d.stod && d.stod.checks) || [];
    const otut = checks.filter(c => !c || !c.st).length;
    if (checks.length && otut === checks.length) v.push({ t: 'Skoðunarlistinn er óútfylltur (0 af ' + checks.length + ')', nanar: 'Enginn liður á stöðvarlistanum er merktur svo skýrslan yrði tóm. Farðu yfir listann í vinnusvæðinu.' });
    else if (otut) v.push({ t: otut + ' af ' + checks.length + ' liðum stöðvarlistans ekki útfylltir', nanar: 'Merktu hvern lið (í lagi eða frávik) áður en skýrslunni er lokið.' });
    const linur = (d.verd && d.verd.linur) || [];
    if (!tilReikn) {
      if (!linur.length) v.push({ t: 'Engar verðlínur', nanar: 'Reikningsdrögin yrðu með einni 0 kr línu. Ýttu á ⚡ (reikna úr búnaði) eða bættu við línum.' });
      else {
        const an = linur.filter(l => !(num(l && l.price) > 0)).length;
        if (an) v.push({ t: an + (an === 1 ? ' verðlína er' : ' verðlínur eru') + ' án verðs', nanar: 'Lína með 0 kr er óverðlögð, ekki ókeypis. Settu verð eða fjarlægðu hana.' });
      }
    }
    const dags = String((d.meta && d.meta.dags) || '');
    const dd = /^\d{4}-\d{2}-\d{2}/.test(dags) ? Date.parse(dags.slice(0, 10)) : NaN;
    if (isNaN(dd)) v.push({ t: 'Dagsetning skoðunar vantar', nanar: 'Skýrslan og reikningurinn bera dagsetningu skoðunarinnar.' });
    else {
      const dagar = Math.round(((nu || Date.now()) - dd) / 86400000);
      if (dagar > 45) v.push({ t: 'Skoðunin er dagsett ' + dags.slice(8, 10) + '.' + dags.slice(5, 7) + '.' + dags.slice(0, 4) + ' (' + dagar + ' dögum síðan)', nanar: 'Er dagsetningin rétt, eða er þetta gömul skýrsla sem festist í drögum?' });
      else if (dagar < -1) v.push({ t: 'Dagsetning skoðunar er í framtíðinni', nanar: 'Athugaðu dagsetninguna.' });
    }
    if (String((d.customer && d.customer.kt) || '').replace(/\D/g, '').length !== 10) v.push({ t: 'Kennitala greiðanda vantar eða er ekki 10 tölustafir', nanar: 'Reikningurinn fer á þessa kennitölu.' });
    return v;
  }
  function breyttBordi(munur) {
    try {
      const ov = document.getElementById('_bks-overlay'); if (!ov || !munur.length) return;
      let b = document.getElementById('_bks-breytt'); if (b) b.remove();
      b = document.createElement('div'); b.id = '_bks-breytt';
      b.style.cssText = 'margin:10px 16px 0;padding:10px 14px;border-radius:10px;background:#fffbeb;border:1px solid #fde68a;color:#78350f;font:13px/1.45 system-ui,sans-serif;display:flex;gap:10px;align-items:flex-start';
      b.innerHTML = '<div style="flex:1"><b>Verðlínur voru uppfærðar sjálfkrafa þegar drögin voru opnuð</b> (samræmt við talinn búnað og verðlista): ' +
        munur.slice(0, 6).map(esc).join(' · ') + (munur.length > 6 ? ' · +' + (munur.length - 6) + ' í viðbót' : '') +
        '. Skoðaðu línurnar áður en reikningur er búinn til.</div><button type="button" style="border:0;background:none;color:#78350f;font-size:18px;cursor:pointer" aria-label="Loka">✕</button>';
      b.querySelector('button').addEventListener('click', () => b.remove());
      const top = ov.querySelector('._bks-top'); if (top && top.parentNode) top.parentNode.insertBefore(b, top.nextSibling); else ov.insertBefore(b, ov.firstChild);
    } catch (_) {}
  }
  async function createInvoice(rerender) {
    const sb = SB(); if (!sb) return toast('Engin gagnabankatenging', true);
    const m = model();
    if (!m.linur.length) { toast('Engar verðlínur — reiknaðu (⚡) eða bættu við línum fyrst.', true); return; }
    const prev = S.data.verd.sale_num;
    // 16.12.2026 (Agnar: „koma 2 reikningar", R-001590/R-001591 sömu skýrslu með 24 sek. millibili): TVÍTAKAVÖRN í gagnagrunninum, ekki
    // aðeins í drögunum — reikningur sem er þegar til (sama félag, brunakerfi, sama upphæð, síðustu 36 klst., ekki niðurfelldur) er TENGDUR
    // við skýrsluna í stað þess að búa til annan. Dugar þótt vistun draganna eftir fyrri reikninginn hafi brugðist eða hinn fyrsti hafi verið gerður á annarri vél.
    let leitBrast = '';   // 24.12.2026: brostin leit er sögð í staðfestingunni, ekki lesin sem „enginn til" (vistun er samt leyfð)
    try {
      const toG = Math.round(m.verdTotal);
      const dyr = await sb.from('solur').select('id,num,samtals,status,created_at').eq('customer_id', S.co.id).eq('source', 'brunakerfi').neq('status', 'void')
        .gte('created_at', new Date(Date.now() - 36 * 3600 * 1000).toISOString());
      if (dyr && dyr.error) throw dyr.error;
      const eins = ((dyr && dyr.data) || []).filter(x => Math.abs(Number(x.samtals) - toG) <= 1);
      if (eins.length) {
        const x = eins[0];
        if (!S.data.verd.sale_id) { S.data.verd.sale_num = x.num; S.data.verd.sale_id = x.id; markDirty(); try { await saveDraft(); } catch (_) {} rerender(); }
        toast('Reikningur ' + x.num + ' upp á ' + fmtKr(toG) + ' er þegar til fyrir þetta félag — ekki búinn til annar. Hann er tengdur við skýrsluna.', true);
        alert('Reikningur ' + x.num + ' upp á ' + fmtKr(toG) + ' m. vsk var búinn til fyrir þetta félag síðustu 36 klst. Annar eins var EKKI búinn til.\n\nHann er í Kröfu yfirliti og tengdur við þessa skýrslu. Þurfi annan reikning, breyttu þá línum eða upphæð.');
        return;
      }
    } catch (e) { console.warn('[bks] tvítakavörn', e); leitBrast = '⚠ Gat ekki athugað hvort eins reikningur er þegar til fyrir þetta félag.\n\n'; }
    // 09.12.2026 (554): afsláttarhópur félagsins er sannreyndur ÁÐUR en reikningurinn verður til — ábending, aldrei læsing
    if (window.Vidvaranir && Vidvaranir.spyrja) {
      let vv;
      try {
        vv = window.AfslattarVordur
          ? await AfslattarVordur.vidvorun(S.co.id, 'brunakerfi', S.data.verd.linur, { teg: l => l.teg || tegAgiskun(l.name), el: (nr) => Array.from(document.querySelectorAll('#_bks-verd [data-vk="afsl"]')).filter(e => !nr || nr.indexOf(+e.dataset.vi) >= 0) })
          : [{ t: 'Afsláttarhópur félagsins var ekki sannreyndur', nanar: 'Afsláttarvörðurinn er ekki hlaðinn — athugaðu afsláttinn á línunum.' }];
      } catch (_) { vv = [{ t: 'Afsláttarhópur félagsins var ekki sannreyndur', nanar: 'Athugaðu afsláttinn á línunum.' }]; }
      if (vv.length && !(await Vidvaranir.spyrja('bks-afsl:' + S.co.id, vv, { titill: 'Áður en reikningur er búinn til', afram: 'Búa til reikning samt' }))) return;
    }
    if (!confirm(leitBrast + (prev ? 'Reikningur ' + prev + ' er þegar til fyrir þessa skýrslu.\nBúa til ANNAN reikning?\n\n' : '') +
      'Búa til reikning upp á ' + fmtKr(m.verdTotal) + ' m. vsk fyrir ' + (S.co.nafn || '') + ' og setja í Kröfu yfirlit?')) return;
    // Línu-afslátturinn er BAKAÐUR inn í einingaverðið og merktur í lýsingunni
    // (165-venjan). Patch 10 les merkið aftur og sýnir Afsl.%-dálkinn á PDF-inu
    // án þess að draga afsláttinn frá tvisvar.
    const linur = m.linur.map(l => ({ type: 'service', desc: linuHeiti(l), qty: num(l.qty) || 0, unit_price_ex_vat: linuNettoVerd(l), vsk_pct: VAT_PCT, ref: '' }));
    // POS-venjan: línur bera FULLT verð, afslattur = kr m.vsk af heild, samtals er
    // nettó m.vsk og án-vsk/vsk skalast (VSK tekur afrúnun) — svo PDF (233) og
    // Kröfu yfirlit reikna rétt.
    const to = Math.round(m.verdTotal), se = Math.round(to / (1 + VAT_PCT / 100)), vs = to - se;
    const afsl = Math.max(0, Math.round(m.verdGross) - to);
    const ktd = String(S.co.kennitala || '').replace(/\D/g, '');
    const ins = await sb.from('solur').insert({
      customer_nafn: S.co.nafn || '', customer_id: S.co.id, customer_kt: ktd || null,
      starfsmadur: S.data.meta.madur || 'Kassi', linur,
      upphaed_an_vsk: se, vsk_upphaed: vs, samtals: to, afslattur: afsl,
      greitt_med: 'reikningur', status: 'final', source: 'brunakerfi',
      // 05.10.2026 (Agnar: „hætta að setja texta á reikninga sem ég veit ekki að"): athugasemdir prentast sem „vegna …"
      // á reikninginn — enginn sjálfvirkur texti hér lengur.
      athugasemdir: ''
    }).select('num,id').single();
    if (ins.error) { toast('Reikningur vistaðist ekki: ' + ins.error.message, true); return; }
    S.data.verd.sale_num = ins.data.num; S.data.verd.sale_id = ins.data.id;
    markDirty(); try { await saveDraft(); } catch (_) {}
    try {
      const r = await sb.from('solur').select('*').eq('id', ins.data.id).single();
      if (r.data && window.UttektInvoicePdf && UttektInvoicePdf.saveForSale) await UttektInvoicePdf.saveForSale(S.co.id, r.data);
    } catch (e) { console.warn('[bks] invoice pdf', e); }
    toast('🧾 Reikningur ' + ins.data.num + ' stofnaður — kominn í Kröfu yfirlit ✓');
    rerender();
  }

  function wireVerd(w) {
    const box = w.querySelector('#_bks-verd'); if (!box) return;
    const rerender = () => { box.innerHTML = verdBodyHtml(); wireVerd(w); };
    // 09.12.2026 (554): afsláttarhópur félagsins sést í spjaldinu; takkinn fyllir AÐEINS auða afsláttarreiti á skoðunarlínum
    const vordurEl = box.querySelector('#_bks-v-vordur');
    const vordurTeikna = () => {
      if (!vordurEl || !S.co || S.co.id == null) return;
      if (!window.AfslattarVordur) { vordurEl.textContent = 'Afsláttarvörðurinn er ekki hlaðinn — sannreyndu afsláttinn á línunum.'; return; }
      AfslattarVordur.festa(vordurEl, { fid: S.co.id, kerfi: 'brunakerfi', linur: () => S.data.verd.linur, teg: l => l.teg || tegAgiskun(l.name),
        eftirFyllingu: (n, vm) => { markDirty(); rerender(); toast('Afsláttur ' + String(vm.pct).replace('.', ',') + ' % settur á ' + n + (n === 1 ? ' línu' : ' línur')); } });
    };
    vordurTeikna();
    const inv = box.querySelector('#_bks-v-invoice');
    if (inv) inv.addEventListener('click', () => { inv.disabled = true; createInvoice(rerender).finally(() => { inv.disabled = false; }); });
    const auto = box.querySelector('#_bks-v-auto');
    if (auto) auto.addEventListener('click', () => {
      const lines = autoVerdLines();
      if (!lines.length) { toast('Enginn búnaður talinn enn — eða engir liðir tengdir í verðlistanum (🏷).', true); return; }
      if (S.data.verd.linur.length && !confirm('Skipta út núverandi verðlínum fyrir reiknaðar línur úr skýrslunni?')) return;
      S.data.verd.linur = lines; S.data.verd.sleppt = []; markDirty(); rerender();
      toast('⚡ ' + lines.length + ' línur reiknaðar úr búnaðaryfirlitinu');
    });
    const pick = box.querySelector('#_bks-v-pick');
    if (pick) pick.addEventListener('change', () => {
      const it = priceItems()[+pick.value];
      if (it) { S.data.verd.linur.push({ name: it.name, qty: '1', price: String(it.price), afsl: '', teg: it.teg || tegAgiskun(it.name) }); markDirty(); rerender(); }
    });
    const blankB = box.querySelector('#_bks-v-blank');
    if (blankB) blankB.addEventListener('click', () => { S.data.verd.linur.push({ name: '', qty: '1', price: '', afsl: '' }); markDirty(); rerender(); });
    const afsl = box.querySelector('#_bks-v-afsl');
    if (afsl) afsl.addEventListener('input', () => {
      S.data.verd.afslattur = afsl.value; markDirty();
      const m = model();
      const tot = box.querySelector('._bks-vtot ._big span:last-child');
      if (tot) tot.textContent = fmtKr(m.verdTotal);
    });
    const efniOpna = box.querySelector('#_bks-efni-opna');
    if (efniOpna) efniOpna.addEventListener('click', async () => {
      _efniOpid = true;
      if (!_efniSaekt) { rerender(); await saekjaEfni(); }
      rerender();
    });
    const efniOt = box.querySelector('#_bks-efni-otengd');
    if (efniOt) efniOt.addEventListener('click', () => { _efniOtengd = !_efniOtengd; rerender(); });
    const efniLoka = box.querySelector('#_bks-efni-loka');
    if (efniLoka) efniLoka.addEventListener('click', () => { _efniOpid = false; rerender(); });
    box.querySelectorAll('[data-ef-add]').forEach(b => b.addEventListener('click', () => {
      const parts = String(b.dataset.efAdd).split('_');
      const _t = (_efni || []).filter(x => x.fyrirtaeki_id != null);
      const _o = (_efni || []).filter(x => x.fyrirtaeki_id == null);
      const k = (_efniOtengd ? _t.concat(_o) : _t)[+parts[0]]; if (!k) return;
      const l = efniLinur(k).filter(x => !/færslugjald/i.test(String(x.lysing || '')))[+parts[1]]; if (!l) return;
      const mInp = box.querySelector('[data-ef-magn="' + b.dataset.efAdd + '"]');
      const magn = (mInp && num(mInp.value)) || num(l.magn) || 1;
      if (magn <= 0) { toast('Settu magn hærra en 0', true); return; }
      // FULLT verð birgjans — afsláttur okkar fylgir ekki með til viðskiptavinarins.
      S.data.verd.linur.push({ name: String(l.lysing || ''), qty: String(magn), price: String(Math.round(num(l.einingarverd) || 0)) });
      markDirty(); rerender();
      toast('＋ ' + magn + ' × ' + (l.lysing || '') + ' á fullu verði');
    }));
    const edit = box.querySelector('#_bks-v-edit');
    if (edit) edit.addEventListener('click', () => openPriceEditor(rerender));
    box.querySelectorAll('[data-vdel]').forEach(b => b.addEventListener('click', () => {
      merkjaSleppt(S.data.verd, S.data.verd.linur[+b.dataset.vdel]);
      S.data.verd.linur.splice(+b.dataset.vdel, 1); markDirty(); rerender();
    }));
    box.querySelectorAll('[data-vk]').forEach(inp => inp.addEventListener('input', () => {
      const l = S.data.verd.linur[+inp.dataset.vi]; if (!l) return;
      l[inp.dataset.vk] = (inp.dataset.vk === 'name' || num(inp.value) == null) ? inp.value : String(num(inp.value)); markDirty();
      if (inp.dataset.vk === 'price' && !inp.__fmtWired) { inp.__fmtWired = true; inp.addEventListener('change', () => { if (num(inp.value) != null) inp.value = fmtInn(inp.value); }); }
      // uppfæra línusamtölu + heildartölur án þess að endurteikna (halda fókus)
      const m = model();
      const row = inp.closest('._bks-vrow');
      if (row) { const sp = row.querySelector('span'); if (sp) sp.textContent = fmtKr(m.linur[+inp.dataset.vi].samtals); }
      // uppfæra tölugildin á staðnum (ekki innerHTML) svo Afsláttur-reiturinn +
      // hlustari hans haldist óbreytt meðan verið er að slá inn línu
      const tot = box.querySelector('._bks-vtot');
      if (tot) {
        const kids = tot.children;
        if (kids[0]) { const b = kids[0].querySelector('b'); if (b) b.textContent = fmtKr(m.verdSum); }
        if (kids[1]) { const b = kids[1].querySelector('b'); if (b) b.textContent = fmtKr(m.verdVsk); }
        const big = tot.querySelector('._big span:last-child'); if (big) big.textContent = fmtKr(m.verdTotal);
      }
      vordurTeikna();   // línan um afsláttarhópinn fylgir innslættinum (annar hnútur — fókusinn í reitnum stendur)
    }));
  }

  // Bætir verðlista-lið í ÞESSA skýrslu: búnaðarröð í yfirlitið (ef ekki fastur/
  // innbyggður liður) + verðlína í reikningsboxið. Verðlista-liðurinn er tengdur
  // sínum búnaðarlykli svo ⚡ útreikningur virki líka.
  async function addBunadurFromItem(idx) {
    const items = priceItems();
    const it = items[idx]; if (!it) return;
    const label = (it.name || '').trim(); if (!label) return;
    // „Nýtt: …"-tenging telst innbyggð — annars yrði varan endurtengd á eigin búnaðarröð og tengingin týndist.
    const builtinLink = it.link === 'fast' || it.link === 'reykhita' || LINK_IX[it.link] != null || erNytt(it.link);
    if (!builtinLink) {
      const key = await addCustomBunadur(label, false);
      if (it.link !== key) { it.link = key; await savePriceItems(items); }
      const ex = S.data.bunadur.find(r => r.key === key);
      if (ex) ex.hidden = false;
      else S.data.bunadur.push({ label, iLagi: 0, ekki: 0, vantar: 0, nytt: 0, custom: true, key });
    }
    if (!(S.data.verd.linur || []).some(l => (l.name || '') === it.name)) {
      (S.data.verd.linur = S.data.verd.linur || []).push({ name: it.name, qty: '1', price: String(it.price), teg: it.teg || tegAgiskun(it.name) });
    }
    markDirty(); renderWork(); updStats();
  }

  // Veljari sem opnast af „＋ Bæta við búnaði" — allur verðlistinn með leit; velja
  // lið → í búnaðaryfirlit + reikningsbox. ★ merkir lið sem sjálfgefinn í nýjum
  // skýrslum. „＋ Nýr liður" býr til nýja verðlínu (t.d. +6m hæð · 800 kr).
  function openBunadurPicker() {
    let p = document.getElementById('_bks-bpick'); if (p) p.remove();
    p = document.createElement('div'); p.id = '_bks-bpick';
    p.style.cssText = 'position:fixed;inset:0;z-index:9800;background:rgba(8,12,20,.55);display:flex;align-items:center;justify-content:center;padding:16px';
    let q = '';
    const render = () => {
      const items = priceItems();
      const inReport = new Set(S.data.bunadur.map(r => r.key).filter(Boolean));
      const inLinur = new Set((S.data.verd.linur || []).map(l => (l.name || '')));
      const dfltKeys = new Set(customBunadurList().filter(c => c.dflt).map(c => c.key));
      const ql = q.trim().toLowerCase();
      const rows = items.map((it, i) => ({ it, i })).filter(x => !ql || (x.it.name || '').toLowerCase().includes(ql));
      p.innerHTML =
        '<div style="background:#fff;border-radius:14px;max-width:560px;width:100%;max-height:86vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.4);font-family:-apple-system,\'Segoe UI\',Helvetica,Arial,sans-serif">' +
          '<div style="background:#141619;color:#fff;padding:13px 16px;border-radius:14px 14px 0 0;display:flex;justify-content:space-between;align-items:center">' +
            '<div><div style="font-weight:800;font-size:14.5px">＋ Bæta við búnaði úr verðlista</div>' +
            '<div style="font-size:11px;color:#8b93a1">Veldu lið → bætist í búnaðaryfirlitið og verðið fer í reikningsboxið. ★ = birtist sjálfgefið í nýjum skýrslum.</div></div>' +
            '<button type="button" id="_bks-bp-x" style="background:none;border:0;color:#8b93a1;font-size:20px;cursor:pointer;padding:4px 8px">✕</button></div>' +
          '<div style="padding:10px 16px 4px"><input id="_bks-bp-q" placeholder="🔍 Leita í verðlista…" value="' + esc(q) + '" style="width:100%;border:1px solid #d0d4da;border-radius:8px;padding:8px 11px;font-size:13.5px"></div>' +
          '<div style="padding:4px 16px 8px;overflow-y:auto;flex:1">' +
            (rows.length ? rows.map(({ it, i }) => {
              const key = slugKey(it.name);
              const has = inReport.has(key) || (it.link && inReport.has(it.link)) || inLinur.has(it.name);
              const isDflt = dfltKeys.has(key);
              return '<div style="display:flex;align-items:center;gap:8px;padding:7px 2px;border-bottom:1px solid #eef0f3">' +
                '<button type="button" data-star="' + i + '" title="Sýna sjálfgefið í nýjum skýrslum" style="border:0;background:none;cursor:pointer;font-size:16px;line-height:1;color:' + (isDflt ? '#e0a400' : '#c9ced6') + '">' + (isDflt ? '★' : '☆') + '</button>' +
                '<div style="flex:1;min-width:0"><div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(it.name) + '</div>' +
                '<div style="font-size:11px;color:#8b93a1">' + fmtKr(it.price) + ' án vsk</div></div>' +
                (has ? '<span style="font-size:11px;font-weight:800;color:#166b3a;background:#dcf1e4;border:1px solid #a9dcbd;border-radius:99px;padding:3px 9px">í skýrslu ✓</span>'
                     : '<button type="button" data-add="' + i + '" style="padding:6px 13px;border-radius:8px;border:0;background:#1f8a4c;color:#fff;font-size:12.5px;font-weight:800;cursor:pointer">Bæta við</button>') +
              '</div>';
            }).join('') : '<div style="font-size:12.5px;color:#8b93a1;font-style:italic;padding:12px 2px">Ekkert fannst — prófaðu „＋ Nýr liður".</div>') +
          '</div>' +
          '<div style="padding:11px 16px;border-top:1px solid #eef0f3;display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
            '<button type="button" id="_bks-bp-new" style="padding:8px 13px;border-radius:8px;border:1px dashed #a8b0bb;background:#f8f9fb;color:#334155;font-size:12.5px;font-weight:700;cursor:pointer">＋ Nýr liður í verðlista</button>' +
            '<button type="button" id="_bks-bp-edit" style="padding:8px 13px;border-radius:8px;border:1px solid #d0d4da;background:#fff;color:#334155;font-size:12.5px;font-weight:700;cursor:pointer">🏷 Breyta verðlista</button>' +
            '<button type="button" id="_bks-bp-done" style="margin-left:auto;padding:8px 16px;border-radius:8px;border:0;background:#141619;color:#fff;font-size:13px;font-weight:800;cursor:pointer">Loka</button>' +
          '</div>' +
        '</div>';
      const qi = p.querySelector('#_bks-bp-q');
      qi.addEventListener('input', () => { q = qi.value; const pos = qi.selectionStart; render(); const nq = p.querySelector('#_bks-bp-q'); if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (_) {} } });
      p.querySelector('#_bks-bp-x').addEventListener('click', () => p.remove());
      p.querySelector('#_bks-bp-done').addEventListener('click', () => p.remove());
      p.querySelector('#_bks-bp-edit').addEventListener('click', () => { p.remove(); openPriceEditor(() => renderWork()); });
      p.querySelector('#_bks-bp-new').addEventListener('click', async () => {
        const name = (prompt('Heiti nýs liðar (t.d. „Skoðun á reyk- hitaskynjurum +6m hæð"):') || '').trim();
        if (!name) return;
        const price = num(prompt('Verð án VSK (kr), t.d. 800:', '')) || 0;
        const items2 = priceItems();
        if (!items2.some(x => (x.name || '').toLowerCase() === name.toLowerCase())) {
          items2.push({ name, price, link: slugKey(name) });
          await addCustomBunadur(name, true); // nýr liður úr þessum glugga = sjálfgefinn
          await savePriceItems(items2);
        }
        render();
      });
      p.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', async () => { await addBunadurFromItem(+b.dataset.add); render(); }));
      p.querySelectorAll('[data-star]').forEach(b => b.addEventListener('click', async () => {
        const it = priceItems()[+b.dataset.star]; if (!it) return;
        const key = slugKey(it.name); const list = customBunadurList(); const ex = list.find(c => c.key === key);
        if (ex) { ex.dflt = !ex.dflt; await saveCustomBunadur(list); } else { await addCustomBunadur(it.name, true); }
        render();
      }));
    };
    render();
    p.addEventListener('click', e => { if (e.target === p) p.remove(); });
    document.body.appendChild(p);
  }

  function openPriceEditor(onDone) {
    let p = document.getElementById('_bks-pedit'); if (p) p.remove();
    p = document.createElement('div'); p.id = '_bks-pedit';
    p.style.cssText = 'position:fixed;inset:0;z-index:9700;background:rgba(8,12,20,.55);display:flex;align-items:center;justify-content:center;padding:16px';
    const items = priceItems().map(x => ({ ...x }));
    // 2026-09-09 (Agnar: „enginn texti má nokkurntíma tínast"): ✕ / „Hætta við"
    // / smellur á bakgrunninn hentu áður öllum innslegnum liðaheitum án
    // aðvörunar. Berum saman við upphaflega listann og spyrjum fyrst.
    const upphaf = JSON.stringify(items);
    const obreytt = () => JSON.stringify(items.filter(x => (x.name || '').trim() || +x.price)) === JSON.stringify(JSON.parse(upphaf).filter(x => (x.name || '').trim() || +x.price));
    const lokaOruggt = () => {
      if (!obreytt() && !confirm('Loka verðlistanum án þess að vista? Breytingarnar glatast.')) return;
      p.remove();
    };
    const row = (it, i) =>
      '<div style="display:flex;gap:8px;padding:4px 0;align-items:center;flex-wrap:wrap">' +
        '<input class="_bks-in" data-pk="name" data-pi="' + i + '" value="' + esc(it.name) + '" style="flex:1;min-width:170px;border:1px solid #d0d4da;border-radius:8px;padding:7px 10px;font-size:13px">' +
        '<input class="_bks-in" data-pk="price" data-pi="' + i + '" inputmode="numeric" value="' + esc(fmtInn(it.price)) + '" style="width:104px;text-align:right;border:1px solid rgba(20,24,34,.14);border-radius:6px;padding:7px 10px;font-size:13px;font-family:\'JetBrains Mono\',ui-monospace,monospace;font-weight:700;background:#eef1f6;box-shadow:inset 0 2px 5px rgba(0,0,0,.18)">' +
        '<span style="font-size:11px;color:#8a93a3;margin-left:-4px;width:18px">kr</span>' +
        '<select class="_bks-in" data-pk="teg" data-pi="' + i + '" title="Tegund liðar — vara eða þjónusta" style="width:96px;border:1px solid #d0d4da;border-radius:8px;padding:7px 8px;font-size:12px;font-weight:700;background:#fff;color:' + ((it.teg || tegAgiskun(it.name)) === 'vara' ? '#845400' : '#3a4250') + '">' +
          TEG_OPTS.map(o => '<option value="' + o[0] + '"' + (o[0] === (it.teg || tegAgiskun(it.name)) ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
        '</select>' +
        '<select class="_bks-in" data-pk="link" data-pi="' + i + '" title="Tengist skýrslu — magnið kemur sjálfkrafa úr búnaðaryfirlitinu (Nýtt: … = úr Þar af nýtt)" style="width:168px;border:1px solid ' + (it.link ? '#1f8a4c' : '#d0d4da') + ';border-radius:8px;padding:7px 8px;font-size:12px;background:' + (it.link ? '#f2faf5' : '#fff') + '">' +
          (function () {
            const opt = o => '<option value="' + o[0] + '"' + (o[0] === (it.link || '') ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
            const allir = linkOpts();
            return allir.filter(o => !erNytt(o[0])).map(opt).join('') +
              '<optgroup label="Þar af nýtt — magn úr Þar af nýtt">' + allir.filter(o => erNytt(o[0])).map(opt).join('') + '</optgroup>';
          })() +
        '</select>' +
        '<button type="button" data-pdel="' + i + '" style="width:28px;height:28px;border-radius:7px;border:1px solid #efb9ab;background:#fff;color:#c93c1d;font-weight:800;cursor:pointer;flex:none">✕</button>' +
      '</div>';
    const render = () => {
      p.innerHTML =
        '<div style="background:#fff;border-radius:14px;max-width:760px;width:100%;max-height:84vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.4);font-family:-apple-system,\'Segoe UI\',Helvetica,Arial,sans-serif">' +
          '<div style="background:#141619;color:#fff;padding:13px 16px;border-radius:14px 14px 0 0;display:flex;justify-content:space-between;align-items:center">' +
            '<div><div style="font-weight:800;font-size:14.5px">🏷 Verðlisti — brunakerfis-skoðun</div>' +
            '<div style="font-size:11px;color:#8b93a1">Verð án VSK. Breytingar gilda alls staðar í appinu.</div></div>' +
            '<button type="button" id="_bks-p-x" style="background:none;border:0;color:#8b93a1;font-size:20px;cursor:pointer;padding:4px 8px">✕</button></div>' +
          '<div style="padding:12px 16px;overflow-y:auto;flex:1" id="_bks-p-rows">' +
            '<div style="display:flex;gap:8px;font-size:10px;font-weight:800;color:#7a8290;text-transform:uppercase;letter-spacing:.04em;padding-bottom:4px"><span style="flex:1;min-width:170px">Liður</span><span style="width:88px;text-align:right">Verð án vsk</span><span style="width:96px">Tegund</span><span style="width:168px">Tengist skýrslu</span><span style="width:28px"></span></div>' +
            items.map(row).join('') +
            '<button type="button" id="_bks-p-add" style="margin-top:10px;padding:8px 14px;border-radius:8px;border:1px dashed #a8b0bb;background:#f8f9fb;color:#334155;font-size:12.5px;font-weight:700;cursor:pointer">＋ Ný lína</button>' +
          '</div>' +
          '<div style="padding:12px 16px;border-top:1px solid #eef0f3;display:flex;justify-content:flex-end;gap:8px">' +
            '<button type="button" id="_bks-p-cancel" style="padding:9px 16px;border-radius:8px;border:1px solid #d0d4da;background:#fff;color:#334155;font-size:13px;font-weight:700;cursor:pointer">Hætta við</button>' +
            '<button type="button" id="_bks-p-save" style="padding:9px 18px;border-radius:8px;border:0;background:#1f8a4c;color:#fff;font-size:13px;font-weight:800;cursor:pointer">💾 Vista verðlista</button>' +
          '</div></div>';
      p.querySelector('#_bks-p-x').addEventListener('click', lokaOruggt);
      p.querySelector('#_bks-p-cancel').addEventListener('click', lokaOruggt);
      p.querySelector('#_bks-p-add').addEventListener('click', () => { items.push({ name: '', price: 0, link: '', teg: 'vara' }); render(); });
      p.querySelectorAll('[data-pdel]').forEach(b => b.addEventListener('click', () => { items.splice(+b.dataset.pdel, 1); render(); }));
      p.querySelectorAll('[data-pk]').forEach(inp => {
        const apply = () => {
          const it = items[+inp.dataset.pi]; if (!it) return;
          if (inp.dataset.pk === 'name') it.name = inp.value;
          else if (inp.dataset.pk === 'link') it.link = inp.value;
          else if (inp.dataset.pk === 'teg') { it.teg = inp.value; inp.style.color = it.teg === 'vara' ? '#845400' : '#3a4250'; }
          else it.price = num(inp.value) || 0;
        };
        inp.addEventListener('input', apply);
        inp.addEventListener('change', () => { apply(); if (inp.dataset.pk === 'price' && num(inp.value) != null) inp.value = fmtInn(inp.value); });
      });
      p.querySelector('#_bks-p-save').addEventListener('click', async () => {
        // 2026-09-09: loka ALDREI glugganum þegar vistun mistókst — annars
        // hverfa innslegnu liðaheitin af skjánum og eru hvergi á þjóninum.
        const ok = await savePriceItems(items.filter(x => x.name.trim()));
        // 21.09.2026 (úttekt): úreldingarvörðurinn birtir sín eigin skilaboð — ekki yfirskrifa
        // þau með „athugaðu nettengingu". Glugginn helst opinn svo ekkert innslegið glatist.
        if (!ok && _verdlistiUreltur) return;
        if (!ok) { toast('Verðlisti vistaðist EKKI — athugaðu nettengingu og reyndu aftur', true); return; }
        toast('Verðlisti vistaður ✓'); p.remove();
        if (onDone) onDone();
      });
    };
    render();
    // Bakgrunnurinn er varinn af patch 177 → p.remove() hér svo ekki sé spurt tvisvar.
    p.addEventListener('click', e => { if (e.target === p) p.remove(); });
    document.body.appendChild(p);
  }

  function wireWork(w) {
    // textareitir (delegated — heldur fókus; AÐEINS einu sinni á wrap-ið,
    // annars safnast listeners upp við endur-opnun)
    if (!w.__bksInputWired) {
      w.__bksInputWired = true;
      w.addEventListener('input', e => {
        const k = e.target.dataset && e.target.dataset.k; if (!k || !S) return;
        setPath(k, e.target.value); markDirty();
        if (k.indexOf('raf.') === 0) updRafStrip();
        updStats();
      });
    }
    // teljarar
    w.querySelectorAll('[data-si]').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.si, k = b.dataset.sk, d = +b.dataset.sd;
      const r = S.data.bunadur[i]; r[k] = Math.max(0, (+r[k] || 0) + d); markDirty();
      const v = w.querySelector('[data-sv="' + i + ':' + k + '"]'); if (v) v.textContent = r[k];
      const sam = w.querySelector('[data-sam="' + i + '"]'); if (sam) sam.textContent = (+r.iLagi || 0) + (+r.ekki || 0);
      if (samraemaNyttS(true)) { const vb = w.querySelector('#_bks-verd'); if (vb) { vb.innerHTML = verdBodyHtml(); wireVerd(w); } }
      const eq = document.getElementById('_bks-eqsum'); if (eq) eq.textContent = model().taeki + ' tæki samtals';
      updStats();
    }));
    // 3-stöðu togglar (aðalstöð + hljóð)
    w.querySelectorAll('[data-tgp]').forEach(b => b.addEventListener('click', () => {
      const list = b.dataset.tgp === 'hljod' ? S.data.hljod : S.data.stod.checks;
      const i = +b.dataset.tgi, v = b.dataset.tgv;
      list[i].st = list[i].st === v ? '' : v; markDirty();
      const row = b.closest('._bks-chk');
      row.querySelector('._bks-okbtn').classList.toggle('_on', list[i].st === 'ok');
      row.querySelector('._bks-badbtn').classList.toggle('_on', list[i].st === 'fail');
    }));
    // reyklúgur / reyklosun — smellur á valið aftur afvelur
    w.querySelectorAll('[data-reyk]').forEach(b => b.addEventListener('click', () => {
      S.data.reyklosun = S.data.reyklosun === b.dataset.reyk ? '' : b.dataset.reyk; markDirty();
      w.querySelectorAll('[data-reyk]').forEach(x => x.classList.toggle('_on', x.dataset.reyk === S.data.reyklosun));
    }));
    // kerfisgerð
    w.querySelectorAll('[data-gerd]').forEach(b => b.addEventListener('click', () => {
      S.data.stod.gerd = b.dataset.gerd; markDirty();
      w.querySelectorAll('[data-gerd]').forEach(x => x.classList.toggle('_on', x === b));
    }));
    // sérsniðinn búnaður: bæta við (velja úr verðlistanum) / fela / fjarlægja
    const eqAdd = w.querySelector('#_bks-eq-add');
    if (eqAdd) eqAdd.addEventListener('click', () => openBunadurPicker());
    // fela/sýna lið í þessari skýrslu
    w.querySelectorAll('[data-eqhide]').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.eqhide, r = S.data.bunadur[i]; if (!r) return;
      r.hidden = !r.hidden; markDirty(); try { samraemaNyttS(true); } catch (_) {} renderWork(); updStats();
    }));
    // fjarlægja sérsniðinn lið alveg
    w.querySelectorAll('[data-eqdel]').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.eqdel;
      if (!confirm('Fjarlægja „' + (S.data.bunadur[i] || {}).label + '" úr skýrslunni?')) return;
      S.data.bunadur.splice(i, 1); markDirty(); try { samraemaNyttS(true); } catch (_) {} renderWork(); updStats();
    }));
    w.querySelectorAll('[data-hoknota]').forEach(b => b.addEventListener('click', () => {
      BrunakerfiSjalf.nota(S.data.bunadur[+b.dataset.hoknota]); try { samraemaNyttS(true); } catch (_) {} markDirty(); renderWork(); updStats();
    }));
    const semja = w.querySelector('#_bks-semja');
    if (semja) semja.addEventListener('click', () => { if (window.BrunakerfiSjalf && BrunakerfiSjalf.semja(S.data)) { markDirty(); renderWork(); } });
    wireAthForm(w);
    wireVerd(w);
    const rep = w.querySelector('#_bks-toreport');
    if (rep) rep.addEventListener('click', () => setMode('report'));
  }

  // ── A4 skýrsla (HTML) ───────────────────────────────────────────────────────
  const R_CSS =
    '._bksr{font-family:Helvetica,Arial,sans-serif;color:#16181c;font-size:11.5px;line-height:1.45}' +
    '._bksr table{border-collapse:collapse;width:100%}' +
    '._bksr ._sec{break-inside:avoid;page-break-inside:avoid}' +
    '._bksr ._hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2.5px solid #16181c;padding-bottom:8px}' +
    '._bksr ._hd img{height:44px}' +
    '._bksr ._hd ._t1{font-size:9px;text-align:right}._bksr ._hd ._t1 b{font-weight:700}' +
    '._bksr ._hd ._t2{font-size:15px;font-weight:800;text-align:right;letter-spacing:.02em}' +
    '._bksr ._hd ._t3{font-size:11.5px;font-weight:700;text-align:right;color:#c93c1d;letter-spacing:.03em}' +
    '._bksr ._cust td{padding:2px 0;font-size:12px;border:0}' +
    '._bksr ._cust td:first-child{color:#555;width:150px}._bksr ._cust td:last-child{font-weight:700}' +
    '._bksr ._rt th{background:#16181c;color:#fff;font-size:10px;font-weight:700;text-align:left;padding:4px 8px;border:1px solid #16181c}' +
    '._bksr ._rt td{border:1px solid #c9ccd2;padding:4px 8px;font-size:11.5px}' +
    '._bksr ._lt th{background:#eef0f3;color:#16181c;font-size:9px;font-weight:700;text-align:left;padding:4px 6px;border:1px solid #c9ccd2}' +
    '._bksr ._lt td{border:1px solid #c9ccd2;padding:3.5px 6px;font-size:10.5px}' +
    '._bksr ._num{text-align:center}' +
    '._bksr h3{font-size:11px;font-weight:800;letter-spacing:.03em;margin:14px 0 5px;text-transform:uppercase}' +
    '._bksr h4{font-size:11.5px;font-weight:800;margin:0 0 3px}' +
    '._bksr ._sig{display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:26px;margin-top:8px;align-items:end}' +
    '._bksr ._sig ._ln{border-top:1px solid #444;padding-top:3px;font-size:8px;color:#666}' +
    '._bksr ._sig ._v{font-size:10.5px;font-weight:700;padding-bottom:3px;min-height:15px}' +
    '._bksr ._legal{font-size:7.5px;color:#666;margin-top:7px}' +
    '._bksr ._costrip{border-top:1px solid #c9ccd2;margin-top:6px;padding-top:4px;font-size:8px;font-weight:600;text-align:center;color:#16181c}' +
    '._bksr ._samt{border:1px solid #c9ccd2;border-radius:4px;padding:7px 9px;font-size:10.5px;line-height:1.5;white-space:pre-wrap;min-height:38px}' +
    '@page{size:A4;margin:0}' +
    // efri/neðri spássíur á HVERRI síðu: ytri thead/tfoot endurtaka sig í prentun
    '@media print{._bksr>table>thead td{padding-top:9mm!important}._bksr>table>tfoot td{padding-bottom:8mm!important}}';

  function xm(v, want) { return v === want ? '<span style="font-weight:800">x</span>' : ''; }

  function reportInner() {
    const s = S.data, m = model();
    const custRow = (l, v) => v ? '<tr><td>' + esc(l) + ':</td><td>' + esc(v) + '</td></tr>' : '';
    const headerHtml =
      '<div class="_hd">' +
        '<img src="' + LOGO_PATH + '" alt="Brunahólf — Slökkvitæki ehf" onerror="this.style.display=\'none\'">' +
        '<div><div class="_t1">ÚTTEKT NR. <b>' + esc(s.meta.nr || '—') + '</b></div>' +
        '<div class="_t2">SKOÐUNARSKÝRSLA</div><div class="_t3">BRUNAVIÐVÖRUNARKERFIS</div></div>' +
      '</div>';
    const footerHtml =
      '<div class="_sig">' +
        '<div><div class="_v">' + esc(s.meta.stadur || '') + '</div><div class="_ln">Staður</div></div>' +
        '<div><div class="_v">' + esc(m.dagsFmt) + '</div><div class="_ln">Dags.</div></div>' +
        // 03.12.2026 (Agnar: „vil undirskriftirnar þangað líka"): undirskriftarmynd skoðunarmanns (168 UttektUndirritun, sama mynd og
        // úttektarskýrslan) situr á línunni og nafnið fer undir hana; eigi nafnið enga mynd stendur það skrifað eins og áður.
        (function () {
          let um = ''; try { um = (window.UttektUndirritun && UttektUndirritun.fyrir && UttektUndirritun.fyrir(s.meta.madur)) || ''; } catch (_) {}
          return um
            ? '<div><div class="_v" style="padding-bottom:0;line-height:0"><img src="' + um + '" alt="Undirskrift" style="height:30px;display:block;margin:0 auto -2px"></div><div class="_ln">' + esc(s.meta.madur || '') + ' · F.h. Brunahólf slökkvitæki ehf.</div></div>'
            : '<div><div class="_v">' + esc(s.meta.madur || '') + '</div><div class="_ln">F.h. Brunahólf slökkvitæki ehf.</div></div>';
        })() +
      '</div>' +
      '<div class="_legal">' + esc(FOOT_1) + '<br>' + esc(FOOT_2) + '</div>' +
      '<div class="_costrip">' + esc(FOOT_CO) + '</div>';

    const athTable = g => {
      if (g.isHljod) {
        return '<table class="_lt" style="width:100%"><thead><tr><th style="width:22%">TEGUND MÆLINGAR</th><th style="width:12%;text-align:center">HLJÓÐST. (dB)</th><th>LÝSING</th></tr></thead><tbody>' +
          g.rows.map(a => '<tr><td>' + esc(a.teg) + '</td><td class="_num" style="font-weight:700">' + esc(a.numer) + '</td><td>' + esc(a.lysing) + '</td></tr>').join('') + '</tbody></table>';
      }
      return '<table class="_lt" style="width:100%"><thead><tr><th style="width:9%">NÚMER</th><th style="width:9%">SVÆÐI</th><th style="width:22%">ATHUGASEMD</th><th>LÝSING</th></tr></thead><tbody>' +
        g.rows.map(a => '<tr><td class="_num">' + esc(a.numer) + '</td><td class="_num">' + esc(a.svaedi) + '</td><td style="font-weight:600">' + esc(a.teg) + '</td><td>' + esc(a.lysing) + '</td></tr>').join('') + '</tbody></table>';
    };

    // haus/fótur í thead/tfoot → endurtaka sig á hverri prentsíðu (Chrome)
    return '<div class="_bksr"><table><thead><tr><td style="border:0;padding:0 0 8px">' + headerHtml + '</td></tr></thead>' +
      '<tfoot><tr><td style="border:0;padding:10px 0 0">' + footerHtml + '</td></tr></tfoot>' +
      '<tbody><tr><td style="border:0;padding:0">' +

      '<table class="_cust _sec" style="margin:8px 0 10px"><tbody>' +
        custRow('Viðskiptavinur', m.custLine) + custRow('Umbeðið af', s.customer.umbedid) +
        custRow('Tengiliður á verkstað', s.customer.tengi) + custRow('Aðsetur', s.customer.heimili) +
        '<tr><td>Dags. skoðunar:</td><td data-meta="dags" style="font-weight:700">' + esc(m.dagsFmt || '—') + '</td></tr>' +
      '</tbody></table>' +

      '<div class="_sec"><table class="_rt"><thead><tr><th>BÚNAÐUR</th><th style="width:70px;text-align:center">SAMTALS</th><th style="width:70px;text-align:center">ÞAR AF NÝTT</th><th style="width:70px;text-align:center">Í LAGI</th><th style="width:80px;text-align:center">EKKI Í LAGI</th><th style="width:70px;text-align:center">VANTAR</th></tr></thead><tbody>' +
        m.bunRows.map((r, bi) => r.hidden ? '' :
          '<tr data-bi="' + bi + '"><td style="font-weight:700">' + esc(r.label) + '</td><td class="_num" style="font-weight:700" data-bsam="1">' + r.samtals + '</td>' +
          '<td class="_num" style="font-weight:' + (r.nytt > 0 ? 700 : 400) + '" data-bk="nytt">' + r.nytt + '</td>' +
          '<td class="_num" style="color:#1f7a44" data-bk="iLagi">' + r.iLagi + '</td>' +
          '<td class="_num" style="color:' + (r.ekki > 0 ? '#b3341a' : '#16181c') + ';font-weight:' + (r.ekki > 0 ? 700 : 400) + '" data-bk="ekki">' + r.ekki + '</td>' +
          '<td class="_num" style="color:' + (r.vantar > 0 ? '#a06c00' : '#16181c') + ';font-weight:' + (r.vantar > 0 ? 700 : 400) + '" data-bk="vantar">' + r.vantar + '</td></tr>').join('') +
      '</tbody></table></div>' +

      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:4px">' +
        '<div>' +
          '<div class="_sec"><h3 style="margin-top:10px">Hljóðstyrksmælingar</h3>' +
          '<table class="_lt"><thead><tr><th>MÆLING</th><th style="width:62px;text-align:center">HLJÓÐST. (dB)</th><th style="width:44px;text-align:center">Í LAGI</th><th style="width:56px;text-align:center">EKKI Í LAGI</th></tr></thead><tbody>' +
          s.hljod.map((h, hi) => '<tr data-hi="' + hi + '"><td>' + esc(h.label) + '</td><td class="_num" data-hk="db">' + (h.db === '' ? '—' : esc(h.db)) + '</td>' +
            '<td class="_num" data-hv="ok">' + xm(h.st, 'ok') + '</td><td class="_num" style="color:#b3341a" data-hv="fail">' + xm(h.st, 'fail') + '</td></tr>').join('') +
          '</tbody></table></div>' +
          '<div class="_sec"><h3>Rafhlöðumælingar</h3><table class="_lt"><tbody>' +
            [['Stærð rafhlaðna', s.raf.staerd || '—'], ['Ástimpluð rýmd rafhlaðna', m.rafShow.rymd], ['Mæld rýmd rafhlaðna', m.rafShow.maeld],
             ['Árgerð rafhlaðna', m.rafShow.argerd], ['Spenna eftir prófun', m.rafShow.spenna], ['Straumdráttur í rafmagnsleysi (i₁)', m.rafShow.i1],
             ['Straumdráttur í útkalli (i₂)', m.rafShow.i2], ['Lágmarks ending', m.rafShow.ending], ['Áætluð ending', m.rafShow.aaetlud]]
            .map(r => '<tr><td style="color:#444;width:60%">' + esc(r[0]) + '</td><td style="text-align:right;font-weight:700">' + esc(r[1]) + '</td></tr>').join('') +
            '<tr><td style="color:#444">Lágmarks rýmd rafhlaðna</td><td style="text-align:right;font-weight:700;color:' + (m.rafOk === false ? '#b3341a' : '#16181c') + '">' + esc(m.rafShow.lag) + '</td></tr>' +
          '</tbody></table></div>' +
        '</div>' +
        '<div>' +
          '<div class="_sec"><h3 style="margin-top:10px">Aðalstöð: ' + esc(m.gerdUpper) + '</h3>' +
          '<table class="_lt"><tbody>' +
            '<tr><td style="color:#444;width:60%">Fjöldi rása/slaufa</td><td colspan="2" class="_num" style="font-weight:700">' + esc(s.stod.fjoldi || '—') + '</td></tr>' +
            '<tr><td style="background:#eef0f3;font-size:9px;font-weight:700"></td><td style="background:#eef0f3;font-size:9px;font-weight:700;text-align:center;width:20%">Í LAGI</td><td style="background:#eef0f3;font-size:9px;font-weight:700;text-align:center;width:20%">EKKI Í LAGI</td></tr>' +
            s.stod.checks.map((c, ci) => '<tr data-ci="' + ci + '"><td>' + esc(c.label) + '</td><td class="_num" data-cv="ok">' + xm(c.st, 'ok') + '</td><td class="_num" style="color:#b3341a;font-weight:700" data-cv="fail">' + xm(c.st, 'fail') + '</td></tr>').join('') +
          '</tbody></table>' +
          '<table class="_lt" style="margin-top:12px"><tbody>' +
            '<tr><td style="color:#444;width:50%">Heiti fjargæsluaðila</td><td style="font-weight:700">' + esc(s.stod.fjargaesla || '—') + '</td></tr>' +
            '<tr><td style="color:#444">Tegund búnaðar</td><td style="font-weight:700">' + esc(s.stod.tegund || '—') + '</td></tr>' +
            '<tr><td style="color:#444">Yfirlitsmynd teiknuð af</td><td style="font-weight:700">' + esc(s.stod.teiknud || '—') + '</td></tr>' +
          '</tbody></table></div>' +
        '</div>' +
      '</div>' +

      ((_sheetMode || s.reyklosun) ?
        '<div class="_sec" style="margin-top:12px"><table class="_lt"><thead><tr><th>' + esc(REYK_HEITI.toUpperCase()) + '</th>' +
          REYK_OPTS.map(([, l]) => '<th style="width:80px;text-align:center">' + esc(l.toUpperCase()) + '</th>').join('') +
          '</tr></thead><tbody><tr data-reykrod="1"><td style="color:#444">Staða</td>' +
          REYK_OPTS.map(([v]) => '<td class="_num" data-rv="' + v + '"' + (v === 'fail' ? ' style="color:#b3341a;font-weight:700"' : '') + '>' + xm(s.reyklosun, v) + '</td>').join('') +
        '</tr></tbody></table></div>' : '') +

      ((_sheetMode || (s.samantekt || '').trim()) ?
        '<div class="_sec" style="margin-top:14px"><h3 style="margin-top:0">Samantekt skoðunar</h3>' +
          '<div class="_samt" data-txt="samantekt">' +
            ((s.samantekt || '').trim() ? esc(s.samantekt).replace(/\n/g, '<br>')
              : (_sheetMode ? '<span style="color:#9aa1ac">Smelltu til að lýsa úttektinni…</span>' : '')) +
          '</div></div>' : '') +

      (m.hasNextPage ?
        // 30.11.2026 (Agnar: „prentun og vista pdf skilar tómu"): þessi „á næstu síðu"-nóta
        // flæddi EIN yfir á nýja blaðsíðu þegar aðalsíðan var full, og break-before ýtti svo
        // ATHUGASEMDIR enn lengra → AUÐ millisíða. Sannreynt með raun-PDF (headless Chrome):
        // með nótunni 3 síður (miðjan auð), án hennar 2 hreinar síður. Fjarlægð.
        '<div style="break-before:page;page-break-before:always">' +
          '<div style="font-size:13px;font-weight:800;letter-spacing:.03em;margin:2px 0 10px">ATHUGASEMDIR OG ÁBENDINGAR</div>' +
          m.athGroups.map(g => '<div class="_sec" style="margin-bottom:14px"><h4>' + esc(g.fl) + '</h4>' + athTable(g) + '</div>').join('') +
          (m.abendList.length ?
            '<div class="_sec"><h4>Ábendingar</h4>' +
            m.abendList.map(t => '<div style="display:flex;gap:7px;font-size:10.5px;padding:3px 0;border-bottom:1px solid #eef0f3"><span style="color:#c93c1d;font-weight:800">•</span><span>' + esc(t) + '</span></div>').join('') +
            '</div>' : '') +
        '</div>' : '') +

      '</td></tr></tbody></table></div>';
  }

  // ── NÝJA ÚTLITIÐ (604 Skjalasnið) — 30.12.2026 ────────────────────────────────
  // Sama efni og reportInner()/gamlaPdfBlob() prenta, úr sama líkani (model()), í útliti samninganna. reportInner() stendur óbreytt:
  // 274 gerir það blað smellanlegt (renderSheet) og það er varaleið prentunar. Verð, drög og reikningar koma hér hvergi við sögu.
  //
  // TEXTALAGIÐ er lestexti (sida({ lesTexti: true })): tools/skyrsla-texti.cjs les ábendingarnar úr PDF-inu fyrir Þjónustugáttina og
  // þekkir skýrsluna á HÁSTAFA-heitunum (SKOÐUNARSKÝRSLA · BRUNAVIÐVÖRUNARKERFIS · ATHUGASEMDIR OG ÁBENDINGAR) og línum sem byrja á „•".
  // Sýnilegu fyrirsagnirnar eru lágstafir sem CSS stækkar, svo þær fara sem lestexti (.les); gildin bera data-les og standa þar sem þau sjást.
  const SN = () => window.Skjalasnid || null;
  function snidVirkt() { try { const n = SN(); return !!(n && n.virkt && n.virkt()); } catch (_) { return false; } }
  // Textalagið er skrifað með Helvetica (WinAnsi): eitt tákn utan mengisins gerir alla línuna ólæsilega, svo þau eru felld úr lestextanum.
  const UTAN_LES = '[^\\x20-\\x7E\\xA0-\\xFF\\u20AC\\u201A\\u0192\\u201E\\u2026\\u2020\\u2021\\u02C6\\u2030\\u0160\\u2039\\u0152\\u017D\\u2018\\u2019\\u201C\\u201D\\u2022\\u2013\\u2014\\u02DC\\u2122\\u0161\\u203A\\u0153\\u017E\\u0178]';
  const lesHreint = t => String(t == null ? '' : t).replace(/₁/g, '1').replace(/₂/g, '2').replace(/−/g, '-').replace(/\s+/g, ' ').replace(new RegExp(UTAN_LES, 'g'), '').trim();
  // Lestexti í línum sem komast á blaðið (pdftotext fellir stafi utan síðunnar). Framhaldslína byrjar aldrei á „•", „-" eða „–": lesarinn tæki hana sem nýja ábendingu.
  function lesLinur(t, n) {
    const ut = []; let l = '';
    lesHreint(t).split(' ').forEach(o => { if (l && (l + ' ' + o).length > n && !/^[•\-–]/.test(o)) { ut.push(l); l = o; } else l = l ? l + ' ' + o : o; });
    if (l) ut.push(l);
    return ut;
  }
  // Sýnilegur texti sem fer líka í textalagið. Beri hann tákn sem Helvetica kann ekki fer hreinsað afrit í lestexta í staðinn.
  function L(t, tag, kl, n) {
    t = String(t == null ? '' : t); tag = tag || 'span';
    const k = kl ? ' class="' + kl + '"' : '';
    if (!t.trim()) return '';
    if (!new RegExp(UTAN_LES).test(t.replace(/₂/g, '2').replace(/\s/g, ' '))) return '<' + tag + k + ' data-les="1">' + esc(t) + '</' + tag + '>';
    // lestextinn stendur fremst INNI í stakinu, ofan í sýnilega textanum (sem fer þá ekki í textalagið), í línum sem ná ekki yfir í næsta reit
    return '<' + tag + k + '>' + SN().les(lesLinur(t, n || 40)) + esc(t) + '</' + tag + '>';
  }
  const BK_CSS =
    '.bk-d{display:flex;flex-direction:column;gap:calc(7px + 7px*var(--k));min-width:0}' +
    // bls. 1 sem ein heild (sjá nyttHtml): fyllir síðuna, sama bil milli korta og á síðunni sjálfri, undirskriftin neðst
    '.sida main>.bk-heil{flex:1 0 auto;display:flex;flex-direction:column;gap:calc(7px + 7px*var(--k));min-width:0}.bk-heil>.un{margin-top:auto}' +
    '.bk-o{position:absolute;color:transparent;font-size:6px;line-height:1;pointer-events:none}' +
    // Lestexti má aldrei liggja ofan í öðrum texta textalagsins: pdftotext fléttar þá stafina saman (mælt 30.12.2026). Lestexti korts stendur því
    // í hausræmu kortsins (sýnilega heitið þar fer ekki í textalagið) og lína fyrirtækisins undir neðanmálstextanum.
    '.kort{position:relative}.kort>.les{top:5px;left:16px}.at{position:relative}.at>.les{left:0;bottom:-8px}' +
    '.kort.bk-r{overflow:hidden}.tf td{overflow-wrap:anywhere}' +
    // Athugasemdir og ábendingar eru EIN tafla svo sniðið geti skipt henni á línumörkum. Hausinn fylgir fyrstu línu hverrar síðu:
    // venjulegir dálkar, dálkar hljóðmælinga, eða enginn haus þegar síðan byrjar á ábendingum.
    '.tf.bk-t{table-layout:fixed}.tf.bk-t thead .bk-hh{display:none}' +
    '.tf.bk-t:has(>tbody>tr:first-child:is([data-g="h"],.bk-rh)) thead .bk-hn{display:none}' +
    '.tf.bk-t:has(>tbody>tr:first-child:is([data-g="h"],.bk-rh)) thead .bk-hh{display:table-row}' +
    '.tf.bk-t:has(>tbody>tr:first-child:is([data-g="a"],.bk-ab)) thead{display:none}' +
    '.tf.bk-t tbody>tr.fy[data-g]:first-child+tr.fy[data-h]{display:none}' +
    '.tf.bk-t tr.fy[data-h] td{font-weight:600;font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;color:#fff;background:linear-gradient(180deg,#12396c,#0a244a);padding:calc(5px + 2px*var(--k)) 8px;border-bottom:0}' +
    '.tf.bk-t tr.fy[data-h] td:first-child{padding-left:16px}.tf.bk-t tr.fy[data-h] td:last-child{padding-right:16px}' +
    '.tf.bk-t .bk-ab td{position:relative;padding-left:34px}.bk-p{position:absolute;left:18px;color:#ff6702;font-weight:700}' +
    '.un.bk-um{padding-top:calc(46px + 6px*var(--k))}.un.bk-um .us img{height:44px}' +
    '.at i{font-style:italic;color:#26385b}';
  function nyttHtml() {
    const N = SN(), s = S.data, m = model();
    const nafn = s.customer.nafn || '', nr = s.meta.nr || '—';
    const c = (t, tag, kl) => ({ h: L(t, tag, kl) });
    const strengur = v => String(v == null ? '' : v);
    // „í lagi" er hak á blaðinu en x í textalaginu, eins og gamla skýrslan skrifaði það
    const OK = { h: N.hak().h + '<span class="bk-o" data-les="1">x</span>' }, XR = { h: '<span class="ek" data-les="1">x</span>' };
    const hausLes = ['ÚTTEKT NR. ' + nr, 'SKOÐUNARSKÝRSLA', 'BRUNAVIÐVÖRUNARKERFIS'].map(lesHreint);
    const kunniLes = [['Viðskiptavinur', m.custLine], ['Umbeðið af', s.customer.umbedid], ['Tengiliður á verkstað', s.customer.tengi], ['Aðsetur', s.customer.heimili], ['Dags. skoðunar', m.dagsFmt]]
      .filter(r => r[1]).reduce((a, r) => a.concat(lesLinur(r[0] + ': ' + r[1], 150)), []);
    let um = ''; try { um = (window.UttektUndirritun && UttektUndirritun.fyrir && UttektUndirritun.fyrir(s.meta.madur)) || ''; } catch (_) { um = ''; }
    // Textalag undirskriftarinnar er skrifað eins og gamla PDF-ið gerði: gildið á undan heitinu, og með undirskriftarmynd nafnið í sömu línu og
    // heitið. brunakerfi-gather (Brunahólf) leitar að „dags. <dagsetning>" og fann enga í gömlu skýrslunni; heitið á undan gæfi annað svar.
    const erMynd = /^data:image\//.test(um), FH = 'F.h. Brunahólf slökkvitæki ehf.';
    const undir = () => N.undirskrift([
      { texti: 'Staður', nafn: s.meta.stadur || '', les: [lesHreint(s.meta.stadur), 'Staður'] },
      { texti: 'Dags.', nafn: m.dagsFmt, les: [lesHreint(m.dagsFmt), 'Dags.'] },
      { texti: FH, nafn: s.meta.madur || '', mynd: um, les: erMynd ? [lesHreint((s.meta.madur || '') + ' · ' + FH)] : [lesHreint(s.meta.madur), FH] }
    ]).replace('<div class="un">', '<div class="un ' + (erMynd ? 'v bk-um' : 'th2 v') + '">');
    const nedst = (linur, les) => '<div class="at">' + (les ? N.les(les) : '') + linur.join('<br>') + '</div>';
    const reitir = (por, einn) => '<div class="gr' + (einn ? ' e" style="padding-bottom:4px' : '') + '">' + por.map(p => '<div>' + L(p[0]) + L(p[1], 'b', p[2] ? 'ek' : '') + '</div>').join('') + '</div>';
    const samantekt = strengur(s.samantekt).trim();
    N.nytt();

    const adilar = N.adilar(
      { eb: 'Þjónustuaðili', nafn: 'Brunahólf slökkvitæki ehf.', linur: N.VID_OKKUR, les: hausLes.concat(kunniLes) },
      { eb: 'Viðskiptavinur', nafn, linur: [s.customer.kt ? 'kt. ' + s.customer.kt : '', s.customer.heimili, s.customer.umbedid ? 'Umbeðið af: ' + s.customer.umbedid : '', s.customer.tengi ? 'Tengiliður á verkstað: ' + s.customer.tengi : ''] });
    const bunadur = N.kort('Búnaður', N.les('BÚNAÐUR SAMTALS ÞAR AF NÝTT Í LAGI EKKI Í LAGI VANTAR') +
      N.tafla(['Búnaður', ['Samtals', 'c'], ['Þar af nýtt', 'c'], ['Í lagi', 'c'], ['Ekki í lagi', 'c'], ['Vantar', 'c']],
        m.bunRows.filter(r => !r.hidden).map(r => [c(r.label, 'b'), c(r.samtals, 'b'), c(r.nytt, r.nytt > 0 ? 'b' : 'span'), c(strengur(r.iLagi)),
          c(strengur(r.ekki), 'span', r.ekki > 0 ? 'ek' : ''), c(strengur(r.vantar), 'span', r.vantar > 0 ? 'ek' : '')]),
        { breiddir: ['', '92px', '104px', '84px', '104px', '84px'] }), { haegri: 'Dags. skoðunar ' + esc(m.dagsFmt || '—') });
    const hljod = N.kort('Hljóðstyrksmælingar', N.les(['HLJÓÐSTYRKSMÆLINGAR', 'MÆLING HLJÓÐST. (dB) Í LAGI EKKI Í LAGI']) +
      N.tafla(['Mæling', ['Hljóðst. (dB)', 'c'], ['Í lagi', 'c'], ['Ekki í lagi', 'c']],
        s.hljod.map(h => [c(h.label), c(h.db === '' ? '—' : strengur(h.db)), h.st === 'ok' ? OK : '', h.st === 'fail' ? XR : '']),
        { kl: 'tt', breiddir: ['', '64px', '50px', '74px'] }));
    const stod = N.kort('Aðalstöð: ' + (s.stod.gerd || 'Rása').toLowerCase(), N.les(['AÐALSTÖÐ: ' + lesHreint(m.gerdUpper), 'Í LAGI EKKI Í LAGI']) +
      reitir([['Fjöldi rása/slaufa', s.stod.fjoldi || '—']], true) +
      N.tafla(['Atriði', ['Í lagi', 'c'], ['Ekki í lagi', 'c']], s.stod.checks.map(x => [c(x.label), x.st === 'ok' ? OK : '', x.st === 'fail' ? XR : '']), { kl: 'tt', breiddir: ['', '50px', '74px'] }));
    // reyklúgur prentast aðeins þegar staðan er valin (eins og áður); hausinn á töflunni er heiti spjaldsins
    const reyk = s.reyklosun ? '<div class="kort bk-r">' + N.les(lesHreint(REYK_HEITI.toUpperCase() + ' ' + REYK_OPTS.map(o => o[1].toUpperCase()).join(' '))) +
      N.tafla([REYK_HEITI].concat(REYK_OPTS.map(o => [o[1], 'c'])), [[c('Staða')].concat(REYK_OPTS.map(o => s.reyklosun !== o[0] ? '' : o[0] === 'fail' ? XR : OK))], { kl: 'tt', breiddir: ['', '58px', '62px', '84px'] }) + '</div>' : '';
    const rafhlodur = N.kort('Rafhlöðumælingar', N.les('RAFHLÖÐUMÆLINGAR') + reitir([
      ['Stærð rafhlaðna', s.raf.staerd || '—'], ['Ástimpluð rýmd rafhlaðna', m.rafShow.rymd], ['Mæld rýmd rafhlaðna', m.rafShow.maeld], ['Árgerð rafhlaðna', m.rafShow.argerd],
      ['Spenna eftir prófun', m.rafShow.spenna], ['Straumdráttur í rafmagnsleysi (i1)', m.rafShow.i1], ['Straumdráttur í útkalli (i2)', m.rafShow.i2], ['Lágmarks ending', m.rafShow.ending],
      ['Áætluð ending', m.rafShow.aaetlud], ['Lágmarks rýmd rafhlaðna', m.rafShow.lag, m.rafOk === false]]));
    const stodin = '<div class="kort"><div class="gi" style="grid-template-columns:repeat(3,1fr)">' +
      [['Heiti fjargæsluaðila', s.stod.fjargaesla], ['Tegund búnaðar', s.stod.tegund], ['Yfirlitsmynd teiknuð af', s.stod.teiknud]].map(p => '<div>' + L(p[0]) + ' ' + L(p[1] || '—', 'b') + '</div>').join('') + '</div></div>';
    const samKort = samantekt ? N.kort('Samantekt skoðunar', N.les((m.hasNextPage ? hausLes : []).concat('SAMANTEKT SKOÐUNAR')) + L(samantekt, 'div', 'tx', 110)) : '';
    const efst = adilar + bunadur + '<div class="tvo" style="grid-template-columns:1.3fr 1fr"><div class="bk-d">' + hljod + reyk + '</div>' + stod + '</div>' + rafhlodur + stodin;
    // Bls. 1 er EIN HEILD: mælingarnar og undirskriftin standa saman á fyrstu síðu eins og í gömlu skýrslunni. Sniðið (604) skiptir ekki heild sem
    // er hærri en síðan heldur minnkar letrið þar til hún kemst fyrir. Sé efnið óvenju mikið (áætlað: letrið færi undir um 72 %) er heildin ekki
    // sett og efnið flæðir á framhaldssíðu eins og í öðrum skjölum. Áætlunin er í px við fullt letur, mæld í vafra 30.12.2026 (kortahaus + 24 px
    // á búnaðarlínu, 16 px á textalínu); hún velur aðeins leiðina, sniðið mælir sjálft hvað kemst fyrir.
    const kunnaLinur = [s.customer.kt, s.customer.heimili, s.customer.umbedid, s.customer.tengi].filter(Boolean).length;
    const aetlud = 106 + 16 * Math.max(0, kunnaLinur - 3) + 62 + 24.4 * m.bunRows.filter(r => !r.hidden).length + (reyk ? 292 : 281) + 169 + 57 +
      (m.hasNextPage || !samantekt ? 0 : 64 + 16.3 * Math.ceil(samantekt.length / 100)) + (erMynd ? 97 : 73) + (m.hasNextPage ? 47 : 32) + 42;
    const heild = efni => 960 / aetlud >= 0.72 ? '<div class="bk-heil">' + efni + '</div>' : efni;
    const haus = { heiti: 'Skoðunarskýrsla brunaviðvörunarkerfis · ' + nafn, pilla: m.dagsFmt, eb: 'Skoðunarskýrsla', titill: 'Brunaviðvörunarkerfi', haegri: 'Úttekt nr. <b>' + esc(nr) + '</b>', k: 1, lesTexti: true };
    const fot = [L(FOOT_1), L(FOOT_2)], titill = 'Skoðunarskýrsla brunaviðvörunarkerfis' + (nafn ? ' — ' + nafn : '');
    // Engar athugasemdir né ábendingar: ein síða, samantektin á undan undirskriftinni.
    if (!m.hasNextPage) return N.skjal({ titill, css: BK_CSS, sidur: [N.sida(Object.assign({}, haus, { efni: heild(efst + samKort + undir() + nedst(fot, lesHreint(FOOT_CO))) }))] });

    // Annars bls. 2. Samantektin fer þangað, á undan athugasemdunum (sama röð og áður): mælingarnar fylla bls. 1 og samantekt þar ýtti
    // undirskriftinni einni yfir á þriðju síðu.
    const N_HAUS = 'NÚMER SVÆÐI ATHUGASEMD LÝSING', H_HAUS = 'TEGUND MÆLINGAR HLJÓÐST. (dB) LÝSING';
    const hausN = t => '<' + t + ' class="c">Númer</' + t + '><' + t + ' class="c">Svæði</' + t + '><' + t + ' colspan="2">Athugasemd</' + t + '><' + t + '>Lýsing</' + t + '>';
    const hausH = t => '<' + t + ' colspan="3">Tegund mælingar</' + t + '><' + t + ' class="c">Hljóðst. (dB)</' + t + '><' + t + '>Lýsing</' + t + '>';
    const erN = m.athGroups.some(g => !g.isHljod), erH = m.athGroups.some(g => g.isHljod);
    let radir = '';
    m.athGroups.forEach((g, i) => {
      const fyrri = i ? m.athGroups[i - 1] : null;
      radir += '<tr class="fy" data-g="' + (g.isHljod ? 'h' : 'n') + '"><td colspan="5">' + N.les([lesHreint(g.fl), g.isHljod ? H_HAUS : N_HAUS]) + esc(g.fl) + '</td></tr>';
      // dálkarnir breytast milli venjulegra flokka og hljóðmælinga: þá fær flokkurinn sinn haus (flokksheiti og haus eru bæði „fy" svo hvorugt standi eitt neðst á síðu)
      if (fyrri && fyrri.isHljod !== g.isHljod) radir += '<tr class="fy" data-h="' + (g.isHljod ? 'h' : 'n') + '">' + (g.isHljod ? hausH('td') : hausN('td')) + '</tr>';
      radir += g.rows.map(a => g.isHljod
        ? '<tr class="bk-rh"><td colspan="3">' + L(a.teg) + '</td><td class="c">' + L(a.numer, 'b') + '</td><td>' + L(a.lysing, 'span', '', 110) + '</td></tr>'
        : '<tr><td class="c">' + L(a.numer) + '</td><td class="c">' + L(a.svaedi) + '</td><td colspan="2">' + L(a.teg, 'b') + '</td><td>' + L(a.lysing, 'span', '', 110) + '</td></tr>').join('');
    });
    if (m.abendList.length) {
      radir += '<tr class="fy" data-g="a"><td colspan="5">' + N.les('Ábendingar') + 'Ábendingar</td></tr>' +
        // lesarinn tekur línur sem byrja á „•": fyrsta lína hverrar ábendingar, jafn löng og gamla PDF-ið braut hana (um 118 stafir)
        m.abendList.map(t => '<tr class="bk-ab"><td colspan="5">' + N.les(lesLinur('• ' + t, 118)) + '<span class="bk-p">•</span>' + esc(t) + '</td></tr>').join('');
    }
    const athKort = N.kort('Athugasemdir og ábendingar', N.les(samKort ? 'ATHUGASEMDIR OG ÁBENDINGAR' : hausLes.concat('ATHUGASEMDIR OG ÁBENDINGAR')) +
      '<table class="tf tt bk-t"><colgroup><col style="width:72px"><col style="width:66px"><col style="width:42px"><col style="width:140px"><col></colgroup>' +
      (erN || erH ? '<thead>' + (erN ? '<tr class="bk-hn">' + hausN('th') + '</tr>' : '') + (erH ? '<tr class="bk-hh">' + hausH('th') + '</tr>' : '') + '</thead>' : '') +
      '<tbody>' + radir + '</tbody></table>');
    return N.skjal({ titill, css: BK_CSS, sidur: [
      N.sida(Object.assign({}, haus, { efni: heild(efst + undir() + nedst(['<i data-les="1">Athugasemdir og ábendingar á næstu síðu</i>'].concat(fot), lesHreint(FOOT_CO))) })),
      N.sida(Object.assign({}, haus, { efni: samKort + athKort + undir() + nedst(fot.concat(L(FOOT_CO))) }))
    ] });
  }
  // Nýja skjalið sem HTML fyrir hvaða skýrslu sem er (forskoðun, próf). '' þegar sniðið er ekki virkt eða smíðin bregst: þá gildir gamla blaðið.
  function skjalHtml(co, row) {
    const st = stateFor(co, row); if (!st || !snidVirkt()) return '';
    const prev = S; S = st;
    try { return nyttHtml(); } catch (e) { console.warn('[bks] nýja útlitið', e); return ''; } finally { S = prev; }
  }

  // Forskoðunin í yfirlaginu: nýja skjalið í EIGIN ramma. Það ber sína stíla og skriftu og deilir engu með innsláttarforminu við hliðina.
  // Sé sniðið óvirkt eða smíðin bregðist stendur gamla blaðið (reportInner) eins og áður.
  // Skjalið er alltaf teiknað 794 px breitt (A4, nákvæmlega eins og PDF-ið) og RAMMINN smækkaður að breidd blaðsins. Minnki skjalið sig sjálft
  // (zoom í þröngum glugga) námundast línur og rammar öðruvísi en í fullri stærð og neðsta línan lenti út fyrir síðuna (mælt 30.12.2026).
  function losaRamma(sheet) {
    if (sheet._bksRO) { try { sheet._bksRO.disconnect(); } catch (_) {} sheet._bksRO = null; }
    sheet._bksNytt = false; sheet.classList.remove('_nytt');
  }
  function synaSkyrslu(sheet) {
    let h = '';
    if (snidVirkt()) { try { h = nyttHtml(); } catch (e) { console.warn('[bks] nýja útlitið', e); h = ''; } }
    if (!h) { if (sheet._bksNytt) losaRamma(sheet); sheet.innerHTML = reportInner(); return; }
    if (sheet._bksNytt) losaRamma(sheet);
    sheet._bksNytt = true; sheet.classList.add('_nytt'); sheet.innerHTML = '';
    const hylki = document.createElement('div'), fr = document.createElement('iframe');
    hylki.className = '_bks-hylki';
    fr.className = '_bks-ramm'; fr.title = 'Skoðunarskýrsla'; fr.setAttribute('scrolling', 'no'); fr.setAttribute('sandbox', 'allow-same-origin allow-modals allow-scripts');
    // hæðin áætluð strax (síðufjöldi × A4) svo síðan hoppi ekki þegar skjalið hleðst; rétt hæð er mæld um leið og það er komið
    const n = (h.match(/<div class="sida"/g) || []).length || 1;
    fr.style.height = (n * 1123 + (n - 1) * 14) + 'px';
    fr.addEventListener('load', () => fylgjaHaed(fr));   // líka þegar 408 flytur yfirlagið (ramminn hleðst þá aftur)
    fr.srcdoc = h;
    hylki.appendChild(fr); sheet.appendChild(hylki);
    stillaRamma(fr);
    // breidd blaðsins breytist (síma snúið, gluggi dreginn, blaðið birt eftir að hafa verið falið): ramminn er smækkaður aftur að henni
    if (window.ResizeObserver) { let br = hylki.clientWidth; sheet._bksRO = new ResizeObserver(() => { const b = hylki.clientWidth; if (b !== br) { br = b; stillaRamma(fr); } }); sheet._bksRO.observe(hylki); }
    prentVakt();
  }
  function stillaRamma(fr, haed) {
    const hylki = fr.parentNode; if (!hylki) return;
    const h = haed || parseFloat(fr.style.height) || 1123, br = hylki.clientWidth, f = br > 0 ? Math.min(1, br / 794) : 1;
    fr.style.height = h + 'px'; fr.style.transform = f < 1 ? 'scale(' + f + ')' : '';
    hylki.style.height = Math.ceil(h * f) + 'px';
  }
  function fylgjaHaed(fr) {
    const maela = () => { try { const d = fr.contentDocument, h = d && d.documentElement ? Math.ceil(d.documentElement.getBoundingClientRect().height) : 0; if (h > 100) stillaRamma(fr, h); } catch (_) {} };
    maela();
    // letur sem hleðst eða síða sem bætist við breytir hæðinni
    try { const RO = fr.contentWindow.ResizeObserver || window.ResizeObserver; if (RO) new RO(maela).observe(fr.contentDocument.documentElement); } catch (_) {}
    setTimeout(maela, 400); setTimeout(maela, 1500);
  }
  // Ctrl+P prentar aðalgluggann, og þar skiptist rammi ekki á blaðsíður: gamla blaðið (sem prent-CSS-ið efst er skrifað fyrir) fer í hans stað
  // á meðan og nýja forskoðunin kemur aftur að prentun lokinni. Prenttakkinn sjálfur prentar rammann (prenta()).
  let _prentVakt = false;
  function prentVakt() {
    if (_prentVakt) return; _prentVakt = true;
    const blad = () => { const ov = document.getElementById('_bks-overlay'); return ov && ov.style.display !== 'none' ? ov.querySelector('._bks-sheet') : null; };
    window.addEventListener('beforeprint', () => { const sh = blad(); if (sh && sh._bksNytt && S) { sh._bksPrent = true; losaRamma(sh); sh.innerHTML = reportInner(); } });
    window.addEventListener('afterprint', () => { const sh = blad(); if (sh && sh._bksPrent) { sh._bksPrent = false; if (S) synaSkyrslu(sh); } });
  }
  // „Prenta / Vista PDF": nýja skjalið prentast úr rammanum sínum (þar gilda síðuskil þess). Sé það ekki til, ekki hlaðið eða komist efnið
  // ekki á blaðið tekur gamla leiðin við. Prentun stoppar aldrei á útlitinu.
  function prenta(tilraun) {
    const ov = document.getElementById('_bks-overlay'), sh = ov && ov.querySelector('._bks-sheet'), fr = sh && sh._bksNytt ? sh.querySelector('iframe') : null;
    if (fr) {
      let d = null, w = null; try { d = fr.contentDocument; w = fr.contentWindow; } catch (_) {}
      const tilbuid = !!(d && w && d.readyState === 'complete' && d.querySelector('.sida'));
      if (!tilbuid && (tilraun || 0) < 12) { setTimeout(() => prenta((tilraun || 0) + 1), 250); return; }
      if (tilbuid) {
        try {
          SN().snida(d);
          if (!d.querySelector('.sida[data-of]')) {
            // heiti skjalsins verður heiti prentverksins (og skráarinnar í „Vista sem PDF"); síðan fær sitt aftur að prentun lokinni
            const gamalt = document.title, aftur = () => { document.title = gamalt; };
            if (d.title) { document.title = d.title; w.addEventListener('afterprint', aftur, { once: true }); setTimeout(aftur, 60000); }
            w.focus(); w.print(); return;
          }
        } catch (e) { console.warn('[bks] nýja skjalið prentaðist ekki, gamla blaðið notað', e); }
      }
      losaRamma(sh); sh.innerHTML = reportInner();
    }
    window.print();
  }

  // ── PDF (jsPDF vektor — EKKI html2canvas, sjá patch 168/233) ────────────────
  function ensureJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      s.onload = () => (window.jspdf && window.jspdf.jsPDF) ? res() : rej(new Error('jsPDF hlóðst ekki.'));
      s.onerror = () => rej(new Error('jsPDF hlóðst ekki.'));
      document.head.appendChild(s);
    });
  }
  function logoData() {
    if (_logoData) return Promise.resolve(_logoData);
    return fetch(LOGO_PATH).then(r => { if (!r.ok) throw new Error('logo'); return r.blob(); })
      .then(b => new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => { const im = new Image(); im.onload = () => { _logoData = { url: fr.result, w: im.width, h: im.height }; res(_logoData); }; im.onerror = rej; im.src = fr.result; };
        fr.onerror = rej; fr.readAsDataURL(b);
      })).catch(() => null);
  }

  // 30.12.2026: PDF-ið er nýja skjalið (604) teiknað sem mynd með textalagi. Bregðist teikningin (eða vanti sniðið, eða neyðarrofinn
  // app_settings.skjalasnid.gamalt sé á) kemur gamla jsPDF-skýrslan óbreytt. Vistun stoppar aldrei á útlitinu. Skilar Blob eins og áður.
  async function buildPdfBlob() {
    if (snidVirkt()) {
      try { return await SN().pdfBlob(nyttHtml()); }
      catch (e) {
        console.warn('[bks] nýja útlitið teiknaðist ekki, gamla skýrslan notuð', e);
        try { if (window.logProblem) window.logProblem('skjalasnid_pdf_brast', 'brunakerfisskýrsla ' + ((S.data.meta && S.data.meta.nr) || '?') + ' (co ' + ((S.co && S.co.id) || '?') + '): ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
      }
    }
    return gamlaPdfBlob();
  }
  async function gamlaPdfBlob() {
    await ensureJsPdf();
    const logo = await logoData();
    const jsPDF = window.jspdf.jsPDF;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const s = S.data, m = model();
    const W = 595.28, H = 841.89, ML = 37, MR = W - 37, CW = MR - ML;
    const INK = [22, 24, 28], GRAY = [85, 85, 85], BORDER = [201, 204, 210], LIGHT = [238, 240, 243],
      RED = [179, 52, 26], BRAND = [201, 60, 29], GREEN = [31, 122, 68], AMBER = [160, 108, 0];
    let y = 0;

    function header() {
      let hy = 30;
      if (logo) { const lh = 33, lw = lh * logo.w / logo.h; doc.addImage(logo.url, 'PNG', ML, hy, lw, lh); }
      doc.setTextColor.apply(doc, INK);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
      doc.text('ÚTTEKT NR. ' + (s.meta.nr || '—'), MR, hy + 8, { align: 'right' });
      doc.setFontSize(13); doc.text('SKOÐUNARSKÝRSLA', MR, hy + 22, { align: 'right' });
      doc.setTextColor.apply(doc, BRAND); doc.setFontSize(9.5);
      doc.text('BRUNAVIÐVÖRUNARKERFIS', MR, hy + 33, { align: 'right' });
      doc.setDrawColor.apply(doc, INK); doc.setLineWidth(2);
      doc.line(ML, hy + 41, MR, hy + 41);
      y = hy + 52;
    }
    const FOOT_TOP = H - 108;
    function footer() {
      doc.setTextColor.apply(doc, INK);
      const cols = [[ML, 140, s.meta.stadur || ''], [ML + 166, 140, m.dagsFmt], [ML + 332, CW - 332, s.meta.madur || '']];
      const labs = ['Staður', 'Dags.', 'F.h. Brunahólf slökkvitæki ehf.'];
      cols.forEach((c, i) => {
        // 03.12.2026: undirskriftarmynd skoðunarmanns (168 UttektUndirritun) á línunni — 30 pt há, innan 14 pt spássíunnar ofan við
        // fótinn (LIMIT); nafnið fer þá í skýringarlínuna undir. Án myndar: nafnið skrifað á línuna eins og áður.
        let mynd = false;
        if (i === 2 && c[2]) { try { const u = window.UttektUndirritun; mynd = !!(u && u.teiknaPdf && u.teiknaPdf(doc, c[2], c[0], c[1], FOOT_TOP + 15, 30)); } catch (_) {} }
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9);
        if (!mynd) doc.text(String(c[2]), c[0] + c[1] / 2, FOOT_TOP + 10, { align: 'center' });
        doc.setDrawColor(68, 68, 68); doc.setLineWidth(0.7);
        doc.line(c[0], FOOT_TOP + 15, c[0] + c[1], FOOT_TOP + 15);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor.apply(doc, GRAY);
        doc.text(mynd ? String(c[2]) + ' · ' + labs[i] : labs[i], c[0] + c[1] / 2, FOOT_TOP + 23, { align: 'center' });
        doc.setTextColor.apply(doc, INK);
      });
      doc.setFontSize(6.5); doc.setTextColor.apply(doc, GRAY); doc.setFont('helvetica', 'normal');
      doc.text(FOOT_1, W / 2, FOOT_TOP + 37, { align: 'center' });
      doc.text(FOOT_2, W / 2, FOOT_TOP + 45, { align: 'center' });
      doc.setDrawColor.apply(doc, BORDER); doc.setLineWidth(0.7);
      doc.line(ML, FOOT_TOP + 52, MR, FOOT_TOP + 52);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor.apply(doc, INK);
      doc.text(FOOT_CO, W / 2, FOOT_TOP + 61, { align: 'center' });
    }
    const LIMIT = FOOT_TOP - 14;
    function newPage() { doc.addPage(); header(); }
    function ensure(h) { if (y + h > LIMIT) newPage(); }

    // tafla-hjálpari: cols=[{w,align}], cells=[{t,bold,color,bg,size}]
    function row(x, cols, cells, opts) {
      opts = opts || {};
      const size = opts.size || 8.6, pad = 4.5, lh = size + 2.6;
      let maxLines = 1;
      const wrapped = cells.map((c, i) => {
        doc.setFont('helvetica', c.bold ? 'bold' : 'normal'); doc.setFontSize(c.size || size);
        const lines = doc.splitTextToSize(String(c.t == null ? '' : c.t), cols[i].w - pad * 2);
        if (lines.length > maxLines) maxLines = lines.length;
        return lines;
      });
      const h = maxLines * lh + pad * 1.6;
      ensure(h); if (opts.keep && y + h > LIMIT) newPage();
      let cx = x;
      cells.forEach((c, i) => {
        const cw = cols[i].w;
        if (c.bg) { doc.setFillColor.apply(doc, c.bg); doc.rect(cx, y, cw, h, 'F'); }
        doc.setDrawColor.apply(doc, BORDER); doc.setLineWidth(0.7);
        doc.rect(cx, y, cw, h, 'S');
        doc.setFont('helvetica', c.bold ? 'bold' : 'normal'); doc.setFontSize(c.size || size);
        doc.setTextColor.apply(doc, c.color || (c.bg && c.bg === INK ? [255, 255, 255] : INK));
        const align = cols[i].align || 'left';
        const tx = align === 'center' ? cx + cw / 2 : align === 'right' ? cx + cw - pad : cx + pad;
        wrapped[i].forEach((ln, li) => doc.text(ln, tx, y + pad + size * 0.85 + li * lh, { align }));
        cx += cw;
      });
      y += h;
      return h;
    }
    function title(t, topGap) {
      ensure(24); y += (topGap == null ? 12 : topGap);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, INK);
      doc.text(t.toUpperCase(), ML, y + 8); y += 12;
    }

    header();

    // kúnnablokk
    doc.setFontSize(9.5);
    [['Viðskiptavinur', m.custLine], ['Umbeðið af', s.customer.umbedid], ['Tengiliður á verkstað', s.customer.tengi],
     ['Aðsetur', s.customer.heimili], ['Dags. skoðunar', m.dagsFmt]].forEach(r => {
      if (!r[1]) return;
      doc.setFont('helvetica', 'normal'); doc.setTextColor.apply(doc, GRAY);
      doc.text(r[0] + ':', ML, y + 8);
      doc.setFont('helvetica', 'bold'); doc.setTextColor.apply(doc, INK);
      doc.text(String(r[1]), ML + 118, y + 8); y += 13;
    });
    y += 8;

    // búnaðartafla
    const bunCols = [{ w: CW - 360 }, { w: 70, align: 'center' }, { w: 70, align: 'center' }, { w: 70, align: 'center' }, { w: 80, align: 'center' }, { w: 70, align: 'center' }];
    row(ML, bunCols, [{ t: 'BÚNAÐUR', bold: true, bg: INK, color: [255, 255, 255], size: 8 },
      { t: 'SAMTALS', bold: true, bg: INK, color: [255, 255, 255], size: 8 }, { t: 'ÞAR AF NÝTT', bold: true, bg: INK, color: [255, 255, 255], size: 8 },
      { t: 'Í LAGI', bold: true, bg: INK, color: [255, 255, 255], size: 8 },
      { t: 'EKKI Í LAGI', bold: true, bg: INK, color: [255, 255, 255], size: 8 }, { t: 'VANTAR', bold: true, bg: INK, color: [255, 255, 255], size: 8 }]);
    m.bunRows.filter(r => !r.hidden).forEach(r => row(ML, bunCols, [
      { t: r.label, bold: true }, { t: r.samtals, bold: true }, { t: r.nytt, bold: r.nytt > 0 },
      { t: r.iLagi, color: GREEN }, { t: r.ekki, bold: r.ekki > 0, color: r.ekki > 0 ? RED : INK },
      { t: r.vantar, bold: r.vantar > 0, color: r.vantar > 0 ? AMBER : INK }]));

    // tveir dálkar: hljóð+rafhl vinstri, aðalstöð hægri — teiknum í röð með eigin y.
    // Áður: ef vinstri dálkurinn flæddi yfir á næstu síðu hélt hægri dálkurinn GAMLA
    // y-gildinu (af fyrri síðu) og lenti hálfa leið niður með risaeyðu fyrir ofan —
    // nákvæmlega eyðan sem Agnar sá. Lausn: áætla hæð blokkarinnar og halda henni allri
    // á EINNI síðu; komist hún ekki fyrir neðan núverandi stöðu er byrjað á nýrri síðu.
    const _rh = 18;
    const _leftEst = 12 + 18 + s.hljod.length * _rh + 10 + 12 + 10 * _rh;
    const _rightEst = 12 + _rh + 18 + s.stod.checks.length * _rh + 8 + 3 * _rh;
    if (y + 6 + Math.max(_leftEst, _rightEst) > LIMIT) newPage();
    const yTop = y + 6;
    const colW = (CW - 16) / 2, LX = ML, RX = ML + colW + 16;

    // vinstri
    y = yTop;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, INK);
    doc.text('HLJÓÐSTYRKSMÆLINGAR', LX, y + 8); y += 12;
    const hlCols = [{ w: colW - 128 }, { w: 46, align: 'center' }, { w: 36, align: 'center' }, { w: 46, align: 'center' }];
    row(LX, hlCols, [{ t: 'MÆLING', bold: true, bg: LIGHT, size: 7.5 }, { t: 'HLJÓÐST. (dB)', bold: true, bg: LIGHT, size: 7.5 },
      { t: 'Í LAGI', bold: true, bg: LIGHT, size: 7.5 }, { t: 'EKKI Í LAGI', bold: true, bg: LIGHT, size: 7.5 }], { size: 7.5 });
    s.hljod.forEach(h => row(LX, hlCols, [{ t: h.label, size: 8 }, { t: h.db === '' ? '—' : h.db, size: 8 },
      { t: h.st === 'ok' ? 'x' : '', bold: true, size: 8 }, { t: h.st === 'fail' ? 'x' : '', bold: true, color: RED, size: 8 }], { size: 8 }));
    y += 10;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5);
    doc.text('RAFHLÖÐUMÆLINGAR', LX, y + 8); y += 12;
    const rfCols = [{ w: colW * 0.62 }, { w: colW * 0.38, align: 'right' }];
    [['Stærð rafhlaðna', s.raf.staerd || '—'], ['Ástimpluð rýmd rafhlaðna', m.rafShow.rymd], ['Mæld rýmd rafhlaðna', m.rafShow.maeld],
     ['Árgerð rafhlaðna', m.rafShow.argerd], ['Spenna eftir prófun', m.rafShow.spenna], ['Straumdráttur í rafmagnsleysi (i1)', m.rafShow.i1],
     ['Straumdráttur í útkalli (i2)', m.rafShow.i2], ['Lágmarks ending', m.rafShow.ending], ['Áætluð ending', m.rafShow.aaetlud],
     ['Lágmarks rýmd rafhlaðna', m.rafShow.lag]].forEach((r, ix, arr) =>
      row(LX, rfCols, [{ t: r[0], color: GRAY, size: 8 }, { t: r[1], bold: true, size: 8, color: (ix === arr.length - 1 && m.rafOk === false) ? RED : INK }], { size: 8 }));
    const leftEnd = y;

    // hægri
    y = yTop;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, INK);
    doc.text('AÐALSTÖÐ: ' + m.gerdUpper, RX, y + 8); y += 12;
    const stCols = [{ w: colW * 0.6 }, { w: colW * 0.2, align: 'center' }, { w: colW * 0.2, align: 'center' }];
    row(RX, [{ w: colW * 0.6 }, { w: colW * 0.4, align: 'center' }], [{ t: 'Fjöldi rása/slaufa', color: GRAY, size: 8 }, { t: s.stod.fjoldi || '—', bold: true, size: 8 }], { size: 8 });
    row(RX, stCols, [{ t: '', bg: LIGHT, size: 7.5 }, { t: 'Í LAGI', bold: true, bg: LIGHT, size: 7.5 }, { t: 'EKKI Í LAGI', bold: true, bg: LIGHT, size: 7.5 }], { size: 7.5 });
    s.stod.checks.forEach(c => row(RX, stCols, [{ t: c.label, size: 8 },
      { t: c.st === 'ok' ? 'x' : '', bold: true, size: 8 }, { t: c.st === 'fail' ? 'x' : '', bold: true, color: RED, size: 8 }], { size: 8 }));
    y += 8;
    [['Heiti fjargæsluaðila', s.stod.fjargaesla || '—'], ['Tegund búnaðar', s.stod.tegund || '—'], ['Yfirlitsmynd teiknuð af', s.stod.teiknud || '—']]
      .forEach(r => row(RX, [{ w: colW * 0.5 }, { w: colW * 0.5 }], [{ t: r[0], color: GRAY, size: 8 }, { t: r[1], bold: true, size: 8 }], { size: 8 }));
    y = Math.max(leftEnd, y);

    // Reyklúgur / reyklosun — stöðulína (aðeins sé hún valin)
    if (s.reyklosun) {
      y += 10; ensure(2 * _rh);
      const rkCols = [{ w: CW - 240 }, { w: 80, align: 'center' }, { w: 80, align: 'center' }, { w: 80, align: 'center' }];
      row(ML, rkCols, [{ t: REYK_HEITI.toUpperCase(), bold: true, bg: LIGHT, size: 7.5 }]
        .concat(REYK_OPTS.map(([, l]) => ({ t: l.toUpperCase(), bold: true, bg: LIGHT, size: 7.5 }))), { size: 7.5 });
      row(ML, rkCols, [{ t: 'Staða', color: GRAY, size: 8 }]
        .concat(REYK_OPTS.map(([v]) => ({ t: s.reyklosun === v ? 'x' : '', bold: true, size: 8, color: v === 'fail' ? RED : INK }))), { size: 8 });
    }

    // Samantekt skoðunar — lýsir úttektinni (hvað var gert), ekki athugasemd per tæki
    if ((s.samantekt || '').trim()) {
      title('Samantekt skoðunar');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor.apply(doc, INK);
      doc.splitTextToSize(String(s.samantekt).trim(), CW).forEach(ln => { ensure(13); doc.text(ln, ML, y + 9); y += 12.5; });
    }

    // athugasemdir + ábendingar á nýrri síðu (eins og skýrslan)
    if (m.hasNextPage) {
      doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5); doc.setTextColor.apply(doc, GRAY);
      ensure(16); doc.text('Athugasemdir og ábendingar á næstu síðu', ML, y + 12);
      newPage();
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor.apply(doc, INK);
      doc.text('ATHUGASEMDIR OG ÁBENDINGAR', ML, y + 10); y += 20;
      m.athGroups.forEach(g => {
        ensure(38);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, INK);
        doc.text(g.fl, ML, y + 8); y += 11;
        if (g.isHljod) {
          const cols = [{ w: CW * 0.22 }, { w: CW * 0.12, align: 'center' }, { w: CW * 0.66 }];
          row(ML, cols, [{ t: 'TEGUND MÆLINGAR', bold: true, bg: LIGHT, size: 7.5 }, { t: 'HLJÓÐST. (dB)', bold: true, bg: LIGHT, size: 7.5 }, { t: 'LÝSING', bold: true, bg: LIGHT, size: 7.5 }], { size: 7.5 });
          g.rows.forEach(a => row(ML, cols, [{ t: a.teg, size: 8 }, { t: a.numer, bold: true, size: 8 }, { t: a.lysing, size: 8 }], { size: 8 }));
        } else {
          const cols = [{ w: CW * 0.09, align: 'center' }, { w: CW * 0.09, align: 'center' }, { w: CW * 0.22 }, { w: CW * 0.6 }];
          row(ML, cols, [{ t: 'NÚMER', bold: true, bg: LIGHT, size: 7.5 }, { t: 'SVÆÐI', bold: true, bg: LIGHT, size: 7.5 }, { t: 'ATHUGASEMD', bold: true, bg: LIGHT, size: 7.5 }, { t: 'LÝSING', bold: true, bg: LIGHT, size: 7.5 }], { size: 7.5 });
          g.rows.forEach(a => row(ML, cols, [{ t: a.numer, size: 8 }, { t: a.svaedi, size: 8 }, { t: a.teg, bold: true, size: 8 }, { t: a.lysing, size: 8 }], { size: 8 }));
        }
        y += 8;
      });
      if (m.abendList.length) {
        ensure(26);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor.apply(doc, INK);
        doc.text('Ábendingar', ML, y + 8); y += 12;
        m.abendList.forEach(t => {
          doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
          const lines = doc.splitTextToSize(t, CW - 14);
          const h = lines.length * 11 + 4; ensure(h);
          doc.setTextColor.apply(doc, BRAND); doc.setFont('helvetica', 'bold');
          doc.text('•', ML, y + 8);
          doc.setTextColor.apply(doc, INK); doc.setFont('helvetica', 'normal');
          lines.forEach((ln, li) => doc.text(ln, ML + 12, y + 8 + li * 11));
          y += h;
          doc.setDrawColor.apply(doc, LIGHT); doc.setLineWidth(0.5);
          doc.line(ML, y, MR, y); y += 2;
        });
      }
    }

    // fótur á allar síður
    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) { doc.setPage(p); footer(); }
    return doc.output('blob');
  }

  // ── vistun ──────────────────────────────────────────────────────────────────
  function yearOf() { const m = String(S.data.meta.dags || '').match(/^(\d{4})/); return m ? +m[1] : new Date().getFullYear(); }

  function scheduleAutosave() {
    clearTimeout(_autoT);
    // localStorage-spegill strax (netlausir kjallarar) …
    try { localStorage.setItem('bks_mirror', JSON.stringify({ coId: S.co.id, id: S.id, t: Date.now(), data: S.data })); } catch (_) {}
    // … og Supabase eftir 2,5s ró
    _autoT = setTimeout(async () => {
      try { await saveDraft(); savedNote('· vistað ✓'); } catch (e) { savedNote('· vistun mistókst (reynt aftur)'); }
    }, 2500);
  }

  /* ÚTSKOLUN VIÐ LOKUN (05.10.2026) — Agnar: „skoða þessi mælitæki líka".
   *
   * Sjálfvistun skýrslunnar beið í 2,5 SEKÚNDUR og hafði enga útskolun. Loki Agnar
   * skýrslunni, skipti um app eða læsi símanum innan þeirrar biðar fór skrifið aldrei
   * af stað. `bks_mirror` í localStorage heldur vinnunni, en sú endurheimt virkar
   * AÐEINS á sama tæki og krefst þess að hann opni félagið aftur og samþykki glugga —
   * skrifstofan sér ekkert á meðan. Það er ekki vörn sem má treysta á úti á vettvangi.
   *
   * Þessi fannst ekki í fyrstu útgáfu `audit-vistun-timarar` (hlustarinn er nefnt fall,
   * sjá þar). Verkfærið var lagað fyrst; þá kom hann fram.
   *
   * Á EKKERT auðkenni enn (ný skýrsla) → venjuleg leið: við `hidden` lifir síðan og
   * `insert` klárast; við raunverulega afhleðslu stendur spegillinn eftir, sem er
   * einmitt það sem hann er til fyrir. Með auðkenni fer uppfærslan beint á PostgREST
   * með keepalive (sama bragð og 361/274), svo hún lifi af að glugganum sé lokað.
   */
  function skolaSkyrsluVidLokun() {
    if (!_autoT) return;
    clearTimeout(_autoT); _autoT = null;
    try {
      if (!S || !S.co || !S.data) return;
      if (!S.id) { saveDraft().catch(() => {}); return; }
      const url = String(window.SUPABASE_URL || '').replace(/\/+$/, ''), key = window.SUPABASE_KEY;
      if (!url || !key) { saveDraft().catch(() => {}); return; }
      fetch(url + '/rest/v1/brunakerfi_skyrslur?id=eq.' + encodeURIComponent(S.id), {
        method: 'PATCH', keepalive: true,
        headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({
          uttekt_nr: S.data.meta.nr || null, status: S.status || 'draft',
          data: S.data, updated_at: new Date().toISOString()
        })
      }).catch(() => {});
      // Spegillinn er EKKI hreinsaður hér: við vitum ekki hvort beiðnin komst á leiðarenda.
    } catch (_) {}
  }
  window.addEventListener('pagehide', skolaSkyrsluVidLokun);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') skolaSkyrsluVidLokun(); });

  async function saveDraft() {
    const sb = SB(); if (!sb) throw new Error('engin gagnabankatenging');
    const s = S, ar = yearOf();   // skýrslan sem er vistuð, þótt annarri sé flett upp á meðan beðið er
    if (!s.data.meta.nr) {        // númerið fékkst ekki við opnun (netlaus kjallari): sótt nú, og sést í reitnum
      const nr = await nextNr();
      if (nr && !s.data.meta.nr) {
        s.data.meta.nr = nr;
        const reitur = S === s && document.querySelector('#_bks-overlay [data-k="meta.nr"]');
        if (reitur && !reitur.value) reitur.value = nr;
      }
    }
    const rec = { fyrirtaeki_id: s.co.id, year: ar, uttekt_nr: s.data.meta.nr || null,
      status: s.status || 'draft', data: s.data, updated_at: new Date().toISOString() };
    if (s.id) {
      const r = await sb.from('brunakerfi_skyrslur').update(rec).eq('id', s.id);
      if (r.error) throw r.error;
    } else {
      const r = await sb.from('brunakerfi_skyrslur').insert(rec).select('id').single();
      if (r.error) throw r.error;
      s.id = r.data.id;
    }
    _dirty = false; _reports = null;
    try { localStorage.removeItem('bks_mirror'); } catch (_) {}
  }

  async function finalize(btn, opts) {
    const sb = SB(); if (!sb) return toast('Engin gagnabankatenging', true);
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Bý til PDF…'; }
    let tengiVilla = '';   // 17.09.2026: doc_id-tengingin mistókst → segja frá í lokatoastinu
    try {
      semjaSamantekt();   // síðustu tölur með í textann (595) — aðeins ef skýrslan var enn drög
      S.status = 'final';
      await saveDraft();
      const pdf = await buildPdfBlob();
      const ktd = String(S.data.customer.kt || '').replace(/\D/g, '');
      const fname = [S.co.nafn, ktd, yearOf(), 'brunakerfi-skoðunarskýrsla'].filter(Boolean).join(' - ') + '.pdf';
      const safe = String(S.data.meta.nr || 'skyrsla').replace(/[^\w\-]+/g, '_');
      const path = FOLDER + '/' + S.co.id + '/' + yearOf() + '_' + safe + '_' + Date.now() + '.pdf';
      const up = await sb.storage.from(BUCKET).upload(path, pdf, { contentType: 'application/pdf', upsert: true });
      if (up.error) throw up.error;
      const docRec = { doc_type: 'brunakerfi', fyrirtaeki_id: S.co.id, year: yearOf(),
        storage_path: BUCKET + '/' + path, doc_date: S.data.meta.dags || null,
        customer_name: S.co.nafn || null, source: 'app', found_by: 'skyrsla-form',
        notes: 'Skoðunarskýrsla ' + (S.data.meta.nr || '') + ' — ' + fname };
      const firstFinal = !S.docId;
      if (S.docId) {
        const r = await sb.from('customer_documents').update(docRec).eq('id', S.docId);
        if (r.error) throw r.error;
      } else {
        const r = await sb.from('customer_documents').insert(docRec).select('id').single();
        if (r.error) throw r.error;
        S.docId = r.data.id;
        // 17.09.2026: þetta skrif var óskoðað. Mistækist það stóð doc_id sem NULL
        // í brunakerfi_skyrslur — og af því að S.docId er lesið úr þeim dálki við
        // næstu opnun (lína ~1471) bjó NÆSTA lokun til ANNAÐ customer_documents-
        // skjal: sama skýrslan tvisvar á skjalaspjaldi félagsins, þögult.
        // Ekki kastað: PDF-ið og skjalaröðin eru komin inn, svo 'final' er satt.
        const lk = await sb.from('brunakerfi_skyrslur').update({ doc_id: S.docId }).eq('id', S.id);
        if (lk && lk.error) {
          console.warn('[bks] doc_id link', lk.error);
          // Ekki toast hér: lokatoastið neðar skrifar yfir hann (eitt _bks-toast).
          tengiVilla = String(lk.error.message || lk.error);
          try { if (window.logProblem) window.logProblem('bks_doc_id_link_failed', 'skyrsla ' + S.id + ': ' + tengiVilla.slice(0, 160)); } catch (_) {}
        }
      }
      // Skjalaspjaldið (199) endurteiknar sig strax (2026-08-09).
      document.dispatchEvent(new CustomEvent('customer-doc-written'));
      // Skýrslan LÍKA í skýrsludálk ársins (Skjöl & viðhengi / Kröfu yfirlit,
      // patch 111/199) — noMark: EKKI merkja slökkvitækja-ársskoðunina.
      // Aðeins við fyrstu lokun (annars tvítekningar í dálknum).
      if (firstFinal && window.CompanyAttachments && CompanyAttachments.upload) {
        try {
          // 2026-07-29: kind var 'skyrsla' — SAMA tegund og slökkvitækja-
          // úttektarskýrslan notar — svo brunaskýrslan lenti í úttektarskýrslu-
          // reit ársins á skjalaspjaldinu (patch 199) og leit út eins og
          // slökkvitækjaskoðun ársins væri frágengin. Eigin tegund heldur
          // þjónustunum tveimur aðskildum. `noMark` stendur áfram: brunaskoðun
          // má aldrei merkja slökkvitækja-ársskoðunina búna.
          await CompanyAttachments.upload(S.co.id, new File([pdf], fname, { type: 'application/pdf' }),
            { year: yearOf(), kind: 'brunakerfi', noMark: true });
        } catch (e) { console.warn('[bks] grid attach', e); }
      }
      // 🧾 Sjálfvirk reikningsdrög við LOKIÐ (patch 291) — fire-and-forget:
      // stöðvar ALDREI lokunina þótt reikningsstofnun mistakist. Idempotent
      // (291 finnur fyrirliggjandi brunakerfi-reikning félagsins fyrir árið).
      try {
        // 02.12.2026: „Búa til skoðunarskýrslu" á prófílnum (274) býr AÐEINS til skýrsluna — reikningurinn verður til
        // á „Klára — búa til reikning", eins og í slökkvitækjaþjónustunni (opts.anReiknings)
        if (!(opts && opts.anReiknings) && window.BrunakerfiReikningur && BrunakerfiReikningur.onFinal) {
          const mInv = model();
          BrunakerfiReikningur.onFinal({
            co: S.co, year: yearOf(),
            nr: (S.data.meta && S.data.meta.nr) || '',
            dags: (S.data.meta && S.data.meta.dags) || '',
            madur: (S.data.meta && S.data.meta.madur) || '',
            linur: mInv.linur, autoLinur: autoVerdLines(), texti: String((S.data.verd && S.data.verd.texti) || '').trim(),
            verdTotal: mInv.verdTotal, verdGross: mInv.verdGross,
            saleId: (S.data.verd && S.data.verd.sale_id) || null,
            saleNum: (S.data.verd && S.data.verd.sale_num) || null,
            linkSale: async row => {
              if (!S || !S.data) return;
              S.data.verd = S.data.verd || { linur: [] };
              S.data.verd.sale_id = row.id; S.data.verd.sale_num = row.num;
              markDirty(); try { await saveDraft(); } catch (_) {}
            }
          });
        }
      } catch (e) { console.warn('[bks] auto-reikningsdrög', e); }
      if (tengiVilla) {
        toast('PDF vistað — EN skýrslan tengdist ekki skjalinu (' + tengiVilla.slice(0, 80) + '). Ljúktu henni ekki aftur: það býr til tvítekið skjal á félaginu.', true);
      } else {
        toast('PDF vistað á fyrirtækið — græni punkturinn kviknar í yfirlitinu ✓');
      }
      setMode('report');
      try { if (window.BrunakerfiYfirlit && BrunakerfiYfirlit.reload) BrunakerfiYfirlit.reload(); } catch (_) {}
    } catch (e) {
      console.warn('[bks] finalize', e);
      S.status = 'draft';
      toast('Villa við vistun: ' + (e.message || e), true);
    }
    if (btn) { btn.disabled = false; btn.textContent = '✅ Ljúka & vista PDF'; }
  }

  async function closeOverlay() {
    clearTimeout(_autoT);
    if (_dirty && S) { try { await saveDraft(); toast('Drög vistuð sjálfkrafa ✓'); } catch (e) { console.warn('[bks] autosave', e); } }
    const ov = document.getElementById('_bks-overlay'); if (ov) ov.style.display = 'none';
    document.body.style.overflow = '';
    try { if (window.BrunakerfiYfirlit && BrunakerfiYfirlit.reload) BrunakerfiYfirlit.reload(); } catch (_) {}
  }

  // ── opnun ───────────────────────────────────────────────────────────────────
  // 23.12.2026 (Center Hótel Plaza): númerið var 1 + FJÖLDI raða í allri töflunni. Eyðing draga (eða röð frá öðru ári) fækkaði röðunum og
  // næsta skýrsla fékk númer sem var þegar í notkun — 26-0023 er nú á tveimur skýrslum (Hlíðasmári 17 og Plaza), 26-0003 á tveimur. Nú: hæsta
  // númer ÁRSINS + 1, svo númer eru aldrei endurnotuð þótt röð sé eytt.
  // 24.12.2026: sé ekki hægt að lesa töfluna fær skýrslan EKKERT númer í bili. Áður kom það úr klukkunni (26-9xxx) og hefði orðið „hæsta númer" ársins.
  async function nextNr() {
    const yy = String(new Date().getFullYear()).slice(-2);
    try {
      const r = await SB().from('brunakerfi_skyrslur').select('uttekt_nr').like('uttekt_nr', yy + '-%').order('uttekt_nr', { ascending: false }).limit(1000);
      if (!r || r.error) throw (r && r.error) || new Error('ekkert svar');
      // Númerið má slá inn í höndunum: aðeins sniðið ÁÁ-NNNN telur, svo „26-A" endurræsir ekki röðina.
      const haest = (r.data || []).reduce((h, x) => { const m = /^\d{2}-(\d{4})$/.exec(String(x.uttekt_nr || '')); return m ? Math.max(h, +m[1]) : h; }, 0);
      return yy + '-' + String(haest + 1).padStart(4, '0');
    } catch (e) { console.warn('[brunakerfi] næsta númer fékkst ekki', e); return ''; }   // ekkert númer enn; saveDraft reynir aftur
  }
  async function fetchCo(coId) {
    const sb = SB(); if (!sb) return null;
    const r = await sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,simi,farsimi,netfang,"tengiliður"').eq('id', coId).single();
    return (r && r.data) || null;
  }

  function openForm(co, existing) {
    let data = existing ? migrate(existing.data, co) : null;
    if (data && !data.meta) data = null;
    if (data && !data.verd) data.verd = { linur: [] };
    if (data && !data.cNew) data.cNew = { fl: 'Reykskynjarar', numer: '', svaedi: '', teg: 'Vantar', lysing: '' };
    S = { id: existing ? existing.id : null, docId: existing ? (existing.doc_id || null) : null,
      co, status: existing ? existing.status : 'draft', data };
    _dirty = false;
    const ov = ensureOverlay();
    ov.style.display = 'block';
    document.body.style.overflow = 'hidden';
    const go = () => { renderTop(); renderWork(); setMode('work'); savedNote(''); };
    // 27.11.2026: óloki drög sem eru opnuð fá verðlínurnar samræmdar við talda búnaðinn strax (vistast með sjálfvistun)
    let samr = false, munur = [];
    // (drög sem bera enga línu eru ekki fyllt við opnun eina — þau fyllast við fyrstu talningu eða ⚡)
    if (S.data && existing && S.status !== 'final' && S.data.verd && (S.data.verd.linur || []).length) {
      const fyrir = linuStada(S.data.verd.linur);
      try { samr = samraemaNyttS(true); } catch (_) {}
      // 16.12.2026: samræmingin var þögul — drögin breyttust (og vistuðust) án þess að nokkur sæi það. Nú sést hvað breyttist.
      if (samr) munur = linuMunur(fyrir, linuStada(S.data.verd.linur));
    }
    if (S.data) { go(); if (samr) markDirty(); if (munur.length) setTimeout(() => breyttBordi(munur), 300); saekjaHokin(); }
    else nextNr().then(nr => {
      S.data = blank(co, nr); go(); setTimeout(saekjaHokin, 1500);   // eftir að drögin hafa fengið röð
      // 23.10.2026 (Agnar: „ef ég fer til baka úr vinnuham þá sloknar á … þarf að velja eitthvað og ýta á reikna"): ný skýrsla var
      // aðeins til í minni þar til eitthvað breyttist (_dirty) — „Til baka" án breytingar týndi henni og spjaldið sagði aftur
      // „engin skoðun enn". Skoðun sem er HAFIN er vistuð strax sem drög; mistakist það tekur sjálfvistunin við.
      saveDraft().then(() => savedNote('· drög stofnuð ✓')).catch(() => { _dirty = true; scheduleAutosave(); });
    });
  }

  // 23.10.2026: „＋ Byrja skoðun" á fyrirtækjaprófílnum (274) stofnar drögin og FER EKKI inn í vinnuhaminn — prófíllinn sýnir þá
  // línur reiknings strax (fastar línur, ＋ Vara / Þjónusta / Vinna) svo hægt sé að setja verð á keyptan hlut án þess að opna formið.
  // Til er óloki skýrsla ársins → engin ný (tvísmellur, endurtekið „Byrja skoðun"). Vinnuhaminn er áfram á „Halda áfram".
  async function stofnaDrog(co) {
    const sb = SB(); if (!sb) throw new Error('engin gagnabankatenging');
    const ar = new Date().getFullYear();
    const eldri = await sb.from('brunakerfi_skyrslur').select('id,status').eq('fyrirtaeki_id', co.id).eq('year', ar).neq('status', 'final').limit(1);
    if (eldri.error) throw eldri.error;
    if (eldri.data && eldri.data[0]) return { id: eldri.data[0].id, nytt: false };
    const nr = await nextNr();
    const data = blank(co, nr);
    const m = String(data.meta.dags || '').match(/^(\d{4})/);
    const r = await sb.from('brunakerfi_skyrslur').insert({ fyrirtaeki_id: co.id, year: m ? +m[1] : ar, uttekt_nr: nr || null, status: 'draft', data, updated_at: new Date().toISOString() }).select('id').single();
    if (r.error) throw r.error;
    _reports = null;
    return { id: r.data.id, nytt: true };
  }

  async function openFlow(coId) {
    const sb = SB(); if (!sb) return;
    let co = null, reports = [];
    try {
      const [c, r] = await Promise.all([
        fetchCo(coId),
        sb.from('brunakerfi_skyrslur').select('id,year,uttekt_nr,status,doc_id,data,updated_at').eq('fyrirtaeki_id', coId).order('updated_at', { ascending: false })
      ]);
      co = c; reports = (r && r.data) || [];
    } catch (e) { console.warn('[bks] openFlow', e); }
    if (!co) { toast('Fann ekki fyrirtækið', true); return; }
    // netlaus spegill nýrri en gagnagrunnurinn? bjóða endurheimt
    try {
      const mir = JSON.parse(localStorage.getItem('bks_mirror') || 'null');
      if (mir && mir.coId === coId && mir.data) {
        const dbRow = mir.id ? reports.find(x => x.id === mir.id) : null;
        const dbT = dbRow ? new Date(dbRow.updated_at).getTime() : 0;
        if (mir.t > dbT + 5000 && confirm('Ókláruð drög fundust á þessu tæki (vistuðust ekki á netið). Halda áfram með þau?')) {
          openForm(co, { id: mir.id, doc_id: dbRow ? dbRow.doc_id : null, status: 'draft', data: mir.data });
          _dirty = true; scheduleAutosave();
          return;
        }
      }
    } catch (_) {}
    if (!reports.length) { openForm(co, null); return; }
    picker(co, reports);
  }

  function picker(co, reports) {
    let p = document.getElementById('_bks-picker'); if (p) p.remove();
    p = document.createElement('div'); p.id = '_bks-picker';
    p.style.cssText = 'position:fixed;inset:0;z-index:9400;background:rgba(8,12,20,.55);display:flex;align-items:center;justify-content:center;padding:16px';
    const st = s => s === 'final'
      ? '<span style="padding:2px 9px;border-radius:99px;background:#dcf1e4;color:#166b3a;font-size:10.5px;font-weight:800">LOKIÐ</span>'
      : '<span style="padding:2px 9px;border-radius:99px;background:#fdf3d7;color:#8a6100;font-size:10.5px;font-weight:800">DRÖG</span>';
    p.innerHTML =
      '<div style="background:#fff;border-radius:14px;max-width:520px;width:100%;max-height:80vh;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,.4);font-family:-apple-system,\'Segoe UI\',Helvetica,Arial,sans-serif">' +
        '<div style="background:#141619;color:#fff;padding:13px 16px;border-radius:14px 14px 0 0;display:flex;justify-content:space-between;align-items:center">' +
          '<div><div style="font-weight:800;font-size:14.5px">' + esc(co.nafn) + '</div>' +
          '<div style="font-size:11px;color:#8b93a1">Skoðunarskýrslur brunakerfis</div></div>' +
          '<button type="button" id="_bks-p-x" style="background:none;border:0;color:#8b93a1;font-size:20px;cursor:pointer;padding:4px 8px">✕</button></div>' +
        '<div style="padding:14px 16px">' +
          reports.map(r =>
            '<div style="display:flex;align-items:center;gap:10px;padding:10px 4px;border-bottom:1px solid #eef0f3">' +
              st(r.status) +
              '<div style="flex:1;min-width:0"><div style="font-weight:700;font-size:13.5px">Úttekt ' + esc(r.uttekt_nr || '—') + ' · ' + esc(r.year || '') + '</div>' +
              '<div style="font-size:11px;color:#8b93a1">breytt ' + esc(String(r.updated_at || '').slice(0, 10)) + '</div></div>' +
              '<button type="button" data-open="' + r.id + '" style="padding:7px 14px;border-radius:8px;border:0;background:#2a78d6;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer">Opna</button>' +
              (r.status !== 'final' ? '<button type="button" data-del="' + r.id + '" style="width:32px;height:32px;border-radius:8px;border:1px solid #efb9ab;background:#fff;color:#c93c1d;font-weight:800;cursor:pointer">🗑</button>' : '') +
            '</div>').join('') +
          '<button type="button" id="_bks-p-new" style="margin-top:14px;width:100%;padding:12px;border-radius:10px;border:0;background:#1f8a4c;color:#fff;font-size:14px;font-weight:800;cursor:pointer">＋ Ný skoðunarskýrsla</button>' +
        '</div></div>';
    document.body.appendChild(p);
    const close = () => p.remove();
    p.addEventListener('click', e => { if (e.target === p) close(); });
    p.querySelector('#_bks-p-x').addEventListener('click', close);
    p.querySelector('#_bks-p-new').addEventListener('click', () => { close(); openForm(co, null); });
    p.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => {
      const r = reports.find(x => x.id === b.dataset.open); close(); openForm(co, r);
    }));
    p.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Eyða þessum drögum?')) return;
      // 17.09.2026: .delete() kastar ekki — catch-ið keyrði aldrei. Mistækist
      // eyðingin (t.d. RLS) lokaðist glugginn og opnaðist aftur með drögin enn
      // á sínum stað, án nokkurrar skýringar. Nú er sagt af hverju.
      const del = await SB().from('brunakerfi_skyrslur').delete().eq('id', b.dataset.del);
      if (del && del.error) {
        console.warn('[bks] eyða drögum', del.error);
        alert('Drögin eyddust EKKI — þau eru enn í listanum.\n\n' + (del.error.message || ''));
        try { if (window.logProblem) window.logProblem('bks_drog_delete_failed', String(del.error.message || del.error).slice(0, 160)); } catch (_) {}
        return;
      }
      _reports = null; close(); openFlow(co.id);
    }));
  }

  // ── „📋 Skýrsla"-hnappur + hlekkja-lagfæring á yfirlitið (272) ─────────────
  async function loadReportIndex() {
    if (_reports && Date.now() - _repAt < 60000) return _reports;
    try {
      const sb = SB(); if (!sb) return {};
      const r = await sb.from('brunakerfi_skyrslur').select('fyrirtaeki_id,status');
      const m = {};
      ((r && r.data) || []).forEach(x => {
        const o = m[x.fyrirtaeki_id] || (m[x.fyrirtaeki_id] = { draft: 0, final: 0 });
        o[x.status === 'final' ? 'final' : 'draft']++;
      });
      _reports = m; _repAt = Date.now();
    } catch (_) { _reports = _reports || {}; }
    return _reports;
  }

  // „🏷 Verðlisti"-hnappur í síu-röð yfirlitsins — sami ritill og í forminu;
  // skýrslurnar sækja sjálfgefin verð í ÞENNAN lista (app_settings).
  function injectListButton(root) {
    if (root.querySelector('#_bks-vl-btn')) return;
    const chips = root.querySelectorAll('._bky-filter');
    const last = chips[chips.length - 1];
    if (!last || !last.parentNode) return;
    const b = document.createElement('button');
    b.id = '_bks-vl-btn'; b.type = 'button';
    b.textContent = '🏷 Verðlisti';
    b.title = 'Verðlisti brunakerfis-skoðana — skýrslurnar sækja sjálfgefin verð hingað';
    b.style.cssText = 'padding:6px 12px;border-radius:99px;border:1px solid #cbd5e1;background:#fff;color:#334155;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer';
    b.addEventListener('click', () => openPriceEditor(null));
    last.parentNode.insertBefore(b, last.nextSibling);
  }

  function decorate() {
    const root = document.getElementById('_bky-root'); if (!root) return;
    injectListButton(root);
    // 2026-08-14 (ósk Agnars, skjáskot): „📋 Skýrsla"-hnappurinn af listaröðunum
    // — röðin sjálf opnar fyrirtækjasíðuna þar sem skýrsluflæðið er áfram
    // aðgengilegt (og Verðlisti-hnappurinn í hausnum stendur). Hreinsum líka
    // hnappa sem eldri render skildi eftir.
    root.querySelectorAll('tr._bky-row ._bks-btn').forEach(b => b.remove());
    // Eldri HTML-skýrslur í storage þjónast sem text/plain hjá Supabase →
    // beina þeim í /api/skyrsla-proxy. PDF-skjöl opnast beint (engin umskrift).
    root.querySelectorAll('a[href*="/samningar/brunakerfi-skyrslur/"]').forEach(a => {
      const part = (a.getAttribute('href') || '').split('/samningar/')[1];
      if (!part || !/\.html?(\?|$)/i.test(part)) return;
      try { a.href = '/api/skyrsla-proxy?p=' + encodeURIComponent(decodeURIComponent(part)); } catch (_) {}
    });
    // Drive-hlekkir spyrja „Select an account" í hvert sinn í símum með marga
    // Google-reikninga (kvörtun Agnars) → beina á brunahólf /api/skjal sem
    // streymir PDF-inu með server-OAuth, engin innskráning.
    root.querySelectorAll('a[href^="https://drive.google.com/file/d/"]').forEach(a => {
      const m = (a.getAttribute('href') || '').match(/\/file\/d\/([^/?#]+)/);
      if (m) a.href = 'https://brunaholf.netlify.app/api/skjal?id=' + m[1];
    });
  }

  function watch() {
    const v = document.getElementById('view-brunakerfi-yfirlit');
    if (!v) { setTimeout(watch, 900); return; }
    if (v.__bksWatched) return;
    v.__bksWatched = true;
    new MutationObserver(() => decorate()).observe(v, { childList: true, subtree: true });
    decorate();
  }
  function boot() { watch(); setTimeout(watch, 2500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  // ── B26 (30.09.2026, Agnar: „Aflæsa skýrslu … haka við beint af skjá og breyta tölum") ─────────────────────
  // Blaðið sjálft (reportInner) fyrir hvaða skýrslu sem er, ÁN þess að opna yfirlagið — 274 teiknar það í vinstra
  // spjaldinu og gerir reitina virka. S er lánað í eina umferð og skilað; ensureOverlay tryggir að R_CSS sé komið.
  function stateFor(co, row) {
    let data = row && row.data ? migrate(row.data, co) : null;
    if (!data || !data.meta) return null;
    if (!data.verd) data.verd = { linur: [] };
    return { id: row.id, docId: row.doc_id || null, co, status: row.status || 'draft', data };
  }
  function renderSheet(co, row) {
    const st = stateFor(co, row); if (!st) return '';
    ensureOverlay();
    const prev = S; S = st; _sheetMode = true;
    try { return reportInner(); } finally { S = prev; _sheetMode = false; }
  }
  // Lokin skýrsla breytt í aflæstu blaði → sama leið og „Ljúka & vista PDF": vistar, endurgerir PDF-ið og skjalaröðina.
  async function rebuildPdf(co, row, opts) {
    const st = stateFor(co, row); if (!st) return false;
    const prev = S; S = st;
    try { await finalize(null, opts); return S.status === 'final'; }
    catch (e) { toast('PDF endurgerðist EKKI: ' + ((e && e.message) || e), true); return false; }
    finally { if (prev && prev !== st) S = prev; }
  }
  // 01.10.2026: PDF-ið eitt og sér (blob) fyrir hvaða skýrslu sem er — vistar EKKERT, snertir hvorki skjöl né
  // reikningsdrög. Til að skoða/prófa útlit PDF-sins án „Ljúka & vista" (sem endurgerir skjalið og drögin).
  async function pdfBlob(co, row) {
    const st = stateFor(co, row); if (!st) return null;
    const prev = S; S = st;
    try { return await buildPdfBlob(); } finally { S = prev; }
  }
  // 274 (reikningslínur á fyrirtækjasíðunni): verðlistinn með tegund, og línur sem „Þar af nýtt" kallar á í
  // tiltekinni skýrslu (vara tengd „Nýtt: …" × fjöldi nýrra). Les aðeins; vistar ekkert.
  function verdlistiMedTegund() { return priceItems().map(it => ({ name: it.name, price: it.price, link: it.link || '', teg: it.teg || tegAgiskun(it.name) })); }
  function nyttLinur(co, row) {
    const st = stateFor(co, row); if (!st) return [];
    const prev = S; S = st;
    try { return autoVerdLines(it => erNytt(it.link)); } finally { S = prev; }
  }
  // Samræmir verðlínur skýrslu (row.data — sama hlutur, breytt á staðnum) við „Þar af nýtt". Vistar EKKI.
  // medSkodun = true aðeins þar sem búnaður skýrslunnar var að breytast (vistun blaðsins í 274), ekki við hleðslu
  function samraemaNytt(co, row, medSkodun) {
    if (!row || !row.data) return false;
    const st = stateFor(co, row); if (!st) return false;
    const prev = S; S = st;
    try { return samraemaNyttS(!!medSkodun); } finally { S = prev; }
  }
  // 14.10.2026: priceItems + savePriceItems opin svo 410 (Brunak. verð-glugginn í Vörur og þjónusta) geti breytt
  // verðum beint í listanum — sama geymsla, sami úreldingarvörður (Agnar: „fyrri listinn ætti að geta breytt verðunum").
  // 02.12.2026 „Endurreikna verð" (274, sama heiti og í slökkvitækjaþjónustunni): skoðunarlínur og fastar línur settar
  // upp á nýtt úr búnaðinum og verðlistanum; línur sem notandinn skrifaði sjálfur (ekki í verðlistanum) standa.
  // Breytir row.data á staðnum, vistar EKKI. Skilar fjölda lína.
  function endurreikna(co, row) {
    if (!row || !row.data) return 0;
    const st = stateFor(co, row); if (!st) return 0;
    const prev = S; S = st;
    try {
      const nyjar = autoVerdLines().map(l => Object.assign({ afsl: '' }, l));
      if (!nyjar.length) return 0;
      const lyklar = nyjar.map(l => lidLykill(l.name));
      const verdlisti = priceItems().map(it => lidLykill(it.name));
      const eigin = ((S.data.verd && S.data.verd.linur) || []).filter(l => l && !l.sjalfLink && !l.sjalfNytt && String(l.name || '').trim() && lyklar.indexOf(lidLykill(l.name)) < 0 && verdlisti.indexOf(lidLykill(l.name)) < 0);
      S.data.verd = S.data.verd || { linur: [] };
      S.data.verd.linur = nyjar.concat(eigin); S.data.verd.sleppt = [];
      radaLinum(S.data.verd.linur);
      return S.data.verd.linur.length;
    } finally { S = prev; }
  }
  window.BrunakerfiSkyrsla = { adstod: adstodVidvaranir, linuMunur, linuStada, openFlow, openForm, stofnaDrog, endurreikna, openPriceEditor, renderSheet, skjalHtml, rebuildPdf, pdfBlob, verdlistiMedTegund, nyttLinur, tegAgiskun, samraemaNytt, merkjaSleppt, radaLinum, priceItems, savePriceItems };
  console.log('[patch-273] Brunakerfi skoðunarskýrsla v2 (PDF + verð) installed');
})();
/* === END BRUNAKERFI SKOÐUNARSKÝRSLA === */
