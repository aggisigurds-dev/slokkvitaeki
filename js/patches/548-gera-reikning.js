/* === 548 — GERA REIKNING: FLJÓTLEG REIKNINGSDRÖG ÚR SÍMA — 04.12.2026 ==============================================
 *
 * Agnar 04.12.2026: „easyer to make a invoice, like when he is called out to fix one sensor in brunakerfi and everything else,
 * that you can go on this site, gera reikning, velja í hvaða flokki reikningurinn er, úttekt, búðarsala, útkall, í slökkvitæki,
 * brunakerfi, slökkvikerfi, úðakerfi, stigaleiðslu, sem hver er með sinn vöru/þjónustulista til að velja úr eða bæta við."
 * Síðan er í hliðarstikunni (hópurinn Sala) og í appinu Binni Firestarter (261).
 *
 * FLÆÐIÐ: fyrirtæki → tegund (Útkall · Búðarsala · Úttekt) → kerfi (5) → línur úr lista kerfisins → „Búa til reikningsdrög".
 *
 * LISTARNIR — hvert kerfi les SINN lista þar sem hann býr nú þegar; hér er ekkert afrit af verði og ekkert verð skrifað:
 *   🧯 Slökkvitæki  → taflan `vorur` (sama og söluborðið)
 *   🚨 Brunakerfi   → BrunakerfiSkyrsla.priceItems() (app_settings.brunakerfi_verdlisti, 273)
 *   🍳 Slökkvikerfi → Verdlistar 'havakerfi' (502) · 💦 Úðakerfi → 'sprinkler' · 🪜 Stigleiðsla → 'stigleidsla'
 * „＋ Lína utan lista" er stök lína á þennan reikning (heiti og verð skrifuð). Varanleg viðbót í lista fer um ritil listans
 * sjálfs („✎ Breyta lista" opnar hann) — þar eru úreldingarvörðurinn og biðröðin (502/273), ekki hér.
 *
 * REIKNINGURINN — EIN röð í `solur`, status 'drog', greitt_med 'reikningur'. Ekkert fer út úr húsi héðan: drögin birtast í
 * Drögum og Kröfu yfirliti og krafan er send þaðan. Samlagningin er SkyrslaReikningur.reikna (546) — engin fjórða samlagning.
 *   Búðarsala → source 'pos', vidskiptategund 'bud' (eins og kassasala með reikningi; allir lesendur þekkja hana). Tegundin er
 *               sett eftir á (gikkurinn ákveður hana úr línum við INSERT; skýr breyting er virt — sama aðferð og 494).
 *   Útkall    → source 'utkall-<kerfi>', vidskiptategund 'bud'. Útkall telst SALA, aldrei ársskoðun: 'ovisst' lesa 187/199/190/
 *               auto_pair sem slökkvitækjaúttekt ársins og kerfistegund ('brunakerfi', 'vatnsudakerfi' …) lesa 388 og gatt.cjs sem
 *               ársreikning kerfisins — 'bud' er eina tegundin sem allir skoðunarlesendur sleppa. Gikkurinn set_vidskiptategund
 *               setur 'bud' á source 'utkall-%' við INSERT og við hverja línubreytingu (sql/2026-12-04_utkall_er_sala.sql), svo
 *               leiðrétting í söluritli gerir útkall ekki að úttekt. Uppruninn er utan kerfis-gáttarinnar í payday-push (engin
 *               skoðunarskýrsla fer með í Payday). ATH: póstglugginn í Kröfu yfirliti (166) forhakar skýrslu staðarins eins og
 *               við alla pos-reikninga — taka hakið af ef hún á ekki við.
 * AFSLÁTTUR: afslattur_pct fyrirtækisins (sama og 546). Afsláttarhópar (discount_tiers) eru verð/prósenta per vöruflokk
 *   slökkvitækja (129) og gilda ekki um þessa lista — sé fyrirtækið í hópi segir síðan það og viðvörun kemur fyrir stofnun.
 *   Úttekt    → engin drög hér: úttektarreikningur verður til í skoðuninni sjálfri (165 / 274 / 386 / 539 / 543 + 546) svo
 *               skýrslan og reikningurinn fylgist að (T=S=I). Takkinn opnar skoðunarflipa kerfisins á prófíl fyrirtækisins.
 * Innri texti fer í krafa_note (Kröfu yfirlit sýnir hann); „Texti á reikning" fer í athugasemdir og prentast („Vegna …").
 *
 * SÍÐULYKILL 'gera-rukkun' (ekki 'gera-reikning'): 00-legacy wireNav rænir öllum .vnav-btn þar sem data-view passar við
 *   /Reikning/i og opnar gamla Reikningar-gluggann (mælt 04.12.2026 — „Gera reikning" opnaði hann). Heitið á skjánum er „Gera reikning".
 * API: window.GeraReikning = { opna(fid?, { kerfi?, teg? }), S, version }
 * ================================================================================================================ */
