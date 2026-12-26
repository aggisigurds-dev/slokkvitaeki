/* 588-eftirlitslinur.js — 24.12.2026
 * Samanbrotnar línur efst á tveimur síðum. AÐEINS LESTUR: ekkert skrifað, sent, merkt né geymt í vafranum.
 *
 *   Kröfu yfirlit   k1  Fram yfir eindaga           v_krafa_ogreidd (flokkur innheimta) + eindagi úr payday_invoices_slokk
 *                   k4  Greitt eða á að rukka?      solur í „greitt síðar" til félaga, eldri en 7 daga (faldar sölur ALDREI)
 *   Ársskoðun       k3  Ekkert skráð …              v_stadur_osamraemi (skodun_komin_a_tima), liðnir mánuðir ársins
 *
 * Reglurnar:
 *   · k1 telur frá EINDAGA, ekki gjalddaga. Krafa sem á engan eindaga í speglinum er sögð sér, ekki talin með.
 *   · „fékk aldrei reikninginn" er sama regla og sían „Enginn póstur" í 166 (enginPosturSala).
 *   · k3 er vísbending um SKRÁNINGU: skýrsla eða úttektarreikningur ársins tekur staðinn út, búðarsala ekki. last_insp er ekki lesið.
 *   · Bregðist lestur stendur „náðist ekki", aldrei 0.
 * Hýsillinn er systkini #ky-main / #ars-main og því utan við það sem 166 og 153 endurteikna: hvor á sinn hnút.
 * Hæð línunnar er sú sama á meðan sótt er og á eftir (ekkert hopp). Próf: test/eftirlitslinur.test.cjs
 */
