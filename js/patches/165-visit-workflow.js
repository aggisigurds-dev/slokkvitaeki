/* === VISIT WORKFLOW v1 ===
 *
 * "Klára heimsókn" / "End-of-visit" workflow on the company-detail page.
 *
 * After the technician has ticked Áætlað (Hleðsla/Yfirferð/Sleppa) on each
 * unit, this patch lets them finish the visit with one click:
 *
 *   1. Show a confirmation summary (totals, # serviced units, drive cost).
 *   2. On confirm:
 *      • Update each serviced unit's last_insp + next_insp (framkvæmdarmánuður → 12 mán síðar; 129 SlokkVisitDate.skodun).
 *      • Confirm the device list and create the year's úttektarskýrsla if missing (16.12.2026).
 *      • Insert a sale row in `solur` capturing the line items.
 *      • Open the invoice for printing (SalaInvoice.renderFromSale).
 *      • Clear the local trip state so the next visit starts blank.
 *      • Reload the company detail to show fresh next-inspection dates.
 *
 * Reuses patch 129's pricing engine (window.recomputeCompanyTotalCost) and
 * patch 131's per-unit choices (window.UnitServicePicker).
 */
(() => {
  if (window.__visitWorkflowInstalled) return;
  window.__visitWorkflowInstalled = true;

  const CHOICE_KEY = 'slokk_trip_';

  function getCompanyId() {
    const main = document.getElementById('companies-main');
    if (!main) return null;
    // 2026-06: stable data-co-id first (see patch 129).
    const idEl = main.querySelector('[data-co-id]:not(._cat-section)');
    if (idEl) { const v = idEl.getAttribute('data-co-id'); if (v && /^\d+$/.test(v)) return +v; }
    const editBtn = main.querySelector('button._co-edit-anchor[onclick*="Companies.openEdit"]') || main.querySelector('button[onclick*="Companies.openEdit"]');
    if (!editBtn) return null;
    const m = editBtn.getAttribute('onclick').match(/openEdit\((\d+)/);
    return m ? +m[1] : null;
  }
  function getCompanyName() {
    // 1. Preferred: read from Companies.list (same source patch 129 uses)
    if (window.Companies && Array.isArray(Companies.list)) {
      const id = getCompanyId();
      const c = id ? Companies.list.find(x => x.id === id) : null;
      if (c && c.nafn) return c.nafn;
    }
    // 2. Fallback: DOM heading scan with broader selectors
    const main = document.getElementById('companies-main');
    if (!main) return null;
    const heading = main.querySelector('h1, h2, .company-name, [style*="font-size:21px"], [style*="font-size: 21px"], [style*="font-size:22px"], [style*="font-size: 22px"]');
    if (heading) {
      const t = heading.textContent.trim();
      if (t) return t;
    }
    return null;
  }
  // DB fallback when we have an id but no name in memory.
  async function fetchCompanyName(coId) {
    if (!coId) return null;
    const sb = window.DB && window.DB.sb;
    if (!sb) return null;
    try {
      const r = await sb.from('fyrirtaeki').select('nafn').eq('id', coId).maybeSingle();
      return r && r.data ? r.data.nafn : null;
    } catch (_) { return null; }
  }
  function loadTrip(coId) {
    try { return JSON.parse(localStorage.getItem(CHOICE_KEY + coId) || '{}'); }
    catch (_) { return {}; }
  }
  // 2026-08-30: 165 hafði engan skrif-hjálpara — aðeins clearTrip skrifaði, og
  // hún skrifaði AÐEINS tóman búk. Frágangur heimsóknar þarf að geta MERKT
  // ferðina kláraða án þess að henda henni (sjá skref 3 í completeVisit).
  // 227 speglar hvert setItem í skýið, svo þetta berst milli véla af sjálfu sér.
  function saveTrip(coId, st) {
    try { localStorage.setItem(CHOICE_KEY + coId, JSON.stringify(st || {})); }
    catch (_) {}
  }
  // 24.12.2026: opnun prófíls skrifaði sjálfgefna undirritandann í ferðina, líka á heimsókn sem var þegar rukkuð, og 227
  // sendi alla ferðina í skýið. Nú SÉST nafnið í valinu en vistast fyrst þegar notandi velur það, vistar eða klárar.
  // Vistað nafn ræður alltaf. „— velja —" er skýrt val um ekkert nafn og stöðvar frágang áfram.
  const undirritunCanon = (n) => ((window.UttektUndirritun && UttektUndirritun.canon) || ((x) => (x === 'Bjarndís' ? 'Bjarndís Helenudóttir' : x)))(String(n || '').trim());
  const undirritendur = () => (window.UttektUndirritun && UttektUndirritun.listi) || ['Agnar Sigurðsson', 'Bjarndís Helenudóttir', 'Brynjar'];
  function syndUndirritun(coId) {
    const geymt = undirritunCanon((loadTrip(coId) || {}).undirritun);
    if (geymt) return geymt;
    const sel = document.getElementById('_vw-undirritun');
    return (sel && sel.dataset.undirCo === String(coId)) ? String(sel.value || '').trim() : '';
  }
  function vistaSyndaUndirritun(coId) {
    const st = loadTrip(coId) || {}, nafn = syndUndirritun(coId);
    if (nafn && nafn !== st.undirritun) { st.undirritun = nafn; saveTrip(coId, st); }
    return nafn;
  }
  // Talan sem kostnaðartaflan (129) SÝNIR núna. Rukkuð heimsókn (_invoice) heldur sinni vistuðu tölu, svo ný rukkun á henni
  // þarf að bera sig saman við skjáinn en ekki við gamla reikninginn.
  const syndTala = (coId) => { const s = window.CtcSyndTala; return (s && s.coId === String(coId)) ? s.computed : null; };
  // 2026-07-29 (Agnar: „finnst ársskoðunar svæðið mjög óöruggt"): frágangur
  // heimsóknar hreinsaði ALLT trip-state-ið — líka reitina sem starfsmaðurinn
  // hafði slegið inn (Skoðunaraðili, Framkvæmd, Dags., athugasemdir, texti á
  // reikning). Patch 227 breytti removeItem í ský-legstein, svo textinn hvarf
  // á ÖLLUM tækjum og varð ekki endurheimtur. Það er tapaður innsláttur, ekki
  // bara óþægindi.
  //
  // Nú er hreinsunin markviss: TÆKJAVALIÐ (units/afsláttarlínur/aukalínur) á að
  // núllast — heimsóknin er búin — en RITAÐIR REITIR lifa áfram. Þeir eru
  // hvort eð er réttir fyrir næstu heimsókn (sami skoðunaraðili, sami mánuður)
  // og starfsmaðurinn breytir þeim frekar en að slá þá inn upp á nýtt.
  const KEEP_FIELDS = ['skodunaradili', 'undirritun', 'skodun_manudur', 'skodun_ym', 'skodun_dagsetning',
                       'athugasemdir_skyrsla', 'athugasemdir', 'invoice_text'];
  // 2026-08-17 (CRITICAL, staðfest í agent-villuleit): keep-skrifið eitt og sér
  // hreinsaði skýið ALDREI — deepMerge (85 + server) EYÐIR ekki lyklum, svo
  // units/extras/notes/lás/hök gömlu heimsóknarinnar sátu áfram í skýinu með
  // fersku _ts og gengu aftur á hinum vélunum (draugur 2026-07-08 endurvakinn:
  // næsta heimsókn rukkaði gömlu línurnar). Búk-lyklarnir fá því EXPLICIT null
  // (client-deepMerge skrifar null í gegn = eyðing í reynd) og lás/hök fá
  // false/[] svo applyCloud-speglunin (227) taki lásinn og hökin af öllum vélum.
  const CLEAR_BODY = {
    units: null, extras: null, notes: null, computed: null, discount_pct: null,
    drive: null, driveQty: null, skyrslugerd: null, line_disc: null, line_price: null,
    _locked: false, _doneIds: []
  };
  function clearTrip(coId) {
    try {
      let keep = {};
      try {
        const st = JSON.parse(localStorage.getItem(CHOICE_KEY + coId) || '{}') || {};
        KEEP_FIELDS.forEach(k => { if (st[k] !== undefined && st[k] !== null && st[k] !== '') keep[k] = st[k]; });
      } catch (_) { keep = {}; }
      // Alltaf setItem með keep + tæmdum búk — removeItem-legsteinninn dugði
      // ekki: keep-skrif á eftir honum (eða computed-skrif 129) af-legsteinaði
      // hann og skýja-mergið hélt gamla búknum. Tæming með null-um er
      // idempotent og virkar eins á allar vélar.
      localStorage.setItem(CHOICE_KEY + coId, JSON.stringify(Object.assign({}, CLEAR_BODY, keep)));
    } catch (_) {
      try { localStorage.removeItem(CHOICE_KEY + coId); } catch (__) {}
    }
  }
  function todayIso() { return new Date().toISOString().slice(0, 10); }
  // YYYY-MM-DD → DD.MM.YYYY for the printed "Vegna heimsókn" reference line.
  function isoToDDMM(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : String(iso || '');
  }
  function addMonthsIso(iso, months) {
    const d = new Date(iso);
    d.setMonth(d.getMonth() + months);
    return d.toISOString().slice(0, 10);
  }
  function fmtKr(n) {
    return Math.round(Number(n) || 0).toLocaleString('is-IS') + ' kr';
  }
  // 2026-06-09: build the renderFromSale reference + date options from the
  // custom inspection date (patch 129's SlokkVisitDate). When a month is set
  // the left-side reference reads "Framkvæmd í Maí 2026" and the right-side
  // "Dagsetning:" uses the exact typed date; otherwise we keep the legacy
  // "Vegna heimsókn DD.MM.YYYY" line and today's date.
  // 17.12.2026 (Agnar: „Alltaf setja á reikninginn mánuðinn og árið sem ársþjónustan/skýrslan segir til um“): „Vegna“-línan á
  // úttektarreikningi er ALLTAF „ársskoðunar á slökkvitækjum í <mánuður> <ár>“ — mánuðurinn og árið koma úr framkvæmdarmánuðinum sem
  // skýrslan fær (SlokkVisitDate), ekki úr reikningsdeginum. Heitið er skrifað rétt og með lágstöfum („mai“ → „maí“). Skrifi notandinn
  // eigin „Texta á reikning“ ræður hann (án forskeytisins „Vegna“ — prentarinn bætir því við).
  const _MAN_LAG = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
  function vegnaSkodunar(vd, today) {
    const eigin = vd && String(vd.invoice_text || '').trim().replace(/^vegna\s+/i, '');
    if (eigin) return eigin;
    const SVD = window.SlokkVisitDate;
    let man = (vd && vd.manudur && SVD && SVD.manadarheiti) ? SVD.manadarheiti(vd.manudur) : '';
    const t = new Date((today || todayIso()) + 'T12:00:00');
    let arDags = 0;
    // 21.12.2026 (Stakkholt): enginn mánuður valinn en skoðunardagur sleginn inn („22/07/2026“) → mánuður og ár dagsins ráða, sama og á skýrslunni (168).
    if (!man && vd && vd.dags && SVD && SVD.manudurUrDags) { const d = SVD.manudurUrDags(vd.dags); if (d) { man = d.manudur; arDags = d.ar; } }
    if (!man) man = _MAN_LAG[(isNaN(t) ? new Date() : t).getMonth()];
    const ar = arDags || ((vd && +vd.year >= 2000 && +vd.year <= 2100) ? +vd.year : (isNaN(t) ? new Date() : t).getFullYear());
    return 'ársskoðunar á slökkvitækjum í ' + man + ' ' + ar;
  }
  // 21.12.2026 (Agnar, Stakkholt: „það þarf víst alltaf að senda reikninginn daginn í dag, upp á bókhaldsreglur, þó svo vinnan sé gerð í júlí“):
  // DAGSETNING REIKNINGSINS ER ALLTAF DAGURINN Í DAG — skoðunardagurinn sem skrifaður er í „Dags.“ er aðeins fyrir tækin og skýrsluna og fer aldrei
  // á reikninginn (áður yfirskrifaði hann „Dagsetning:“ með 22/07/2026). Hvenær verkið var unnið stendur í „vegna“-línunni (mánuður og ár).
  function visitInvoiceOpts(vd, today) {
    return {
      vegnaRaw: 'Vegna ' + vegnaSkodunar(vd, today)
    };
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  // Canonical invoice totals computed straight from the line items — the SAME
  // math SalaInvoice uses to PRINT the bill (subEx = Σ qty·einingaverð,
  // vsk = Σ línu·vsk%, samtals = subEx + vsk). Storing these on the sale keeps
  // the saved totals identical to the printed/PDF invoice.
  //
  // Replaces the old DOM-scrape (readTotalsFromSection) that read patch 129's
  // summary block: in a since-replaced layout it captured the VSK figure as the
  // grand total, so heimsóknir were saved with vsk_upphaed=0 and
  // samtals = án-vsk × 0,24 (the VAT amount) instead of án-vsk + vsk.
  function totalsFromLinur(linur, discountPct) {
    let subEx = 0, vsk = 0;
    (linur || []).forEach(l => {
      const qty  = Number(l.qty) || 0;
      const unit = Number(l.unit_price_ex_vat) || 0;
      const pct  = (l.vsk_pct == null ? 24 : Number(l.vsk_pct)) || 0;
      const lineEx = qty * unit;
      subEx += lineEx;
      vsk   += lineEx * pct / 100;
    });
    // 2026-07-08 (afsláttar-úttekt): heildar-afslátturinn (%) úr patch-129
    // töflunni var áður HVERGI lesinn á reikningsleiðinni — taflan sýndi
    // afslegna samtölu en salan vistaðist á fullu verði með afslattur:0.
    // Sama stærðfræði og taflan (129: netto = brúttó × (1−g%)). Geymt í
    // `afslattur` (kr m. vsk af lokaverði, gross) + samtals = brúttó − afsl —
    // POS-venjan, sem SalaInvoice/PDF (case C) prenta rétt. VSK tekur
    // afgangs-aurinn svo upphaed_an_vsk + vsk_upphaed === samtals alltaf.
    const g = Math.max(0, Math.min(100, Number(discountPct) || 0));
    const gross = subEx + vsk;
    const afsl  = g > 0 ? Math.round(gross * g / 100) : 0;
    const total = Math.round(gross) - afsl;
    const ex    = Math.round(subEx * (1 - g / 100));
    return { subEx: ex, vsk: total - ex, total, afslattur: afsl };
  }

  // Pull all visible unit-rows + their Áætlað choice. Returns line summaries
  // by (type, size, kind) so we can build invoice lines + know which uttaeki
  // ids need next_insp bumped.
  async function collectVisit(coId, coNafn) {
    const sb = window.DB && window.DB.sb;
    if (!sb) throw new Error('Engin nettenging');
    const trip = loadTrip(coId);
    const choices = trip.units || {};
    // Fetch live unit list
    // 2026-09-08: sótti ÁÐUR aðeins á `client`-nafni. Tæki með rétt
    // `fyrirtaeki_id` en staðnað nafn datt út — og þetta fall byggir LÍNUR
    // REIKNINGSINS og ræður hvaða tæki fá nýja skoðunardagsetningu. Kúnninn var
    // því rukkaður fyrir færri tæki en unnið var við. Auðkennið ræður; nafnið
    // sækir aðeins munaðarlausar raðir (fyrirtaeki_id NULL) svo systkinastaður
    // með sama nafni dragist aldrei inn.
    const VELJA = 'id,serial,type,size,client,status,last_insp,next_insp,fyrirtaeki_id';
    const q1 = (coId != null)
      ? await sb.from('uttaeki').select(VELJA).eq('fyrirtaeki_id', coId)
      : await sb.from('uttaeki').select(VELJA).eq('client', coNafn);
    if (q1.error) throw q1.error;
    let units = q1.data || [];
    if (coId != null && coNafn) {
      const q2 = await sb.from('uttaeki').select(VELJA).eq('client', coNafn).is('fyrirtaeki_id', null);
      if (!q2.error && q2.data) {
        const seen = new Set(units.map(u => u.id));
        q2.data.forEach(u => { if (!seen.has(u.id)) units.push(u); });
      }
    }
    // 2026-09-08: úrelt tæki voru ekki síuð út — þau gátu ratað í reikninginn
    // og fengið nýja skoðunardagsetningu þótt þau séu farin. 129/168 sía þau
    // þegar (NONBILL); þessi leið gerði það ekki.
    // 23.12.2026: ónýtt tæki er líka farið. Það er rukkað í töflunni (129, „Ónýtt" á yfirferðarverði) sem línurnar eru lesnar
    // úr, en fær enga nýja skoðunardagsetningu og er ekki á skýrslunni („Í lagi: Já") — áður taldist það þjónustað hér.
    units = units.filter(u => !taekiUrNotkun(u.status));
    const servicedIds = [];
    const grouped = {}; // {type|size|kind: count}
    // 2026-08-05 (Agnar: refused to finish an invoice for a visit that was
    // 100% brand-new installs at Engjasel 3 — "engin tæki merkt"): patch 131's
    // "Nýtt" choice is stored as 'nyitt', but this only ever counted
    // 'hledsla'/'yfirferd' as serviced. A visit installing only new units has
    // neither, so servicedIds stayed empty and blocked "Klára heimsókn" even
    // though real billable work (the new units) was done.
    for (const u of units) {
      const ch = choices[u.id] || 'yfirferd'; // safe default
      if (ch !== 'hledsla' && ch !== 'yfirferd' && ch !== 'nyitt') continue;
      servicedIds.push(u.id);
      const k = (u.type || '—') + '|' + (u.size || '') + '|' + ch;
      grouped[k] = (grouped[k] || 0) + 1;
    }
    // 2026-08-18: sjálfgildin koma nú úr EINNI heimild (window.SlokkVisitDefaults,
    // sett í patch 129) svo reikningurinn og kostnaðartaflan geti ekki sagt
    // sitt hvað. Fallback-tölurnar hér eru aðeins öryggisnet ef 129 hefur ekki
    // hlaðist — collectVisit keyrir við notanda-smell, löngu eftir hleðslu, svo
    // í reynd ræður alltaf 129-heimildin.
    const _D = window.SlokkVisitDefaults || { akstur: 3600, driveQty: 1, skyrslugerd: 4600 };
    return {
      units,
      servicedIds,
      grouped,
      drive:       (trip.drive       != null) ? +trip.drive       : _D.akstur,
      driveQty:    (trip.driveQty    != null) ? Math.max(0, +trip.driveQty) : _D.driveQty,
      skyrslugerd: (trip.skyrslugerd != null) ? +trip.skyrslugerd : _D.skyrslugerd,
      skodunaradili: (trip.skodunaradili || '').trim(),
      // 2026-05-21: manual line items added via "+ Bæta við vöru eða þjónustu"
      extras:      Array.isArray(trip.extras) ? trip.extras : [],
      // 2026-07-08: heildar-afsláttur (%) úr patch-129 töflunni — var áður
      // aldrei lesinn hér, svo reikningurinn varð hærri en taflan lofaði.
      // 2026-08-17 (Vélrás — afsláttur týndist AFTUR): fyrirtækja-fallbackið
      // (fyrirtaeki.afslattur_pct sjálfgefið, sett í töfluna 2026-07-29) var
      // BARA í 129 en ekki hér — taflan sýndi −20%, reikningurinn 0%. Nú les
      // SAMA fall og taflan notar (window.CtcDiscount, skilgreint í 129);
      // gamla tjáningin stendur sem varaleið ef 129 er ekki hlaðið.
      discount_pct: (window.CtcDiscount && window.CtcDiscount.effectivePct)
        ? window.CtcDiscount.effectivePct(coId, trip)
        : Math.max(0, Math.min(100, Number(trip.discount_pct) || 0)),
      // Samtalan sem taflan SÝNDI notandanum (129 vistar computed.total á
      // hverjum render) — varðan í forskoðuninni ber reikninginn saman við hana.
      table_total: ((c) => (c && isFinite(+c.total)) ? Math.round(+c.total) : null)((trip._invoice && syndTala(coId)) || trip.computed || syndTala(coId))
    };
  }

  // 2026-05-20: scrape priced rows from the green Heildarkostnaður table.
  // Uses the visible product name + per-stk price + vsk% so the previewed
  // invoice lines match the cost table EXACTLY (instead of zero-price stubs).
  // Texti töflureits án stjórntækja: hlekkir (✎ tenging / ✎ setja verð), viðvaranir og táknspann falla
  // burt, og það sem eftir stendur er hreinsað af táknum sem reikningsletur eiga ekki (✎ ⚠ ● o.fl.).
  function hreinnTexti(el) {
    const k = el.cloneNode(true);
    k.querySelectorAll('a,button,[data-ctc-teng],[data-ctc-vara],[title^="Skráð verðtenging"]').forEach(x => x.remove());
    k.querySelectorAll('span').forEach(x => { if (/verð vantar/i.test(x.textContent || '')) x.remove(); });
    return String(k.textContent || '').replace(/[☀-➿️]/g, '').replace(/\s+/g, ' ').trim();
  }
  function scrapeCostRows() {
    const section = document.getElementById('_ctc-section');
    if (!section) return [];
    const out = [];
    const trs = section.querySelectorAll('table tbody tr');
    trs.forEach(tr => {
      // Skip Skýrslugerð / Akstur rows (they have the inline inputs)
      if (tr.querySelector('#_ctc-skyrslu') || tr.querySelector('#_ctc-drive')) return;
      const tds = tr.querySelectorAll('td');
      if (tds.length < 6) return;
      // Skip the "Sleppt" greyed-out rows (they have colspan=3 in cells 3-5)
      if (/sleppt/i.test(tds[2] && tds[2].textContent || '')) return;
      const firstTd = tds[0];
      const sub = firstTd.querySelector('div');
      // 21.10.2026 (Agnar, R-001186: „Yfirferð · Léttvatnstæki 6L. yfirferð ✎" á reikningi — Payday-letrið á
      // ekki ✎ svo öll línan féll í varaletur): vöruheitið er lesið úr undirlínunni sem síðan 14.10 ber líka
      // ✎-hlekkinn á tenginguna (129 tengHnappur), „⚠ Verð vantar ✎ setja verð" og skráð-punktinn. Hlekkir og
      // viðvaranir eru stjórntæki töflunnar, ekki texti reikningsins — lesum heitið án þeirra.
      const productName = sub ? hreinnTexti(sub) : '';
      const headLine = firstTd.firstChild && firstTd.firstChild.textContent
        ? firstTd.firstChild.textContent.trim()
        : firstTd.textContent.replace(productName, '').trim();
      const qty = parseInt((tds[1].textContent || '').trim().replace(/[^0-9]/g, ''), 10) || 0;
      if (qty === 0) return;
      const kindLabel = (tds[2].textContent || '').trim();
      // 2026-05-20: Strip every non-digit character. This is locale-agnostic —
      // "7.000 kr", "7,000 kr", "7 000 kr" all collapse to "7000". Previous
      // attempt used parseFloat after a dot-strip + comma-to-dot, which broke
      // on Chrome's "7,000" output (parseFloat treated . as decimal → 7).
      // 2026-07-31: PER STK er nú ritanlegur reitur (patch 129 line_price) —
      // lesa gildið úr ._ctc-line-price ef hann er til, annars gamla textinn.
      const priceInp = tds[3].querySelector('._ctc-line-price');
      const unitPrice = priceInp
        ? (parseInt(String(priceInp.value).replace(/[^0-9]/g, ''), 10) || 0)
        : (parseInt((tds[3].textContent || '').replace(/[^0-9]/g, ''), 10) || 0);
      const vskPct = parseInt((tds[4].textContent || '').replace(/[^0-9]/g, ''), 10) || 24;
      // 2026-07-08: afsláttur (%) á hvern lið — lesinn úr Afsl.-reitnum (patch 129).
      // Reikningslínan fær AFSLÁTTAÐ einingaverð (round(verð×(1−d%)) — sama
      // stærðfræði og taflan) og „ · −X% afsl." í lýsinguna svo hann sjáist.
      // 24.11.2026: unitPrice er þegar heiltala úr reitnum; námundum samt svo
      // sama fall og 129 discUnitOf (round áður en ×(1−d%)) gildi líka hér.
      const discInp = tr.querySelector('._ctc-line-disc');
      const discPct = discInp ? Math.max(0, Math.min(100, parseFloat(String(discInp.value).replace(',', '.')) || 0)) : 0;
      const unitKr = Math.round(Number(unitPrice) || 0);
      const billedUnit = discPct > 0 ? Math.round(unitKr * (1 - discPct / 100)) : unitKr;
      const desc = (kindLabel ? kindLabel + ' · ' : '') + (productName || headLine) +
        (discPct > 0 ? ' · −' + discPct + '% afsl.' : '');
      out.push({ desc, qty, unit_price_ex_vat: billedUnit, vsk_pct: vskPct });
    });
    return out;
  }

  function buildLinur(visit, costRows) {
    // Prefer the scraped, priced rows. Fall back to the legacy 0-price rows
    // only if scraping somehow yielded nothing (e.g. _ctc-section missing).
    const linur = costRows.length ? costRows.slice() : (function () {
      const arr = [];
      Object.entries(visit.grouped).forEach(([k, n]) => {
        const [type, size, kind] = k.split('|');
        arr.push({
          desc: (kind === 'hledsla' ? 'Hleðsla' : 'Yfirferð') + ' · ' + type + ' ' + size,
          qty: n, unit_price_ex_vat: 0, vsk_pct: 24
        });
      });
      return arr;
    })();
    // 2026-05-21: Manual extras come BEFORE the Skýrslugerð/Akstur lines so
    // they sit with the equipment items on the printed invoice.
    if (Array.isArray(visit.extras)) {
      visit.extras.forEach(e => {
        const q = Math.max(0, Number(e.qty) || 0);
        if (q === 0) return;
        // 2026-07-08: afsláttur (%) á extra-línu (disc_pct úr patch 129) — sama
        // meðferð og þjónustulínur: afsláttað einingaverð + merking í lýsingu.
        // 24.11.2026: extras geta borið aura-float úr verðlista (Skilti 1362.9);
        // námunda í krónur fyrst — sama og 129 discUnitOf / PER STK-reiturinn.
        const d = Math.max(0, Math.min(100, Number(e.disc_pct) || 0));
        const unit = Math.round(Math.max(0, Number(e.unit_price_ex_vat) || 0));
        linur.push({
          desc: String(e.name || 'Vara') + (d > 0 ? ' · −' + d + '% afsl.' : ''),
          qty: q,
          unit_price_ex_vat: d > 0 ? Math.round(unit * (1 - d / 100)) : unit,
          vsk_pct: Number(e.vsk_pct) || 24
        });
      });
    }
    // 09.11.2026: heitið á línunni má breyta í „Slökkvit. þjónusta — verð" (app_settings.slokk_visit_defaults, lagt ofan á SlokkVisitDefaults í 410); óbreytt = „Skýrslugerð"/„Akstur"
    if (visit.skyrslugerd > 0) linur.push({ desc: ((window.SlokkVisitDefaults && window.SlokkVisitDefaults.skyrslugerd_heiti) || 'Skýrslugerð'), qty: 1, unit_price_ex_vat: visit.skyrslugerd, vsk_pct: 24 });
    // 2026-05-20: Akstur qty comes from the per-company driveQty input
    // (defaults to 1). Lets Agnar bill 2× Akstur etc. when extra trips needed.
    if (visit.drive > 0 && visit.driveQty > 0) {
      linur.push({ desc: ((window.SlokkVisitDefaults && window.SlokkVisitDefaults.akstur_heiti) || 'Akstur'), qty: visit.driveQty, unit_price_ex_vat: visit.drive, vsk_pct: 24 });
    }
    return linur;
  }

  // 03.12.2026 (547): „Klára heimsókn" keyrir aðeins einu sinni í einu (tvísmellur opnaði tvær forskoðanir) og bendir fyrst á
  // það sem óreyndur starfsmaður gæti gleymt — með ramma um reitina og „Klára samt". Aldrei læsing.
  let _vwKeyrir = false;
  async function runVisitWorkflow() {
    if (_vwKeyrir) return;
    _vwKeyrir = true;
    try { await runVisitWorkflowNu(); } finally { _vwKeyrir = false; }
  }
  // 16.12.2026 (affd7ea8): sérafsláttur á móti afsláttarhópi og því sem fer á reikninginn. s = svar 554
  // (AfslattarVordur.saekja: { viss, tier, coPct }), ferdPct = heildarafslátturinn sem ferðin ber. Breytir engu.
  function afslattarAtridi(s, ferdPct) {
    const pct = (p) => String(Math.round((+p || 0) * 100) / 100).replace('.', ',') + ' %';
    if (!s || !s.viss) return [{ t: 'Afsláttarkjör félagsins náðust ekki úr grunninum', nanar: 'Athugaðu afsláttinn á línunum áður en reikningurinn verður til.' }];
    const co = +s.coPct || 0, ferd = +ferdPct || 0, vv = [];
    if (s.tier && s.tier.virkt !== false && co > 0) {
      vv.push({ t: 'Félagið er bæði með sérafslátt ' + pct(co) + ' og í afsláttarhópnum „' + String(s.tier.tier_name || s.tier.id) + '“', nanar: 'Athugaðu að afslátturinn á reikningnum sé sá sem samið var um.' });
    }
    if (co > 0 && Math.abs(ferd - co) > 0.001) {
      vv.push({ t: 'Afslátturinn á heimsókninni (' + pct(ferd) + ') er annar en skráður sérafsláttur félagsins (' + pct(co) + ')' });
    }
    return vv;
  }
  async function vidvaranirHeimsoknar(coId, visit) {
    const vv = [];
    const q = (sel) => () => document.querySelector(sel);
    const tala = (sel) => { const e = document.querySelector(sel); const x = e ? parseFloat(String(e.value || '').replace(',', '.')) : NaN; return isFinite(x) ? x : 0; };
    // 16.12.2026 (affd7ea8): dagsetning og framkvæmdarmánuður — reiturinn á skjánum ræður, annars ferðin.
    const SVD = window.SlokkVisitDate;
    if (SVD && SVD.skodun) {
      const ny = { nyHeimsokn: true };
      const v = SVD.get(coId, todayIso(), ny), sk = SVD.skodun(coId, todayIso(), ny);
      // Reitur sem stendur eftir frá fyrri heimsókn er enn sýnilegur á skjánum en ræður engu — það er sagt.
      const reitur = (sel, geymt, fyrri) => { if (fyrri) return ''; const e = document.querySelector(sel); return String((e ? e.value : geymt) || '').trim(); };
      const dg = reitur('#_ctc-dags', v.dags, v.dagsFyrri), mn = reitur('#_ctc-manudur', v.sjalf ? '' : v.manudur, v.manudurFyrri);
      const midad = v.sjalf ? v.manudur + ' ' + v.year : '';   // 28.12.2026: skoðun sem hófst í fyrra (129 _skodunFyrraArs)
      if (v.dagsFyrri) vv.push({ t: 'Dagsetningin „' + v.dagsFyrri + '“ er úr fyrri heimsókn', nanar: 'Dagurinn í dag fer á reikninginn. Skrifaðu hana aftur ef hún á við.', el: q('#_ctc-dags') });
      else if (!dg) vv.push({ t: 'Dagsetningu skoðunar vantar', nanar: 'Dagurinn í dag fer þá á reikninginn.', el: q('#_ctc-dags') });
      if (v.manudurFyrri) vv.push({ t: 'Framkvæmdarmánuðurinn „' + v.manudurFyrri + '“ er úr fyrri heimsókn', nanar: 'Miðað er við ' + (midad || 'daginn í dag') + '. Veldu mánuðinn aftur ef hann á við.', el: q('#_ctc-manudur') });
      else if (!mn && midad) vv.push({ t: 'Skoðunin er skráð í ' + midad, nanar: 'Enginn framkvæmdarmánuður er valinn og ' + (v.sjalf === 'dags' ? 'dagsetningin er frá síðasta ári' : 'úttektin hófst á síðasta ári') + '. Var hún gerð á þessu ári? Veldu þá mánuðinn.', el: q('#_ctc-manudur') });
      else if (!mn) vv.push({ t: 'Framkvæmdarmánuð vantar', nanar: 'Skýrslan og næsta skoðun miðast þá við mánuðinn sem er núna.', el: q('#_ctc-manudur') });
      else if (SVD.manadarnr(mn) < 0) vv.push({ t: 'Framkvæmdarmánuðurinn „' + mn + '“ skilst ekki', nanar: 'Skrifaðu heiti mánaðar, t.d. Maí.', el: q('#_ctc-manudur') });
      else if (sk.hafnad) vv.push({ t: 'Framkvæmdarmánuðurinn „' + mn + '“ er ' + (sk.hafnad === 'framtid' ? 'fram í tímann' : 'meira en 9 mánaða gamall'), nanar: 'Tækin fá því daginn í dag sem síðustu skoðun.', el: q('#_ctc-manudur') });
      if (sk.valinn) vv.push({ t: 'Tækin fá dags. ' + isoToDDMM(sk.sidast) + ', ekki daginn í dag', nanar: (midad ? 'Skoðunin tilheyrir ' + midad : 'Valinn framkvæmdarmánuður ræður') + '. Næsta skoðun: ' + isoToDDMM(sk.naesta) + '.', el: q('#_ctc-manudur') });
      const dm = /^(\d{1,2})[.\/-](\d{1,2})/.exec(dg);
      if (dm && SVD.manadarnr(mn) >= 0 && +dm[2] !== SVD.manadarnr(mn) + 1) vv.push({ t: 'Dagsetningin (' + dg + ') er ekki í framkvæmdarmánuðinum (' + mn + ')', el: () => [document.querySelector('#_ctc-dags'), document.querySelector('#_ctc-manudur')].filter(Boolean) });
    }
    // Afsláttur: sérafsláttur á móti hópi og reikningnum (554 les kjörin, 4 s þak).
    if (window.AfslattarVordur && AfslattarVordur.saekja) {
      try { vv.push(...afslattarAtridi(await AfslattarVordur.saekja(coId, { reynaAftur: true }), visit && visit.discount_pct)); }
      catch (_) { vv.push(...afslattarAtridi(null, 0)); }
    }
    // Kröfu yfirlit: án kennitölu og greiðanda kemst krafan ekki í Payday.
    try {
      const f = await window.DB.sb.from('fyrirtaeki').select('kennitala,customer_base_id').eq('id', coId).maybeSingle();
      if (f && !f.error && f.data) {
        const vantar = [String(f.data.kennitala || '').replace(/\D/g, '').length === 10 ? '' : 'kennitölu', f.data.customer_base_id ? '' : 'greiðanda í grunnskrá'].filter(Boolean);
        if (vantar.length) vv.push({ t: 'Félagið vantar ' + vantar.join(' og '), nanar: 'Reikningurinn verður til, en krafan stöðvast í Kröfu yfirliti þar til þetta er skráð.' });
      }
    } catch (_) { /* lesturinn má aldrei stöðva heimsóknina */ }
    let trip = {}; try { trip = loadTrip(coId) || {}; } catch (_) {}
    if (!String(trip.skodunaradili || '').trim() && !String((document.querySelector('#_ctc-skodun') || {}).value || '').trim()) vv.push({ t: 'Skoðunaraðila vantar', nanar: 'Annars fer sjálfgefið nafn (Hákon) á skýrsluna og reikninginn.', el: q('#_ctc-skodun') });
    // 17.12.2026 (Agnar: „viðvörun í gerð skýrslu og útgáfu reiknings ef þessir reitir eru tómir“): úttektartexti („Annað“) og „Fyrir hönd“.
    if (!String(trip.notes || '').trim() && !String((document.querySelector('#_ctc-notes-ta') || {}).value || '').trim()) vv.push({ t: 'Úttektartexta („Annað“) vantar', nanar: 'Skýrslan sýnir þá „—“ undir Annað. Skrifaðu hann, t.d. „Öll 4 slökkvitæki yfirfarin og vottuð í lagi.“', el: q('#_ctc-notes-ta') });
    if (!String(trip.undirritun || '').trim()) vv.push({ t: '„Fyrir hönd“ (undirritun) vantar', nanar: 'Annars fer sjálfgefið nafn (Agnar Sigurðsson) á skýrsluna.' });
    if (document.querySelector('#_ctc-skyrslu') && document.querySelector('#_ctc-drive-qty') && !(tala('#_ctc-skyrslu') > 0) && !(tala('#_ctc-drive-qty') * (document.querySelector('#_ctc-drive') ? tala('#_ctc-drive') : 1) > 0))
      vv.push({ t: 'Hvorki akstur né skýrslugerð er á reikningnum', nanar: 'Úttekt ber að jafnaði annað hvort eða bæði.', el: () => [document.querySelector('#_ctc-skyrslu'), document.querySelector('#_ctc-drive-qty')].filter(Boolean) });
    // 16.12.2026: viðvörunin „skýrsla ársins er ekki vistuð enn" féll burt — klaraSkyrsluBord býr hana nú til á eftir.
    return vv;
  }
  async function runVisitWorkflowNu() {
    const coId = getCompanyId();
    let coNafn = getCompanyName();
    if (!coNafn && coId) coNafn = await fetchCompanyName(coId);
    if (!coId || !coNafn) {
      console.warn('[visit-workflow] coId=', coId, ' coNafn=', coNafn);
      alert('Fyrirtæki ekki fundið — opnaðu fyrirtæki að nýju og reyndu aftur.');
      return;
    }
    let visit;
    if (window.SlokkVisitDate && SlokkVisitDate.tilbuid) await SlokkVisitDate.tilbuid(coId);   // mánuður síðustu skýrslu (129)
    try { visit = await collectVisit(coId, coNafn); }
    catch (e) { alert('Villa: ' + (e.message || e)); return; }

    if (!visit.servicedIds.length) {
      alert('Engin tæki merkt í þessari heimsókn. Veldu Hleðsla eða Yfirferð á einhverju tæki fyrst.');
      return;
    }

    // 19.11.2026 (Agnar: „má ekki senda skýrslurnar út án þess að sé merkt við,
    // þá eru skýrslurnar ógildar"): vörn í viðbót við sjálfgefna valið — hafi
    // notandinn samt valið „— velja —" (hreinsar trip.undirritun í null) er
    // heimsókn stöðvuð hér, ekki kláruð með ógildri skýrslu.
    if (!vistaSyndaUndirritun(coId)) {
      alert('Veldu hver undirritar f.h. Slökkvitækis (efst hægra megin) áður en heimsókn er kláruð — annars verður skýrslan ógild.');
      return;
    }

    if (window.Vidvaranir && !(await Vidvaranir.spyrja('vw:' + coId, await vidvaranirHeimsoknar(coId, visit), { titill: 'Áður en heimsókn er kláruð', afram: 'Klára samt' }))) return;

    const today = todayIso();
    // 16.12.2026 (affd7ea8): tækin fá skoðunardaginn úr völdum framkvæmdarmánuði og næstu skoðun 12 mánuðum síðar.
    const skod = (window.SlokkVisitDate && SlokkVisitDate.skodun) ? SlokkVisitDate.skodun(coId, today, { nyHeimsokn: true }) : null;
    const sidast = skod ? skod.sidast : today;
    const next = skod ? skod.naesta : addMonthsIso(today, 12);

    const sb = window.DB.sb;
    const costRows = scrapeCostRows();
    const linur = buildLinur(visit, costRows);
    // Totals come from the invoice lines themselves (not a DOM scrape) so the
    // saved sale always matches the printed reikningur. See totalsFromLinur.
    const tot = totalsFromLinur(linur, visit.discount_pct);

    // Fetch customer info so the preview invoice has kt + address.
    let custData = null;
    try {
      const c = await sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,simi').eq('id', coId).maybeSingle();
      if (c && c.data) custData = c.data;
    } catch (_) {}

    // Build a synthetic sale for the preview render.
    const subEx = tot.subEx;
    const vsk   = tot.vsk;
    const total = tot.total;
    // 2026-05-20: starfsmadur now comes from the Skoðunaraðili field on the
    // company page (e.g. "Elías"). Falls back to "Kassi" if not set.
    const starfsmadur = visit.skodunaradili || ((window.UttektUndirritun && UttektUndirritun.skodunaradili) || 'Hákon');   // 17.12.2026: sjálfgefinn skoðunarmaður er ALLTAF Hákon
    const previewSale = {
      num: '(Forskoðun — óvistað)',
      customer_nafn: coNafn,
      customer_id: coId,
      starfsmadur,
      linur,
      upphaed_an_vsk: subEx,
      vsk_upphaed: vsk,
      samtals: total,
      afslattur: tot.afslattur,
      greitt_med: 'reikningur',
      // 2026-08-05 (Agnar): stop auto-writing "Heimsókn … tæki, næsta skoðun …"
      // onto the invoice — he doesn't want it there, and the device count it
      // quoted didn't match reality. Beiðni nr (if any) is still worth keeping.
      athugasemdir: (window.BeidniGate && BeidniGate.peek(coId)) ? `Beiðni nr: ${BeidniGate.peek(coId)}` : '',
      created_at: new Date().toISOString()
    };

    const vd = (window.SlokkVisitDate && window.SlokkVisitDate.get)
      ? window.SlokkVisitDate.get(coId, today, { nyHeimsokn: true }) : null;

    showPreview(previewSale, custData, {
      coId, coNafn, visit, linur, today, sidast, next, sb, starfsmadur, vd
    });
  }

  // ── Preview modal — shows the bill as it will look + Aftur / Staðfesta ──
  function showPreview(previewSale, custData, ctx) {
    const existing = document.getElementById('_vw-preview');
    if (existing) existing.remove();
    const dlg = document.createElement('div');
    dlg.id = '_vw-preview';
    dlg.style.cssText = 'position:fixed;inset:0;z-index:100050;background:rgba(15,23,42,0.7);display:flex;align-items:center;justify-content:center;padding:18px';
    dlg.innerHTML =
      '<div style="background:#fff;border-radius:14px;box-shadow:0 24px 64px rgba(0,0,0,0.4);width:min(960px,calc(100vw - 32px));height:calc(100vh - 60px);display:flex;flex-direction:column;overflow:hidden">' +
        '<div style="padding:12px 18px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;background:#fef3c7">' +
          '<div>' +
            '<div style="font-size:14px;font-weight:800;color:#92400e">📄 Forskoðun reiknings — ekki vistað enn</div>' +
            '<div style="font-size:11px;color:#78350f;margin-top:2px">Svona mun reikningurinn líta út. Smelltu „Aftur" til að breyta áfram — eða „Staðfesta" til að vista og prenta.</div>' +
            '<div id="_vw-skodun" style="font-size:11px;color:#78350f;margin-top:2px;font-weight:700">Staðfesting merkir ' + ctx.visit.servicedIds.length + ' tæki skoðuð ' + isoToDDMM(ctx.sidast || ctx.today) + ', næsta skoðun ' + isoToDDMM(ctx.next) + ' — og staðfestir tækjalistann.' +
              (ctx.sidast && ctx.sidast !== ctx.today ? ' Tækin fá dags. ' + isoToDDMM(ctx.sidast) + ', ekki daginn í dag.' : '') + '</div>' +
          '</div>' +
          '<button id="_vw-close" type="button" style="background:transparent;border:none;font-size:22px;cursor:pointer;color:#78350f;line-height:1;padding:6px">✕</button>' +
        '</div>' +
        '<iframe id="_vw-frame" style="flex:1;border:none;background:#fff"></iframe>' +
        '<div style="padding:14px 18px;border-top:1px solid #e2e8f0;background:#f8fafc;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">' +
          '<button id="_vw-back" type="button" style="padding:10px 18px;background:#fff;color:#475569;border:1px solid #cbd5e1;border-radius:8px;cursor:pointer;font:inherit;font-size:13px;font-weight:600">← Aftur — breyta enn</button>' +
          '<button id="_vw-confirm" type="button" style="padding:10px 22px;background:#166534;color:#fff;border:none;border-radius:8px;cursor:pointer;font:inherit;font-size:13px;font-weight:800;box-shadow:0 1px 3px rgba(22,101,52,.3)">✓ Staðfesta — búa til reikning</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(dlg);

    // ── VARÐA (2026-08-17, Agnar: „make precautions so it wont happen again"):
    // reikningurinn verður að segja SÖMU samtölu og kostnaðartaflan sýndi.
    // 129 vistar sýndu töluna í trip-state (computed.total → visit.table_total);
    // víki forskoðunin frá henni um meira en 2 kr — týndur afsláttur, línu-
    // skekkja, hvað sem er — birtist rauður borði og „Staðfesta" spyr sér-
    // staklega. Stöðvar ekkert alfarið (ALLTAF LEYFA VISTUN-andinn) en enginn
    // reikningur fer lengur ÓSÉÐUR út á annarri tölu en notandanum var sýnd.
    const _kr = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr';
    const _promised = ctx.visit ? ctx.visit.table_total : null;
    const _mismatch = (_promised != null) && Math.abs(_promised - (Number(previewSale.samtals) || 0)) > 2;
    if (_mismatch) {
      const fr0 = dlg.querySelector('#_vw-frame');
      const warn = document.createElement('div');
      warn.id = '_vw-mismatch';
      warn.style.cssText = 'padding:10px 18px;background:#fee2e2;border-bottom:2px solid #dc2626;color:#991b1b;font-size:13px;font-weight:700;line-height:1.45';
      warn.textContent = '⚠ MISRÆMI: Kostnaðartaflan sýndi ' + _kr(_promised) +
        ' en reikningurinn segir ' + _kr(previewSale.samtals) +
        '. Farðu „Aftur" og athugaðu afsláttinn/línurnar — staðfestu aðeins ef þú veist að reikningurinn er réttur.';
      fr0.parentNode.insertBefore(warn, fr0);
    }

    const frame = dlg.querySelector('#_vw-frame');
    frame.src = 'about:blank';
    // Defer until the iframe's blank document is ready, then render.
    setTimeout(() => {
      try {
        if (window.SalaInvoice && typeof SalaInvoice.renderFromSale === 'function') {
          SalaInvoice.renderFromSale(frame.contentWindow, previewSale, custData,
            visitInvoiceOpts(ctx.vd, ctx.today));
        } else {
          const doc = frame.contentDocument || frame.contentWindow.document;
          doc.open();
          doc.write('<div style="padding:30px;font-family:Arial;color:#dc2626">Reikningsmótið er ekki tiltækt — get ekki sýnt forskoðun.</div>');
          doc.close();
        }
      } catch (e) {
        try {
          const doc = frame.contentDocument || frame.contentWindow.document;
          doc.open();
          doc.write('<div style="padding:30px;font-family:Arial;color:#dc2626">Villa: ' + esc(e.message || String(e)) + '</div>');
          doc.close();
        } catch (_) {}
      }
    }, 40);

    function close() { dlg.remove(); }
    dlg.querySelector('#_vw-close').addEventListener('click', close);
    dlg.querySelector('#_vw-back').addEventListener('click', close);
    dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
    document.addEventListener('keydown', function escHandler(e) {
      if (e.key === 'Escape') { close(); document.removeEventListener('keydown', escHandler); }
    });

    const confirmBtn = dlg.querySelector('#_vw-confirm');
    confirmBtn.addEventListener('click', async () => {
      // Varðan að ofan: misræmi tafla ⇄ reikningur þarf sérstaka staðfestingu.
      if (_mismatch && !confirm(
        '⚠ Reikningurinn (' + _kr(previewSale.samtals) + ') stemmir EKKI við ' +
        'kostnaðartöfluna (' + _kr(_promised) + ').\n\nBúa hann til SAMT?')) {
        return;
      }
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Vinn úr…';
      try {
        const _fv = await finalizeVisit(ctx);
        close();
        klaraSkyrsluBord(ctx, _fv && _fv.saleId);   // 16.12.2026: listi staðfestur + skýrsla ársins (eða ný/leiðrétt, 516)
      } catch (e) {
        confirmBtn.disabled = false;
        confirmBtn.textContent = '✓ Staðfesta — búa til reikning';
        alert('Villa: ' + (e.message || e));
      }
    });
  }

  // ── 14.10.2026 — T=S=I: ÚTTEKTIN ER TALNINGIN ───────────────────────────
  // `arsskodun_customers[<id>].equipment` (S) er afrit sem 224 hækkar við staðfestingu
  // tækjalistans en lækkar ALDREI (svo ⚠ yfir tæki sem vantar á prófílinn verði ekki
  // máð út með einum smelli). Þegar tæknimaður fjarlægir tæki í úttekt stóð S því hátt
  // og audit-t-s-i varð rautt. Mælt 14.10.2026: SEX félög (414, 463, 465, 660, 1142, 1366),
  // öll eftir úttektir 12.–13.10. Prófíllinn (T) var í öllum sex tilvikum NÁKVÆMLEGA það
  // sem var rukkað (I) og það sem véllesna skýrslan segir — aðeins afritið sat eftir.
  //
  // Hér fylgir afritið úttektinni, en aðeins þegar hún taldi ALLT:
  //   • reikningurinn varð til (kallað aðeins með saleId, á eftir prentglugganum),
  //   • hvert virkt tæki á prófílnum var þjónustað — ekkert „Sleppa" (servicedIds = units),
  //   • öll tækin hanga á fyrirtaeki_id (T telur ekki nafna-tæki — þá stemmir talan ekki),
  //   • engin handvirk tala (equipment_manual vinnur yfir allt).
  // Sé einu tæki sleppt er úttektin ekki talning og afritið stendur óhreyft.
  // Vörður: tools/audit-t-s-i.cjs (kóða-leggurinn festir skilyrðin).
  const AFRIT_FLOKKAR = ['lettvatn', 'duft2', 'duft6_12', 'co2_2', 'co2_5', 'brunaslongur', 'reykskynjarar', 'eldvarnarteppi', 'annad'];
  async function afritEftirUttekt(coId, visit, saleNum) {
    if (coId == null || !visit || !window.AppSettings || !AppSettings.save) return;
    const cat = window.Arsskodun && Arsskodun.categoryOf;
    if (!cat) return;
    const units = visit.units || [];
    if (!units.length || visit.servicedIds.length !== units.length) return;
    if (units.some(u => Number(u.fyrirtaeki_id) !== Number(coId))) return;
    const cur = ((AppSettings.path('arsskodun_customers') || {})[String(coId)]) || {};
    if (cur.equipment_manual) return;
    // Allir flokkar sendir, líka 0: app_settings_merge sameinar hluti og eyðir aldrei lykli,
    // svo flokkur sem úttektin fann ekki stæði annars eftir með gömlu töluna.
    const eq = {};
    AFRIT_FLOKKAR.forEach(k => { eq[k] = 0; });
    // Gamlir hópalyklar (slt/bsl/rs úr eldri afritum — mælt: Pitstop 543 ber {slt:4,bsl:0,rs:0}) fá
    // null, ekki 0: eqGroups (153) tekur slt/bsl/rs fram yfir fínflokkana ef einhver þeirra er != null,
    // og 0 myndi sýna 0 tæki. Án þessa yrði S = gamla summan + nýja (8 á móti T = 4 á Pitstop).
    Object.keys(cur.equipment || {}).forEach(k => { if (AFRIT_FLOKKAR.indexOf(k) < 0) eq[k] = null; });
    units.forEach(u => { const k = cat(u.type, u.size); eq[k] = (eq[k] || 0) + 1; });
    let ok = false, villa = '';
    try { ok = await AppSettings.save({ arsskodun_customers: { [String(coId)]: { equipment: eq } } }); }
    catch (e) { villa = String((e && e.message) || e); }
    if (ok !== true && window.logProblem) {
      try { window.logProblem('uttekt_afrit_brast', 'co ' + coId + ' ' + (saleNum || '') + (villa ? ': ' + villa.slice(0, 120) : ' — save skilaði false')); } catch (_) {}
    }
  }

  // ── Actual save — runs only after the user confirms in the preview ─────
  // 17.11.2026 (tveir raunreikningar — Agnar: „gengið hræðilega"; svo: „svo það sé ekki alltaf vesen“): reikningur
  // endurgerður eftir kredit á NÝJA kennitölu varð til hér, en enginn bjó til nýja úttektarskýrslu og sú gamla fylgdi.
  // Nú fer þetta um SAMA fall og allar aðrar breytingar á sölu: SkyrslaSolu (516) spyr payday-push hvort skýrslan sem fylgir
  // nýja reikningnum stemmi (kt · nafn · staður · tæki) og býður nýja ef ekki. Önnur úttekt ársins (328 setti
  // __uvSecondReason) = ný skýrsla líka þótt sú gamla stemmi (alltafNy). Aldrei sjálfvirkt, aldrei blokkað.
  async function bendaANyjaSkyrslu(coId, saleId) {
    try {
      if (!saleId || !window.SkyrslaSolu) return;
      const sr = window.__uvSecondReason;
      const endurgerd = !!(sr && String(sr.coId) === String(coId) && Date.now() - (sr.at || 0) < 30 * 60000);
      await SkyrslaSolu.eftirBreytingu(saleId, endurgerd ? 'endurgerd' : 'uttekt',
        endurgerd ? { alltafNy: true, texti: 'Þetta var önnur úttekt ársins (' + String(sr.why || 'endurgerð') + ').' } : null);
    } catch (e) { try { console.warn('[visit-workflow] ný skýrsla?', e); } catch (_) {} }
  }

  // 16.12.2026 (affd7ea8 — Agnar: „ef ýtt er á gera reikning þá klárist allt sem þarf á skýrsluborði"): eftir að
  // reikningurinn er orðinn til (1) eru þjónustuðu tækin merkt yfirfarin og tækjalistinn staðfestur (224), (2) vanti
  // úttektarskýrslu ársins er hún búin til og 168 vistar hana sjálfkrafa; sé hún til spyr 516 aðeins ef hún stemmir ekki.
  // Ekkert hér sendir neitt, og bilun stöðvar aldrei — hún er sögð.
  async function skyrslaArsinsTil(coId, ar) {
    const annadKerfi = (a) => /brunakerfi|brunavi[ðd]v[öo]run|sl[öo]kkvikerfi/i.test(String((a && a.name) || ''));
    try {
      const vid = (window.CompanyAttachments && CompanyAttachments.list ? CompanyAttachments.list(coId) : []) || [];
      // 30.12.2026: tengill án skrár (path) er ekki skýrsla — sama regla og vistunin í 168.
      if (vid.some((a) => a && a.path && a.kind === 'skyrsla' && !a.leyst_af && !annadKerfi(a) && String(a.year) === String(ar))) return true;
      // Röð merkt tvítak er ekki skýrsla þessa staðar og árs (sama sía og vistunin í 168, 24.12.2026).
      const r = await window.DB.sb.from('customer_documents').select('id').eq('fyrirtaeki_id', coId).eq('doc_type', 'uttektarskyrsla').eq('year', +ar).or('is_duplicate.is.null,is_duplicate.eq.false').limit(1);
      if (!r || r.error) return null;   // óvíst → ekki búin til (tvítekning)
      return !!(r.data || []).length;
    } catch (_) { return null; }
  }
  async function klaraSkyrsluBord({ coId, visit, vd }, saleId) {
    if (!saleId) return;
    const log = (teg, e) => { try { window.logProblem && window.logProblem(teg, 'co ' + coId + ': ' + String((e && e.message) || e).slice(0, 120)); } catch (_) {} };
    try {
      if (window.UttektTaeki && UttektTaeki.stadfestaHeimsokn) UttektTaeki.stadfestaHeimsokn(coId, visit.servicedIds);
    } catch (e) { log('uttekt_stadfesting_brast', e); }
    const til = await skyrslaArsinsTil(coId, +((vd && vd.year) || new Date().getFullYear()));
    if (til !== false) {
      if (til === null && window.Toast && Toast.show) Toast.show('⚠ Ekki sást hvort úttektarskýrsla ársins er til — athugaðu það áður en krafan fer.');
      await bendaANyjaSkyrslu(coId, saleId);
      return;
    }
    // Skýrslan telur tæki eftir stöðu þeirra, ekki vali heimsóknarinnar: tæki sem var sleppt eða merkt ónýtt færi út
    // sem „Í lagi: Já". Þá er hún ekki búin til sjálfkrafa.
    const oyfirfarin = (visit.units || []).length - (visit.servicedIds || []).length;
    if (oyfirfarin > 0) {
      alert('Reikningurinn varð til, en úttektarskýrslan var EKKI búin til sjálfkrafa: ' + oyfirfarin + ' tæki voru ekki yfirfarin (sleppt eða ónýtt).\n\nFarðu yfir tækin og ýttu sjálf(ur) á „Búa til úttektarskýrslu" áður en krafan er send.');
      return;
    }
    try {
      if (!window.CompanyInspectionReport || !CompanyInspectionReport.open) throw new Error('CompanyInspectionReport vantar');
      await CompanyInspectionReport.open(coId);
    } catch (e) {
      log('uttekt_skyrsla_sjalfvirk_brast', e);
      alert('Reikningurinn varð til, en úttektarskýrslan varð það ekki. Ýttu á „Búa til úttektarskýrslu" áður en krafan er send.');
    }
  }

  async function finalizeVisit({ coId, coNafn, visit, linur, today, sidast, next, sb, starfsmadur, vd }) {
    // 0. TVÍTÖKUVÖRN (2026-08-01) — rótin að BGT/Rafha tvítökunum: „Klára heimsókn"
    //    var ýtt tvisvar (aðskildar forskoðanir, mínútum í sundur) og EKKERT stöðvaði
    //    annan reikning. Ef reikningur úr úttektarflæði (source=uttekt, final) er ÞEGAR
    //    til fyrir sama fyrirtæki SAMA DAG → spyrja áður en annar er búinn til.
    //    Fellur leitin (t.d. nettengingarvilla) → SPURT, aldrei stöðvað (ALLTAF LEYFA VISTUN). 24.12.2026: áður hélt
    //    brostin leit þegjandi áfram eins og enginn reikningur væri til (supabase-js kastar ekki — villan er í dup.error).
    try {
      const _t2 = new Date(today + 'T00:00:00Z'); _t2.setUTCDate(_t2.getUTCDate() + 1);
      const _tomo = _t2.toISOString().slice(0, 10);
      const dup = await sb.from('solur').select('num')
        .eq('customer_nafn', coNafn).eq('source', 'uttekt').eq('status', 'final')
        .gte('created_at', today + 'T00:00:00').lt('created_at', _tomo + 'T00:00:00');
      if (dup.error) throw dup.error;
      const existing = (dup.data || []).map(s => s.num).filter(Boolean);
      if (existing.length && !confirm(
        '⚠️ Reikningur úr úttekt er ÞEGAR til fyrir „' + coNafn + '" í dag:\n' +
        existing.join(', ') + '\n\nBúa til ANNAN reikning samt?\n(Ýttu á „Hætta við" til að sleppa — kemur í veg fyrir tvítekningu.)')) {
        return;   // notandinn hætti við — engin tvítekning, ferðin helst óbreytt
      }
    } catch (e) {
      try { window.logProblem && window.logProblem('uttekt_tvitokuleit_brast', 'co ' + coId + ': ' + String((e && e.message) || e).slice(0, 120)); } catch (_) {}
      if (!confirm('⚠️ Gat ekki athugað hvort reikningur dagsins er til fyrir „' + coNafn + '". Halda áfram?\n\n' +
        '(„Í lagi" vistar heimsóknina og býr til reikning. „Hætta við" breytir engu — þú getur þá athugað reikninginn fyrst.)')) return;
    }

    // 1. Bump last_insp + next_insp on all serviced units.
    // Valinn mánuður getur verið liðinn: tæki sem ber þegar NÝRRI skoðun (annan dag en í dag) heldur henni.
    const skodad = sidast || today;
    const nyrri = new Set((visit.units || []).filter((u) => u.last_insp && u.last_insp > skodad && u.last_insp !== today).map((u) => u.id));
    const updateRes = await sb.from('uttaeki')
      .update({ last_insp: skodad, next_insp: next })
      .in('id', visit.servicedIds.filter((id) => !nyrri.has(id)));
    if (updateRes.error) throw updateRes.error;

    // 2. Insert sale row. Totals are derived from the line items (see
    //    totalsFromLinur) so vsk_upphaed/samtals always match the printed bill.
    const { subEx, vsk, total, afslattur } = totalsFromLinur(linur, visit.discount_pct);
    // 2026-08-05 (Agnar: "Húsfélagið Engjasel 31" reikningur R-000703 hvorki
    // paraður í Sölu 📦 Pör bandinu né sýnilegur í Kröfu yfirliti — tvö
    // aðskilin einkenni, EIN rót): þessi insert setti ENGA af customer_id/
    // customer_base_id/customer_kt á söluna. 📦 Pör-bandið og v_bundle_coverage
    // lykla á customer_kt; Kröfu yfirlit lyklar fyrst og fremst á customer_id/
    // customer_base_id (nafna-endurheimtin þar nær kt-inu en aldrei netfanginu).
    // Sama uppfletting og 233-uttekt-pdf-autosave.js notar nú þegar fyrir
    // reikningsins customer_documents-afrit — bara aldrei gerð fyrir solur-röðina.
    // 24.12.2026: bregðist lesturinn er reynt einu sinni aftur; annars vistast salan samt en það er sagt (skref 4c).
    let visitKt = null, visitBaseId = null, felagOlesid = true;
    for (let i = 0; i < 2 && felagOlesid; i++) {
      try {
        const cr = await sb.from('fyrirtaeki').select('kennitala,customer_base_id').eq('id', coId).maybeSingle();
        if (!cr.error && cr.data) { felagOlesid = false; visitKt = cr.data.kennitala || null; visitBaseId = cr.data.customer_base_id || null; }
      } catch (_) {}
    }
    let saleId = null, saleNum = null;
    try {
      const ins = await sb.from('solur').insert({
        customer_nafn: coNafn,
        customer_kt: visitKt,
        customer_id: coId || null,
        customer_base_id: visitBaseId,
        starfsmadur: starfsmadur || 'Kassi',
        linur,
        upphaed_an_vsk: subEx,
        vsk_upphaed: vsk,
        samtals: total,
        afslattur: afslattur,
        greitt_med: 'reikningur',
        source: 'uttekt',   // reikningur úr ársskoðun/úttektarskýrslu-flæði
        // 2026-08-05 (Agnar): stop auto-writing "Heimsókn … tæki, næsta skoðun …"
        // onto the invoice (unwanted + the device count was wrong). Beiðni nr
        // (if any) is still worth keeping.
        // 17.12.2026: „Vegna“-línan (mánuður og ár skýrslunnar) fylgir ALLTAF — hún prentast sem „vegna <þetta>“ og er í geymda PDF-inu.
        athugasemdir: (() => { const _po = (window.BeidniGate && BeidniGate.take(coId)) || ''; return [vegnaSkodunar(vd, today), _po ? `Beiðni nr: ${_po}` : ''].filter(Boolean).join(' · '); })(),
        // 2026-09-12 (Verkefnalisti c091f2ff): ástæðan sem 328 krefst fyrir ANNARRI úttekt sama
        // árs var aldrei vistuð. Hún fylgir nú sölunni — aðeins fyrir sama stað, innan 30 mínútna.
        krafa_note: (() => {
          const r = window.__uvSecondReason;
          const gild = r && r.why && String(r.coId) === String(coId) && Date.now() - (r.at || 0) < 30 * 60 * 1000;
          return gild ? 'Önnur úttekt ársins — ástæða: ' + String(r.why).slice(0, 300) : null;
        })()
      }).select('num,id').single();
      if (ins.error) throw ins.error;
      saleId = ins.data && ins.data.id;
      saleNum = ins.data && ins.data.num;
      window.__uvSecondReason = null;
    } catch (e) {
      alert('Sala vistuð ekki: ' + (e.message || e) + '\n\n(Tækin þó uppfærð með nýrri dagsetningu.)');
    }

    // 2b. Reikningur búinn til → „Reikningur sendur" grænt á ÞjónustuVerkstæði.
    //     Þegar öll 4 þrepin eru græn (skýrsla vistuð fyrst) færist það í „Lokið".
    //     Árið er lesið Á UNDAN: markInvoice getur lokað opinni úttekt frá fyrra ári, og þá væri svarið orðið nýja árið.
    const verkAr = (window.ArsWorkflow && ArsWorkflow.verkAr && ArsWorkflow.verkAr(coId)) || new Date().getFullYear();
    if (saleId && window.ArsWorkflow) { try { await ArsWorkflow.markInvoice(coId); } catch (_) {} }
    // 2c. (2026-07-16) Reikningur + skýrsla bæði til → staðan á Fyrirtæki í
    //     þjónustu fer sjálfkrafa úr bláa ✓ í grænt „Skoðað <ár>" (patch 270).
    if (saleId && window.ReportFactsSync && ReportFactsSync.maybeComplete) {
      try { await ReportFactsSync.maybeComplete(coId, verkAr, { invoice: true }); } catch (_) {}
    }

    // 3. FERÐIN ER KLÁRUÐ — HÚN ER EKKI HREINSUÐ.
    //
    // 2026-08-30, yfirregla Agnars: „Þetta er bara ritað í stein nema ég breyti
    // sjálfur." Hér stóð áður clearTrip(coId) + removeItem('sk_ut_done_'+coId)
    // með skýringunni „svo næsta úttekt byrji með hreint borð". Það var rótin að
    // TVEIMUR göllum sem hann hefur kvartað yfir margsinnis:
    //
    //   • Grænu hökin hurfu um leið og reikningurinn varð til — og hökuðust svo
    //     fram og til baka milli véla þegar skýja-speglunin (227) rakst á
    //     hreinsunina.
    //   • Spjaldið (129) reiknar LIFANDI áætlun úr valinu. Þegar valið var
    //     núllstillt hér og skref 5 opnaði spjaldið aftur reiknaði það úr TÓMU
    //     vali og birti ranga tölu á sama stað og rétta talan stóð sekúndu áður.
    //     Mælt á Fornhaga 11-17: 170.346 varð að 129.853, mismunurinn nákvæmlega
    //     8 × (6.782 − 3.150) + 3.600 = 32.656. Engin tilviljun — þetta var
    //     hreinsunin.
    //
    // Ferðin er nú MERKT kláruð og geymd óbreytt. Hökin standa græn, valið
    // stendur, og _invoice segir hvaða reikningur varð til. Næsta ár á staðurinn
    // engan reikning þess árs og ritillinn opnast náttúrulega aftur (sama regla
    // og VisitYearLock, patch 271). Vilji Agnar byrja upp á nýtt er það gert
    // MEÐVITAÐ með Hreinsa-takkanum — aldrei sjálfkrafa.
    try {
      const _fin = loadTrip(coId) || {};
      // Það sem var hunsað sem leif úr fyrri heimsókn má ekki lifna aftur á skýrslunni sem verður til á eftir.
      if (vd && vd.manudurFyrri) _fin.skodun_manudur_at = null;
      if (vd && vd.dagsFyrri) _fin.skodun_dagsetning_at = null;
      if (syndTala(coId)) _fin.computed = syndTala(coId);   // talan sem stóð í töflunni fylgir reikningnum, líka þegar engu var breytt fyrir „Klára"
      _fin._locked = true;
      _fin._invoice = {
        num: saleNum || null,
        id: saleId || null,
        year: new Date().getFullYear(),
        at: new Date().toISOString(),
        samtals: total,
      };
      saveTrip(coId, _fin);
    } catch (_) {}

    // 4. Open the saved invoice for printing + vista reikninginn sem PDF.
    if (saleId) {
      try {
        const r = await sb.from('solur').select('*').eq('id', saleId).single();
        if (r.data) {
          // 2026-06-23: vista reikninginn sjálfkrafa sem ársmerkt PDF í skjala-
          // kassann (patch 233) — birtist í „Skjöl & viðhengi" reikningsdálki
          // ársins. Keyrir óháð því hvort SalaInvoice-prentgluggi opnast.
          if (window.UttektInvoicePdf && UttektInvoicePdf.saveForSale) {
            UttektInvoicePdf.saveForSale(coId, r.data).catch(function () {});
          }
          if (window.SalaInvoice && typeof SalaInvoice.renderFromSale === 'function') {
            const w = window.open('', '_blank', 'width=900,height=1100');
            if (w) SalaInvoice.renderFromSale(w, r.data, null, visitInvoiceOpts(vd, today));
          }
        }
      } catch (_) {}
    }

    // 4b. (14.10.2026) T=S=I — úttekt sem tók HVERT tæki prófílsins er talningin.
    //     Á eftir prentglugganum: window.open þarf að koma meðan smellurinn er enn „virkur"
    //     í vafranum, og hvert kall á þjón á undan honum eykur líkur á að hann sé hindraður.
    if (saleId) {
      try { await afritEftirUttekt(coId, visit, saleNum); }
      catch (e) { try { window.logProblem && window.logProblem('uttekt_afrit_brast', 'co ' + coId + ' ' + (saleNum || '') + ': ' + String((e && e.message) || e).slice(0, 120)); } catch (_) {} }
    }

    // 4c. Félagið náðist ekki: salan er vistuð (customer_id fylgir) en ber enga kennitölu. Á eftir prentglugganum, sjá 4b.
    if (saleId && felagOlesid) {
      try { window.logProblem && window.logProblem('uttekt_kt_vantar', 'co ' + coId + ' ' + (saleNum || '')); } catch (_) {}
      alert('⚠️ Reikningur ' + (saleNum || '') + ' vistaðist ÁN KENNITÖLU: ekki náðist að lesa félagið (reynt tvisvar).\n\nOpnaðu reikninginn og settu kennitöluna á hann áður en krafan er send.');
    }

    // 5. Refresh company detail.
    if (window.Companies && typeof Companies.openDetail === 'function') {
      setTimeout(() => Companies.openDetail(coId), 200);
    }
    return { saleId, saleNum };   // 17.11.2026: kallandinn spyr SkyrslaSolu (516) um skýrslu nýju sölunnar
  }

  // 19.11.2026 (Agnar: „má ekki senda skýrslurnar út án þess að sé merkt við, þá eru skýrslurnar ógildar"): sjálfgefið á
  // fyrsta nafn listans (Agnar Sigurðsson) svo reiturinn standi aldrei auður óvart. 24.12.2026: aðeins SÝNT, aldrei vistað hér.
  // Berist vistað nafn úr skýinu eftir að stikan teiknaðist fylgir valið því.
  function stillaUndirritunarval(sel) {
    const coId = getCompanyId();
    if (!sel || !coId) return;
    const geymt = undirritunCanon((loadTrip(coId) || {}).undirritun);
    const sama = sel.dataset.undirCo === String(coId);
    if (sama && (!geymt || document.activeElement === sel)) return;
    const nafn = geymt || undirritendur()[0] || 'Agnar Sigurðsson';
    const gildi = Array.from(sel.options).some(o => o.value === nafn) ? nafn : '';
    if (sel.value !== gildi) sel.value = gildi;
    sel.dataset.undirCo = String(coId);
  }

  function injectButtons() {
    const section = document.getElementById('_ctc-section');
    if (!section) return;
    if (section.querySelector('._vw-bar')) { stillaUndirritunarval(section.querySelector('#_vw-undirritun')); return; } // already injected
    const bar = document.createElement('div');
    bar.className = '_vw-bar';
    bar.style.cssText = 'display:flex;gap:10px;margin-top:14px;flex-wrap:wrap;justify-content:flex-end';
    // 10.11.2026 (Agnar): hver skrifar undir „Fyrir hönd Slökkvitæki ehf" á skýrslunni. Nafnið skrifað þar til undirskriftarmynd
    // er komin (app_settings.undirskriftir[nafn]); þá kemur myndin sjálfkrafa. Vistast í trip.undirritun (samstillist milli véla).
    bar.innerHTML =
      '<label style="display:flex;align-items:center;gap:6px;margin-right:auto;font-size:12px;font-weight:700;color:#334155">✍ Undirritar f.h. Slökkvitækis' +
      '<select id="_vw-undirritun" style="padding:8px 10px;border:1px solid #94a3b8;border-radius:8px;font:inherit;font-size:13px;background:#fff;color:#0f172a">' +
      '<option value="">— velja —</option>' +
      undirritendur().map(n => '<option value="' + n + '">' + n + '</option>').join('') +
      '</select></label>' +
      // Blár „Vista / í Vinnslu": setur fyrirtækið í vinnslu → birtist á
      // ÞjónustuVerkstæði (áminning: skýrsla ekki búin) + blátt á Fyrirtæki í
      // þjónustu. Speglar sömu stöðu og ✓-takkinn á listanum (arsskodun_customers).
      '<button id="_vw-invinnsla" type="button" style="padding:10px 18px;background:#1d4ed8;color:#fff;border:none;border-radius:8px;cursor:pointer;font:inherit;font-size:14px;font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,.15)">' +
      '💾 Vista / í Vinnslu</button>' +
      '<button id="_vw-finish" type="button" style="padding:10px 18px;background:#166534;color:#fff;border:none;border-radius:8px;cursor:pointer;font:inherit;font-size:14px;font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,.15)">' +
      '✓ Klára heimsókn — búa til reikning</button>';
    section.appendChild(bar);
    stillaUndirritunarval(section.querySelector('#_vw-undirritun'));
    section.querySelector('#_vw-undirritun').addEventListener('change', (ev) => {
      const id = getCompanyId(); if (!id) return;
      const st = loadTrip(id) || {};
      st.undirritun = ev.target.value || null;
      saveTrip(id, st);
      if (window.Toast && Toast.show) Toast.show(ev.target.value ? '✍ Undirritar: ' + ev.target.value : 'Undirritun afvalin');
    });
    section.querySelector('#_vw-finish').addEventListener('click', runVisitWorkflow);
    section.querySelector('#_vw-invinnsla').addEventListener('click', (ev) => onInVinnsla(ev.currentTarget));
  }

  // Sameiginlegur smell-handler fyrir báða „í Vinnslu" takkana (kostnaðartafla + efst).
  async function onInVinnsla(b) {
    const coId = getCompanyId();
    if (!coId) { alert('Fyrirtæki ekki fundið — opnaðu fyrirtæki að nýju.'); return; }
    const orig = b.textContent;
    b.disabled = true; b.textContent = '⏳ Vista…';
    vistaSyndaUndirritun(coId);
    const ok = window.ArsWorkflow ? await ArsWorkflow.markInVinnsla(coId) : false;
    b.textContent = ok ? '✓ Í vinnslu' : orig; b.disabled = !ok;
    // 21.09.2026 (úttekt): markInVinnsla skilar nú raunniðurstöðu (266). Áður þagði takkinn
    // við ósatt — hann hrökk bara til baka. Nú er sagt satt: vistunin er óstaðfest.
    if (window.Toast && Toast.show) Toast.show(ok ? '🔵 Sett í vinnslu — komið á ÞjónustuVerkstæði' : '⏳ í biðröð — ekki staðfest enn');
  }

  // „Í vinnslu"-vísirinn efst (02.10.2026): staðan lesin úr arsskodun_customers, sama heimild og ✓-hakið í Ársskoðun.
  // Lokið á árinu (last_year_inspected = árið) telst EKKI í vinnslu.
  /* 12.10.2026 — Agnar: „þegar eitthvað tæki er inná verkstæði … setja
   * fyrirtækið í vinnslu status."
   *
   * ÞETTA ER LEITT, EKKI SKRIFAÐ. Freistingin var að kalla á
   * `ArsWorkflow.markInVinnsla` þegar tæki fer á verkstæðið — en það fall
   * skrifar `uttekt: true`, þ.e. „úttektin er búin". Tæki sem kúnni skilur
   * eftir á borðinu segir ekkert um það hvort úttekt hafi farið fram. Það
   * flagg hefði staðið eftir sem ósatt löngu eftir að tækið fór heim.
   * Patch 271 ber ör eftir nákvæmlega þessa villu: 249 félög báru
   * steps_2026.skyrsla+reikningur = true, 13 þeirra án nokkurrar skýrslu.
   *
   * Leidd staða þarf enga hreinsun: tækið fer heim, staðan slokknar sjálf.
   */
  const _verkst = {};   // coId -> true | false | 'bid'
  function taekiAVerkstaedi(coId) {
    if (!coId) return false;
    const k = String(coId);
    if (_verkst[k] === true || _verkst[k] === false) return _verkst[k];
    if (_verkst[k] === 'bid') return false;
    _verkst[k] = 'bid';
    (async () => {
      try {
        const sb = window.DB && DB.sb;
        if (!sb) { delete _verkst[k]; return; }
        const r = await sb.from('uttaeki').select('id')
          .eq('fyrirtaeki_id', coId).eq('status', 'loaned').limit(1);
        if (r.error) { delete _verkst[k]; return; }   // sóknarvilla → reyna aftur, ekki fullyrða
        _verkst[k] = !!(r.data && r.data.length);
      } catch (_) { delete _verkst[k]; return; }
      const b = document.getElementById('_vw-topvinnsla') || document.querySelector('._vw-ihaus');
      if (b) syncTopBtn(b);
    })();
    return false;
  }
  // Tækið fór á/af verkstæðinu → næsta lestur spyr upp á nýtt.
  // gleyma(coId) hreinsar eitt felag; gleyma() hreinsar allt — 269 veit ekki
  // hvada felag atti taekid, adeins ad eitthvad breyttist.
  function gleymaVerkstaedi(coId) {
    /* Tvennt verður að gleymast, ekki eitt:
     *  1. leidda staðan hér (_verkst)
     *  2. SJÁLFAR TÆKJARAÐIRNAR í DB-skyndiminninu. `_companyFetched[id]` er sett
     *     eftir fyrstu sókn á félagið og slekkur á næstu — svo prófíll sem var
     *     opnaður ÁÐUR en tækið fór á verkstæðið sýndi gömlu röðina áfram.
     *     Mælt 12.10.2026: það var nákvæmlega það sem Agnar sá.
     */
    const hreinsaDb = (k) => {
      try {
        if (!window.DB) return;
        if (k == null) { DB._companyFetched = {}; }
        else if (DB._companyFetched) { delete DB._companyFetched[k]; delete DB._companyFetched[String(k)]; }
        DB._companySlice = null; DB._companySliceId = 0;
      } catch (_) {}
    };
    if (coId == null) {
      for (const k of Object.keys(_verkst)) delete _verkst[k];
      hreinsaDb(null);
      return;
    }
    delete _verkst[String(coId)];
    hreinsaDb(coId);
  }

  /* 21.10.2026 — reglan sjálf flutt í 476 (sjá hausinn þar). Hér stóð eitt af
   * fjórum eintökum hennar. Fallið er áfram til því tugir kallara vísa í það,
   * en það hugsar ekki lengur sjálft. Varaleiðin er ÞRÖNG viljandi: finnist 476
   * ekki er lesið beint úr geymda flagginu og verkstæðið sleppt — betra að
   * vísirinn vanmeti en að hann segi eitthvað sem enginn annar staður segir. */
  function erIVinnslu(coId) {
    try { if (window.IVinnslu) return IVinnslu.er(coId); } catch (_) {}
    return erIVinnsluVaraleid(coId);
  }
  function erIVinnsluVaraleid(coId) {
    const AS = window.AppSettings; if (!AS || !AS.path || !coId) return false;
    const e = (AS.path('arsskodun_customers') || {})[String(coId)] || {};
    const ar = (window.ArsWorkflow && ArsWorkflow.curYear) || new Date().getFullYear();
    const geymt = +e.field_inspected_year === ar && +e.last_year_inspected !== ar;
    /* 21.10.2026 — Agnar: „í vinnslu is not syncing" og „can you also conect to
     * when It sækja inn úr fyrirtæki the company goes into í Vinnslu as well".
     *
     * Hér stóð `if (+e.last_year_inspected === ar) return geymt;` — lokið ár
     * hunsaði verkstæðið. MÆLT 21.10.2026: sjö félög áttu tæki á verkstæðinu og
     * FJÖGUR þeirra sýndu ekki „í vinnslu" af þessari ástæðu einni (Álfaskeiði
     * 86-88, Heimaleiga Dalbrekka 4-6, Bílasprautun Íslands, Japanskar vélar) —
     * tækin stóðu á borðinu en merkið var grátt.
     *
     * Upphaflegi ótinn var að verkstæðið „rifi klárað ár upp aftur". Hann á ekki
     * við: þetta fall LES aðeins, það skrifar hvorki `last_year_inspected` né
     * `field_inspected_year`. Lokið ár stendur óhaggað í gögnunum; aðeins
     * vísirinn logar. Og hann segir satt — tækið ER hjá okkur.
     * Staðan slokknar sjálf þegar tækið fer heim (sjá `taekiAVerkstaedi`). */
    return geymt;
  }
  // Satt AÐEINS vegna verkstæðisins — þá er ekkert geymt flagg til að slökkva á.
  // Fjöldinn kemur úr 476 (eitt batch-kall); `taekiAVerkstaedi` er varaleið.
  function vinnslaAfVerkstaedi(coId) {
    const AS = window.AppSettings; if (!AS || !AS.path || !coId) return false;
    const e = (AS.path('arsskodun_customers') || {})[String(coId)] || {};
    const ar = (window.ArsWorkflow && ArsWorkflow.curYear) || new Date().getFullYear();
    const geymt = +e.field_inspected_year === ar && +e.last_year_inspected !== ar;
    try { if (window.IVinnslu && IVinnslu.verkstaediVitad()) return !geymt && IVinnslu.verkstaedi(coId) > 0; } catch (_) {}
    return !geymt && taekiAVerkstaedi(coId) === true;
  }
  // Aðeins snert þegar staðan breytist — vaktin á companies-main myndi annars vekja sig sjálf (classList/attr skrá breytingu).
  function syncTopBtn(btn) {
    const on = erIVinnslu(getCompanyId());
    if (btn.classList.contains('on') !== on) btn.classList.toggle('on', on);
    const t = vinnslaAfVerkstaedi(getCompanyId())
      ? 'Í vinnslu — tæki félagsins er á verkstæðinu. Helst þar til tækið er sótt og reikningurinn kominn.'
      : on ? ((window.IVinnslu && IVinnslu.skilad && IVinnslu.skilad(getCompanyId()) > 0)
          ? 'Í vinnslu — tæki sótt af verkstæðinu, reikningur eftir. Smelltu til að taka af' : 'Í vinnslu — smelltu til að taka af') : 'Merkja í vinnslu (úttekt búin, skýrsla/reikningur eftir)';
    if (btn.getAttribute('aria-pressed') !== String(on)) btn.setAttribute('aria-pressed', String(on));
    if (btn.title !== t) btn.title = t;
    const led = btn.querySelector('._vw-led');
    if (led && !btn.classList.contains('_vw-ihaus')) { const c = on ? '#3b82f6' : '#c3cad6'; if (led.style.background !== c) led.style.background = c; }
  }
  async function onTopVinnsla(b) {
    const coId = getCompanyId();
    if (!coId) { alert('Fyrirtæki ekki fundið — opnaðu fyrirtæki að nýju.'); return; }
    if (vinnslaAfVerkstaedi(coId)) {
      // Ekkert geymt flagg er kveikt — að skrifa -1 hér myndi engu breyta og
      // takkinn hrykki strax til baka. Segðu frekar af hverju hann logar.
      if (window.Toast && Toast.show) Toast.show('Félagið er í vinnslu af því að tæki þess er á verkstæðinu — það helst þar til tækið er sótt og reikningurinn kominn.');
      return;
    }
    const varA = erIVinnslu(coId);
    // Á leiðinni ÚT: spyrja fyrst hvað heldur félaginu opnu (476) og bjóða að
    // merkja tækin sótt. Á leiðinni INN er ekkert að vara við.
    if (varA) { try { if (window.IVinnslu && !(await IVinnslu.spyrjaAdurEnTekidAf(coId))) return; } catch (_) {} }
    b.disabled = true;
    let ok = false;
    if (varA) {
      // af: sama og ✓-hakið í 153 — -1 = handvirkt slökkt (0 væri ógreinanlegt frá „aldrei snert")
      ok = !!(window.AppSettings && AppSettings.save && await AppSettings.save({ arsskodun_customers: { [String(coId)]: { field_inspected_year: -1 } } }));
    } else {
      ok = window.ArsWorkflow ? await ArsWorkflow.markInVinnsla(coId) : false;
    }
    b.disabled = false;
    syncTopBtn(b);
    if (window.Toast && Toast.show) Toast.show(!ok ? '⚠ Vistaðist ekki — reyndu aftur' : varA ? 'Tekið úr vinnslu' : 'Sett í vinnslu — komið á ÞjónustuVerkstæði');
  }

  // Efri takki: „Úttekt búin / í Vinnslu" strax undir fyrirtækja-hausnum
  // (.info-grid) svo hann sé aðgengilegur án þess að skruna í kostnaðartöfluna.
  // Sama aðgerð → setur „Úttekt búin" grænt á ÞjónustuVerkstæði + blátt á listanum.
  function injectTopButton() {
    const main = document.getElementById('companies-main');
    if (!main) return;
    const info = main.querySelector('.info-grid');
    if (!info) return;                              // aðeins detail-síðan (listinn hefur enga .info-grid)
    // 01.10.2026 (Agnar, skjámynd með ör: „move the vinnslu takkann“): takkinn sat einn í röð undir hausnum, ofan við
    // hægra spjaldið. Á tölvu í Brunastáli á hann heima Í hausnum á því spjaldi (#_ctc-section, 129/412) — við hlið
    // samtölunnar. 129 tekur hnútinn til hliðar og setur hann aftur þegar það endurbyggir spjaldið (engin millistaða).
    const h = document.documentElement;
    const tolva = h.getAttribute('data-thm-preset') === 'brunastal' && h.getAttribute('data-viewmode') !== 'mobile' && !h.classList.contains('slokk-phone-dev') && !(document.body && document.body.classList.contains('appmode'));
    const haus = tolva ? main.querySelector('#_ctc-section > div:first-of-type') : null;
    let btn = main.querySelector('._vw-topbtn');
    if (btn) {
      if (haus && btn.parentElement !== haus) {
        const bar = btn.parentElement;
        btn.classList.add('_vw-ihaus'); haus.appendChild(btn);
        if (bar && bar !== haus && !bar.children.length && bar.parentElement) bar.remove();
      }
      syncTopBtn(btn);
      return;
    }
    // 02.10.2026 (Agnar: „í vinnsla button is quite ugly … doesn't need to be big, just some blue light indicator that
    // this is work in process"): lítill vísir með ljósdíóðu í stað stóra bláa takkans. Hann SÝNIR stöðuna
    // (arsskodun_customers.field_inspected_year = árið → logar blátt) og víxlar henni: á → markInVinnsla (266),
    // af → field_inspected_year = -1 (sama og ✓-hakið í Ársskoðun, 153). Útlitið í Brunastáli er í 412.
    btn = document.createElement('button');
    btn.type = 'button'; btn.className = '_vw-topbtn';
    btn.style.cssText = 'display:inline-flex;align-items:center;gap:7px;height:28px;padding:0 12px 0 10px;border:1px solid #c3cad6;border-radius:14px;background:#fff;color:#3a4250;cursor:pointer;font:inherit;font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase';
    btn.innerHTML = '<i class="_vw-led" aria-hidden="true" style="width:8px;height:8px;border-radius:50%;background:#c3cad6;flex:none"></i><span>Í vinnslu</span>';
    btn.addEventListener('click', (ev) => onTopVinnsla(ev.currentTarget));
    syncTopBtn(btn);
    if (haus) { btn.classList.add('_vw-ihaus'); haus.appendChild(btn); return; }
    const bar = document.createElement('div');
    bar.style.cssText = 'display:flex;justify-content:flex-end;margin:8px 0 0';
    bar.appendChild(btn);
    info.parentNode.insertBefore(bar, info.nextSibling);
  }

  function injectAll() { injectButtons(); injectTopButton(); }

  // 2026-08-17 („I cant check out"): observerinn var tengdur á companies-main
  // EINU SINNI við ræsingu — þegar viewið endursmíðar nóðuna hlustar hann á
  // aftengda nóðu og takkarnir koma aldrei aftur eftir að 129 endurbyggir
  // _ctc-section. Nú er nóðan endur-tengd um leið og hún skiptist út, plús
  // 2,5s öryggispúls (injectAll er ódýrt no-op þegar allt er á sínum stað).
  function attach() {
    let observed = null, _t = 0;
    const obs = new MutationObserver(() => {
      clearTimeout(_t);
      _t = setTimeout(injectAll, 350);
    });
    function ensure() {
      const main = document.getElementById('companies-main');
      if (main && main !== observed) {
        try { obs.disconnect(); } catch (_) {}
        obs.observe(main, { childList: true, subtree: true });
        observed = main;
        injectAll();
      }
    }
    ensure();
    setInterval(() => {
      ensure();
      const v = document.getElementById('view-companies');
      if (v && v.classList.contains('active')) injectAll();
    }, 2500);
  }
  attach();

  // 269/224 kalla á þetta þegar tæki fer á eða af verkstæðinu, svo leidda
  // „í vinnslu"-staðan spyrji upp á nýtt í stað þess að sitja á gömlu svari.
  window.VisitWorkflowVerkst = { gleyma: gleymaVerkstaedi, erAVerkstaedi: taekiAVerkstaedi };
  // 28.10.2026: viðbótarúttekt (488) reiknar samtölur og hreinsar töflutexta með SÖMU föllum og reikningurinn.
  window.VisitWorkflowReikn = { totalsFromLinur, hreinnTexti, afritEftirUttekt };
  window.VisitWorkflowBord = { vidvaranirHeimsoknar, afslattarAtridi, klaraSkyrsluBord, skyrslaArsinsTil, syndUndirritun, vistaSyndaUndirritun };   // próf (affd7ea8)
  console.log('[visit-workflow] installed');
})();
/* === END VISIT WORKFLOW v1 === */
