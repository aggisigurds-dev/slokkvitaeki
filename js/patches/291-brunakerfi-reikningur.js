/* === BRUNAKERFI REIKNINGSDRÖG VIÐ LOKIÐ + STÖÐULÍNA (2026-07-30) ===
 *
 * Verkefnalisti (Agnar svaraði „Both"): „Brunakerfi: stofna reikning sjálfkrafa
 * við LOKIÐ + stöðulína á prófíl".
 *
 * 1) SJÁLFVIRK REIKNINGSDRÖG: þegar skoðunarskýrsla brunakerfis er kláruð
 *    („✅ Ljúka & vista PDF" → finalize() í patch 273, S.status='final') kallar
 *    273 í BrunakerfiReikningur.onFinal(ctx) — fire-and-forget, stöðvar ALDREI
 *    lokunina. Hér er stofnuð DRÖG-röð í `solur`:
 *      status='drog' · greitt_med='reikningur' · source='brunakerfi'
 *    Verðið kemur úr verð-línum skýrslunnar (S.data.verd.linur); ef þær eru
 *    tómar er reynt autoVerdLines() (búnaðarteljarar × tengdir verðlista-liðir,
 *    reiknað í 273 og sent með í ctx.autoLinur); finnist ekkert verð eru drögin
 *    samt stofnuð með EINNI 0-kr línu „Ársskoðun brunaviðvörunarkerfis <ár>" og
 *    viðvörun í toasti „verð vantar — stilla fyrir útgáfu" (ALLTAF LEYFA VISTUN). Enginn texti fer í athugasemdir
 *    (05.10.2026 — þær prentast á reikninginn).
 *
 *    TALNAVENJAN er sú EINA studda (CLAUDE.md „Afsláttar-samræming" / 273
 *    createInvoice): línur bera FULLT einingaverð án vsk, `afslattur` = kr sem
 *    dregst af HEILDINNI m. vsk, samtals = brúttó − afslattur, án-vsk/vsk
 *    skalast (VSK tekur afrúnun svo ex+vsk === samtals). Aldrei bæði bakað í
 *    línur OG afslattur.
 *
 *    IDEMPOTENT: lykillinn er non-void `solur`-röð með source='brunakerfi' +
 *    customer_id = fyrirtækið + árið (sale_id sem skýrslan geymir í
 *    data.verd.sale_id, EÐA created_at innan ársins, EÐA „úttekt YY-" í
 *    athugasemd). Finnist slík röð eru ENGIN ný drög stofnuð — hún er tengd
 *    við skýrsluna og tilkynnt í staðinn.
 *
 * 2) STÖÐULÍNA Á PRÓFÍL: brunakerfis-síða fyrirtækisins (patch 274) kallar
 *    decorateProfile(C, wrap) í lok render() → lítil rönd fyrir ofan gridið:
 *    „🧾 Brunakerfi <ár>: LOKIÐ ✓ · Reikningur: R-… (drög) [Opna]" eða
 *    „… enginn [＋ Stofna drög]" (sami ferill og við LOKIÐ, idempotent).
 *
 * Engar schema-breytingar; num-ið kemur úr DB-triggernum solur_set_num.
 * Public: window.BrunakerfiReikningur = { onFinal, decorateProfile, findInvoice }
 */
