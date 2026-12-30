/* === 546 — SKÝRSLA OG REIKNINGUR: SAMA HÆGRA SPJALD FYRIR ÞJÓNUSTUR MEÐ VINNUFORM (539 úðakerfi · 543 stigleiðsla) — 02.12.2026 ===
 *
 * Agnar 02.12.2026: „Geturðu síðan reynt að herma eftir slökkvitækja útreiknilíkaninu hægra megin yfir í úðakerfisskýrslugerðina og
 * stigleiðsluskýrslugerðina" — og sama dag um brunakerfið: „Vill fá helst bara sama útlitið að mestu milli allra kerfa, erum að fara
 * bæta við fleiri þjónustum og þetta má ekki vera allt út og suður."
 *
 * HVAÐ: eitt spjald, „Skýrsla og reikningur", sem vinnuform þjónustu festir hægra megin við skoðunina. Sama röð og í
 * slökkvitækjaþjónustunni og brunakerfinu (274): plötur (skýrsla til? · reikningur og staða hans) → texti á reikning → verðlínur
 * (magn · einingaverð · afsláttur) → án vsk / vsk / samtals → skýr setning um stöðu reikningsins → „Klára skoðun — búa til reikning".
 *
 * ÚTREIKNINGURINN: gestgjafinn (539/543) segir hvað var talið (`sjalf`: [{ lid, qty }]) og hvaða verðlisti á við (`listi`, 502).
 * Línurnar verða til úr því og FYLGJA talningunni á meðan enginn hefur breytt magninu í línunni sjálfri (sjalfMagn = síðasta
 * sjálfsetta magn; lína sem notandinn eyðir fer í `sleppt` og kemur ekki aftur fyrr en „Endurreikna verð"). Verð kemur AÐEINS úr
 * verðlistanum eða úr því sem notandinn skrifar — lína án verðs stendur með auðum verðreit og fer ekki á reikning.
 *
 * GÖGN: gestgjafinn geymir `verd` á skoðuninni sinni (AppSettings.<vinnuform>[fid].skodanir[k].verd), þröngur patch um `cfg.vista`:
 *   { linur: [{ lid, name, qty, price, afsl, ein, sjalfMagn }], sleppt: [lid], texti, an_afsl, sale_id, sale_num, u }
 * REIKNINGURINN: drög í `solur` (status 'drog', greitt_med 'reikningur', source = kerfið; kveikjan set_vidskiptategund merkir tegundina
 * eftir source). Drögin FYLGJA línunum á meðan þau eru ósend (sama regla og 291.uppfaeraDrog): aðeins línur, upphæðir og textinn,
 * aðeins meðan röðin er 'drog', engin krafa send og ógreidd — skilyrðin eru líka í skriftinni sjálfri. Krafan er send úr Kröfu yfirliti.
 * Ekkert fer út úr húsi héðan.
 *
 * SAMA TALAN ALLS STAÐAR: `reikna()` er eina fallið sem leggur saman — spjaldið sýnir það sem það skilar og drögin eru skrifuð úr
 * sömu útkomu (línuafsláttur bakaður í einingaverðið og merktur í lýsingunni, 165-venjan; afsláttur félagsins á heildina eins og 291).
 *
 * API: window.SkyrslaReikningur = { festa(el, cfg), reikna, samraema, num, version }
 *   cfg: { kerfi, fid, k, heiti, undir, listi, verd, sjalf:[{lid,qty,nafn,adeinsMedVerdi}], skyrsla:{til,slod,texti}, madur,
 *          vista: async (verd) => …, klara: async () => … (vistar skoðunina ef skoðunardagur er skráður), litur }
 * ================================================================================================================ */