(() => {
  if (typeof window !== 'undefined' && window.Eftirlitslinur) return;

  // ── Hrein föll (prófuð í node) ────────────────────────────────────────────
  const MAN = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
  const DAGUR = 86400000;
  const tala = v => { const n = Number(v); return isFinite(n) ? n : 0; };
  const summa = (r, k) => r.reduce((s, x) => s + tala(x[k]), 0);
  const dagsetning = v => String(v == null ? '' : v).slice(0, 10);               // 'ÁÁÁÁ-MM-DD'
  const dagarMilli = (fra, til) => Math.round((Date.parse(dagsetning(til)) - Date.parse(dagsetning(fra))) / DAGUR);
  const erEintala = n => n % 10 === 1 && n % 100 !== 11;                         // 1, 21, 31 … en ekki 11
  const fjoldi = (n, eintala, fleirtala) => n + ' ' + (erEintala(n) ? eintala : fleirtala);
  // Kennitala félags: fyrsti stafur 4–7. Einstaklingar (0–3) og gestakaupandinn 999999-9999 eru ekki félög.
  const erFelag = kt => { const d = String(kt == null ? '' : kt).replace(/\D/g, ''); return d.length === 10 && d >= '4' && d < '8'; };

  // Fékk kúnninn reikninginn? Svar /api/rafraent-stada → { aldrei, tonn, texti }
  function afhending(v, netfang) {
    if (!v) return { aldrei: false, tonn: 'grar', texti: 'Óþekkt hvort reikningur barst' };
    if (v.s === 'sent') { const d = dagsetning(v.at); return { aldrei: false, tonn: 'graenn', texti: 'Fékk reikninginn í pósti' + (d ? ' ' + stuttDags(d) : '') }; }
    if (v.s === 'hafnad') {
      if (v.postur === true) return { aldrei: false, tonn: 'graenn', texti: 'Fékk reikninginn í pósti' };
      return { aldrei: true, tonn: 'raudur', texti: v.postur === false ? 'Fékk aldrei reikninginn' : 'Rafrænum hafnað, óvíst um póst' };
    }
    if (v.s === 'drog') return { aldrei: true, tonn: 'raudur', texti: 'Aðeins drög, ekkert farið' };
    if (v.s === 'sleppt') return netfang
      ? { aldrei: false, tonn: 'gulur', texti: 'Ekki rafrænt, netfang skráð' }
      : { aldrei: true, tonn: 'raudur', texti: 'Fékk aldrei reikninginn, ekkert netfang' };
    if (v.s === 'bidur') return { aldrei: false, tonn: 'gulur', texti: 'Fór rafrænt, móttaka óstaðfest' };
    return { aldrei: false, tonn: 'grar', texti: 'Óþekkt hvort reikningur barst' };
  }
  function stuttDags(d) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? m[3] + '.' + m[2] + '.' : ''; }
  function heilDags(d) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; }
  function klukka(ts) {   // Ísland er á UTC allt árið
    const t = Date.parse(ts); if (!isFinite(t)) return '';
    const s = new Date(t).toISOString();
    return stuttDags(s) + ' kl. ' + s.slice(11, 16);
  }

  // k1: komnar fram yfir eindaga. spegill getur átt 2–3 raðir á sama númeri; rétta röðin er sú sem salan bendir á, annars sú nýjasta.
  function yfirEindaga(krofur, solur, spegill, idag) {
    const sala = new Map((solur || []).map(s => [String(s.id), s]));
    const raðir = new Map();
    (spegill || []).forEach(p => { const k = String(p.reference || ''); if (!raðir.has(k)) raðir.set(k, []); raðir.get(k).push(p); });
    const ut = [], anEindaga = [];
    (krofur || []).forEach(k => {
      if (k.flokkur !== 'innheimta') return;
      const s = sala.get(String(k.id)) || {};
      const p = raðir.get(String(k.num || '')) || [];
      const rett = p.find(x => s.dk_invoice_id && String(x.payday_id) === String(s.dk_invoice_id))
        || p.slice().sort((a, b) => String(b.created_date || '').localeCompare(String(a.created_date || '')))[0];
      const eindagi = dagsetning(rett && rett.final_due_date);
      const x = { id: k.id, num: k.num || '', nafn: k.customer_nafn || '', kr: tala(k.samtals), coId: s.customer_id || null, baseId: s.customer_base_id || k.customer_base_id || null, eindagi };
      if (!eindagi) { anEindaga.push(x); return; }
      if (eindagi >= dagsetning(idag)) return;            // á eindaga í dag er ekki komið fram yfir
      x.dagar = dagarMilli(eindagi, idag);
      ut.push(x);
    });
    return { radir: ut, anEindaga };
  }
  // Fyrst þeir sem fengu aldrei reikninginn, svo eftir upphæð. stada null = póststaðan náðist ekki: þá aðeins eftir upphæð.
  function radaKrofum(radir, stada, netfong) {
    return radir.map(x => Object.assign({}, x, {
      afh: stada ? afhending(stada[String(x.id)], (netfong || {})[String(x.id)]) : { aldrei: false, tonn: 'grar', texti: 'Póststaða náðist ekki' }
    })).sort((a, b) => (b.afh.aldrei - a.afh.aldrei) || (b.kr - a.kr) || String(a.num).localeCompare(String(b.num)));
  }

  // k4: „greitt síðar" til félaga, eldri en 7 daga, hvorki greitt, sent, ógilt, kreditfært né falið.
  function greittSidar(solur, kreditadar, kt, nu) {
    const kred = new Set((kreditadar || []).map(String));
    const mork = (nu instanceof Date ? nu.getTime() : Date.parse(nu)) - 7 * DAGUR;
    return (solur || []).filter(s => s.hidden !== true && s.greitt_med === 'greitt_sidar' && s.status !== 'void' && !s.is_credit
      && !s.paid_at && !s.krafa_sent_at && !s.invoiced_at && !s.dk_invoice_id && tala(s.samtals) > 0
      && Date.parse(s.created_at) < mork && !kred.has(String(s.id))
      && erFelag(s.customer_kt || (kt || {})[String(s.id)]))
      .map(s => ({ id: s.id, num: s.num || '', nafn: s.customer_nafn || '', kr: tala(s.samtals), coId: s.customer_id || null, dags: dagsetning(s.created_at), dagar: dagarMilli(s.created_at, new Date(mork + 7 * DAGUR).toISOString()) }))
      .sort((a, b) => (b.kr - a.kr) || String(a.num).localeCompare(String(b.num)));
  }

  // k3: skoðunarmánuðurinn liðinn á árinu og hvorki skýrsla né úttektarreikningur ársins skráð. Flest tæki fyrst.
  // skjol = customer_documents ársins. reikningur_ar í sýninni telur líka búðarsölu, svo tegundin er lesin af skjalinu.
  function ekkertSkrad(stadir, skjol, uppl, ar, manudur) {
    const uttekt = new Set(), bud = new Set();
    (skjol || []).forEach(d => {
      if (+d.year !== +ar) return;
      const k = String(d.fyrirtaeki_id);
      if (d.doc_type === 'skyrsla' || (d.doc_type === 'reikningur' && d.vidskiptategund === 'uttekt')) uttekt.add(k);
      else if (d.doc_type === 'reikningur') bud.add(k);
    });
    const U = new Map((uppl || []).map(f => [String(f.id), f]));
    let anManadar = 0;
    const radir = [];
    (stadir || []).forEach(s => {
      const k = String(s.fyrirtaeki_id), m = +s.manudur || 0;
      if (+s.skyrsla_ar >= +ar || +s.par_klarad_ar >= +ar || uttekt.has(k)) return;
      if (!m) { anManadar++; return; }
      if (m >= +manudur) return;                          // líðandi mánuður er ekki liðinn
      const f = U.get(k) || {};
      radir.push({ coId: s.fyrirtaeki_id, nafn: s.nafn || '', man: m, taeki: tala(s.taeki_lifandi), skyrslaAr: +s.skyrsla_ar || 0,
        bud: bud.has(k), stadur: f.heimilisfang || '', nota: String(f.plan_note || '').trim() });
    });
    radir.sort((a, b) => (b.taeki - a.taeki) || (a.man - b.man) || a.nafn.localeCompare(b.nafn));
    return { radir, anManadar };
  }
  function manadabil(manudur) {   // manudur = líðandi mánuður 1–12
    const n = +manudur - 1;
    return n < 1 ? 'Enginn mánuður liðinn á árinu' : 'Áttu skoðun ' + (n === 1 ? 'í ' + MAN[0] : MAN[0] + ' til ' + MAN[n - 1]);
  }

  // Hægri hlið línunnar. stada: 'saeki' | 'villa' | 'ok'. Villa er ALDREI tala.
  function talaLinu(stada, stor, litil) {
    if (stada === 'villa') return { stor: 'náðist ekki', litil: 'reyna aftur', villa: true };
    if (stada !== 'ok') return { stor: 'Sæki…', litil: ' ', villa: false };
    return { stor, litil, villa: false };
  }

  const hreint = { erFelag, afhending, yfirEindaga, radaKrofum, greittSidar, ekkertSkrad, manadabil, talaLinu, dagarMilli, fjoldi, klukka, summa };
  if (typeof module !== 'undefined' && module.exports) { module.exports = hreint; if (typeof document === 'undefined') return; }

  // ── Lestur ────────────────────────────────────────────────────────────────
  const sb = () => { const s = window.DB && DB.sb; if (!s) throw new Error('gagnagrunnur ekki tilbúinn'); return s; };
  const allt = q => DB.fetchAll(q);                       // kastar á villu, sækir allar síður
  // Opnist síðan beint á slóðinni er tengingin stundum ekki komin: beðið í mest 15 s áður en sagt er „náðist ekki".
  async function tenging() { for (let i = 0; i < 75 && !(window.DB && DB.sb); i++) await new Promise(r => setTimeout(r, 200)); return sb(); }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kr = n => window.isTala(Math.round(tala(n))) + ' kr';
  const ar = () => window.Ar.nu();
  const manudurNu = () => new Date().getUTCMonth() + 1;
  const hrein = a => Array.from(new Set(a.filter(v => v != null && v !== '')));

  async function saekjaK1() {
    const krofur = await allt((f, t) => sb().from('v_krafa_ogreidd').select('id,num,customer_nafn,customer_base_id,samtals,flokkur').eq('flokkur', 'innheimta').order('id').range(f, t));
    const ids = krofur.map(k => k.id), num = hrein(krofur.map(k => k.num));
    const [solur, spegill, sidast] = await Promise.all([
      ids.length ? allt((f, t) => sb().from('solur').select('id,customer_id,customer_base_id,dk_invoice_id').in('id', ids).order('id').range(f, t)) : [],
      num.length ? allt((f, t) => sb().from('payday_invoices_slokk').select('id,payday_id,reference,final_due_date,created_date').in('reference', num).order('id').range(f, t)) : [],
      sb().from('payday_invoices_slokk').select('updated_at').not('updated_at', 'is', null).order('updated_at', { ascending: false }).limit(1).then(r => { if (r.error) throw r.error; return (r.data && r.data[0] && r.data[0].updated_at) || ''; })
    ]);
    const y = yfirEindaga(krofur, solur, spegill, new Date().toISOString());
    const coId = hrein(y.radir.map(x => x.coId)), baseId = hrein(y.radir.map(x => x.baseId));
    // Póststaðan má bregðast án þess að listinn falli: þá stendur það á hverri línu og í skýringunni.
    let stada = null; const netfong = {};
    if (y.radir.length) {
      try {
        const [svar, fyrirt, base] = await Promise.all([
          Promise.all(bunkar(y.radir.map(x => x.id), 100).map(async b => {
            const r = await fetch('/api/rafraent-stada?ids=' + b.join(','), { credentials: 'same-origin' });
            const j = await r.json();
            if (!r.ok || !j.ok) throw new Error(j.error || 'HTTP ' + r.status);
            return j.stada || {};
          })),
          coId.length ? allt((f, t) => sb().from('fyrirtaeki').select('id,netfang').in('id', coId).order('id').range(f, t)) : [],
          baseId.length ? allt((f, t) => sb().from('customers_base').select('id,netfang').in('id', baseId).order('id').range(f, t)) : []
        ]);
        const F = new Map(fyrirt.map(x => [String(x.id), x.netfang])), B = new Map(base.map(x => [String(x.id), x.netfang]));
        y.radir.forEach(x => { netfong[String(x.id)] = String(F.get(String(x.coId)) || B.get(String(x.baseId)) || '').trim(); });
        stada = Object.assign({}, ...svar);
      } catch (e) { console.warn('[588] póststaða náðist ekki:', e && e.message); }
    }
    return { radir: radaKrofum(y.radir, stada, netfong), anEindaga: y.anEindaga, sidast, posturNadist: !!stada || !y.radir.length };
  }
  function bunkar(a, n) { const ut = []; for (let i = 0; i < a.length; i += n) ut.push(a.slice(i, i + n)); return ut; }

  async function saekjaK4() {
    const nu = new Date(), mork = new Date(nu.getTime() - 7 * DAGUR).toISOString();
    const solur = await allt((f, t) => sb().from('solur')
      .select('id,num,customer_nafn,customer_id,customer_base_id,customer_kt,samtals,greitt_med,status,created_at,paid_at,invoiced_at,krafa_sent_at,dk_invoice_id,is_credit,hidden')
      .eq('greitt_med', 'greitt_sidar').not('hidden', 'is', true)
      .is('paid_at', null).is('krafa_sent_at', null).is('invoiced_at', null).is('dk_invoice_id', null)
      .gt('samtals', 0).lt('created_at', mork).order('id').range(f, t));
    const anKt = solur.filter(s => !String(s.customer_kt || '').trim());
    const coId = hrein(anKt.map(s => s.customer_id)), baseId = hrein(anKt.map(s => s.customer_base_id)), ids = solur.map(s => s.id);
    const [kredit, fyrirt, base] = await Promise.all([
      ids.length ? allt((f, t) => sb().from('solur').select('id,credit_of').in('credit_of', ids).order('id').range(f, t)) : [],
      coId.length ? allt((f, t) => sb().from('fyrirtaeki').select('id,kennitala').in('id', coId).order('id').range(f, t)) : [],
      baseId.length ? allt((f, t) => sb().from('customers_base').select('id,kennitala').in('id', baseId).order('id').range(f, t)) : []
    ]);
    const F = new Map(fyrirt.map(x => [String(x.id), x.kennitala])), B = new Map(base.map(x => [String(x.id), x.kennitala])), kt = {};
    anKt.forEach(s => { kt[String(s.id)] = F.get(String(s.customer_id)) || B.get(String(s.customer_base_id)) || ''; });
    return { radir: greittSidar(solur, kredit.map(k => k.credit_of), kt, nu) };
  }

  async function saekjaK3() {
    const A = ar();
    const stadir = await allt((f, t) => sb().from('v_stadur_osamraemi')
      .select('fyrirtaeki_id,nafn,manudur,skyrsla_ar,par_klarad_ar,taeki_lifandi').eq('flokkur', 'skodun_komin_a_tima').order('fyrirtaeki_id').range(f, t));
    const ids = hrein(stadir.map(s => s.fyrirtaeki_id));
    const [skjol, uppl] = ids.length ? await Promise.all([
      allt((f, t) => sb().from('customer_documents').select('id,fyrirtaeki_id,doc_type,vidskiptategund,year').eq('year', A).in('doc_type', ['skyrsla', 'reikningur']).in('fyrirtaeki_id', ids).order('id').range(f, t)),
      allt((f, t) => sb().from('fyrirtaeki').select('id,heimilisfang,plan_note').in('id', ids).order('id').range(f, t))
    ]) : [[], []];
    return Object.assign(ekkertSkrad(stadir, skjol, uppl, A, manudurNu()), { ar: A });
  }

  // ── Línurnar ──────────────────────────────────────────────────────────────
  const LINUR = {
    k1: { tonn: 'raudur', saekja: saekjaK1, heiti: () => 'Fram yfir eindaga',
      undir: g => g ? (g.sidast ? 'Staða sótt ' + klukka(g.sidast) : 'Óvíst hvenær staðan var sótt') : 'Ógreiddar kröfur í Payday',
      stor: g => kr(summa(g.radir, 'kr')), litil: g => fjoldi(g.radir.length, 'krafa', 'kröfur') },
    k4: { tonn: 'gulur', saekja: saekjaK4, heiti: () => 'Greitt eða á að rukka?',
      undir: () => 'Greitt síðar, eldra en 7 daga',
      stor: g => kr(summa(g.radir, 'kr')), litil: g => fjoldi(g.radir.length, 'sala', 'sölur') },
    k3: { tonn: 'gulur', saekja: saekjaK3, heiti: () => 'Ekkert skráð ' + ar(),
      undir: () => manadabil(manudurNu()),
      stor: g => fjoldi(g.radir.length, 'staður', 'staðir'), litil: g => fjoldi(summa(g.radir, 'taeki'), 'tæki', 'tæki') }
  };
  const S = {};   // lykill → { stada, gogn, opid, ts, sokn }
  Object.keys(LINUR).forEach(k => { S[k] = { stada: 'saeki', gogn: null, opid: false, ts: 0, sokn: null }; });

  const nafnHtml = x => x.coId
    ? '<button type="button" class="efl-nafn" data-efl-co="' + esc(x.coId) + '">' + esc(x.nafn || '(ekkert nafn)') + '</button>'
    : '<span class="efl-nafn efl-anhlekks">' + esc(x.nafn || '(ekkert nafn)') + '</span>';
  const midi = (tonn, texti) => '<span class="efl-midi efl-' + tonn + '">' + esc(texti) + '</span>';
  const radHtml = (x, tala, undir, midar, nota) => '<li class="efl-rad"><div class="efl-efri">' + nafnHtml(x) + '<b>' + esc(tala) + '</b></div>' +
    '<div class="efl-nedri"><span>' + esc(undir) + '</span>' + midar + '</div>' + (nota ? '<p class="efl-nota">' + esc(nota) + '</p>' : '') + '</li>';
  const net = (radir, tomt) => radir.length ? '<ul class="efl-net">' + radir.join('') + '</ul>' : '<p class="efl-skyring">' + esc(tomt) + '</p>';

  const INNI = {
    k1: g => {
      const aldrei = g.radir.filter(x => x.afh.aldrei).length;
      return skyring([
        g.posturNadist ? (aldrei ? fjoldi(aldrei, 'fékk', 'fengu') + ' aldrei reikninginn og ' + (erEintala(aldrei) ? 'stendur' : 'standa') + ' fremst. ' : 'Enginn er skráður án reiknings. ') + 'Síðan er raðað eftir upphæð.'
          : 'Ekki náðist í hvort reikningarnir bárust. Raðað eftir upphæð.',
        g.anEindaga.length ? fjoldi(g.anEindaga.length, 'krafa er', 'kröfur eru') + ' án eindaga í Payday og ' + (erEintala(g.anEindaga.length) ? 'er' : 'eru') + ' ekki með: ' + g.anEindaga.map(x => x.num).join(', ') + '.' : '',
        (g.sidast ? 'Greiðslustaðan var síðast sótt úr Payday ' + klukka(g.sidast) + '. ' : '') + 'Sæktu hana aftur áður en haft er samband við nokkurn.'
      ]) + net(g.radir.map(x => radHtml(x, kr(x.kr), x.num + ' · ' + fjoldi(x.dagar, 'dagur', 'dagar') + ' yfir, eindagi ' + stuttDags(x.eindagi), midi(x.afh.tonn, x.afh.texti))), 'Engin krafa er komin fram yfir eindaga.');
    },
    k4: g => skyring(['Sölur til félaga sem voru skráðar „greitt síðar“ og koma því ekki í listann hér fyrir neðan, aðeins í flipann Sést hvergi. Þar eru þær merktar greiddar eða settar í kröfu.']) +
      net(g.radir.map(x => radHtml(x, kr(x.kr), x.num + ' · ' + heilDags(x.dags) + ' · ' + fjoldi(x.dagar, 'dagur', 'dagar'), '')), 'Engin sala bíður svars.'),
    k3: g => skyring([
      'Hvorki skýrsla né úttektarreikningur ' + g.ar + ' er skráð á þessa staði. Það segir til um skráninguna, ekki hvort farið var á staðinn.',
      'Hér er talið eftir skjölum. Flipinn „Á eftir áætlun“ telur eftir merkingu á borðinu, svo tölurnar eru ekki þær sömu.',
      g.anManadar ? fjoldi(g.anManadar, 'staður er', 'staðir eru') + ' án skoðunarmánaðar og ekki með.' : ''
    ]) + net(g.radir.map(x => radHtml(x, fjoldi(x.taeki, 'tæki', 'tæki'),
      MAN[x.man - 1] + (x.stadur ? ' · ' + x.stadur : ''),
      midi('grar', x.skyrslaAr ? 'Síðasta skýrsla ' + x.skyrslaAr : 'Engin skýrsla skráð') + (x.bud ? midi('grar', 'Aðeins búðarsala ' + g.ar) : '') + (iVinnslu(x.coId) ? midi('gulur', 'Í vinnslu') : ''),
      x.nota)), 'Ekkert vantar í skráninguna á liðna mánuði.')
  };
  function iVinnslu(id) { try { return !!(window.IVinnslu && IVinnslu.er && IVinnslu.er(id)); } catch (_) { return false; } }
  const skyring = a => '<p class="efl-skyring">' + a.filter(Boolean).map(esc).join(' ') + '</p>';

  const OR = '<svg class="efl-or" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const linaHtml = k => '<button type="button" class="efl-lina efl-t-' + LINUR[k].tonn + '" data-efl="' + k + '" aria-expanded="false" aria-controls="efl-inni-' + k + '">' +
    '<span class="efl-v"><span class="efl-heiti">' + esc(LINUR[k].heiti()) + '</span><span class="efl-undir"></span></span>' +
    '<span class="efl-h"><span class="efl-stor"></span><span class="efl-litil"></span></span>' + OR + '</button>' +
    '<div class="efl-inni" id="efl-inni-' + k + '" role="region" aria-label="' + esc(LINUR[k].heiti()) + '" hidden></div>';

  // Aðeins það sem breyttist er skrifað; takkinn sjálfur er aldrei byggður upp á nýtt.
  function setja(el, t) { if (el && el.textContent !== t) el.textContent = t; }
  function teikna(k) {
    const b = document.querySelector('.efl-lina[data-efl="' + k + '"]'); if (!b) return;
    const s = S[k], L = LINUR[k], g = s.gogn;
    const h = talaLinu(s.stada, s.stada === 'ok' ? L.stor(g) : '', s.stada === 'ok' ? L.litil(g) : '');
    setja(b.querySelector('.efl-undir'), L.undir(s.stada === 'ok' ? g : null));
    setja(b.querySelector('.efl-stor'), h.stor); setja(b.querySelector('.efl-litil'), h.litil);
    b.classList.toggle('efl-villa', h.villa);
    b.setAttribute('aria-expanded', String(s.opid));
    const inni = document.getElementById('efl-inni-' + k);
    inni.hidden = !s.opid;
    if (!s.opid) return;
    const html = s.stada === 'ok' ? INNI[k](g) + '<button type="button" class="efl-loka" data-efl-loka="' + k + '">Loka listanum</button>'
      : '<p class="efl-skyring">' + (s.stada === 'villa' ? 'Listinn náðist ekki. Það segir ekkert um hvort eitthvað sé á honum.' : 'Sæki…') + '</p>' +
        (s.stada === 'villa' ? '<button type="button" class="efl-loka" data-efl-aftur="' + k + '">Reyna aftur</button>' : '');
    if (inni._efl === html) return;
    const aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(inni) : null;
    inni.innerHTML = html; inni._efl = html;
    if (aftur) aftur();
  }
  function saekja(k, naudsyn) {
    const s = S[k];
    if (s.sokn) return s.sokn;                             // ein sókn í einu, allir kallarar deila henni
    if (!naudsyn && s.stada === 'ok' && Date.now() - s.ts < 5 * 60000) return Promise.resolve();
    if (s.stada === 'villa') { s.stada = 'saeki'; teikna(k); }
    s.sokn = tenging().then(LINUR[k].saekja).then(g => { s.gogn = g; s.stada = 'ok'; s.ts = Date.now(); }, e => {
      s.gogn = null; s.stada = 'villa';
      console.warn('[588] ' + k + ' náðist ekki:', e && e.message);
    }).then(() => { s.sokn = null; teikna(k); });
    return s.sokn;
  }

  // ── Hýslar ────────────────────────────────────────────────────────────────
  const SIDUR = [{ view: 'view-krofu-yfirlit', main: 'ky-main', id: 'efl-krofur', linur: ['k1', 'k4'] }, { view: 'view-arsskodun', main: 'ars-main', id: 'efl-ars', linur: ['k3'] }];
  const sest = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) SIDUR.find(x => x.id === e.target.id).linur.forEach(k => saekja(k));
  })) : null;
  function festa() {
    SIDUR.forEach(x => {
      if (document.getElementById(x.id)) return;
      const v = document.getElementById(x.view), m = document.getElementById(x.main);
      if (!v || !m || m.parentElement !== v) return;
      const h = document.createElement('div');
      h.id = x.id; h.className = 'efl efl-' + x.linur.length; h.innerHTML = '<div class="efl-grind">' + x.linur.map(linaHtml).join('') + '</div>';
      v.insertBefore(h, m);
      x.linur.forEach(teikna);
      if (sest) sest.observe(h); else x.linur.forEach(k => saekja(k));
    });
  }

  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('.efl [data-efl],.efl [data-efl-co],.efl [data-efl-loka],.efl [data-efl-aftur]');
    if (!t) return;
    const d = t.dataset;
    if (d.eflCo) { if (window._openCompanySafe) window._openCompanySafe(d.eflCo); return; }
    if (d.eflAftur) { saekja(d.eflAftur, true); return; }
    const k = d.efl || d.eflLoka;
    S[k].opid = d.eflLoka ? false : !S[k].opid;
    if (S[k].stada === 'villa' && S[k].opid) saekja(k, true);
    teikna(k);
    if (d.eflLoka) { const b = document.querySelector('.efl-lina[data-efl="' + k + '"]'); if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); } }
  });
  // Payday-spegillinn var að uppfærast (372): eindagalistinn sóttur aftur sé síðan opin.
  window.addEventListener('payday-spegill', () => { const h = document.getElementById('efl-krofur'); if (h && h.getClientRects().length) saekja('k1', true); });

  // ── Útlit: málmhaus, stálplata, silfurtakki (Brunastál C) ─────────────────
  const F = ':not(#_p588a):not(#_p588b):not(#_p588c)';     // sterkara en almennu takkareglurnar (230, 313)
  const B = 'html body .efl ';
  const LETUR = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  const css = [
    '.efl{box-sizing:border-box;width:100%;padding:12px 14px 0;container:efl/inline-size}',
    '#efl-ars{max-width:1720px;margin:0 auto;padding:12px 18px 0}',
    // Sé síðan smækkuð í símanum (333, t.d. 0,65) halda línurnar fullri stærð: 44 px snertifletir og læsilegt letur. Stækkun fær að gilda.
    'html.app-page-zoomed body.appmode .view.active>.efl,html.app-page-zoomed[data-viewmode="mobile"] .view.active>.efl{zoom:max(1,calc(1 / var(--app-page-zoom,1)))}',
    B + '*{box-sizing:border-box}',
    B + '.efl-grind{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}',
    B + '.efl-lina' + F + '{display:flex!important;align-items:center;gap:12px;width:100%!important;min-height:60px!important;height:auto!important;margin:0!important;padding:8px 14px!important;cursor:pointer;text-align:left;' +
      'border:1px solid #000!important;border-left:4px solid #e0a93e!important;border-radius:3px!important;background:linear-gradient(180deg,#1b202c 0%,#0f131b 58%,#0a0d13 100%)!important;' +
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 6px 16px -10px rgba(0,0,0,.6)!important;color:#fff!important;-webkit-text-fill-color:#fff!important;font:600 15px/1.25 ' + LETUR + '!important;text-transform:none!important;letter-spacing:0!important}',
    B + '.efl-lina.efl-t-raudur' + F + '{border-left-color:#f0584c!important}',
    B + '.efl-lina' + F + ':focus-visible,' + B + '.efl-nafn' + F + ':focus-visible,' + B + '.efl-loka' + F + ':focus-visible{outline:2px solid #f0584c!important;outline-offset:2px}',
    B + '.efl-v{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}',
    B + '.efl-heiti{font-weight:700;font-size:15px;line-height:1.25;color:#fff}',
    B + '.efl-undir{font-weight:500;font-size:12.5px;line-height:1.3;color:#dfe4ec;min-height:1.3em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    B + '.efl-h{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:2px;white-space:nowrap}',
    B + '.efl-stor{font-family:"Playfair Display",Georgia,serif;font-weight:800;font-size:20px;line-height:1.15;color:#fff}',
    B + '.efl-litil{font-weight:600;font-size:12.5px;line-height:1.3;color:#ffd98a;min-height:1.3em}',
    B + '.efl-villa .efl-stor{font-family:' + LETUR + ';font-size:15px;font-weight:700;color:#ffb4ac}',
    B + '.efl-or{flex:none;color:#fff;transition:transform .15s}',
    B + '.efl-lina[aria-expanded="true"] .efl-or{transform:rotate(180deg)}',
    B + '.efl-inni{min-width:0;padding:12px;border:1px solid rgba(20,24,34,.35);border-radius:3px;background:linear-gradient(180deg,#eef1f5 0%,#d9dee7 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.8);color:#11141c}',
    B + '.efl-inni[hidden]{display:none!important}',
    B + '.efl-skyring{margin:0 0 10px;max-width:110ch;font:500 13px/1.45 ' + LETUR + ';color:#2b3240}',
    B + '.efl-net{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:minmax(0,1fr);gap:8px}',
    B + '.efl-rad{min-width:0;margin:0;padding:4px 12px 10px;background:#fff;border:1px solid rgba(20,24,34,.16);border-radius:3px;font-family:' + LETUR + '}',
    B + '.efl-efri{display:flex;align-items:center;justify-content:space-between;gap:10px}',
    B + '.efl-efri b{flex:none;font-weight:700;font-size:14.5px;white-space:nowrap;color:#11141c;font-variant-numeric:tabular-nums}',
    B + '.efl-nafn' + F + '{flex:1 1 auto;min-width:0;min-height:44px!important;height:auto!important;margin:0!important;padding:4px 0!important;display:flex!important;align-items:center;justify-content:flex-start;text-align:left;white-space:normal!important;overflow-wrap:break-word;' +
      'background:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;color:#11141c!important;-webkit-text-fill-color:#11141c!important;font:700 14px/1.25 ' + LETUR + '!important;text-transform:none!important;letter-spacing:0!important}',
    B + 'button.efl-nafn' + F + '{cursor:pointer;text-decoration:underline dotted #5b6472 1px!important;text-underline-offset:3px}',
    B + 'button.efl-nafn' + F + ':hover{text-decoration:underline solid #b42318 1px!important}',
    B + '.efl-nedri{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;font-size:12.5px;line-height:1.35;color:#3a4250}',
    B + '.efl-midi{display:inline-block;padding:2px 7px;border-radius:2px;font-weight:600;font-size:12px;line-height:1.35;background:#e6e9ef;color:#2b3240}',
    B + '.efl-midi.efl-raudur{background:#fbe3e0;color:#8f1a10}',
    B + '.efl-midi.efl-gulur{background:#fdf0d2;color:#6b4300}',
    B + '.efl-midi.efl-graenn{background:#e3f4ea;color:#0b5a30}',
    B + '.efl-nota{margin:6px 0 0;padding:6px 8px;border-left:3px solid #8f98a8;background:#f3f5f8;font-size:12.5px;line-height:1.4;color:#2b3240;overflow-wrap:break-word;white-space:pre-line}',
    B + '.efl-loka' + F + '{display:block!important;margin:10px 0 0!important;min-height:44px!important;height:44px!important;padding:0 18px!important;cursor:pointer;border:1px solid rgba(20,24,34,.28)!important;border-radius:3px!important;' +
      'background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14)!important;color:#1f2530!important;-webkit-text-fill-color:#1f2530!important;font:700 14px/1.2 ' + LETUR + '!important}',
    '@container efl (max-width:429px){' + B + '.efl-lina' + F + '{min-height:52px!important;padding:5px 12px!important;gap:10px}}',
    '@container efl (min-width:430px){' + B + '.efl-net{grid-template-columns:repeat(2,minmax(0,1fr))}}',
    '@container efl (min-width:760px){' + B + '.efl-net{grid-template-columns:repeat(3,minmax(0,1fr))}' +
      'html body .efl-2 .efl-grind{grid-template-columns:repeat(2,minmax(0,1fr))}html body .efl-2 .efl-lina{grid-row:1}html body .efl-2 .efl-inni{grid-column:1/-1}}'
  ].join('\n');
  const st = document.createElement('style'); st.id = '_p588-stil'; st.textContent = css; document.head.appendChild(st);

  festa();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', festa);
  document.addEventListener('view-shown', festa);
  window.addEventListener('load', festa);
  window.Eftirlitslinur = { hreint, saekja, stada: k => S[k] && S[k].stada };
})();