(() => {
  if (window.__bkReiknInstalled) return;
  window.__bkReiknInstalled = true;

  const VAT_PCT = 24;

  function SB() { return (window.DB && DB.sb) || null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function num(v) { const s = String(v == null ? '' : v).replace(/\s/g, '').replace(/\.(?=\d{3}(?:[.,]|$))/g, '').replace(',', '.'); const n = parseFloat(s); return isFinite(n) ? n : null; }   // 30.09.2026: 16.670 = 16670 (þúsundapunktur), 1,5 = 1.5
  function fmtKr(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr'; }
  function fmtDags(iso) { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  function toast(msg, bad) {
    let t = document.getElementById('_bkr-toast');
    if (!t) { t = document.createElement('div'); t.id = '_bkr-toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:12000;padding:11px 20px;border-radius:99px;font-weight:800;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.35);transition:opacity .3s;opacity:1;background:' + (bad ? '#b91c1c' : '#14532d') + ';color:#fff';
    clearTimeout(t._h); t._h = setTimeout(() => { t.style.opacity = '0'; }, 3400);
  }

  // ── idempotency: finna reikning skýrslu-árs fyrirtækisins ──────────────────
  // Lykill: non-void solur-röð, source='brunakerfi', customer_id=coId og
  // (saleId úr data.verd EÐA created_at innan ársins EÐA „úttekt YY-" í aths).
  async function findInvoice(coId, year, saleId) { return (await finnaReikning(coId, year, saleId)).row; }
  // 24.12.2026: { row, villa } — villa = lestur brást, svo „enginn" er óvíst. onFinal stofnar þá engin drög (gætu verið til).
  async function finnaReikning(coId, year, saleId) {
    const sb = SB(); if (!sb) return { row: null, villa: 'engin gagnabankatenging' };
    let villa = '';
    if (saleId) {
      try {
        const r = await sb.from('solur').select('id,num,status,samtals,athugasemdir,paid_at,krafa_sent_at,invoiced_at').eq('id', saleId).limit(1);   // 07.09.2026: staða reiknings á ársyfirlit 274
        if (r && r.error) throw r.error;
        const row = r && r.data && r.data[0];
        if (row && row.status !== 'void') return { row, villa: '' };
      } catch (e) { villa = String((e && e.message) || e); }
    }
    try {
      const q = await sb.from('solur').select('id,num,status,samtals,created_at,athugasemdir,paid_at,krafa_sent_at,invoiced_at')
        .eq('source', 'brunakerfi').eq('customer_id', coId).neq('status', 'void')
        .order('created_at', { ascending: false }).limit(50);
      if (q && q.error) throw q.error;
      const rows = (q && q.data) || [];
      const yy = String(year).slice(-2);
      const re = new RegExp('úttekt\\s+' + yy + '-');
      return { row: rows.find(x => String(x.created_at || '').slice(0, 4) === String(year) || re.test(x.athugasemdir || '')) || null, villa };
    } catch (e) { console.warn('[bkr] findInvoice', e); return { row: null, villa: String((e && e.message) || e) }; }
  }

  // ── sölulíkami úr ctx (SAMA stærðfræði og 273 createInvoice) ───────────────
  function buildDraftBody(co, year, ctx, coPct) {
    // 04.10.2026 (Agnar: „útreikningarnir eru ekki að uppfærast miðað við skýrsluna").
    // Mælt á úttekt 26-0007 (Center Hótel – Arnarhvoll): skýrslan taldi 196 einingar
    // og REIKNINGURINN var réttur — 9 línur, 347.845 kr, reiknaður úr búnaðartöflunni.
    // En skýrslan sjálf bar áfram ÞRJÁR gamlar verðlínur (11.471 kr), svo spjaldið
    // sýndi 14.224 kr. Fallback-greinin hér að neðan reiknar línurnar en skrifaði þær
    // hvergi — þær lifðu aðeins í sölunni. fraAuto ber þær til baka svo skýrsla,
    // spjald og reikningur segi allt sömu töluna.
    let linur = [], to = 0, afsl = 0, missingPrice = false, fraAuto = null;
    const lin = (ctx.linur || []);
    const auto = (ctx.autoLinur || []);
    if (lin.length && Math.round(ctx.verdTotal || 0) > 0) {
      // verð-línur skýrslunnar. 05.10.2026 (Agnar, R-001082 Center Hótel: „var síðan ekki að taka inn afsláttinn"):
      // línurnar báru FULLT verð og afsl á línu týndist — verdGross (273 model / optsFromReport) er summa línanna EFTIR
      // línuafslátt, svo afsl hér varð aðeins heildarafslátturinn (0) á meðan samtals var nettó. Prentaði reikningurinn
      // (10) reiknar úr línunum → 350.760 í stað 285.209. Nú er línuafslátturinn BAKAÐUR í einingaverðið og merktur í
      // lýsingunni („· −20% afsl.", 165-venjan) — sama og 273 createInvoice og varaleiðin hér að neðan; afsl = aðeins
      // heildarafslátturinn, reiknaður úr línunum sjálfum svo summa lína − afsl = samtals.
      const V = window.BrunakerfiVerd;
      const netto = l => (V && V.netto) ? V.netto(l) : (num(l.price) || 0) * (1 - Math.min(Math.max(num(l.afsl) || 0, 0), 100) / 100);
      const heiti = l => (V && V.heiti) ? V.heiti(l) : ((l.name || '') + ((num(l.afsl) || 0) > 0 ? ' · −' + String(num(l.afsl)).replace('.', ',') + '% afsl.' : ''));
      linur = lin.map(l => ({ type: 'service', desc: heiti(l), qty: num(l.qty) || 0, unit_price_ex_vat: netto(l), vsk_pct: VAT_PCT, ref: '' }));
      to = Math.round(ctx.verdTotal);
      const brutto = Math.round(linur.reduce((a, l) => a + l.qty * l.unit_price_ex_vat, 0) * (1 + VAT_PCT / 100));
      afsl = Math.max(0, brutto - to);
      if (afsl === 0 && (coPct || 0) > 0) { afsl = Math.round(brutto * coPct / 100); to = brutto - afsl; }
    } else if (auto.some(l => (num(l.qty) || 0) > 0 && (num(l.price) || 0) > 0)) {
      // fallback: reiknaðar línur úr búnaðaryfirlitinu (enginn afsláttur)
      const al = auto.filter(l => (num(l.qty) || 0) > 0);
      const V = window.BrunakerfiVerd;
      linur = al.map(l => ({ type: 'service',
        desc: (V && V.heiti) ? V.heiti(l) : (l.name || ''),
        qty: num(l.qty) || 0,
        unit_price_ex_vat: (V && V.netto) ? V.netto(l) : (num(l.price) || 0),
        vsk_pct: VAT_PCT, ref: '' }));
      const sum = al.reduce((a, l) => a + vLina(l), 0);
      const brutto = Math.round(sum * (1 + VAT_PCT / 100));
      if ((coPct || 0) > 0) { afsl = Math.round(brutto * coPct / 100); to = brutto - afsl; }
      else to = brutto;
      fraAuto = al.map(l => ({ name: l.name || '', qty: String(num(l.qty) || 0), price: String(num(l.price) || 0), afsl: l.afsl == null ? '' : String(l.afsl) }));
    }
    if (!linur.length || !(to > 0)) {
      // ekkert verð finnanlegt → drögin stofnast SAMT (ALLTAF LEYFA VISTUN)
      missingPrice = true;
      linur = [{ type: 'service', desc: 'Ársskoðun brunaviðvörunarkerfis ' + year, qty: 1, unit_price_ex_vat: 0, vsk_pct: VAT_PCT, ref: '' }];
      to = 0; afsl = 0;
    }
    const se = Math.round(to / (1 + VAT_PCT / 100)), vs = to - se;
    const ktd = String(co.kennitala || '').replace(/\D/g, '');
    return {
      missingPrice,
      fraAuto,
      row: {
        customer_nafn: co.nafn || '', customer_id: co.id, customer_kt: ktd || null,
        starfsmadur: ctx.madur || 'Kassi', linur,
        upphaed_an_vsk: se, vsk_upphaed: vs, samtals: to, afslattur: afsl,
        // 30.09.2026 (Agnar: „Reikningsdrög vistuðust ekki: new row for relation
        // \"solur\" violates check constraint \"solur_status_check\""). Taflan leyfir
        // AÐEINS 'drog' · 'final' · 'void'. Þessi eini staður skrifaði enska orðið,
        // svo hver einasta tilraun til að stofna drög af brunakerfis-skýrslu féll á
        // skilyrðinu — mælt sama dag: 51 rað með 'drog', 0 með 'draft', þ.e. leiðin
        // hafði aldrei virkað. Allt hitt appið notar 'drog' (00 · 11 · 142 · 143 ·
        // 158 · 166 · 167), svo gildið hér er það sem lesið er annars staðar.
        greitt_med: 'reikningur', status: 'drog', source: 'brunakerfi',
        // 05.10.2026 (Agnar, R-001081 / R-001082: „geturðu tekið út textann. og hætta að setja texta á reikninga sem
        // ég veit ekki að"): athugasemdir PRENTAST á reikninginn sem „vegna …"-lína (10). Hér stóð
        // „Brunakerfisskoðun — úttekt … · sjálfvirk drög við LOKIÐ · verð vantar — stilla fyrir útgáfu" — innri texti
        // sem kúnninn sá. Reiturinn er nú auður; Agnar skrifar sjálfur með „Breyta texta" ef hann vill línu. Að verð vanti
        // segir toastið við stofnun (onFinal) og 0-kr línan sjálf.
        athugasemdir: String((ctx && ctx.texti) || '').trim()   // 02.12.2026: AÐEINS textinn sem Agnar skrifar sjálfur í „Texti á reikning" (274)
      }
    };
  }

  // ── aðal-ferillinn: finna-eða-stofna drög (kallað úr 273 finalize + prófíl) ─
  // ctx: { co:{id,nafn,kennitala}, year, nr, dags, madur, linur:[{name,qty,price}],
  //        autoLinur:[{name,qty,price}], verdTotal, verdGross, saleId, saleNum,
  //        linkSale: async(row)=>… (skrifar sale_id/num aftur á skýrsluna) }
  async function onFinal(ctx) {
    try {
      const sb = SB(); if (!sb || !ctx || !ctx.co || !ctx.co.id) return null;
      const leit = await finnaReikning(ctx.co.id, ctx.year, ctx.saleId || null), ex = leit.row;
      if (!ex && leit.villa) {
        toast('⚠ Náði ekki að athuga hvort reikningur er þegar til fyrir ' + ctx.year + ' — engin drög stofnuð. Reyndu aftur með „Stofna drög" á prófílnum.', true);
        try { if (window.logProblem) window.logProblem('bkr-leit-brast', 'fyrirtaeki ' + ctx.co.id + ' ' + ctx.year + ': ' + leit.villa.slice(0, 120)); } catch (_) {}
        return null;
      }
      if (ex) {
        // þegar til → tengja við skýrsluna (ef ótengt) og ENGIN ný drög
        if (!ctx.saleId && ctx.linkSale) { try { await ctx.linkSale(ex); } catch (_) {} }
        if (!ctx.quiet) toast('🧾 Reikningur ' + (ex.num || '') + ' er þegar til fyrir ' + ctx.year + ' — engin ný drög stofnuð.');
        return ex;
      }
      let coPct = 0;
      let afslLesVilla = '';   // 09.12.2026: brostinn lestur á afslætti félagsins má ALDREI lesast þegjandi sem „enginn afsláttur"
      try {
        const cr = await sb.from('fyrirtaeki').select('afslattur_pct,discount_tier_id').eq('id', ctx.co.id).maybeSingle();
        if (cr && cr.error) afslLesVilla = cr.error.message || 'lestur brást';
        if (cr && cr.data) {
          coPct = Math.max(0, Math.min(100, +(cr.data.afslattur_pct) || 0));
          if (cr.data.discount_tier_id != null) {
            try {
              const tr = await sb.from('discount_tiers').select('*').eq('id', cr.data.discount_tier_id).maybeSingle();
              if (tr && tr.error) afslLesVilla = tr.error.message || 'lestur brást';
              if (tr && tr.data && tr.data.virkt !== false) { const tp = +(tr.data.afslattur_pct || 0); if (tp > coPct) coPct = tp; }
            } catch (e) { afslLesVilla = (e && e.message) || 'lestur brást'; }
          }
        }
      } catch (e) { afslLesVilla = (e && e.message) || 'lestur brást'; }
      const b = buildDraftBody(ctx.co, ctx.year, ctx, coPct);
      // 09.12.2026 (554): afsláttarhópur félagsins sannreyndur ÁÐUR en drögin verða til. Enginn gluggi er á þessari leið
      // (formin spyrja sjálf í 547 áður en þau kalla hingað) — beri línurnar ekki hópafsláttinn er það sagt í tilkynningunni
      // og skráð, svo drög á fullu verði verði aldrei til þegjandi. Drögin stofnast SAMT (ALLTAF LEYFA VISTUN).
      let vordur = null;
      try {
        // SÖMU línur og buildDraftBody notar: verðlínur skýrslunnar aðeins ef þær bera upphæð, annars reiknuðu línurnar
        const notadar = b.fraAuto || ((ctx.linur && ctx.linur.length && Math.round(ctx.verdTotal || 0) > 0) ? ctx.linur : (ctx.autoLinur || []));
        if (window.AfslattarVordur) vordur = await AfslattarVordur.athuga(ctx.co.id, 'brunakerfi', notadar,
          { teg: l => l.teg || ((window.BrunakerfiSkyrsla && BrunakerfiSkyrsla.tegAgiskun) ? BrunakerfiSkyrsla.tegAgiskun(l.name) : 'thjonusta') });
      } catch (_) {}
      vordur = vordur || { stada: 'ovist', lina: 'Afsláttarhópur félagsins var ekki sannreyndur.' };
      if (afslLesVilla) {
        const lv = 'Ekki tókst að lesa afslátt félagsins (' + afslLesVilla + ') — drögin geta verið án afsláttar.';
        vordur = vordur.stada === 'vantar' ? Object.assign({}, vordur, { lina: vordur.lina + ' ' + lv }) : { stada: 'ovist', lina: lv };
      }
      const ins = await sb.from('solur').insert(b.row).select('id,num,status,samtals').single();
      if (ins.error) {
        console.warn('[bkr] draft insert', ins.error);
        toast('Reikningsdrög vistuðust ekki: ' + ins.error.message, true);
        return null;
      }
      if (ctx.linkSale) { try { await ctx.linkSale(ins.data, b.fraAuto); } catch (e) { console.warn('[bkr] linkSale', e); } }
      toast('🧾 Reikningsdrög ' + ins.data.num + ' stofnuð sjálfkrafa' +
        (b.missingPrice ? ' — verð vantar, stilla fyrir útgáfu' : ' · ' + fmtKr(b.row.samtals) + ' m. vsk'));
      if (vordur.stada === 'vantar' || vordur.stada === 'ovist') {
        toast('Athuga drög ' + ins.data.num + ': ' + vordur.lina, true);
        try { if (window.logProblem) window.logProblem('afslattarhopur-vantar-a-drog', 'drög ' + ins.data.num + ' · fyrirtaeki ' + ctx.co.id + ' · ' + vordur.stada); } catch (_) {}
      }
      return ins.data;
    } catch (e) { console.warn('[bkr] onFinal', e); return null; }
  }

  // ── 02.12.2026: ÓSEND DRÖG FYLGJA LÍNUNUM ────────────────────────────────────
  // Agnar (R-001429): „það kom öll upphæðin á reikninginn fyrir um 190.000 en hitt fast í drögum, skil ekkert í
  // þessu" · „einfalda þetta gera þetta skýrt". Drögin urðu til við lokun skýrslunnar og stóðu svo kyrr þótt
  // línunum væri breytt. Hér eru þau rétt af: AÐEINS línur og upphæðir, AÐEINS meðan röðin er status 'drog',
  // engin krafa send, ógreidd og ósend í bókhald — skilyrðin eru líka í skriftinni sjálfri. Greiðandi, texti og
  // númer eru ekki snert. Tómar línur þurrka drögin ALDREI (þá er engu breytt).
  //   opts.adeinsOhreyft: aðeins drög sem enginn hefur breytt síðan þau urðu til (updated_at = created_at)
  async function uppfaeraDrog(rep, opts) {
    opts = opts || {};
    try {
      const sb = SB(); const verd = rep && rep.data && rep.data.verd;
      if (!sb || !verd || !verd.sale_id) return { stada: 'enginn' };
      const q = await sb.from('solur').select('id,num,status,customer_id,samtals,afslattur,linur,athugasemdir,krafa_sent_at,paid_at,invoiced_at,created_at,updated_at').eq('id', verd.sale_id).limit(1);
      if (q && q.error) throw q.error;
      const s = q && q.data && q.data[0];
      if (!s) return { stada: 'enginn' };
      if (s.status !== 'drog' || s.krafa_sent_at || s.paid_at || s.invoiced_at) return { stada: 'ekki-drog', num: s.num };
      if (opts.adeinsOhreyft && String(s.updated_at || '') !== String(s.created_at || '')) return { stada: 'handbreytt', num: s.num };
      const o = optsFromReport({ id: s.customer_id, nafn: '', kennitala: '' }, rep);
      if (!o.linur.length || !(Math.round(o.verdTotal) > 0)) return { stada: 'engar-linur', num: s.num };
      // 09.12.2026: brostinn lestur á afslætti félagsins uppfærir drögin ALDREI — annars hyrfi afsláttur þegjandi af drögum sem eru til
      let coPct = 0;
      const cr = await sb.from('fyrirtaeki').select('afslattur_pct,discount_tier_id').eq('id', s.customer_id).maybeSingle();
      if (!cr || cr.error || !cr.data) throw new Error('afsláttur félagsins náðist ekki' + (cr && cr.error ? ': ' + (cr.error.message || '') : ''));
      coPct = Math.max(0, Math.min(100, +(cr.data.afslattur_pct) || 0));
      if (cr.data.discount_tier_id != null) {
        const tr = await sb.from('discount_tiers').select('*').eq('id', cr.data.discount_tier_id).maybeSingle();
        if (!tr || tr.error) throw new Error('afsláttarhópur félagsins náðist ekki' + (tr && tr.error ? ': ' + (tr.error.message || '') : ''));
        if (tr.data && tr.data.virkt !== false) { const tp = +(tr.data.afslattur_pct || 0); if (tp > coPct) coPct = tp; }
      }
      const b = buildDraftBody(o.co, o.year, o, coPct);
      if (b.missingPrice) return { stada: 'engar-linur', num: s.num };
      const mynd = l => JSON.stringify((l || []).map(x => [String(x.desc || ''), +x.qty || 0, Math.round((+x.unit_price_ex_vat || 0) * 100)]));
      // „Texti á reikning": aðeins skrifaður þegar hann er til á skýrslunni — tómur reitur þurrkar ALDREI texta sem er á drögunum
      // 02.12.2026 (Agnar: „gleymdi að setja textann á reikninginn"): hafi reiturinn verið notaður á skýrslunni (lykillinn
      // verd.texti er til) ræður hann textanum á drögunum — líka þegar hann er tæmdur. Skýrsla sem hefur aldrei borið
      // lykilinn snertir textann ekki.
      const textiNytt = (o.textiSett && o.texti !== String(s.athugasemdir || '').trim()) ? o.texti : null;
      if (textiNytt === null && mynd(s.linur) === mynd(b.row.linur) && Math.round(+s.samtals || 0) === Math.round(b.row.samtals) && Math.round(+s.afslattur || 0) === Math.round(b.row.afslattur)) return { stada: 'eins', num: s.num, samtals: +s.samtals || 0 };
      const upd = { linur: b.row.linur, upphaed_an_vsk: b.row.upphaed_an_vsk, vsk_upphaed: b.row.vsk_upphaed, samtals: b.row.samtals, afslattur: b.row.afslattur };
      if (textiNytt !== null) upd.athugasemdir = textiNytt;
      const u = await sb.from('solur').update(upd)
        .eq('id', s.id).eq('status', 'drog').is('krafa_sent_at', null).is('paid_at', null).select('id,num,samtals');
      if (u.error) throw u.error;
      if (!(u.data || []).length) return { stada: 'ekki-drog', num: s.num };
      return { stada: 'uppfaert', num: s.num, samtals: b.row.samtals, adur: +s.samtals || 0 };
    } catch (e) {
      console.warn('[bkr] uppfaeraDrog', e);
      try { if (window.logProblem) window.logProblem('bkr-drog-fylgja-ekki', 'skýrsla ' + (rep && rep.id) + ': ' + ((e && e.message) || e)); } catch (_) {}
      return { stada: 'villa', villa: String((e && e.message) || e) };
    }
  }

  // ── prófíl-hjálparar ────────────────────────────────────────────────────────
  // Línu-afsláttur (30.09.2026). Uppsprettan er 273 (BrunakerfiVerd); afritið hér
  // er ÖRYGGISNET ef 273 hefur ekki hlaðist, og það VERÐUR að vera sama formúla —
  // annars segja skýrslan, spjaldið og reikningurinn sitt hvað um sömu vinnuna.
  function vLina(l) {
    const V = window.BrunakerfiVerd;
    if (V && V.lina) return V.lina(l);
    const a = num(l && l.afsl); const p = a > 0 ? Math.min(a, 100) : 0;
    return (num(l && l.qty) || 0) * (num(l && l.price) || 0) * (1 - p / 100);
  }
  function optsFromReport(co, rep) {
    const d = (rep && rep.data) || {};
    const verd = d.verd || {};
    // afsl fylgir línunni alla leið — annars hverfur afslátturinn á leiðinni
    // úr skýrslunni yfir í drögin og reikningurinn verður of hár.
    const lin = (verd.linur || []).map(l => ({ name: l.name, qty: l.qty, price: l.price, afsl: l.afsl, teg: l.teg }));   // teg: afsláttarvörðurinn (554) telur þá sömu línur og spjaldið
    const sum = lin.reduce((a, l) => a + vLina(l), 0);
    const gross = sum * (1 + VAT_PCT / 100);
    let af = num(verd.afslattur) || 0; if (af < 0) af = 0; if (af > gross) af = gross;
    return {
      co, year: +rep.year || new Date().getFullYear(),
      nr: (d.meta && d.meta.nr) || rep.uttekt_nr || '', dags: (d.meta && d.meta.dags) || '',
      madur: (d.meta && d.meta.madur) || '',
      linur: lin, autoLinur: [], verdTotal: gross - af, verdGross: gross,
      texti: String(verd.texti || '').trim(), textiSett: typeof verd.texti === 'string',
      saleId: verd.sale_id || null, saleNum: verd.sale_num || null
    };
  }

  // skrifar sale_id/sale_num aftur inn í brunakerfi_skyrslur.data.verd (prófíl-leiðin;
  // 273-leiðin notar sitt eigið linkSale sem fer gegnum saveDraft á opna forminu)
  async function linkSaleToReport(rep, row, linurFraAuto) {
    try {
      const sb = SB(); if (!sb) return;
      let d = rep.data || {};
      try {
        const fresh = await sb.from('brunakerfi_skyrslur').select('id,data').eq('id', rep.id).limit(1);
        if (fresh && fresh.data && fresh.data[0] && fresh.data[0].data) d = fresh.data[0].data;
      } catch (_) {}
      d.verd = d.verd || { linur: [] };
      d.verd.sale_id = row.id; d.verd.sale_num = row.num;
      // Reikningurinn var reiknaður úr búnaðartöflunni af því að skýrslan átti engar
      // nothæfar verðlínur — skrifum þær þá INN, annars sýnir spjaldið áfram gömlu
      // töluna meðan reikningurinn ber þá réttu. Skrifum EKKI yfir línur sem einhver
      // sló inn sjálfur: aðeins þegar fallback-greinin var notuð.
      if (linurFraAuto && linurFraAuto.length) d.verd.linur = linurFraAuto;
      // 2026-09-17: .error var aldrei lesið (supabase-js kastar ekki). Mistækist þetta
      // ÞÖGULT vissi skýrslan ekki af reikningnum — stöðulínan sagði áfram „Reikningur:
      // enginn ＋ Stofna drög" og næsti smellur bjó til ANNAN reikning fyrir sömu úttekt.
      // rep.data er aðeins uppfært ef skrifið komst inn, svo skjárinn haldi ekki hinu.
      const r = await sb.from('brunakerfi_skyrslur').update({ data: d, updated_at: new Date().toISOString() }).eq('id', rep.id);
      if (r && r.error) throw r.error;
      rep.data = d;
    } catch (e) {
      console.warn('[bkr] linkSaleToReport', e);
      try { if (window.logProblem) window.logProblem('bkr-tengja-reikning-brast', 'skýrsla ' + (rep && rep.id) + ' → sala ' + (row && row.num) + ': ' + ((e && e.message) || e)); } catch (_) {}
      toast('⚠ Reikningur ' + ((row && row.num) || '') + ' var stofnaður EN tengdist ekki brunakerfis-skýrslunni — ekki smella „Stofna drög" aftur, það býr til tvöfaldan reikning.', true);
    }
  }

  function openSale(inv) {
    try {
      if (window.SaleEditor && SaleEditor.openById) return SaleEditor.openById(inv.id);
      if (window.SaleEditor && SaleEditor.openByNum && inv.num) return SaleEditor.openByNum(inv.num);
      if (window.location) window.location.hash = '#sale/' + (inv.num || inv.id); // patch 235 deep-link
    } catch (e) { console.warn('[bkr] openSale', e); }
  }

  // ── handtengja NÚVERANDI reikning við brunakerfi-stöðulínu (ósk Agnars
  //    2026-08-21) — fyrir fyrirtæki með aðeins gamlar (Drive) skýrslur og enga
  //    app-skýrslu LOKIÐ. Geymt sem BENDILL í AppSettings.bk_inv_links[coId_ár].
  //    Ekkert nýtt reikningsdrag stofnað og ENGUM reikningi breytt — aðeins
  //    fletta upp og geyma id/num svo stöðulínan sýni hann (findInvoice tekur
  //    saleId beint). Aftengja setur null. ──────────────────────────────────────
  // 2026-09-10 (Agnar: „þooooooooli ekki að geta ekki gert neitt i þessu kerfi",
  // „geturðu opnað fyrir það að ég geti tengt reikninginn sjálfuuurrr"):
  // tengingin er nú líka boðin á hverri árslínu í STAÐA EFTIR ÁRI (patch 274),
  // ekki bara í stöðulínunni efst. Hjálparföllin eru FLUTT ÚT hér svo bæði
  // spjöldin noti sömu geymslu — afrit myndi reka í sundur og þá sýndu
  // spjöldin sitt hvorn reikninginn á sama ári.
  //
  // `_nyskrifad` lokar ósamstilltu gati: AppSettings.save() er async og
  // AppSettings.path() skilar GAMLA gildinu þar til RPC-ið svarar. Án þess
  // liti endurteikning strax á eftir út fyrir að tengingin hefði ekki vistast
  // (sama gildra og í 261-app-profiles 09.09.2026).
  const _nyskrifad = new Map();
  function getInvLink(coId, year) {
    const lykill = coId + '_' + year;
    try { const m = (window.AppSettings && AppSettings.path && AppSettings.path('bk_inv_links')) || {};
      const server = m[lykill] || null;
      if (_nyskrifad.has(lykill)) {
        const okkar = _nyskrifad.get(lykill);
        if (JSON.stringify(server) === JSON.stringify(okkar)) _nyskrifad.delete(lykill);   // serverinn kominn með okkar
        else return okkar;
      }
      return server;
    } catch (_) { return _nyskrifad.get(lykill) || null; }
  }
  // 2026-09-17: AppSettings.save KASTAR ekki — það skilar true/false. Svarið var hunsað,
  // svo tengingin gat lifað AÐEINS í _nyskrifad (þessum vafra) á meðan takkinn sagði
  // „🔗 tengdur" — og horfið við næstu hleðslu. Skilar nú hvort vistun komst inn.
  // Bendillinn er EKKI tekinn úr _nyskrifad við bilun: AppSettings geymir skrifið í
  // biðröð og reynir aftur, svo það á ekki að hverfa af skjánum á meðan.
  async function setInvLink(coId, year, val) {
    _nyskrifad.set(coId + '_' + year, val);
    try {
      if (window.AppSettings && AppSettings.save) return await AppSettings.save({ bk_inv_links: { [coId + '_' + year]: val } }) !== false;
    } catch (_) { return false; }
    return false;
  }
  // Fletta upp sölu eftir reikningsnúmeri — tekur „R-000651", „000651" eða „651".
  async function findSaleByNum(raw) {
    const sb = SB(); if (!sb) return null;
    const n = String(raw == null ? '' : raw).trim().toUpperCase().replace(/\s+/g, '');
    if (!n) return null;
    const tries = [n];
    const digits = n.replace(/[^0-9]/g, '');
    if (digits) { tries.push('R-' + digits.padStart(6, '0')); if ('R-' + digits !== 'R-' + digits.padStart(6, '0')) tries.push('R-' + digits); }
    for (const t of tries) {
      try { const r = await sb.from('solur').select('id,num,status,samtals').eq('num', t).neq('status', 'void').maybeSingle(); if (r && r.data) return r.data; } catch (_) {}
    }
    return null;
  }

  // ── stöðulínan á brunakerfis-prófílnum (kallað úr 274 render) ──────────────
  async function decorateProfile(C, w) {
    try {
      if (!C || !C.co || !w || !w.isConnected) return;
      const old = w.querySelector('#_bkr-status'); if (old) old.remove();
      const reports = C.reports || [];
      const years = Array.from(new Set(reports.map(r => +r.year).filter(Boolean))).sort((a, b) => b - a);
      const yr = years[0] || new Date().getFullYear();
      const yrReps = reports.filter(r => +r.year === yr);
      const finalRep = yrReps.find(r => r.status === 'final') || null;
      const anyRep = yrReps[0] || null;
      // 21.09.2026 (Agnar, skjámynd af G14 ehf): línan sagði „ENGIN SKOÐUN · Reikningur —" beint fyrir ofan ársyfirlit sem
      // sýndi skýrslu (feb.) OG reikning R-107992 fyrir sama ár. Hún leit AÐEINS á skýrslur gerðar í appinu og vissi ekki af
      // skjölum (PDF) sem þegar eru tengd félaginu. Nú les hún sömu skjöl og ársyfirlitið (274: C.docs · C.invDocs), svo
      // tvær línur á sama skjá geti ekki sagt sitt hvað.
      const pdfRep = (C.docs || []).find(d => +d.year === yr) || null;
      const pdfInv = (C.invDocs || []).filter(d => +d.year === yr).sort((a, b) => String(b.doc_date || '').localeCompare(String(a.doc_date || '')) || b.id - a.id)[0] || null;

      const el = document.createElement('div');
      el.id = '_bkr-status';
      el.style.cssText = 'background:#fff;border:1px solid #d7dade;border-radius:12px;box-shadow:0 1px 2px rgba(16,20,28,.06);padding:10px 14px;margin-bottom:14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:13px';
      const badge = finalRep
        ? '<span style="padding:2px 9px;border-radius:99px;background:#dcf1e4;color:#166b3a;font-weight:800;font-size:10.5px">LOKIÐ ✓</span>'
        : anyRep
          ? '<span style="padding:2px 9px;border-radius:99px;background:#fdf3d7;color:#8a6100;font-weight:800;font-size:10.5px">DRÖG</span>'
          : pdfRep
            ? '<span style="padding:2px 9px;border-radius:99px;background:#dcf1e4;color:#166b3a;font-weight:800;font-size:10.5px">SKÝRSLA TIL (PDF)</span>'
            : '<span style="padding:2px 9px;border-radius:99px;background:#e8ecf3;color:#3b4653;font-weight:800;font-size:10.5px">ENGIN SKOÐUN</span>';
      el.innerHTML = '<b style="font-size:13px">🧾 Brunakerfi ' + yr + ':</b> ' + badge +
        ' <span id="_bkr-inv" style="color:#59606c;display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap">· Reikningur: leita…</span>';
      // 21.09.2026: 274 á nú „hetjuspjald" (skoðun ársins) með rauf fyrir þessa línu — þá er ár + staða þegar í haus spjaldsins
      // og hér stendur aðeins reikningshlutinn. Án raufar (eldri uppsetning) fer línan ofan við grindina eins og áður.
      const rauf = w.querySelector('#_bkc-heroinv');
      const grid = w.querySelector('._bkc-grid');
      if (rauf && yr === new Date().getFullYear()) { rauf.appendChild(el); const b0 = el.querySelector('b'); if (b0) b0.style.display = 'none'; const bd = b0 && b0.nextElementSibling; if (bd && bd.id !== '_bkr-inv') bd.style.display = 'none'; }
      else if (grid) w.insertBefore(el, grid); else w.appendChild(el);

      // reikningsstaðan — sale_id sem einhver skýrsla ársins geymir er sterkasta sönnunin
      const linkedId = yrReps.map(r => r.data && r.data.verd && r.data.verd.sale_id).find(Boolean) || null;
      const manual = getInvLink(C.co.id, yr);
      const inv = await findInvoice(C.co.id, yr, (manual && manual.id) || linkedId);
      const span = el.querySelector('#_bkr-inv'); if (!span || !span.isConnected) return;

      // 🔗 Tengja NÚVERANDI reikning — birt þegar enginn reikningur er sjálf-fundinn
      // (t.d. fyrirtæki með aðeins gamlar Drive-skýrslur). Stofnar EKKERT, tengir bara.
      const LINKBTN = '<button type="button" id="_bkr-link" style="padding:5px 12px;border-radius:8px;border:1px solid #c6d4e8;background:#eef4ff;color:#1f63b8;font:inherit;font-size:12px;font-weight:700;cursor:pointer">🔗 Tengja reikning</button>';
      async function doLink() {
        const raw = prompt('Reikningsnúmer til að tengja við brunakerfi ' + yr + ' (t.d. R-000651):', '');
        if (raw == null || !String(raw).trim()) return;
        const sale = await findSaleByNum(raw);
        if (!sale) { toast('Reikningur „' + String(raw).trim() + '" fannst ekki.', true); return; }
        const vistad = await setInvLink(C.co.id, yr, { id: sale.id, num: sale.num });
        toast(vistad
          ? ('🔗 Reikningur ' + (sale.num || '') + ' tengdur við brunakerfi ' + yr)
          : ('⚠ Tengingin við reikning ' + (sale.num || '') + ' vistaðist EKKI á þjóninn — hún sést hér en hverfur við endurhleðslu. Prófaðu aftur.'), !vistad);
        decorateProfile(C, w);
      }

      // 30.09.2026: teikni hetjan (274) reikningsröðina sjálf er þessi röð aðeins
      // endurtekning á sömu tölum — og hún skreið út fyrir spjaldið. Við þegjum þá.
      // Sé enginn reikningur til stendur röðin áfram: þar býr ＋ Stofna drög og
      // 🔗 Tengja, sem hvergi annars staðar er hægt að ná í.
      const hetjanMedRod = (el && el.closest && el.closest('#_bkc-heroinv') &&
                            el.closest('#_bkc-heroinv').dataset.hasinv === '1') ||
                           (span.closest('#_bkc-heroinv') && span.closest('#_bkc-heroinv').dataset.hasinv === '1');
      if (inv && hetjanMedRod) { span.innerHTML = ''; return; }
      if (inv) {
        // 07.09.2026: sama orðalag og ársyfirlitið (274) — greiddur/sendur trompar „stofnaður"
        const stTxt = inv.paid_at ? 'greiddur' : inv.krafa_sent_at ? 'sendur' : inv.status === 'drog' ? 'drög' : inv.status === 'final' ? 'stofnaður' : (inv.status || '');
        span.innerHTML = '· Reikningur: <b style="color:#16181c">' + esc(inv.num || '') + '</b>' +
          ' <span style="padding:2px 8px;border-radius:99px;font-size:10.5px;font-weight:800;background:' +
          (inv.status === 'final' ? '#dcf1e4;color:#166b3a' : '#fdf3d7;color:#8a6100') + '">' + esc(stTxt) + '</span>' +
          ' ' + fmtKr(+inv.samtals || 0) +
          ' <button type="button" id="_bkr-open" style="padding:5px 12px;border-radius:8px;border:1px solid #c6d4e8;background:#eaf1fe;color:#1f63b8;font:inherit;font-size:12px;font-weight:700;cursor:pointer">Opna</button>' +
          (manual ? ' <button type="button" id="_bkr-unlink" title="Aftengja handtengdan reikning" style="padding:5px 10px;border-radius:8px;border:1px solid #e6c6c6;background:#fdeeee;color:#b23b3b;font:inherit;font-size:12px;font-weight:700;cursor:pointer">Aftengja</button>' : '');
        const b = span.querySelector('#_bkr-open'); if (b) b.addEventListener('click', () => openSale(inv));
        const u = span.querySelector('#_bkr-unlink');
        if (u) u.addEventListener('click', async () => {
          const vistad = await setInvLink(C.co.id, yr, null);
          toast(vistad ? 'Reikningur aftengdur.' : '⚠ Aftengingin vistaðist EKKI á þjóninn — reikningurinn birtist aftur við endurhleðslu.', !vistad);
          decorateProfile(C, w);
        });
      } else if (finalRep) {
        span.innerHTML = '· Reikningur: <b style="color:#c93c1d">enginn</b> ' +
          '<button type="button" id="_bkr-make" style="padding:5px 12px;border-radius:8px;border:0;background:#1f8a4c;color:#fff;font:inherit;font-size:12px;font-weight:700;cursor:pointer">＋ Stofna drög</button> ' + LINKBTN;
        const b = span.querySelector('#_bkr-make');
        if (b) b.addEventListener('click', async () => {
          // Lásinn er tekinn Á UNDAN fyrsta await: lesturinn á afsláttarhópnum er netkall og tvísmellur á meðan stofnaði tvenn drög
          if (b.disabled) return;
          const heitiB = b.textContent;
          b.disabled = true;
          // 09.12.2026 (554): sama viðvörun um afsláttarhópinn og á „Klára skoðun — búa til reikning" (274)
          if (window.Vidvaranir && Vidvaranir.spyrja) {
            let vv;
            try {
              vv = window.AfslattarVordur
                ? await AfslattarVordur.vidvorun(C.co.id, 'brunakerfi', (finalRep.data && finalRep.data.verd && finalRep.data.verd.linur) || [],
                    { teg: l => l.teg || ((window.BrunakerfiSkyrsla && BrunakerfiSkyrsla.tegAgiskun) ? BrunakerfiSkyrsla.tegAgiskun(l.name) : 'thjonusta'), el: (nr) => Array.from(w.querySelectorAll('[data-vrep="' + finalRep.id + '"] [data-vk="afsl"]')).filter(e => !nr || nr.indexOf(+e.dataset.vi) >= 0) })
                : [{ t: 'Afsláttarhópur félagsins var ekki sannreyndur', nanar: 'Afsláttarvörðurinn er ekki hlaðinn — athugaðu afsláttinn á línunum.' }];
            } catch (_) { vv = [{ t: 'Afsláttarhópur félagsins var ekki sannreyndur', nanar: 'Athugaðu afsláttinn á línunum.' }]; }
            let afram = true;
            try { afram = !vv.length || await Vidvaranir.spyrja('bkr-afsl:' + C.co.id, vv, { titill: 'Áður en reikningsdrög verða til', afram: 'Stofna drög samt' }); } catch (_) { afram = true; }
            if (!afram) { b.disabled = false; b.textContent = heitiB; return; }   // „Laga fyrst": takkinn opnast aftur
          }
          b.textContent = '⏳ Stofna…';
          const ctx = optsFromReport(C.co, finalRep);
          ctx.linkSale = row => linkSaleToReport(finalRep, row);
          const row = await onFinal(ctx);
          if (row) decorateProfile(C, w);
          else { b.disabled = false; b.textContent = '＋ Stofna drög'; }
        });
        const lk = span.querySelector('#_bkr-link'); if (lk) lk.addEventListener('click', doLink);
      } else if (pdfInv) {
        // Í hetjuspjaldi 274 stendur reikningsskjalið ÞEGAR í línunni beint fyrir ofan — að nefna það aftur hér er bara hávaði.
        // Tenging við sölu býðst áfram undir „＋ Bæta við skjali eða tengja reikning".
        if (el.parentElement && el.parentElement.id === '_bkc-heroinv') { el.remove(); return; }
        // Reikningsskjal (PDF) er tengt félaginu fyrir árið — það ER reikningurinn. Tenging við sölu í appinu er valkvæð.
        span.innerHTML = '· Reikningur: <b style="color:#16181c">' + esc(pdfInv.invoice_number || 'PDF') + '</b> <span style="color:#8b93a1">(skjal)</span> ' + LINKBTN;
        const lk = span.querySelector('#_bkr-link'); if (lk) lk.addEventListener('click', doLink);
      } else {
        span.innerHTML = '· Reikningur: — ' + LINKBTN +
          ' <span style="color:#8b93a1">eða stofnast sjálfkrafa þegar skýrslu er LOKIÐ</span>';
        const lk = span.querySelector('#_bkr-link'); if (lk) lk.addEventListener('click', doLink);
      }
    } catch (e) { console.warn('[bkr] decorateProfile', e); }
  }

  window.BrunakerfiReikningur = { onFinal, uppfaeraDrog, decorateProfile, findInvoice, getInvLink, setInvLink, findSaleByNum };
  console.log('[patch-291] Brunakerfi reikningsdrög við LOKIÐ + stöðulína installed');
})();
/* === END BRUNAKERFI REIKNINGSDRÖG === */