(() => {
  if (window.SkyrslaReikningur) return;

  const VSK = 24;
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const DISPLAY = '"Playfair Display",Georgia,serif';
  const METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
  const SILVER = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
  const GRAENN = 'linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%)';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SB = () => (window.DB && window.DB.sb) || null;
  const toast = (m) => { try { if (window.Toast && Toast.show) Toast.show(m); } catch (_) {} };

  /* ── TÖLUR ───────────────────────────────────────────────────────────────────────────────────────────────── */
  // „24.000" → 24000 · „2.676,5" → 2676.5 · „0,5" → 0.5 · „1.5" → 1.5 · „15%" → 15
  function num(v) {
    let s = String(v == null ? '' : v).replace(/\s|kr\.?|%/gi, '');
    if (!s) return 0;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }
  // snið reiknað hér (toLocaleString getur fallið í en-US)
  const thus = (n) => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const fmtKr = (n) => (n < 0 ? '−' : '') + thus(n) + ' kr';
  const fmtInn = (n) => { const r = Math.round(n * 100) / 100; return Number.isInteger(r) ? String(r) : String(r).replace('.', ','); };

  /* ── VERÐLISTINN (502) ───────────────────────────────────────────────────────────────────────────────────── */
  const lidir = (listi) => { try { return (window.Verdlistar && Verdlistar.lidir && Verdlistar.lidir(listi)) || []; } catch (_) { return []; } };
  // 09.12.2026 (554): tegund línu fyrir afsláttarvörðinn — varahlutir og efni bera ekki hópafslátt þjónustunnar, vinna og akstur
  // ekki heldur. Lesið úr hópi liðarins í verðlistanum (id hópsins, og heiti hans ef hópurinn var búinn til í viðmótinu).
  // Línur úr eldri vinnudrögum bera ekki `teg`: þá er flett upp á lið (lid) eða heiti. Óþekkt lína telst þjónusta.
  function tegAfHop(id, heiti) {
    const t = String(id || '') + ' ' + String(heiti || '').toLowerCase();
    if (/varahlut|efni|vörur|vorur/.test(t)) return 'vara';
    if (/vinna|akstur/.test(t)) return 'vinna';
    return 'thjonusta';
  }
  function tegFall(listi) {
    const afId = {}, afNafni = {};
    try {
      const L = window.Verdlistar && Verdlistar.get && Verdlistar.get(listi);
      const hopar = {}; ((L && L.hopar) || []).forEach((h) => { hopar[h.id] = h.heiti; });
      ((L && L.lidir) || []).forEach((x) => { const t = tegAfHop(x.hopur, hopar[x.hopur]); afId[x.id] = t; afNafni[String(x.nafn || '').trim().toLowerCase()] = t; });
    } catch (_) {}
    return (l) => (l && (l.teg || afId[l.lid] || afNafni[String(l.name || '').trim().toLowerCase()])) || 'thjonusta';
  }

  /* ── HREINT: línurnar fylgja talningunni ────────────────────────────────────────────────────────────────── */
  // w = { linur, sleppt }; sjalf = [{ lid, qty, nafn, adeinsMedVerdi }]; L = liðir verðlistans. Skilar true ef eitthvað breyttist.
  function samraema(w, sjalf, L) {
    let breytt = false;
    if (!Array.isArray(w.linur)) { w.linur = []; }
    const sl = Array.isArray(w.sleppt) ? w.sleppt : [];
    const afL = (id) => (L || []).find((x) => x.id === id) || null;
    (sjalf || []).forEach((it) => {
      const li = afL(it.lid);
      const n = Math.max(0, +it.qty || 0);
      const ix = w.linur.findIndex((l) => l.lid === it.lid);
      if (n <= 0) {
        // talið fór í núll → ósnert sjálflína fer; lína sem notandinn breytti stendur
        if (ix >= 0 && w.linur[ix].sjalfMagn != null && String(w.linur[ix].qty) === String(w.linur[ix].sjalfMagn)) { w.linur.splice(ix, 1); breytt = true; }
        return;
      }
      if (ix < 0) {
        if (sl.indexOf(it.lid) >= 0) return;                               // notandinn eyddi henni
        if (it.adeinsMedVerdi && !(li && li.verd_an_vsk != null)) return;   // akstur/skýrslugerð aðeins þegar verðlistinn á verð
        w.linur.push({ lid: it.lid, name: (li && li.nafn) || it.nafn || it.lid, qty: String(n), price: li && li.verd_an_vsk != null ? fmtInn(li.verd_an_vsk) : '', afsl: '', ein: (li && li.eining) || '', sjalfMagn: String(n) });
        breytt = true;
        return;
      }
      const l = w.linur[ix];
      if (l.sjalfMagn != null && String(l.qty) === String(l.sjalfMagn) && String(n) !== String(l.qty)) { l.qty = String(n); l.sjalfMagn = String(n); breytt = true; }
      // auður verðreitur fyllist þegar verðlistinn hefur fengið verð (aldrei skrifað yfir tölu sem stendur)
      if (String(l.price == null ? '' : l.price).trim() === '' && li && li.verd_an_vsk != null) { l.price = fmtInn(li.verd_an_vsk); breytt = true; }
    });
    return breytt;
  }

  // 27.12.2026 (Agnar: „ég kanski verð að geta breytt því í 0 ef þörf er á, en sýna samt fjöldann af ljósum“): 0 sem er SKRIFAÐ í verðreitinn
  // er verð — línan fer á reikninginn með magninu og 0 kr. Aðeins auður (eða ólæsilegur) reitur er „verð vantar“.
  const verdSett = (l) => { const s = String(l.price == null ? '' : l.price).trim(); return num(s) > 0 || /^0+([.,]0+)?(\s*kr\.?)?$/i.test(s); };

  /* ── HREINT: eina samlagningin (spjald = drög = reikningur) ─────────────────────────────────────────────── */
  function reikna(w, coPct) {
    const linur = []; let sumEx = 0, vantar = 0;
    ((w && w.linur) || []).forEach((l) => {
      const q = num(l.qty), p = num(l.price), a = Math.min(Math.max(num(l.afsl), 0), 100);
      const heiti = String(l.name || '').trim();
      if (!(q > 0) || !heiti) return;
      if (!verdSett(l)) { vantar++; return; }
      const netto = p * (1 - a / 100);
      linur.push({ type: 'service', desc: heiti + (a > 0 ? ' · −' + String(a).replace('.', ',') + '% afsl.' : ''), qty: q, unit_price_ex_vat: netto, vsk_pct: VSK, ref: '' });
      sumEx += q * netto;
    });
    const brutto = Math.round(sumEx * (1 + VSK / 100));
    const pct = (w && w.an_afsl) ? 0 : Math.max(0, Math.min(100, +coPct || 0));
    const afsl = pct > 0 ? Math.round(brutto * pct / 100) : 0;
    const to = brutto - afsl, se = Math.round(to / (1 + VSK / 100)), vs = to - se;
    return { linur, brutto, afsl, pct, to, se, vs, vantar };
  }
  const linuSumma = (l) => { const q = num(l.qty), p = num(l.price), a = Math.min(Math.max(num(l.afsl), 0), 100); return q > 0 && p > 0 ? q * p * (1 - a / 100) : 0; };

  /* ── STAÐA (í minni, per kerfi|fid|k) ────────────────────────────────────────────────────────────────────── */
  const _s = new Map();
  const lykill = (c) => c.kerfi + '|' + c.fid + '|' + c.k;
  const klona = (o) => JSON.parse(JSON.stringify(o == null ? null : o));
  const tomt = () => ({ linur: [], sleppt: [], texti: undefined, an_afsl: false, sale_id: null, sale_num: null, u: '' });
  function urVistudu(v) {
    const w = tomt();
    if (v && typeof v === 'object') {
      w.linur = (Array.isArray(v.linur) ? v.linur : []).filter((l) => l && typeof l === 'object').map((l) => ({ lid: l.lid || '', name: String(l.name == null ? '' : l.name), qty: String(l.qty == null ? '' : l.qty), price: String(l.price == null ? '' : l.price), afsl: String(l.afsl == null ? '' : l.afsl), ein: l.ein || '', sjalfMagn: l.sjalfMagn == null ? null : String(l.sjalfMagn) }));
      w.sleppt = Array.isArray(v.sleppt) ? v.sleppt.slice() : [];
      if (typeof v.texti === 'string') w.texti = v.texti;
      w.an_afsl = v.an_afsl === true;
      w.sale_id = v.sale_id != null ? v.sale_id : null; w.sale_num = v.sale_num || null; w.u = v.u || '';
    }
    return w;
  }
  const tilVistunar = (w) => ({ linur: w.linur.map((l) => ({ lid: l.lid || '', name: l.name, qty: l.qty, price: l.price, afsl: l.afsl, ein: l.ein || '', sjalfMagn: l.sjalfMagn })), sleppt: (w.sleppt || []).slice(), texti: typeof w.texti === 'string' ? w.texti : null, an_afsl: !!w.an_afsl, sale_id: w.sale_id != null ? w.sale_id : null, sale_num: w.sale_num || null, u: w.u });

  const osend = (inv) => !!(inv && inv.status === 'drog' && !inv.krafa_sent_at && !inv.paid_at && !inv.invoiced_at);
  // línurnar fylgja talningunni aðeins meðan reikningurinn er ógerður eða ósend drög (og staðan er þekkt)
  const maFylgja = (st) => !st.w.sale_id || (st.invLesid && (!st.inv || osend(st.inv)));

  /* ── LESTUR: félagið (kt, afsláttur) og reikningurinn ───────────────────────────────────────────────────── */
  const INV_REITIR = 'id,num,status,samtals,afslattur,linur,athugasemdir,paid_at,krafa_sent_at,invoiced_at,created_at,updated_at';
  async function hlada(st) {
    const sb = SB(); if (!sb) return;
    let breytt = false;
    if ((!st.coLesid || st.coVilla) && !st.coP) {
      st.coP = (async () => {
        let villa = false;   // 24.12.2026: brostinn lestur ≠ „engin kennitala, enginn afsláttur" — buaTil/uppfaeraDrog stöðva á coVilla
        try {
          const cr = await sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,afslattur_pct,discount_tier_id').eq('id', st.cfg.fid).maybeSingle();
          if (cr && cr.error) throw cr.error;
          if (cr && cr.data) {
            st.co = cr.data;
            let pct = Math.max(0, Math.min(100, +(cr.data.afslattur_pct) || 0));
            if (cr.data.discount_tier_id != null) {
              try { const tr = await sb.from('discount_tiers').select('*').eq('id', cr.data.discount_tier_id).maybeSingle(); if (tr && tr.error) throw tr.error; if (tr && tr.data && tr.data.virkt !== false) { const tp = +(tr.data.afslattur_pct || 0); if (tp > pct) pct = tp; } } catch (_) { villa = true; }
            }
            st.coPct = pct;
          }
        } catch (e) { villa = true; console.warn('[546] félag', e); }
        st.coVilla = villa; st.coLesid = true; st.coP = null;
      })();
      await st.coP; breytt = true;
    }
    if (st.w.sale_id && String(st.invId) !== String(st.w.sale_id) && !st.invP) {
      const id = st.w.sale_id;
      st.invP = (async () => {
        try {
          const r = await sb.from('solur').select(INV_REITIR).eq('id', id).limit(1);
          if (r && r.error) throw r.error;
          const row = r && r.data && r.data[0];
          st.inv = row && row.status !== 'void' ? row : null;
          st.invOgilt = !!(row && row.status === 'void');
          st.invVilla = false; st.invId = id;
        } catch (e) { console.warn('[546] reikningur', e); st.inv = null; st.invVilla = true; }   // invId óbreytt → næsta hleðsla reynir aftur
        st.invLesid = true; st.invP = null;
      })();
      await st.invP; breytt = true;
    } else if (!st.w.sale_id && !st.invLesid) { st.invLesid = true; st.inv = null; }
    if (breytt) endurteikna(st, false);
  }

  /* ── VISTUN ──────────────────────────────────────────────────────────────────────────────────────────────── */
  function vistaSidar(st) { st.ovistad = true; clearTimeout(st.vistT); st.vistT = setTimeout(() => { vistaNu(st).catch(() => {}); }, 900); }
  async function vistaNu(st, hljott) {
    clearTimeout(st.vistT); st.vistT = null;
    if (!st.ovistad && st.w.u) return true;
    if (!st.cfg.vista) return false;
    st.w.u = new Date().toISOString();
    const mynd = tilVistunar(st.w);
    try { await st.cfg.vista(mynd); st.ovistad = false; }
    catch (e) { console.warn('[546] vistun', e); toast('⚠ Verðlínurnar vistuðust ekki: ' + ((e && e.message) || e)); return false; }
    if (osend(st.inv)) await samstillaDrog(st, hljott);
    return true;
  }

  /* ── REIKNINGSDRÖGIN ────────────────────────────────────────────────────────────────────────────────────── */
  const mynd = (l) => JSON.stringify((l || []).map((x) => [String(x.desc || ''), +x.qty || 0, Math.round((+x.unit_price_ex_vat || 0) * 100)]));
  // Réttir ósend drög af eftir línunum. Skilar { stada: enginn|ekki-drog|engar-linur|eins|uppfaert|villa, num, samtals }
  async function uppfaeraDrog(st) {
    try {
      const sb = SB(); if (!sb || !st.w.sale_id) return { stada: 'enginn' };
      const q = await sb.from('solur').select(INV_REITIR).eq('id', st.w.sale_id).limit(1);
      if (q && q.error) throw q.error;
      const s = q && q.data && q.data[0];
      if (!s || s.status === 'void') return { stada: 'enginn' };
      st.inv = s; st.invId = s.id; st.invLesid = true;
      if (!osend(s)) return { stada: 'ekki-drog', num: s.num };
      if (st.coVilla) { await hlada(st); if (st.coVilla) throw new Error('afsláttur félagsins náðist ekki'); }   // annars hyrfi afslátturinn þegjandi af drögunum
      const r = reikna(st.w, st.coPct);
      if (!r.linur.length || !(r.to > 0)) return { stada: 'engar-linur', num: s.num };   // tómar línur þurrka drögin ALDREI
      const textiSett = typeof st.w.texti === 'string', texti = String(st.w.texti || '').trim();
      const textiNytt = (textiSett && texti !== String(s.athugasemdir || '').trim()) ? texti : null;
      if (textiNytt === null && mynd(s.linur) === mynd(r.linur) && Math.round(+s.samtals || 0) === r.to && Math.round(+s.afslattur || 0) === r.afsl) return { stada: 'eins', num: s.num, samtals: +s.samtals || 0 };
      const upd = { linur: r.linur, upphaed_an_vsk: r.se, vsk_upphaed: r.vs, samtals: r.to, afslattur: r.afsl };
      if (textiNytt !== null) upd.athugasemdir = textiNytt;
      const u = await sb.from('solur').update(upd).eq('id', s.id).eq('status', 'drog').is('krafa_sent_at', null).is('paid_at', null).select(INV_REITIR);
      if (u.error) throw u.error;
      if (!(u.data || []).length) return { stada: 'ekki-drog', num: s.num };
      st.inv = u.data[0];
      return { stada: 'uppfaert', num: s.num, samtals: r.to, adur: +s.samtals || 0 };
    } catch (e) {
      console.warn('[546] uppfaeraDrog', e);
      try { if (window.logProblem) window.logProblem('sr546-drog-fylgja-ekki', lykill(st.cfg) + ': ' + ((e && e.message) || e)); } catch (_) {}
      return { stada: 'villa', villa: String((e && e.message) || e) };
    }
  }
  async function samstillaDrog(st, hljott) {
    const r = await uppfaeraDrog(st);
    if (r.stada === 'uppfaert') { if (!hljott) toast('Reikningsdrög ' + (r.num || '') + ' fylgja línunum · ' + fmtKr(r.samtals)); endurteikna(st, false); }
    else if (r.stada === 'villa') toast('⚠ Reikningsdrögin uppfærðust EKKI: ' + (r.villa || ''));
    return r;
  }
  const merki = (c) => '[' + c.kerfi + ':' + c.k + ']';
  async function buaTil(st, takki) {
    const sb = SB(); if (!sb) { toast('⚠ Ekkert samband við grunninn'); return; }
    const c = st.cfg;
    // 1) skoðunin sjálf vistast fyrst ef gestgjafinn getur það (skýrslan verður til þegar skoðunardagur er skráður)
    if (c.klara) { try { await c.klara(); } catch (e) { toast('⚠ Skoðunin vistaðist ekki: ' + ((e && e.message) || e)); return; } }
    st = _s.get(lykill(c)) || st;
    // 2) reikningur sem er þegar til fyrir tímabilið → tengdur, engin ný drög
    if (st.w.sale_id) {
      st.invId = null; await hlada(st);
      if (st.invVilla) { toast('⚠ Náði ekki að lesa reikninginn sem er tengdur — engin ný drög stofnuð. Reyndu aftur.'); return; }
      if (st.inv) { toast('🧾 Reikningur ' + (st.inv.num || '') + ' er þegar til — engin ný drög stofnuð.'); return; }
    }
    if (st.coP) await st.coP;
    if (!st.coLesid || st.coVilla) await hlada(st);
    const ex = await sb.from('solur').select(INV_REITIR).eq('source', c.kerfi).eq('customer_id', c.fid).neq('status', 'void').ilike('krafa_note', '%' + merki(c) + '%').order('created_at', { ascending: false }).limit(1);
    if (!ex || ex.error) { toast('⚠ Náði ekki að athuga hvort reikningur er þegar til — engin drög stofnuð. Reyndu aftur.'); return; }
    if (ex.data && ex.data[0]) {
      st.inv = ex.data[0]; st.invId = st.inv.id; st.invLesid = true; st.w.sale_id = st.inv.id; st.w.sale_num = st.inv.num; st.ovistad = true;
      await vistaNu(st, true); endurteikna(st, true);
      toast('🧾 Reikningur ' + (st.inv.num || '') + ' er þegar til fyrir ' + c.heiti + ' — tengdur, engin ný drög stofnuð.');
      return;
    }
    if (st.coVilla) { toast('⚠ Náði ekki að lesa félagið (kennitala og afsláttur) — engin drög stofnuð. Reyndu aftur.'); return; }
    const r = reikna(st.w, st.coPct);
    if (!r.linur.length || !(r.to > 0)) { toast('⚠ Reikningurinn er 0 kr. Settu verð á að minnsta kosti eina línu, t.d. tímavinnu úr verðlistanum.'); return; }
    const co = st.co || {};
    const ktd = String(co.kennitala || '').replace(/\D/g, '');
    const row = {
      customer_nafn: co.nafn || c.nafn || '', customer_id: c.fid, customer_kt: ktd || null,
      starfsmadur: c.madur || 'Kassi', linur: r.linur,
      upphaed_an_vsk: r.se, vsk_upphaed: r.vs, samtals: r.to, afslattur: r.afsl,
      greitt_med: 'reikningur', status: 'drog', source: c.kerfi,
      athugasemdir: String(st.w.texti || '').trim(),                       // prentast sem „Vegna …" — aðeins það sem notandinn skrifar
      krafa_note: (c.kerfisheiti || c.kerfi) + ' · ' + c.heiti + ' ' + merki(c)   // innri skýring; lykillinn finnur drögin aftur
    };
    const ins = await sb.from('solur').insert(row).select(INV_REITIR).single();
    if (ins.error || !ins.data) { console.warn('[546] drög', ins.error); toast('⚠ Reikningsdrög vistuðust ekki: ' + ((ins.error && ins.error.message) || 'ekkert svar')); return; }
    st.inv = ins.data; st.invId = ins.data.id; st.invLesid = true; st.invOgilt = false;
    st.w.sale_id = ins.data.id; st.w.sale_num = ins.data.num; st.ovistad = true;
    await vistaNu(st, true);
    endurteikna(st, true);
    toast('🧾 Reikningsdrög ' + (ins.data.num || '') + ' stofnuð · ' + fmtKr(r.to) + ' m. vsk' + (r.vantar ? ' — ' + r.vantar + (r.vantar === 1 ? ' lína án verðs fór ekki með' : ' línur án verðs fóru ekki með') : ''));
  }
  async function eydaDrogum(st) {
    const sb = SB(), inv = st.inv; if (!sb || !inv) return;
    if (!window.confirm('Eyða reikningsdrögunum ' + (inv.num || '') + '?\n\nLínurnar hér standa óbreyttar. „Klára — búa til reikning“ býr til ný drög úr þeim.')) return;
    const v = await sb.from('solur').update({ status: 'void' }).eq('id', inv.id).eq('status', 'drog').is('krafa_sent_at', null).is('paid_at', null).select('id');
    if (v.error) { toast('⚠ Drögunum var ekki eytt: ' + v.error.message); return; }
    if (!(v.data || []).length) { toast('⚠ Drögin breyttust ekki — þau eru ekki lengur ósend drög.'); st.invId = null; await hlada(st); return; }
    st.inv = null; st.invId = null; st.invLesid = true; st.w.sale_id = null; st.w.sale_num = null; st.ovistad = true;
    await vistaNu(st, true);
    endurteikna(st, true);
    toast('Reikningsdrögum ' + (inv.num || '') + ' eytt — línurnar standa.');
  }
  async function opnaReikning(st) {
    const sb = SB(), inv = st.inv; if (!sb || !inv) return;
    try {
      if (st.ovistad) await vistaNu(st, true); else if (osend(inv)) await samstillaDrog(st, true);
      const r = await sb.from('solur').select('*').eq('id', inv.id).single();
      if (r.error || !r.data) { alert('Reikningurinn fannst ekki.'); return; }
      const BF = window.BrunakerfiFyrirtaeki;
      if (!(window.SalaInvoice && SalaInvoice.renderFromSale && BF && BF.openDocViewer)) { alert('Reikningsmótið er ekki tiltækt.'); return; }
      BF.openDocViewer({ title: 'Reikningur ' + (r.data.num || ''), render: (iwin) => SalaInvoice.renderFromSale(iwin, r.data, { kennitala: (st.co && st.co.kennitala) || r.data.customer_kt || '', heimilisfang: (st.co && st.co.heimilisfang) || '' }) });
    } catch (e) { alert('Villa: ' + ((e && e.message) || e)); }
  }

  /* ── CSS ────────────────────────────────────────────────────────────────────────────────────────────────── */
  function css() {
    if (document.getElementById('_sr546-css')) return;
    const st = document.createElement('style'); st.id = '_sr546-css';
    const R = '.sr546';
    st.textContent = [
      R + '{display:flex;flex-direction:column;border-radius:12px;overflow:hidden;background:#e9edf3;box-shadow:inset 0 0 0 1px rgba(20,24,34,.16),0 3px 8px rgba(10,14,22,.16);font-family:' + SANS + ';color:#11141c;container-type:inline-size;min-width:0}',
      R + ' *{box-sizing:border-box}',
      R + ' .sr-hd{background:' + METAL + ';color:#fff;border-bottom:1px solid #000;box-shadow:inset 0 1px 0 rgba(255,255,255,.1);padding:13px 16px 12px;display:flex;flex-direction:column;gap:8px}',
      R + ' .sr-t{font:700 11.5px ' + MONO + ';letter-spacing:.2em;text-transform:uppercase;color:#d9dee6;display:flex;align-items:center;gap:9px;flex-wrap:wrap}',
      R + ' .sr-t small{font:500 11px ' + MONO + ';letter-spacing:.06em;text-transform:none;color:#eef1f4}',
      R + ' .sr-led{width:8px;height:8px;border-radius:50%;display:inline-block;flex:none;background:#f6b545;box-shadow:0 0 0 3px rgba(246,181,69,.18),0 0 12px rgba(246,181,69,.85)}',
      R + ' .sr-led.g{background:#3cc47c;box-shadow:0 0 0 3px rgba(60,196,124,.16),0 0 12px rgba(60,196,124,.8)}',
      R + ' .sr-tala{display:flex;align-items:baseline;gap:10px;white-space:nowrap}',
      R + ' .sr-tala .n{font:800 36px/1 ' + DISPLAY + ';letter-spacing:-.02em;color:#fff;text-shadow:0 1px 0 rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.35)}',
      R + ' .sr-tala .l{font:700 15px ' + DISPLAY + ';color:#d9dee6}',
      R + ' .sr-plotur{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center}',
      R + ' .sr-plata{display:inline-flex;align-items:center;gap:6px;min-height:24px;padding:2px 9px;border-radius:3px;border:1px solid rgba(20,24,34,.12);background:' + SILVER + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.9);font:700 11px ' + MONO + ';letter-spacing:.04em;color:#1f2530}',
      R + ' .sr-plata i{width:6px;height:6px;border-radius:50%;display:inline-block;background:#8f98a8;flex:none}',
      R + ' .sr-plata.ok i{background:#1f9d57}' + R + ' .sr-plata.vinnsla i{background:#4f74dc}' + R + ' .sr-plata.vantar i{background:#e25555}' + R + ' .sr-plata.vantar{color:#b42318}',
      R + ' .sr-plata.til{min-height:26px;padding:2px 11px;gap:7px;border:1px solid #02140a;background:linear-gradient(145deg,#010d05 0%,#06331a 22%,#0e5a2e 48%,#06331a 76%,#010d05 100%);color:#eafff2;box-shadow:inset 0 1px 0 rgba(120,255,180,.22),0 1px 3px rgba(0,0,0,.5)}',
      R + ' .sr-plata.til[data-slod]{cursor:pointer}' + R + ' .sr-plata.til[data-slod]:hover{filter:brightness(1.2)}',
      R + ' .sr-hak{color:#39ff88;font-size:14px;font-weight:900;line-height:1;text-shadow:0 0 5px rgba(57,255,136,.95),0 0 11px rgba(57,255,136,.6)}',
      R + ' .sr-bd{display:flex;flex-direction:column;gap:10px;padding:12px}',
      R + ' .sr-merki{font:700 10.5px ' + MONO + ';letter-spacing:.12em;text-transform:uppercase;color:#3a4250;display:block;margin:0 2px 5px}',
      R + ' input.sr-inn{display:block;width:100%;height:40px;margin:0;padding:0 11px;font:600 13px ' + SANS + ';color:#141822;background:#eef1f6;border:1px solid rgba(20,24,34,.14);border-radius:4px;box-shadow:inset 0 2px 5px rgba(0,0,0,.18);outline:0}',
      R + ' input.sr-inn:focus{border-color:#2a78d6;box-shadow:inset 0 2px 5px rgba(0,0,0,.12),0 0 0 3px rgba(42,120,214,.22);background:#fff}',
      R + ' .sr-linur{background:#fff;border-radius:8px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(20,24,34,.12),0 2px 4px rgba(10,14,22,.14);display:flex;flex-direction:column}',
      R + ' .sr-vh,' + R + ' .sr-vr{display:grid;grid-template-columns:52px minmax(0,1fr) 54px 96px 24px;gap:6px;align-items:center}',
      R + ' .sr-vh{background:linear-gradient(180deg,#2b2f37,#15171c);color:#eef1f4;font:700 10px ' + MONO + ';letter-spacing:.1em;text-transform:uppercase;padding:7px 10px}',
      R + ' .sr-vh span:nth-child(4){text-align:right}',
      R + ' .sr-vr{padding:7px 10px 8px;border-bottom:1px solid #edf0f4;row-gap:5px}',
      R + ' .sr-vr .nm{grid-column:1 / -1;display:flex;align-items:center;gap:6px;min-width:0}',
      R + ' .sr-vr .nm input{flex:1;min-width:0}',
      R + ' .sr-sj{flex:none;font:700 9px ' + MONO + ';letter-spacing:.08em;text-transform:uppercase;color:#16783f;border:1px solid rgba(22,120,63,.4);border-radius:3px;padding:1px 5px}',
      R + ' .sr-vin{width:100%;min-width:0;height:30px;border:1px solid rgba(20,24,34,.14);border-radius:4px;background:#eef1f6;box-shadow:inset 0 2px 5px rgba(0,0,0,.18);font:500 12.5px ' + MONO + ';padding:0 8px;color:#11141c;outline:0}',
      R + ' .sr-vin:focus{border-color:#2a78d6;background:#fff}',
      R + ' .sr-vin[data-srk="name"]{font:600 13px ' + SANS + ';background:#fff;box-shadow:none;border-color:transparent;padding:0 4px;text-overflow:ellipsis}',
      R + ' .sr-vin[data-srk="name"]:hover{border-color:rgba(20,24,34,.16)}' + R + ' .sr-vin[data-srk="name"]:focus{border-color:rgba(20,24,34,.34)}',
      R + ' .sr-vin[data-srk="qty"],' + R + ' .sr-vin[data-srk="afsl"]{text-align:center;padding:0 4px}',
      R + ' .sr-vin[data-srk="price"]{text-align:right}',
      R + ' .sr-vin.tom{border-color:#e0a34a;background:#fff8ec}',
      R + ' .sr-vsum{font:700 12.5px ' + MONO + ';color:#11141c;text-align:right;white-space:nowrap}',
      R + ' .sr-vsum.tom{color:#b06a00;font-weight:600}',
      R + ' .sr-vx{border:0;background:transparent;color:#b9c0c9;font-size:15px;line-height:1;height:26px;border-radius:4px;cursor:pointer;padding:0}',
      R + ' .sr-vx:hover{color:#b42318;background:#fdeeee}',
      R + ' .sr-tomt{padding:14px 12px;text-align:center;font-size:12.5px;color:#525b6b}',
      R + ' .sr-baeta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px 10px}',
      R + ' .sr-act{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;padding:0 12px;border-radius:4px;border:1px solid rgba(20,24,34,.2);background:' + SILVER + ';color:#1f2530;font:700 12.5px ' + SANS + ';cursor:pointer;white-space:nowrap;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(10,14,22,.14)}',
      R + ' .sr-act:hover{filter:brightness(.97)}' + R + ' .sr-act:disabled{opacity:.55;cursor:default}',
      R + ' select.sr-act{appearance:none;-webkit-appearance:none;max-width:190px;text-overflow:ellipsis}',
      R + ' .sr-act.graenn{background:' + GRAENN + ';border:1px solid rgba(52,168,98,.55);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 2px 6px rgba(0,0,0,.35);text-shadow:0 1px 1px rgba(0,0,0,.5)}',
      R + ' .sr-act.malmur{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);border:1px solid #000;color:#eef1f4;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 2px 6px rgba(0,0,0,.45)}',
      R + ' .sr-act.stong{height:44px;font-size:14px;padding:0 18px}',
      R + ' .sr-tengill{font:600 12px ' + SANS + ';color:#1f2530;text-decoration:underline;text-decoration-color:rgba(20,24,34,.35);text-underline-offset:3px;cursor:pointer;white-space:nowrap;background:none;border:0;padding:0}',
      R + ' .sr-vantar{font:600 12px/1.4 ' + SANS + ';color:#8a5200;background:#fff4dd;border:1px solid #f0d49a;border-radius:6px;padding:7px 10px}',
      R + ' .sr-reikn{display:flex;flex-direction:column;gap:6px}',
      R + ' .sr-undir{display:flex;gap:6px 16px;justify-content:flex-end;flex-wrap:wrap;padding:0 4px;font:500 11.5px ' + MONO + ';color:#5b6472}',
      R + ' .sr-undir b{color:#1f2530;font-weight:700;margin-left:4px}',
      R + ' .sr-undir label{display:inline-flex;align-items:center;gap:6px;cursor:pointer}',
      R + ' .sr-undir label b{color:#b42318}',
      R + ' .sr-undir input[type=checkbox]{width:15px;height:15px;margin:0;accent-color:#16783f}',
      R + ' .sr-big{display:flex;justify-content:space-between;align-items:center;gap:10px;background:' + METAL + ';border:1px solid #000;border-radius:8px;padding:10px 16px;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.1);font:700 11px ' + MONO + ';letter-spacing:.14em;text-transform:uppercase}',
      R + ' .sr-big span:last-child{font:800 28px ' + DISPLAY + ';letter-spacing:0;text-transform:none;text-shadow:0 1px 0 rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.35);white-space:nowrap}',
      R + ' .sr-hint{font:400 12.5px/1.45 ' + SANS + ';color:#3a4250;padding:0 2px}',
      R + ' .sr-hint b{color:#11141c}',
      R + ' .sr-fotur{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding:0 2px}',
      R + ' .sr-fotur .stong{flex:1 1 220px}',
      // leiðbeiningatexti ljós, grannur og skáletraður (Agnar 02.12.2026: „maður stundum ruglast á að það sé búið að skrifa eitthvað þarna")
      R + ' input::placeholder{color:#b4bbc7!important;font-weight:400!important;font-style:italic!important;opacity:1!important}',
      '@container (max-width:380px){' + R + ' .sr-vh,' + R + ' .sr-vr{grid-template-columns:58px minmax(0,1fr) 58px 28px}' + R + ' .sr-vh span:nth-child(4){display:none}' +
        R + ' .sr-vr .sr-vsum{grid-column:1 / 4;grid-row:3;text-align:right}' + R + ' .sr-vr .sr-vx{grid-column:4;grid-row:2}' + R + ' .sr-tala .n{font-size:30px}}',
      '@media (max-width:640px){' + R + ' .sr-vin,' + R + ' input.sr-inn{height:44px;font-size:16px}' + R + ' .sr-act{height:44px}' + R + ' .sr-act.stong{height:52px}' + R + ' .sr-vx{height:40px;font-size:20px}}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  /* ── TEIKNING ───────────────────────────────────────────────────────────────────────────────────────────── */
  function reiknStada(inv, r) {
    if (!inv) return null;
    const n = esc(inv.num || ''), kr = fmtKr(+inv.samtals || 0);
    if (inv.paid_at) return { pc: 'ok', plata: 'Reikningur ' + n + ' · ' + kr + ' · greiddur', hint: '<b>Reikningur ' + n + ' er greiddur</b> · ' + kr + '.' };
    if (inv.krafa_sent_at) return { pc: 'ok', plata: 'Reikningur ' + n + ' · ' + kr + ' · sendur', hint: '<b>Reikningur ' + n + ' er sendur</b> · ' + kr + ' · ógreiddur.' };
    if (inv.invoiced_at || inv.status === 'final') return { pc: 'vinnsla', plata: 'Reikningur ' + n + ' · ' + kr + ' · ósendur', hint: '<b>Reikningur ' + n + ' er stofnaður en ósendur</b> · ' + kr + ' — krafan er send úr Kröfu yfirliti.' };
    return { pc: 'vinnsla', plata: 'Reikningur ' + n + ' · ' + kr + ' · drög, ósend', hint: '<b>Reikningur er ekki farinn út.</b> Drög ' + n + ' · ' + kr + ' bíða og fylgja línunum hér fyrir ofan. Krafan er send úr Kröfu yfirliti.' };
  }
  function linuHtml(l, i) {
    const s = linuSumma(l), q = num(l.qty) > 0, verdVantar = q && !verdSett(l) && String(l.name || '').trim();
    const sjalf = l.sjalfMagn != null && String(l.qty) === String(l.sjalfMagn);
    return '<div class="sr-vr" data-i="' + i + '">' +
      '<div class="nm"><input class="sr-vin" data-srk="name" value="' + esc(l.name) + '" placeholder="Lýsing línu" autocomplete="off" aria-label="Lýsing línu">' +
        (sjalf ? '<span class="sr-sj" title="Magnið fylgir því sem er talið í skoðuninni. Breyttu tölunni og hún stendur eins og þú skrifar hana.">fylgir</span>' : '') + '</div>' +
      '<input class="sr-vin" data-srk="qty" value="' + esc(l.qty) + '" inputmode="decimal" autocomplete="off" aria-label="Magn"' + (l.ein ? ' title="' + esc(l.ein) + '"' : '') + '>' +
      '<input class="sr-vin' + (verdVantar ? ' tom' : '') + '" data-srk="price" value="' + esc(l.price) + '" placeholder="verð án vsk" inputmode="decimal" autocomplete="off" aria-label="Einingaverð án vsk">' +
      '<input class="sr-vin" data-srk="afsl" value="' + esc(l.afsl) + '" placeholder="0" inputmode="decimal" autocomplete="off" aria-label="Afsláttur í prósentum">' +
      '<span class="sr-vsum' + (verdVantar ? ' tom' : '') + '">' + (verdVantar ? 'verð vantar' : fmtKr(s)) + '</span>' +
      '<button type="button" class="sr-vx" data-sr="x" title="Eyða línunni" aria-label="Eyða línunni">×</button></div>';
  }
  function html(st) {
    const c = st.cfg, w = st.w, inv = st.inv;
    const r = reikna(w, st.coPct);
    const rs = reiknStada(inv, r);
    const L = lidir(c.listi);
    const sk = c.skyrsla || {};
    const skTxt = sk.texti || 'Skoðunarskýrsla';
    const lokad = inv && !osend(inv);   // reikningur farinn lengra en drög: línurnar hér breyta honum ekki
    let h = '<header class="sr-hd">' +
      '<div class="sr-t"><i class="sr-led' + (inv && (inv.krafa_sent_at || inv.paid_at) ? ' g' : '') + '"></i>Skýrsla og reikningur<small>' + esc(c.heiti || '') + '</small></div>' +
      '<div class="sr-tala"><span class="n" data-sr-n>' + (r.to > 0 ? thus(r.to) : '—') + '</span><span class="l">kr með vsk</span></div>' +
      '<div class="sr-plotur">' +
        (sk.til
          ? '<span class="sr-plata til"' + (sk.slod ? ' role="button" tabindex="0" data-sr="skyrsla" data-slod="' + esc(sk.slod) + '" title="Skýrslan er til — smelltu til að opna hana (PDF)"' : ' title="Skýrslan er til"') + '><b class="sr-hak">✓</b>' + esc(skTxt) + ' — til</span>'
          : '<span class="sr-plata vantar" title="' + esc(sk.vantarTxt || 'Skýrslan verður til þegar skoðunin er vistuð með skoðunardegi') + '"><i></i>' + esc(skTxt) + ' — vantar</span>') +
        '<span class="sr-plata ' + (rs ? rs.pc : 'vantar') + '" data-sr-rp><i></i>' + (rs ? rs.plata : 'Reikningur — ógerður') + '</span>' +
      '</div></header><div class="sr-bd">';
    h += '<div><label class="sr-merki">Texti á reikning</label><input class="sr-inn" data-sr="texti" value="' + esc(typeof w.texti === 'string' ? w.texti : ((inv && inv.athugasemdir) || '')) + '" placeholder="Sést sem „Vegna …“ lína á reikningnum" autocomplete="off"></div>';
    h += '<div class="sr-linur"><div class="sr-vh"><span>Magn</span><span>Ein.verð án vsk</span><span>Afsl %</span><span>Samtals</span><span></span></div>' +
      (w.linur.length ? w.linur.map(linuHtml).join('') : '<div class="sr-tomt">Engar verðlínur enn — bættu við línu eða veldu úr verðlistanum.</div>') +
      '<div class="sr-baeta"><button type="button" class="sr-act" data-sr="baeta">＋ Lína</button>' +
        (L.length ? '<select class="sr-act" data-sr="urlista" aria-label="Bæta við línu úr verðlista"><option value="">＋ Úr verðlista…</option>' + L.map((x) => '<option value="' + esc(x.id) + '">' + esc(x.nafn) + ' — ' + (x.verd_an_vsk != null ? fmtKr(x.verd_an_vsk) : 'verð vantar') + '</option>').join('') + '</select>' : '') +
        '<button type="button" class="sr-act" data-sr="endurreikna" title="Setur línurnar upp á nýtt úr því sem er talið í skoðuninni og verðlistanum. Línur sem þú skrifaðir sjálfur standa.">↻ Endurreikna verð</button>' +
        (c.listi && window.Verdlistar && Verdlistar.opna ? '<button type="button" class="sr-tengill" data-sr="verdlisti" title="Opna verðlistann — þar eru verðin sett">Verðlisti</button>' : '') +
      '</div></div>';
    h += '<div class="sr-vantar" data-sr-vantar' + (r.vantar ? '' : ' hidden') + '>' + vantarTxt(r.vantar) + '</div>';
    h += '<div data-sr-vordur></div>';   // 09.12.2026: afsláttarhópur félagsins (554) — fylltur eftir teikningu
    h += '<div class="sr-reikn"><div class="sr-undir"><span>Án vsk <b data-sr-se>' + fmtKr(r.se) + '</b></span><span>Vsk ' + VSK + '% <b data-sr-vs>' + fmtKr(r.vs) + '</b></span>' +
      (st.coPct > 0 ? '<span><label title="Afsláttur félagsins af heildinni. Taktu hakið af til að sleppa honum á þessum reikningi."><input type="checkbox" data-sr="afsl"' + (w.an_afsl ? '' : ' checked') + '>Afsláttur félagsins ' + String(st.coPct).replace('.', ',') + ' % <b data-sr-af>' + (r.afsl ? '−' + fmtKr(r.afsl) : '') + '</b></label></span>' : '') +
      '</div><div class="sr-big"><span>Samtals með vsk</span><span data-sr-to>' + fmtKr(r.to) + '</span></div></div>';
    h += '<div class="sr-hint" data-sr-hint>' + (rs ? rs.hint + (lokad ? ' Línurnar hér breyta honum ekki lengur.' : '') : (st.invOgilt ? 'Fyrri drögum var eytt. ' : '') + '<b>Enginn reikningur gerður enn.</b>' + (sk.til ? '' : ' ' + esc(sk.vantarTxt || 'Skýrslan verður til þegar skoðunin er vistuð með skoðunardegi.'))) + '</div>';
    h += '<div class="sr-fotur">' +
      (inv
        ? (!inv.krafa_sent_at && !inv.paid_at ? '<button type="button" class="sr-act" data-sr="krofur" title="Opna Kröfu yfirlit — þar er krafan send">Kröfu yfirlit →</button>' : '') +
          (osend(inv)
            ? '<button type="button" class="sr-act" data-sr="eyda" title="Eyðir reikningsdrögunum (ógilt, afturkræft). Línurnar hér standa og „Klára — búa til reikning“ býr til ný.">Eyða drögunum</button>' +
              '<button type="button" class="sr-act" data-sr="uppf" title="Setur línurnar og textann hér á reikningsdrögin núna">Uppfæra drög</button>' : '') +
          '<button type="button" class="sr-act malmur stong" data-sr="opna">🧾 Opna reikning ' + esc(inv.num || '') + '</button>'
        : '<button type="button" class="sr-act graenn stong" data-sr="klara"' + (st.w.sale_id && !st.invLesid ? ' disabled' : '') + '>✓ Klára skoðun — búa til reikning</button>') +
      '</div></div>';
    return h;
  }
  const vantarTxt = (n) => n ? '⚠ ' + n + (n === 1 ? ' lína er án verðs og fer ekki á reikning.' : ' línur eru án verðs og fara ekki á reikning.') + ' Skrifaðu verð í línuna eða settu það í verðlistann.' : '';

  // 03.12.2026 (547): það sem óreyndur starfsmaður gæti misst af áður en „Klára skoðun — búa til reikning" keyrir. Gestgjafinn
  // (539/543) leggur til sín atriði um skoðunina sjálfa í cfg.vidvaranir(); spjaldið bætir við verðlínunum. Aldrei læsing:
  // glugginn býður „Laga fyrst" eða „Búa til reikning samt".
  function vidvaranir(st) {
    const c = st.cfg, L = [];
    try { if (typeof c.vidvaranir === 'function') (c.vidvaranir() || []).forEach((a) => { if (a && a.t) L.push(a); }); } catch (e) { try { console.warn('[546] vidvaranir gestgjafa', e); } catch (_) {} }
    const reitur = (i, k) => () => { const h = hysill(st), r = h && h.querySelector('.sr-vr[data-i="' + i + '"]'); return r && (r.querySelector('[data-srk="' + k + '"]') || r); };
    ((st.w && st.w.linur) || []).forEach((l, i) => {
      const nafn = String(l.name || '').trim(), q = num(l.qty), p = num(l.price), a = num(l.afsl);
      if (!nafn && !(p > 0)) return;   // tóm lína sem enginn hefur skrifað í
      if (!nafn) L.push({ t: 'Lína með verði en án lýsingar fer ekki á reikninginn', el: reitur(i, 'name') });
      else if (!(q > 0)) L.push({ t: '„' + nafn + '“ er með magn 0 og fer ekki á reikninginn', el: reitur(i, 'qty') });
      else if (!verdSett(l)) L.push({ t: '„' + nafn + '“ er án verðs og fer ekki á reikninginn', nanar: 'Skrifaðu verð í línuna eða settu það í verðlistann.', el: reitur(i, 'price') });
      if (a > 50 && a <= 100) L.push({ t: 'Óvenju hár afsláttur á „' + (nafn || 'línu') + '“: ' + String(a).replace('.', ',') + ' %', el: reitur(i, 'afsl') });
      if (a > 100 || a < 0) L.push({ t: 'Afsláttur á „' + (nafn || 'línu') + '“ er utan 0–100 %', el: reitur(i, 'afsl') });
    });
    return L;
  }

  // 09.12.2026 (554): afsláttarhópur félagsins sést í spjaldinu; takkinn fyllir AÐEINS auða afsláttarreiti. Ekkert skrifað við opnun.
  function vordurTeikna(st, el) {
    const n = el && el.querySelector('[data-sr-vordur]'); if (!n || !st || !st.cfg) return;
    if (!window.AfslattarVordur) { n.textContent = 'Afsláttarvörðurinn er ekki hlaðinn — sannreyndu afsláttinn á línunum.'; return; }
    AfslattarVordur.festa(n, { fid: st.cfg.fid, kerfi: st.cfg.kerfi, linur: () => st.w.linur, teg: tegFall(st.cfg.listi),
      eftirFyllingu: () => { st.ovistad = true; endurteikna(st, true); vistaSidar(st); } });
  }

  // Tölurnar uppfærðar Á STAÐNUM meðan skrifað er (enginn reitur endurteiknaður)
  function tolur(st, el) {
    const r = reikna(st.w, st.coPct);
    const set = (sel, t) => { const x = el.querySelector(sel); if (x && x.textContent !== t) x.textContent = t; };
    set('[data-sr-n]', r.to > 0 ? thus(r.to) : '—'); set('[data-sr-se]', fmtKr(r.se)); set('[data-sr-vs]', fmtKr(r.vs)); set('[data-sr-to]', fmtKr(r.to)); set('[data-sr-af]', r.afsl ? '−' + fmtKr(r.afsl) : '');
    const v = el.querySelector('[data-sr-vantar]'); if (v) { v.hidden = !r.vantar; v.textContent = vantarTxt(r.vantar); }
    el.querySelectorAll('.sr-vr').forEach((row) => {
      const l = st.w.linur[+row.dataset.i]; if (!l) return;
      const q = num(l.qty) > 0, vv = q && !verdSett(l) && String(l.name || '').trim();
      const sm = row.querySelector('.sr-vsum'); if (sm) { sm.textContent = vv ? 'verð vantar' : fmtKr(linuSumma(l)); sm.classList.toggle('tom', !!vv); }
      const pr = row.querySelector('[data-srk="price"]'); if (pr) pr.classList.toggle('tom', !!vv);
      const sj = row.querySelector('.sr-sj'); if (sj && !(l.sjalfMagn != null && String(l.qty) === String(l.sjalfMagn))) sj.remove();
    });
    vordurTeikna(st, el);
  }

  const hysill = (st) => { const els = document.querySelectorAll('[data-sr-host]'); for (const e of els) if (e.dataset.lyk === lykill(st.cfg)) return e; return null; };
  // thvinga = teikna þótt reitur í spjaldinu sé virkur (eftir smell á takka spjaldsins sjálfs)
  function endurteikna(st, thvinga) {
    const el = hysill(st); if (!el) return;
    const virkt = document.activeElement && el.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (virkt && !thvinga) { tolur(st, el); return; }
    if (maFylgja(st)) samraema(st.w, st.cfg.sjalf, lidir(st.cfg.listi));
    const h = html(st);
    if (el._h === h) { vordurTeikna(st, el); return; }
    const aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(el) : null;
    el._h = h; el.innerHTML = '<section class="sr546">' + h + '</section>';
    vordurTeikna(st, el);
    if (aftur) aftur();
  }

  /* ── VIÐBURÐIR (á hýslinum; hann er endurskapaður við hverja teikningu gestgjafans) ─────────────────────── */
  function tengja(el) {
    if (el._srTengt) return; el._srTengt = true;
    const stAf = () => _s.get(el.dataset.lyk) || null;
    el.addEventListener('input', (e) => {
      const st = stAf(); if (!st) return;
      const t = e.target;
      if (t.matches('[data-sr="texti"]')) { st.w.texti = t.value; vistaSidar(st); return; }
      const k = t.dataset && t.dataset.srk; if (!k) return;
      const row = t.closest('.sr-vr'); const l = row && st.w.linur[+row.dataset.i]; if (!l) return;
      l[k] = t.value;
      tolur(st, el); vistaSidar(st);
    });
    el.addEventListener('change', (e) => {
      const st = stAf(); if (!st) return;
      const t = e.target;
      if (t.matches('[data-sr="afsl"]')) { st.w.an_afsl = !t.checked; st.ovistad = true; tolur(st, el); vistaSidar(st); return; }
      if (t.matches('[data-sr="urlista"]')) {
        const li = lidir(st.cfg.listi).find((x) => x.id === t.value); t.value = '';
        if (!li) return;
        st.w.linur.push({ lid: '', name: li.nafn, qty: '1', price: li.verd_an_vsk != null ? fmtInn(li.verd_an_vsk) : '', afsl: '', ein: li.eining || '', sjalfMagn: null });
        endurteikna(st, true); vistaSidar(st);
      }
    });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.sr-vin,.sr-inn')) e.target.blur(); });
    el.addEventListener('click', async (e) => {
      const st = stAf(); if (!st) return;
      const b = e.target.closest('[data-sr]'); if (!b || !el.contains(b)) return;
      const hvad = b.dataset.sr;
      if (hvad === 'skyrsla') { if (b.dataset.slod) window.open(b.dataset.slod, '_blank', 'noopener'); return; }
      if (hvad === 'x') {
        const row = b.closest('.sr-vr'); const i = row ? +row.dataset.i : -1; const l = st.w.linur[i]; if (!l) return;
        if (l.lid && (st.w.sleppt || []).indexOf(l.lid) < 0) st.w.sleppt = (st.w.sleppt || []).concat([l.lid]);   // sjálflína sem er eytt kemur ekki aftur
        st.w.linur.splice(i, 1); endurteikna(st, true); vistaSidar(st); return;
      }
      if (hvad === 'baeta') {
        st.w.linur.push({ lid: '', name: '', qty: '1', price: '', afsl: '', ein: '', sjalfMagn: null });
        endurteikna(st, true);
        const ny = el.querySelectorAll('.sr-vr [data-srk="name"]'); if (ny.length) ny[ny.length - 1].focus();
        return;   // tóm lína vistast þegar eitthvað er skrifað í hana
      }
      if (hvad === 'endurreikna') {
        if (st.inv && !osend(st.inv)) { toast('Reikningurinn er farinn lengra en drög — línunum er ekki breytt sjálfkrafa.'); return; }
        if (!window.confirm('Endurreikna verð úr skoðuninni og verðlistanum?\n\nLínur sem fylgja talningunni eru settar upp á nýtt með verði verðlistans. Línur sem þú skrifaðir sjálfur standa.')) return;
        st.w.linur = st.w.linur.filter((l) => !l.lid); st.w.sleppt = [];
        samraema(st.w, st.cfg.sjalf, lidir(st.cfg.listi));
        // sjálflínurnar fremst, handskrifaðar á eftir
        st.w.linur.sort((a, b2) => (a.lid ? 0 : 1) - (b2.lid ? 0 : 1));
        endurteikna(st, true); vistaSidar(st); return;
      }
      if (hvad === 'verdlisti') { try { Verdlistar.opna(st.cfg.listi); } catch (_) {} return; }
      if (hvad === 'krofur') { try { if (window.App && App.switchView) App.switchView('krofu-yfirlit'); } catch (_) {} return; }
      if (b.disabled) return;
      b.disabled = true;
      try {
        if (hvad === 'klara' && window.Vidvaranir) {
          // 09.12.2026 (554): afsláttarhópur félagsins sannreyndur áður en reikningsdrögin verða til — ábending, aldrei læsing
          const vvK = vidvaranir(st);
          try {
            if (window.AfslattarVordur) vvK.push(...(await AfslattarVordur.vidvorun(st.cfg.fid, st.cfg.kerfi, st.w.linur, { teg: tegFall(st.cfg.listi), el: (nr) => { const hh = hysill(st); return hh ? Array.from(hh.querySelectorAll('.sr-vr')).filter((r) => !nr || nr.indexOf(+r.dataset.i) >= 0).map((r) => r.querySelector('[data-srk="afsl"]')).filter(Boolean) : null; } })));
            else vvK.push({ t: 'Afsláttarhópur félagsins var ekki sannreyndur', nanar: 'Afsláttarvörðurinn er ekki hlaðinn — athugaðu afsláttinn á línunum.' });
          } catch (_) { vvK.push({ t: 'Afsláttarhópur félagsins var ekki sannreyndur', nanar: 'Athugaðu afsláttinn á línunum.' }); }
          if (!(await Vidvaranir.spyrja('sr:' + lykill(st.cfg), vvK, { titill: 'Áður en reikningur er búinn til', afram: 'Búa til reikning samt' }))) return;
        }
        if (hvad === 'klara') { const t0 = b.textContent; b.textContent = 'Klára skoðun…'; try { await vistaNu(st, true); await buaTil(st, b); } finally { b.textContent = t0; } }
        else if (hvad === 'uppf') {
          st.ovistad = true; clearTimeout(st.vistT);
          st.w.u = new Date().toISOString();
          try { await st.cfg.vista(tilVistunar(st.w)); st.ovistad = false; } catch (err) { toast('⚠ Verðlínurnar vistuðust ekki: ' + ((err && err.message) || err)); return; }
          const r = await uppfaeraDrog(st); const n = r.num || '';
          if (r.stada === 'uppfaert') toast('Drög ' + n + ' uppfærð ✓ · ' + fmtKr(r.samtals));
          else if (r.stada === 'eins') toast('Drög ' + n + ' eru þegar eins og línurnar og textinn hér ✓ · ' + fmtKr(r.samtals));
          else if (r.stada === 'ekki-drog') toast('⚠ Reikningur ' + n + ' er ekki lengur ósend drög — honum er ekki breytt héðan');
          else if (r.stada === 'engar-linur') toast('⚠ Engar línur með verði til að setja á drögin');
          else if (r.stada === 'villa') toast('⚠ Reikningsdrögin uppfærðust EKKI: ' + (r.villa || ''));
          else toast('⚠ Engin reikningsdrög tengd þessari skoðun');
          endurteikna(st, true);
        }
        else if (hvad === 'eyda') await eydaDrogum(st);
        else if (hvad === 'opna') await opnaReikning(st);
      } finally { if (b.isConnected) b.disabled = false; }
    });
  }

  /* ── FESTING: gestgjafinn kallar eftir hverja teikningu sína ────────────────────────────────────────────── */
  function festa(el, cfg) {
    if (!el || !cfg || !cfg.kerfi || !cfg.fid || cfg.k == null) return;
    css();
    const lyk = lykill(cfg);
    let st = _s.get(lyk);
    if (!st) { st = { cfg, w: urVistudu(cfg.verd), inv: null, invId: null, invLesid: false, co: null, coPct: 0, coLesid: false, ovistad: false, vistT: null }; _s.set(lyk, st); }
    else {
      st.cfg = cfg;
      // vistað eintak sem er NÝRRA en það sem spjaldið heldur á (önnur vél) tekur við — aldrei yfir óvistaðar breytingar
      const v = cfg.verd;
      if (!st.ovistad && v && v.u && String(v.u) > String(st.w.u || '')) { st.w = urVistudu(v); if (String(st.invId) !== String(st.w.sale_id)) { st.invLesid = false; st.inv = null; st.invId = null; } }
    }
    if (el.dataset.lyk !== lyk) { el.dataset.lyk = lyk; el._h = ''; }
    el.setAttribute('data-sr-host', '');
    tengja(el);
    const fyrir = JSON.stringify(st.w.linur);
    endurteikna(st, false);
    // talningin breytti línum sem eru þegar á ósendum drögum → vista og rétta drögin af (skoðunin var vistuð með nýrri talningu)
    if (osend(st.inv) && st.w.u && JSON.stringify(st.w.linur) !== fyrir) vistaSidar(st);
    hlada(st).catch((e) => console.warn('[546] hlada', e));
  }

  // skolar óvistuðu við brottför (sími: visibilitychange er eini áreiðanlegi atburðurinn)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') return; _s.forEach((st) => { if (st.ovistad && st.vistT) vistaNu(st, true).catch(() => {}); }); });

  // 03.12.2026 (prófun á lifandi síðu): lína stóð á „verð vantar“ eftir að verðið var skráð í verðlistann, þar til smellt var á
  // „↻ Endurreikna verð“. Verðlistinn (502) sendir `verdlistar-breytt` við hverja vistun → spjaldið teiknar sig aftur og
  // samraema() fyllir AÐEINS í tóm verð — verð sem notandinn hefur slegið inn sjálfur stendur.
  document.addEventListener('verdlistar-breytt', () => { _s.forEach((st) => { try { if (hysill(st)) endurteikna(st, false); } catch (_) {} }); });

  window.SkyrslaReikningur = { festa, reikna, samraema, num, fmtKr, version: '546' };
  console.log('[patch-546] Skýrsla og reikningur — sameiginlegt hægra spjald');
})();
/* === END 546 === */