(() => {
  if (window.GeraReikning) return;

  const VIEW_ID = 'view-gera-rukkun', NAV_KEY = 'gera-rukkun', ROOT_ID = '_gr548';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const DISP = '"Playfair Display",Georgia,serif';
  const METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
  const GRAENN = 'linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%)';
  const IK = '<path d="M6 2h9l3 3v17H6z"/><path d="M9 8h6"/><path d="M9 12h6"/><path d="M9 16h4"/><path d="M16 18l2 2 3-4"/>';

  const KERFI = [
    { k: 'slokkvitaeki',  heiti: 'Slökkvitæki',  takn: '🧯', listi: 'vorur',       flipi: 'slt' },
    { k: 'brunakerfi',    heiti: 'Brunakerfi',   takn: '🚨', listi: 'brunakerfi',  flipi: 'bk' },
    { k: 'slokkvikerfi',  heiti: 'Slökkvikerfi', takn: '🍳', listi: 'havakerfi',   flipi: 'sk' },
    { k: 'vatnsudakerfi', heiti: 'Úðakerfi',     takn: '💦', listi: 'sprinkler',   flipi: 'ud' },
    { k: 'stigleidsla',   heiti: 'Stigleiðsla',  takn: '🪜', listi: 'stigleidsla', flipi: 'st' }
  ];
  const TEG = [
    { k: 'utkall', heiti: 'Útkall',    lysing: 'Kallaður út — viðgerð, skipti eða bilun' },
    { k: 'bud',    heiti: 'Búðarsala', lysing: 'Vara eða þjónusta seld á reikning' },
    { k: 'uttekt', heiti: 'Úttekt',    lysing: 'Árleg skoðun — gerð í skoðunarforminu' }
  ];
  const kerfiAf = (k) => KERFI.find((x) => x.k === k) || KERFI[1];
  const tegAf = (k) => TEG.find((x) => x.k === k) || TEG[0];

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SB = () => (window.DB && window.DB.sb) || null;
  const SR = () => window.SkyrslaReikningur || null;
  const toast = (m) => { try { if (window.Toast && Toast.show) return Toast.show(m); } catch (_) {} try { if (window.App && App.toast) return App.toast(m); } catch (_) {} console.log('[548] ' + m); };
  const num = (v) => { const s = SR(); if (s && s.num) return s.num(v); const n = parseFloat(String(v == null ? '' : v).replace(/\s|kr\.?|%/gi, '').replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
  const thus = (n) => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const fmtKr = (n) => (n < 0 ? '−' : '') + thus(n) + ' kr';
  const fmtInn = (n) => { const r = Math.round(n * 100) / 100; return Number.isInteger(r) ? String(r) : String(r).replace('.', ','); };
  const ktSnid = (kt) => { const d = String(kt || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 6) + '-' + d.slice(6) : (kt || ''); };

  /* ── STAÐA ───────────────────────────────────────────────────────────────────────────────────────────────── */
  const tomtW = () => ({ linur: [], an_afsl: false });
  const S = {
    co: null, coPct: 0, hopur: null, greidandi: null, leit: '', leitRadir: [], leitar: false,
    teg: 'utkall', kerfi: 'brunakerfi', w: tomtW(), texti: '', nota: '', listaLeit: '',
    listar: {}, listiVilla: null, busy: false, sidast: null, madur: ''
  };
  let _nextLid = 1;

  /* ── LISTAR KERFANNA (aðeins lesið) ─────────────────────────────────────────────────────────────────────── */
  // skilar [{ id, nafn, hopur, verd (án vsk | null), eining, pid }]
  async function saekjaLista(kerfiK, ferskt) {
    const K = kerfiAf(kerfiK);
    const c = S.listar[K.listi];
    if (c && !ferskt && Date.now() - c.t < 60000) return c.lidir;
    let lidir = [];
    if (K.listi === 'vorur') {
      const sb = SB(); if (!sb) throw new Error('Ekkert samband við grunninn');
      const r = await sb.from('vorur').select('id,nafn,verd_an_vsk,flokkur,rodun,virkt').eq('virkt', true).order('flokkur').order('rodun', { nullsFirst: false }).order('nafn').limit(1000);
      if (r.error) throw r.error;
      lidir = (r.data || []).map((v) => ({ id: 'v' + v.id, nafn: v.nafn || '', hopur: v.flokkur || 'Annað', verd: v.verd_an_vsk != null ? +v.verd_an_vsk : null, eining: 'stk', pid: v.id }));
    } else if (K.listi === 'brunakerfi') {
      const B = window.BrunakerfiSkyrsla;
      const items = (B && B.priceItems && B.priceItems()) || [];
      lidir = items.filter((x) => x && String(x.name || '').trim()).map((x, i) => ({ id: 'b' + i + ':' + x.name, nafn: x.name, hopur: x.teg === 'vara' ? 'Vörur' : 'Þjónusta', verd: (+x.price > 0) ? +x.price : null, eining: 'stk', pid: null }));
    } else {
      const V = window.Verdlistar;
      const L = (V && V.lidir && V.lidir(K.listi)) || [];
      lidir = L.map((x) => ({ id: 'l' + x.id, nafn: x.nafn || '', hopur: x.hopur || '', verd: x.verd_an_vsk != null ? +x.verd_an_vsk : null, eining: x.eining || 'stk', pid: null, vsk: x.vsk }));
    }
    S.listar[K.listi] = { t: Date.now(), lidir };
    return lidir;
  }
  function breytaLista() {
    const K = kerfiAf(S.kerfi);
    const eftir = () => { delete S.listar[K.listi]; hladaLista(true); };
    try {
      if (K.listi === 'vorur') { if (window.App && App.switchView) App.switchView('vorur'); return; }
      if (K.listi === 'brunakerfi') {
        const B = window.BrunakerfiSkyrsla;
        if (B && B.openPriceEditor) { B.openPriceEditor(eftir); return; }
        toast('Verðlisti brunakerfa er ekki hlaðinn'); return;
      }
      if (window.Verdlistar && Verdlistar.opna) { Verdlistar.opna(K.listi); return; }
      toast('Verðlistarnir (502) eru ekki hlaðnir');
    } catch (e) { toast('⚠ Gat ekki opnað listann: ' + ((e && e.message) || e)); }
  }
  document.addEventListener('verdlistar-breytt', () => { ['havakerfi', 'sprinkler', 'stigleidsla'].forEach((id) => { delete S.listar[id]; }); if (erVirk()) hladaLista(true); });
  async function hladaLista(ferskt) {
    S.listiVilla = null;
    try { await saekjaLista(S.kerfi, ferskt); }
    catch (e) { S.listiVilla = (e && e.message) || String(e); }
    teikna();
  }

  /* ── FYRIRTÆKI ──────────────────────────────────────────────────────────────────────────────────────────── */
  let _leitT = 0, _leitNr = 0;
  function leita(q) {
    S.leit = q; clearTimeout(_leitT);
    const hreint = String(q || '').replace(/[,()*%\\"']/g, ' ').trim();
    if (hreint.length < 2) { S.leitRadir = []; S.leitar = false; teiknaLeit(); return; }
    S.leitar = true; teiknaLeit();
    _leitT = setTimeout(async () => {
      const nr = ++_leitNr;
      const sb = SB(); if (!sb) return;
      const d = hreint.replace(/\D/g, '');
      const ors = ['nafn.ilike.%' + hreint + '%', 'heimilisfang.ilike.%' + hreint + '%', 'kennitala.ilike.%' + hreint + '%'];
      if (d.length >= 7) ors.push('kennitala.ilike.%' + d.slice(0, 6) + '-' + d.slice(6) + '%', 'kennitala.ilike.%' + d + '%');
      const r = await sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,stadur_nr').is('deleted_at', null).or(ors.join(',')).order('nafn').limit(15);
      if (nr !== _leitNr) return;
      S.leitar = false; S.leitRadir = (r && r.data) || [];
      if (r && r.error) console.warn('[548] leit', r.error);
      teiknaLeit();
    }, 250);
  }
  async function veljaFyrirtaeki(fid) {
    const sb = SB(); if (!sb || !fid) return;
    const r = await sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,customer_base_id,afslattur_pct,discount_tier_id').eq('id', fid).maybeSingle();
    if (r.error || !r.data) { toast('⚠ Fyrirtækið fannst ekki'); return; }
    S.co = r.data; S.greidandi = null; S.leit = ''; S.leitRadir = [];
    S.coPct = Math.max(0, Math.min(100, +(r.data.afslattur_pct) || 0));
    S.hopur = null;
    if (r.data.discount_tier_id != null) {
      try { const tr = await sb.from('discount_tiers').select('tier_name,virkt').eq('id', r.data.discount_tier_id).maybeSingle(); if (tr && tr.data && tr.data.virkt !== false) S.hopur = tr.data.tier_name || ('hópur ' + r.data.discount_tier_id); } catch (_) { S.hopur = 'hópur ' + r.data.discount_tier_id; }
    }
    if (r.data.customer_base_id) {
      try { const g = await sb.from('customers_base').select('id,nafn,kennitala').eq('id', r.data.customer_base_id).maybeSingle(); if (g && g.data) S.greidandi = g.data; } catch (_) {}
    }
    teikna();
  }

  /* ── LÍNUR ──────────────────────────────────────────────────────────────────────────────────────────────── */
  function baetaVid(lidur) {
    const til = S.w.linur.find((l) => l.src === lidur.id);
    if (til) { til.qty = fmtInn(num(til.qty) + 1); }
    else S.w.linur.push({ lid: 'g' + (_nextLid++), src: lidur.id, name: lidur.nafn, qty: '1', price: lidur.verd != null ? fmtInn(lidur.verd) : '', afsl: '', ein: lidur.eining || '', pid: lidur.pid || null });
    teikna();
  }
  function frjals() { S.w.linur.push({ lid: 'g' + (_nextLid++), src: null, name: '', qty: '1', price: '', afsl: '', ein: '', pid: null, ny: true }); teikna(); }
  // SAMA sían og í 546 reikna(): magn > 0, heiti, verð > 0 — notuð til að para vörunúmer við línurnar sem reikna skilar
  const gild = (l) => num(l.qty) > 0 && String(l.name || '').trim() && num(l.price) > 0;
  function utreikningur() {
    const s = SR(); if (!s || !s.reikna) return null;
    return s.reikna(S.w, S.coPct);
  }

  /* ── STOFNA DRÖG ────────────────────────────────────────────────────────────────────────────────────────── */
  async function buaTil() {
    if (S.busy) return;
    const sb = SB(); if (!sb) { toast('⚠ Ekkert samband við grunninn — ekkert vistað'); return; }
    if (!S.co) { toast('Veldu fyrirtæki fyrst'); const el = document.querySelector('#' + ROOT_ID + ' [data-gr="leit"]'); if (el) el.focus(); return; }
    if (S.teg === 'uttekt') return;
    const r = utreikningur();
    if (!r) { toast('⚠ Reiknivélin (546) er ekki hlaðin — endurhlaðið síðuna'); return; }
    if (!r.linur.length || !(r.to > 0)) { toast('⚠ Engin lína með magni og verði'); return; }
    const K = kerfiAf(S.kerfi), T = tegAf(S.teg);
    const root = document.getElementById(ROOT_ID);
    const vv = [];
    const ktd = String(S.co.kennitala || '').replace(/\D/g, '');
    if (ktd.length !== 10) vv.push({ t: 'Kennitölu vantar á fyrirtækið', nanar: 'Reikningurinn verður til án kennitölu — skráðu hana á prófílnum áður en krafa er send.', el: root && root.querySelector('[data-gr-co]') });
    if (!S.co.customer_base_id) vv.push({ t: 'Greiðanda vantar', nanar: 'Fyrirtækið er ekki tengt greiðanda — krafa verður ekki send fyrr en hann er tengdur.', el: root && root.querySelector('[data-gr-co]') });
    if (S.hopur && !S.w.linur.some((l) => num(l.afsl) > 0)) vv.push({ t: 'Fyrirtækið er í afsláttarhópnum „' + S.hopur + '"', nanar: 'Hópverð eru ekki sett sjálfkrafa á þessa síðu og engin lína ber afslátt.', el: root && root.querySelector('[data-gr-co]') });
    if (r.vantar) vv.push({ t: r.vantar === 1 ? 'Ein lína er án verðs' : r.vantar + ' línur eru án verðs', nanar: 'Lína án verðs fer ekki á reikninginn.', el: root && root.querySelector('[data-gr-price=""]') });
    if (S.teg === 'utkall' && !S.w.linur.some((l) => /akstur|útkall|utkall/i.test(l.name))) vv.push({ t: 'Enginn akstur eða útkallsgjald', nanar: 'Útkall ber yfirleitt akstur — bættu honum við ef hann á að fara á reikninginn.', el: root && root.querySelector('[data-gr="listaleit"]') });
    // tvísmellur / endurhleðsla: eins drög á sama fyrirtæki síðustu 3 mín.
    try {
      const fra = new Date(Date.now() - 180000).toISOString();
      const ex = await sb.from('solur').select('id,num,samtals,created_at').eq('customer_id', S.co.id).eq('status', 'drog').gte('created_at', fra).eq('samtals', r.to).limit(1);
      if (ex && ex.data && ex.data[0]) vv.push({ t: 'Eins drög urðu til rétt í þessu (' + (ex.data[0].num || '') + ')', nanar: 'Sama fyrirtæki og sama upphæð fyrir minna en 3 mínútum.' });
    } catch (_) {}
    if (vv.length && window.Vidvaranir && Vidvaranir.spyrja) {
      const afram = await Vidvaranir.spyrja('gr548', vv, { titill: 'Áður en drögin verða til', afram: 'Búa samt til drög' });
      if (!afram) return;
    }
    // vörunúmer fylgja línunum úr vörulistanum (söluborðs-sniðið {type, desc, qty, unit_price_ex_vat, vsk_pct, ref, product_id})
    const gildar = S.w.linur.filter(gild);
    const linur = r.linur.map((l, i) => {
      const g = gildar.length === r.linur.length ? gildar[i] : null;
      return g && g.pid ? Object.assign({}, l, { type: 'product', product_id: g.pid }) : l;
    });
    const source = S.teg === 'bud' ? 'pos' : 'utkall-' + K.k;
    const tegund = 'bud';   // búðarsala OG útkall — sjá hausinn (útkall er sala, aldrei ársskoðun)
    const nota = String(S.nota || '').trim();
    const row = {
      customer_nafn: S.co.nafn || '', customer_id: S.co.id, customer_kt: ktd.length === 10 ? ktSnid(ktd) : (S.co.kennitala || null),
      customer_base_id: S.co.customer_base_id || null,
      starfsmadur: S.madur || 'Kassi', linur,
      upphaed_an_vsk: r.se, vsk_upphaed: r.vs, samtals: r.to, afslattur: r.afsl,
      greitt_med: 'reikningur', status: 'drog', source, vidskiptategund: tegund,
      athugasemdir: String(S.texti || '').trim(),
      krafa_note: T.heiti + ' · ' + K.heiti + (nota ? ' · ' + nota : '') + ' · Gera reikning'
    };
    S.busy = true; teiknaTakka();
    try {
      const ins = await sb.from('solur').insert(row).select('id,num,samtals,status,vidskiptategund').single();
      if (ins.error || !ins.data) throw (ins.error || new Error('ekkert svar'));
      let sala = ins.data;
      if (sala.vidskiptategund !== tegund) {
        const up = await sb.from('solur').update({ vidskiptategund: tegund }).eq('id', sala.id).eq('status', 'drog').select('vidskiptategund').single();
        if (up.error || !up.data || up.data.vidskiptategund !== tegund) toast('Drög ' + (sala.num || '') + ' urðu til en tegundin merktist ekki (' + tegund + ') — merktu hana í Bókhalds yfirliti');
      }
      S.sidast = { id: sala.id, num: sala.num, samtals: sala.samtals, co: S.co.nafn, teg: T.heiti, kerfi: K.heiti };
      S.w = tomtW(); S.texti = ''; S.nota = '';
      toast('🧾 Reikningsdrög ' + (sala.num || '') + ' stofnuð · ' + fmtKr(sala.samtals) + ' m. vsk');
    } catch (e) {
      console.warn('[548] drög', e);
      toast('⚠ Reikningsdrögin urðu ekki til: ' + ((e && e.message) || e) + ' — línurnar standa óbreyttar');
    }
    S.busy = false; teikna();
  }
  async function opnaReikning(id) {
    const sb = SB(); if (!sb || !id) return;
    try {
      const r = await sb.from('solur').select('*').eq('id', id).single();
      if (r.error || !r.data) { toast('Reikningurinn fannst ekki'); return; }
      const BF = window.BrunakerfiFyrirtaeki;
      if (!(window.SalaInvoice && SalaInvoice.renderFromSale && BF && BF.openDocViewer)) { if (window.App && App.switchView) App.switchView('krofu-yfirlit'); return; }
      BF.openDocViewer({ title: 'Reikningur ' + (r.data.num || ''), render: (iwin) => SalaInvoice.renderFromSale(iwin, r.data, { kennitala: (S.co && S.co.kennitala) || r.data.customer_kt || '', heimilisfang: (S.co && S.co.heimilisfang) || '' }) });
    } catch (e) { toast('Villa: ' + ((e && e.message) || e)); }
  }
  async function opnaSkodun() {
    if (!S.co) return;
    const K = kerfiAf(S.kerfi), fid = S.co.id;
    try {
      if (K.k === 'vatnsudakerfi' && window.UdaVinnuform && UdaVinnuform.lesa) await UdaVinnuform.lesa(fid);
      if (K.k === 'stigleidsla' && window.StiglVinnuform && StiglVinnuform.lesa) await StiglVinnuform.lesa(fid);
    } catch (_) {}
    window.__p2flipi = K.flipi;   // 500 velur flipann þegar prófíllinn teiknast (sama leið og 540)
    if (typeof window._openCompanySafe === 'function') { window._openCompanySafe(fid); return; }
    if (window.App && App.switchView) App.switchView('companies');
    setTimeout(() => { if (window.Companies && Companies.openDetail) Companies.openDetail(fid); }, 150);
  }

  /* ── TEIKNING ───────────────────────────────────────────────────────────────────────────────────────────── */
  function teiknaLeit() {
    const box = document.querySelector('#' + ROOT_ID + ' [data-gr-leitar]'); if (!box) return;
    if (!String(S.leit || '').trim()) { box.innerHTML = ''; return; }
    if (S.leitar && !S.leitRadir.length) { box.innerHTML = '<div class="gr-mut">Leita…</div>'; return; }
    if (!S.leitRadir.length) { box.innerHTML = '<div class="gr-mut">Ekkert fyrirtæki fannst.</div>'; return; }
    box.innerHTML = S.leitRadir.map((c) => '<button type="button" class="gr-hit" data-gr-co-id="' + c.id + '"><b>' + esc(c.nafn) + '</b><span>' + esc([ktSnid(c.kennitala), c.heimilisfang].filter(Boolean).join(' · ')) + '</span></button>').join('');
  }
  function fyrirtaekiHtml() {
    if (!S.co) {
      return '<div class="gr-kafli" data-gr-co><div class="gr-lab">1 · Fyrirtæki</div>' +
        '<input class="gr-inn" data-gr="leit" type="search" autocomplete="off" placeholder="Nafn, kennitala eða heimilisfang" value="' + esc(S.leit) + '">' +
        '<div class="gr-hits" data-gr-leitar></div></div>';
    }
    const g = S.greidandi;
    const annarGreidandi = g && String(g.kennitala || '').replace(/\D/g, '') !== String(S.co.kennitala || '').replace(/\D/g, '');
    return '<div class="gr-kafli" data-gr-co><div class="gr-lab">1 · Fyrirtæki</div><div class="gr-co">' +
      '<div class="gr-co-t"><b>' + esc(S.co.nafn) + '</b><span>' + esc([ktSnid(S.co.kennitala) || 'kennitölu vantar', S.co.heimilisfang].filter(Boolean).join(' · ')) + '</span>' +
      (annarGreidandi ? '<span class="gr-ath">Greiðandi: ' + esc(g.nafn) + ' · ' + esc(ktSnid(g.kennitala)) + '</span>' : '') +
      (!S.co.customer_base_id ? '<span class="gr-ath">Greiðanda vantar — krafa fer ekki fyrr en hann er tengdur</span>' : '') +
      (S.coPct > 0 ? '<span class="gr-mut">Afsláttur félagsins ' + String(S.coPct).replace('.', ',') + ' %</span>' : '') +
      (S.hopur ? '<span class="gr-ath">Í afsláttarhópnum „' + esc(S.hopur) + '" — hópverð eru ekki sett sjálfkrafa hér; settu afslátt í línu ef hann á við</span>' : '') +
      '</div><button type="button" class="gr-b2" data-gr="skipta">Skipta</button></div></div>';
  }
  function valHtml() {
    return '<div class="gr-kafli"><div class="gr-lab">2 · Tegund</div><div class="gr-chips gr-chips3">' +
      TEG.map((t) => '<button type="button" class="gr-chip' + (S.teg === t.k ? ' on' : '') + '" data-gr-teg="' + t.k + '" aria-pressed="' + (S.teg === t.k) + '"><b>' + esc(t.heiti) + '</b><small>' + esc(t.lysing) + '</small></button>').join('') +
      '</div></div><div class="gr-kafli"><div class="gr-lab">3 · Kerfi</div><div class="gr-chips gr-chips5">' +
      KERFI.map((k) => '<button type="button" class="gr-chip gr-chip-k' + (S.kerfi === k.k ? ' on' : '') + '" data-gr-kerfi="' + k.k + '" aria-pressed="' + (S.kerfi === k.k) + '"><span class="gr-takn">' + k.takn + '</span><b>' + esc(k.heiti) + '</b></button>').join('') +
      '</div></div>';
  }
  function listiHtml() {
    const K = kerfiAf(S.kerfi);
    const c = S.listar[K.listi];
    let innihald;
    if (S.listiVilla) innihald = '<div class="gr-ath">Listinn hlóðst ekki: ' + esc(S.listiVilla) + '</div>';
    else if (!c) innihald = '<div class="gr-mut">Sæki lista…</div>';
    else {
      const q = String(S.listaLeit || '').trim().toLowerCase();
      const radir = c.lidir.filter((x) => !q || (x.nafn + ' ' + x.hopur).toLowerCase().indexOf(q) >= 0);
      if (!radir.length) innihald = '<div class="gr-mut">' + (c.lidir.length ? 'Ekkert passar við leitina.' : 'Listinn er tómur — „✎ Breyta lista" til að bæta í hann.') + '</div>';
      else {
        let hop = null; const h = [];
        radir.slice(0, 150).forEach((x) => {
          if (x.hopur !== hop) { hop = x.hopur; if (hop) h.push('<div class="gr-hop">' + esc(hop) + '</div>'); }
          const a = S.w.linur.find((l) => l.src === x.id);
          h.push('<button type="button" class="gr-vara' + (a ? ' valin' : '') + '" data-gr-vara="' + esc(x.id) + '"><span class="gr-vn">' + esc(x.nafn) + '</span>' +
            '<span class="gr-vv">' + (x.verd != null ? fmtKr(x.verd) : '<i>verð vantar</i>') + '</span><span class="gr-plus">' + (a ? '×' + esc(a.qty) : '＋') + '</span></button>');
        });
        innihald = h.join('') + (radir.length > 150 ? '<div class="gr-mut">… ' + (radir.length - 150) + ' fleiri — þrengdu leitina</div>' : '');
      }
    }
    return '<div class="gr-kafli"><div class="gr-lab">4 · ' + esc(K.takn + ' ' + K.heiti) + ' — vörur og þjónusta</div>' +
      '<div class="gr-raud"><input class="gr-inn" data-gr="listaleit" type="search" autocomplete="off" placeholder="Leita í listanum" value="' + esc(S.listaLeit) + '">' +
      '<button type="button" class="gr-b2" data-gr="breyta" title="Opnar ritil listans — þar er bætt varanlega í hann">✎ Breyta lista</button></div>' +
      '<div class="gr-listi">' + innihald + '</div>' +
      '<button type="button" class="gr-b2 gr-breidd" data-gr="frjals">＋ Lína utan lista (heiti og verð)</button></div>';
  }
  function linurHtml() {
    if (!S.w.linur.length) return '<div class="gr-mut gr-tom">Engar línur enn — veldu úr listanum eða bættu við línu utan lista.</div>';
    return S.w.linur.map((l, i) => {
      const s = num(l.qty) * num(l.price) * (1 - Math.min(Math.max(num(l.afsl), 0), 100) / 100);
      return '<div class="gr-lina" data-gr-lid="' + esc(l.lid) + '">' +
        '<input class="gr-inn gr-ln" data-gr-f="name" value="' + esc(l.name) + '" placeholder="Heiti línu" aria-label="Heiti línu ' + (i + 1) + '">' +
        '<div class="gr-lr">' +
          '<div class="gr-mg"><button type="button" class="gr-sk" data-gr-mg="-1" aria-label="Fækka">−</button><input class="gr-inn gr-q" data-gr-f="qty" inputmode="decimal" value="' + esc(l.qty) + '" aria-label="Magn"><button type="button" class="gr-sk" data-gr-mg="1" aria-label="Fjölga">+</button></div>' +
          '<label class="gr-pf"><input class="gr-inn gr-p" data-gr-f="price" data-gr-price="' + esc(String(l.price || '').trim()) + '" inputmode="decimal" value="' + esc(l.price) + '" placeholder="Verð"><span>kr án vsk</span></label>' +
          '<label class="gr-pf gr-af"><input class="gr-inn" data-gr-f="afsl" inputmode="decimal" value="' + esc(l.afsl) + '" placeholder="0"><span>% afsl.</span></label>' +
          '<span class="gr-ls" data-gr-ls>' + (s > 0 ? fmtKr(s) : '—') + '</span>' +
          '<button type="button" class="gr-x" data-gr="eyda" aria-label="Fjarlægja línu">×</button>' +
        '</div></div>';
    }).join('');
  }
  function samtolHtml() {
    const r = utreikningur();
    if (!r) return '<div class="gr-ath">Reiknivélin (546) er ekki hlaðin.</div>';
    return '<div class="gr-sum" data-gr-sum>' +
      '<div><span>Án vsk</span><b>' + fmtKr(r.se) + '</b></div>' +
      '<div><span>Vsk 24 %</span><b>' + fmtKr(r.vs) + '</b></div>' +
      (S.coPct > 0 ? '<div><label class="gr-chk"><input type="checkbox" data-gr="afsl"' + (S.w.an_afsl ? '' : ' checked') + '> Afsláttur félagsins ' + String(S.coPct).replace('.', ',') + ' %</label><b>' + (r.afsl ? '−' + fmtKr(r.afsl) : '0 kr') + '</b></div>' : '') +
      '<div class="gr-alls"><span>Samtals m. vsk</span><b>' + fmtKr(r.to) + '</b></div>' +
      (r.vantar ? '<div class="gr-ath">' + (r.vantar === 1 ? 'Ein lína er án verðs og fer ekki með' : r.vantar + ' línur eru án verðs og fara ekki með') + '</div>' : '') +
      '</div>';
  }
  function takkiHtml() {
    const r = utreikningur();
    const ok = !!(S.co && r && r.linur.length && r.to > 0) && !S.busy;
    return '<button type="button" class="gr-adal" data-gr="buatil"' + (ok ? '' : ' disabled') + '>' + (S.busy ? 'Stofna drög…' : '🧾 Búa til reikningsdrög') + '</button>' +
      '<p class="gr-mut gr-skyr">Drögin fara í <b>Drög</b> og <b>Kröfu yfirlit</b>. Ekkert er sent héðan — krafan er send úr Kröfu yfirliti.</p>';
  }
  function teiknaTakka() { const t = document.querySelector('#' + ROOT_ID + ' [data-gr-takki]'); if (t) t.innerHTML = takkiHtml(); }
  function reikningurHtml() {
    const K = kerfiAf(S.kerfi), T = tegAf(S.teg);
    if (S.teg === 'uttekt') {
      return '<div class="gr-spjald"><div class="gr-sh"><span class="gr-eb">Úttekt · ' + esc(K.heiti) + '</span></div><div class="gr-sb">' +
        '<p>Úttektarreikningur verður til <b>í skoðuninni sjálfri</b>, svo skýrslan og reikningurinn segi það sama (tækjafjöldi og þjónusta). Þar er sama verðspjald og „Klára skoðun — búa til reikning".</p>' +
        (S.co ? '<button type="button" class="gr-adal" data-gr="skodun">Opna ' + esc(K.heiti.toLowerCase()) + 'skoðun — ' + esc(S.co.nafn) + ' →</button>' : '<p class="gr-mut">Veldu fyrirtæki fyrst.</p>') +
        '<p class="gr-mut">Útkall eða búðarsala á sama stað? Veldu þá tegund hér að ofan.</p></div></div>';
    }
    return '<div class="gr-spjald"><div class="gr-sh"><span class="gr-eb">' + esc(T.heiti + ' · ' + K.heiti) + '</span><span class="gr-st">' + (S.co ? esc(S.co.nafn) : 'Ekkert fyrirtæki valið') + '</span></div><div class="gr-sb">' +
      '<div class="gr-lab">5 · Línur á reikningnum</div><div class="gr-linur" data-gr-linur>' + linurHtml() + '</div>' +
      '<label class="gr-lab" for="_gr548-texti">Texti á reikning (prentast)</label>' +
      '<textarea id="_gr548-texti" class="gr-inn gr-ta" data-gr="texti" rows="2" placeholder="t.d. Skipt um reykskynjara í stigagangi">' + esc(S.texti) + '</textarea>' +
      '<label class="gr-lab" for="_gr548-nota">Innri nóta (sést í Kröfu yfirliti, ekki á reikningi)</label>' +
      '<input id="_gr548-nota" class="gr-inn" data-gr="nota" value="' + esc(S.nota) + '" placeholder="valfrjálst">' +
      samtolHtml() + '<div data-gr-takki>' + takkiHtml() + '</div></div></div>';
  }
  function sidastHtml() {
    const s = S.sidast; if (!s) return '';
    return '<div class="gr-buid"><div><b>✓ Drög ' + esc(s.num || '') + ' stofnuð</b><span>' + esc(s.teg + ' · ' + s.kerfi + ' · ' + s.co) + ' · ' + fmtKr(+s.samtals || 0) + ' m. vsk</span></div>' +
      '<div class="gr-buid-b"><button type="button" class="gr-b2" data-gr="opnainv">Opna reikninginn</button><button type="button" class="gr-b2" data-gr="krofur">Kröfu yfirlit →</button><button type="button" class="gr-b2" data-gr="lokabuid">Loka</button></div></div>';
  }
  function teikna() {
    const root = document.getElementById(ROOT_ID); if (!root) return;
    const f = document.activeElement, fSel = f && root.contains(f) ? (f.getAttribute('data-gr') || null) : null;
    root.innerHTML =
      '<header class="gr-haus"><div class="gr-eyebrow">Slökkvitæki ehf · Reikningur</div><h1>Gera reikning</h1>' +
      '<p>Útkall, búðarsala eða úttekt — í <b>slökkvitækjum, brunakerfi, slökkvikerfi, úðakerfi eða stigleiðslu</b>. Verður að drögum; ekkert sent héðan.</p></header>' +
      sidastHtml() +
      '<div class="gr-grid"><div class="gr-vinstri">' + fyrirtaekiHtml() + valHtml() + (S.teg === 'uttekt' ? '' : listiHtml()) + '</div>' +
      '<div class="gr-haegri">' + reikningurHtml() + '</div></div>';
    teiknaLeit();
    if (fSel === 'leit' || fSel === 'listaleit') { const el = root.querySelector('[data-gr="' + fSel + '"]'); if (el) { el.focus(); try { const n = el.value.length; el.setSelectionRange(n, n); } catch (_) {} } }
  }
  function uppfaeraTolur() {
    const root = document.getElementById(ROOT_ID); if (!root) return;
    root.querySelectorAll('[data-gr-lid]').forEach((row) => {
      const l = S.w.linur.find((x) => x.lid === row.getAttribute('data-gr-lid')); if (!l) return;
      const s = num(l.qty) * num(l.price) * (1 - Math.min(Math.max(num(l.afsl), 0), 100) / 100);
      const ls = row.querySelector('[data-gr-ls]'); if (ls) ls.textContent = s > 0 ? fmtKr(s) : '—';
      const p = row.querySelector('[data-gr-f="price"]'); if (p) p.setAttribute('data-gr-price', String(l.price || '').trim());
    });
    const sum = root.querySelector('[data-gr-sum]'); if (sum) sum.outerHTML = samtolHtml();
    teiknaTakka();
  }

  /* ── ATBURÐIR ───────────────────────────────────────────────────────────────────────────────────────────── */
  function smellur(e) {
    const t = e.target;
    const hit = t.closest('[data-gr-co-id]'); if (hit) { veljaFyrirtaeki(+hit.getAttribute('data-gr-co-id')); return; }
    const tg = t.closest('[data-gr-teg]'); if (tg) { S.teg = tg.getAttribute('data-gr-teg'); teikna(); if (S.teg !== 'uttekt') hladaLista(false); return; }
    const kf = t.closest('[data-gr-kerfi]'); if (kf) {
      const nytt = kf.getAttribute('data-gr-kerfi');
      if (nytt !== S.kerfi && S.w.linur.some((l) => l.src)) toast('Línur úr fyrri lista standa — fjarlægðu þær sem eiga ekki við');
      S.kerfi = nytt; S.listaLeit = ''; teikna(); hladaLista(false); return;
    }
    const va = t.closest('[data-gr-vara]'); if (va) {
      const K = kerfiAf(S.kerfi), c = S.listar[K.listi];
      const x = c && c.lidir.find((y) => y.id === va.getAttribute('data-gr-vara'));
      if (x) baetaVid(x);
      return;
    }
    const mg = t.closest('[data-gr-mg]'); if (mg) {
      const row = mg.closest('[data-gr-lid]'); const l = row && S.w.linur.find((x) => x.lid === row.getAttribute('data-gr-lid')); if (!l) return;
      const n = Math.max(0, num(l.qty) + (+mg.getAttribute('data-gr-mg')));
      l.qty = fmtInn(n); const q = row.querySelector('[data-gr-f="qty"]'); if (q) q.value = l.qty; uppfaeraTolur(); return;
    }
    const b = t.closest('[data-gr]'); if (!b) return;
    const a = b.getAttribute('data-gr');
    if (a === 'skipta') { S.co = null; S.greidandi = null; S.coPct = 0; S.hopur = null; teikna(); const el = document.querySelector('#' + ROOT_ID + ' [data-gr="leit"]'); if (el) el.focus(); }
    else if (a === 'eyda') { const row = b.closest('[data-gr-lid]'); S.w.linur = S.w.linur.filter((x) => !row || x.lid !== row.getAttribute('data-gr-lid')); teikna(); }
    else if (a === 'frjals') { frjals(); const ls = document.querySelectorAll('#' + ROOT_ID + ' .gr-ln'); const el = ls[ls.length - 1]; if (el) { el.focus(); try { el.scrollIntoView({ block: 'center' }); } catch (_) {} } }
    else if (a === 'breyta') breytaLista();
    else if (a === 'buatil') buaTil();
    else if (a === 'skodun') opnaSkodun();
    else if (a === 'opnainv') { if (S.sidast) opnaReikning(S.sidast.id); }
    else if (a === 'krofur') { if (window.App && App.switchView) App.switchView('krofu-yfirlit'); }
    else if (a === 'lokabuid') { S.sidast = null; teikna(); }
  }
  function innslattur(e) {
    const t = e.target;
    const a = t.getAttribute('data-gr');
    if (a === 'leit') { leita(t.value); return; }
    if (a === 'listaleit') {
      S.listaLeit = t.value;
      const box = document.querySelector('#' + ROOT_ID + ' .gr-listi');
      if (box) { const tmp = document.createElement('div'); tmp.innerHTML = listiHtml(); const nyr = tmp.querySelector('.gr-listi'); if (nyr) box.innerHTML = nyr.innerHTML; }
      return;
    }
    if (a === 'texti') { S.texti = t.value; return; }
    if (a === 'nota') { S.nota = t.value; return; }
    if (a === 'afsl') { S.w.an_afsl = !t.checked; uppfaeraTolur(); return; }
    const f = t.getAttribute('data-gr-f');
    if (f) {
      const row = t.closest('[data-gr-lid]'); const l = row && S.w.linur.find((x) => x.lid === row.getAttribute('data-gr-lid')); if (!l) return;
      l[f] = t.value; uppfaeraTolur();
    }
  }

  /* ── CSS ────────────────────────────────────────────────────────────────────────────────────────────────── */
  function css() {
    if (document.getElementById('_gr548-css')) return;
    const R = '#' + ROOT_ID;
    const st = document.createElement('style'); st.id = '_gr548-css';
    st.textContent = [
      '#' + VIEW_ID + '{padding:0}',
      R + '{font-family:' + SANS + ';color:#11141c;max-width:1180px;margin:0 auto;padding:14px 12px 120px;container-type:inline-size}',
      R + ' *{box-sizing:border-box}',
      R + ' .gr-haus{background:' + METAL + ';color:#fff;border-radius:14px;padding:16px 18px 14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 3px 10px rgba(10,14,22,.18);margin-bottom:12px}',
      R + ' .gr-eyebrow{font:700 11px ' + MONO + ';letter-spacing:.2em;text-transform:uppercase;color:#f0a35a}',
      R + ' .gr-haus h1{font:700 28px/1.1 ' + DISP + ';letter-spacing:-.01em;margin:6px 0 6px;color:#fff}',
      R + ' .gr-haus p{margin:0;font-size:14px;line-height:1.45;color:#d9dee6}',
      R + ' .gr-grid{display:grid;grid-template-columns:1fr;gap:12px}',
      '@container (min-width:860px){' + R + ' .gr-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}' + R + ' .gr-haegri{position:sticky;top:8px;align-self:start}}',
      R + ' .gr-kafli{background:#fff;border-radius:12px;padding:12px;box-shadow:inset 0 0 0 1px rgba(20,24,34,.14);margin-bottom:12px}',
      R + ' .gr-lab{display:block;font:700 11px ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:#3d4452;margin:2px 0 8px}',
      R + ' .gr-inn{width:100%;min-height:46px;font:400 16px ' + SANS + ';color:#11141c;background:#fff;border:1px solid #aab2c0;border-radius:10px;padding:10px 12px}',
      R + ' .gr-inn:focus{outline:2px solid #d9541e;outline-offset:1px;border-color:#d9541e}',
      R + ' .gr-mut{color:#4a5160;font-size:14px;line-height:1.4}',
      R + ' .gr-ath{color:#9a3412;font-size:14px;font-weight:600;line-height:1.35}',
      R + ' .gr-hits{display:flex;flex-direction:column;gap:6px;margin-top:8px}',
      R + ' .gr-hit{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:52px;padding:8px 12px;border:1px solid #d3d8e1;border-radius:10px;background:#f6f8fb;text-align:left;cursor:pointer;font-family:' + SANS + '}',
      R + ' .gr-hit b{font-size:16px;color:#11141c}',
      R + ' .gr-hit span{font:400 13px ' + MONO + ';color:#4a5160}',
      R + ' .gr-co{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}',
      R + ' .gr-co-t{display:flex;flex-direction:column;gap:3px;min-width:0}',
      R + ' .gr-co-t b{font:700 20px/1.2 ' + DISP + '}',
      R + ' .gr-co-t span:not(.gr-ath):not(.gr-mut){font:400 13px ' + MONO + ';color:#4a5160}',
      R + ' .gr-b2{min-height:44px;padding:8px 14px;border:1px solid #aab2c0;border-radius:10px;background:#fff;color:#11141c;font:600 14px ' + SANS + ';cursor:pointer;white-space:nowrap}',
      R + ' .gr-b2:hover{border-color:#11141c}',
      R + ' .gr-breidd{width:100%;margin-top:8px}',
      R + ' .gr-chips{display:grid;gap:8px}',
      R + ' .gr-chips3{grid-template-columns:repeat(3,minmax(0,1fr))}',
      R + ' .gr-chips5{grid-template-columns:repeat(3,minmax(0,1fr))}',
      '@container (min-width:520px){' + R + ' .gr-chips5{grid-template-columns:repeat(5,minmax(0,1fr))}}',
      R + ' .gr-chip{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:56px;padding:8px 6px;border:1px solid #aab2c0;border-radius:10px;background:#f6f8fb;color:#11141c;cursor:pointer;font-family:' + SANS + ';text-align:center}',
      R + ' .gr-chip b{font-size:15px;font-weight:700}',
      R + ' .gr-chip small{font-size:12px;line-height:1.25;color:#4a5160}',
      R + ' .gr-chip.on{background:' + METAL + ';border-color:#000;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.12)}',
      R + ' .gr-chip.on small{color:#d9dee6}',
      R + ' .gr-takn{font-size:20px;line-height:1}',
      R + ' .gr-raud{display:flex;gap:8px;align-items:stretch}',
      R + ' .gr-listi{display:flex;flex-direction:column;gap:4px;margin-top:8px;max-height:52vh;overflow-y:auto;overscroll-behavior:contain}',
      R + ' .gr-hop{font:700 11px ' + MONO + ';letter-spacing:.14em;text-transform:uppercase;color:#3d4452;padding:8px 2px 2px}',
      R + ' .gr-vara{display:grid;grid-template-columns:minmax(0,1fr) auto 44px;align-items:center;gap:8px;min-height:48px;padding:4px 4px 4px 12px;border:1px solid #e1e5ec;border-radius:10px;background:#fff;text-align:left;cursor:pointer;font-family:' + SANS + '}',
      R + ' .gr-vara.valin{border-color:#16783f;background:#f0f8f3}',
      R + ' .gr-vn{font-size:15px;line-height:1.3;color:#11141c}',
      R + ' .gr-vv{font:500 13px ' + MONO + ';color:#3d4452;white-space:nowrap}',
      R + ' .gr-vv i{font-style:normal;color:#9a3412}',
      R + ' .gr-plus{display:flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:8px;background:#eef1f5;font:700 15px ' + MONO + ';color:#11141c}',
      R + ' .gr-vara.valin .gr-plus{background:#16783f;color:#fff}',
      R + ' .gr-spjald{border-radius:12px;overflow:hidden;background:#e9edf3;box-shadow:inset 0 0 0 1px rgba(20,24,34,.16),0 3px 8px rgba(10,14,22,.16)}',
      R + ' .gr-sh{background:' + METAL + ';color:#fff;padding:12px 14px;display:flex;flex-direction:column;gap:3px}',
      R + ' .gr-eb{font:700 11.5px ' + MONO + ';letter-spacing:.2em;text-transform:uppercase;color:#d9dee6}',
      R + ' .gr-st{font:700 18px/1.2 ' + DISP + ';color:#fff}',
      R + ' .gr-sb{padding:12px;display:flex;flex-direction:column;gap:6px}',
      R + ' .gr-sb p{margin:0 0 6px;font-size:15px;line-height:1.45}',
      R + ' .gr-tom{padding:6px 2px 10px}',
      R + ' .gr-linur{display:flex;flex-direction:column;gap:8px;margin-bottom:8px}',
      R + ' .gr-lina{background:#fff;border-radius:10px;padding:8px;box-shadow:inset 0 0 0 1px rgba(20,24,34,.12);display:flex;flex-direction:column;gap:6px}',
      R + ' .gr-lr{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
      R + ' .gr-mg{display:flex;align-items:center;gap:4px}',
      R + ' .gr-sk{width:44px;height:44px;border:1px solid #aab2c0;border-radius:10px;background:#f6f8fb;font:700 20px ' + MONO + ';color:#11141c;cursor:pointer}',
      R + ' .gr-q{width:64px;text-align:center;padding:8px 4px;font-family:' + MONO + '}',
      R + ' .gr-pf{display:flex;flex-direction:column;gap:1px}',
      R + ' .gr-pf span{font:500 11px ' + MONO + ';color:#4a5160}',
      R + ' .gr-p{width:118px;font-family:' + MONO + ';text-align:right}',
      R + ' .gr-af .gr-inn{width:64px;font-family:' + MONO + ';text-align:right}',
      R + ' .gr-ls{margin-left:auto;font:700 15px ' + MONO + ';white-space:nowrap}',
      R + ' .gr-x{width:44px;height:44px;border:0;border-radius:10px;background:transparent;color:#4a5160;font-size:24px;cursor:pointer}',
      R + ' .gr-x:hover{background:#fdecec;color:#9b1c1c}',
      R + ' .gr-ta{min-height:60px;resize:vertical}',
      R + ' .gr-sum{background:#fff;border-radius:10px;padding:10px 12px;margin-top:8px;box-shadow:inset 0 0 0 1px rgba(20,24,34,.12);display:flex;flex-direction:column;gap:4px}',
      R + ' .gr-sum>div{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:15px}',
      R + ' .gr-sum b{font:600 15px ' + MONO + '}',
      R + ' .gr-sum .gr-alls{border-top:1px solid #d3d8e1;margin-top:4px;padding-top:8px}',
      R + ' .gr-sum .gr-alls span{font-weight:700}',
      R + ' .gr-sum .gr-alls b{font:700 22px ' + MONO + '}',
      R + ' .gr-chk{display:flex;align-items:center;gap:8px;min-height:44px;cursor:pointer}',
      R + ' .gr-chk input{width:22px;height:22px}',
      R + ' .gr-adal{width:100%;min-height:54px;margin-top:10px;border:1px solid #02160a;border-radius:12px;background:' + GRAENN + ';color:#fff;font:700 17px ' + SANS + ';letter-spacing:.01em;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 2px 6px rgba(1,13,5,.3)}',
      R + ' .gr-adal[disabled]{opacity:.45;cursor:not-allowed}',
      R + ' .gr-skyr{margin:8px 0 0;font-size:13.5px}',
      R + ' .gr-buid{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;background:#f0f8f3;border:1px solid #16783f;border-left:4px solid #16783f;border-radius:12px;padding:10px 12px;margin-bottom:12px}',
      R + ' .gr-buid>div:first-child{display:flex;flex-direction:column;gap:2px}',
      R + ' .gr-buid b{font-size:16px;color:#0b4a26}',
      R + ' .gr-buid span{font-size:14px;color:#1f3b2a}',
      R + ' .gr-buid-b{display:flex;flex-wrap:wrap;gap:6px}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ── SÝN / LEIÐSÖGN (sama mynstur og 491 Vasinn) ────────────────────────────────────────────────────────── */
  function ensureView() {
    let v = document.getElementById(VIEW_ID);
    if (v) return v;
    v = document.createElement('div'); v.id = VIEW_ID; v.className = 'view';
    v.innerHTML = '<div id="' + ROOT_ID + '"></div>';
    v.addEventListener('click', smellur);
    v.addEventListener('input', innslattur);
    v.addEventListener('change', (e) => { if (e.target && e.target.getAttribute('data-gr') === 'afsl') innslattur(e); });
    document.body.appendChild(v);
    return v;
  }
  const erVirk = () => { const vv = document.getElementById(VIEW_ID); return !!(vv && vv.classList.contains('active')); };
  function madurinn() {
    try {
      const p = window.__hubNotandiP;
      if (p && p.then) p.then((st) => { const n = st && st.user && st.user.nafn; if (n) S.madur = String(n).split(' ')[0]; }).catch(() => {});
    } catch (_) {}
    if (!S.madur) { try { S.madur = (window.BordStarfsmadur && BordStarfsmadur.get && BordStarfsmadur.get()) || ''; } catch (_) {} }
  }
  function open() {
    css(); ensureView();
    document.querySelectorAll('.view,[id^="view-"]').forEach((x) => { if (x.id !== VIEW_ID) { x.style.display = 'none'; x.classList.remove('active'); } });
    const v = document.getElementById(VIEW_ID);
    v.style.display = 'block'; v.classList.add('active');
    document.querySelectorAll('.vnav-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-view') === NAV_KEY));
    try { localStorage.setItem('lastView', NAV_KEY); } catch (_) {}
    try { if ((location.hash || '').replace(/^#/, '') !== NAV_KEY) history.replaceState(null, '', '#' + NAV_KEY); } catch (_) {}
    madurinn();
    teikna();
    if (S.teg !== 'uttekt') hladaLista(false);
  }
  function hide() { try { const v = document.getElementById(VIEW_ID); if (v) { v.style.display = 'none'; v.classList.remove('active'); } } catch (_) {} }
  function navTakki() {
    if (document.querySelector('.view-nav [data-view="' + NAV_KEY + '"]')) return true;
    const nav = document.querySelector('nav.view-nav, .view-nav');
    if (!nav || !nav.querySelector('.vnav-btn[data-view]')) return false;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'vnav-btn'; b.dataset.view = NAV_KEY; b.setAttribute('title', 'Gera reikning — útkall, búðarsala, úttekt');
    b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" data-sb-svg="1" data-sb-key="Gera reikning" aria-hidden="true">' + IK + '</svg><span>Gera reikning</span>';
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (window.App && App.switchView) App.switchView(NAV_KEY); else open(); });
    const sala = nav.querySelector('.vnav-btn[data-view="sala"]');
    if (sala && sala.parentNode === nav) sala.insertAdjacentElement('afterend', b); else nav.appendChild(b);   // 68 þekkir „Gera reikning" (á eftir Sölu)
    return true;
  }
  function patchSwitchView() {
    if (!window.App) { setTimeout(patchSwitchView, 150); return; }
    if (window.App._gr548Patched) return;
    const orig = window.App.switchView;
    window.App.switchView = function (view) {
      if (view === NAV_KEY) { open(); return; }
      const r = orig ? orig.apply(this, arguments) : undefined;
      hide();
      return r;
    };
    for (const k in orig) { try { window.App.switchView[k] = orig[k]; } catch (_) {} }
    window.App._gr548Patched = true;
  }
  function boot() {
    patchSwitchView();
    (function nt(n) { if (navTakki()) return; if (n < 40) setTimeout(() => nt(n + 1), 300); })(0);
    if ((location.hash || '').replace(/^#/, '') === NAV_KEY) setTimeout(() => { if (window.App && App.switchView) App.switchView(NAV_KEY); else open(); }, 300);
    window.addEventListener('hashchange', () => { if ((location.hash || '').replace(/^#/, '') === NAV_KEY && !erVirk()) open(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.GeraReikning = {
    // opna(fid?, { kerfi?, teg? }) — 549 opnar t.d. með { kerfi: 'stigleidsla', teg: 'utkall' }
    opna: (fid, o) => {
      o = o || {};
      if (o.kerfi && KERFI.some((x) => x.k === o.kerfi)) { S.kerfi = o.kerfi; S.listaLeit = ''; }
      if (o.teg && TEG.some((x) => x.k === o.teg)) S.teg = o.teg;
      if (window.App && App.switchView) App.switchView(NAV_KEY); else open();
      if (fid) veljaFyrirtaeki(+fid);
    },
    S, version: '548'
  };
  console.log('[548] Gera reikning — reikningsdrög úr síma');
})();
