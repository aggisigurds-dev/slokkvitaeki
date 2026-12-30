/* === 580 BREYTA REIKNINGI — ein röð: klára nýjan · afturkalla gamla í Payday · kreditfæra · skýrsla · lesið til baka ==========
 *
 * Agnar 17.12.2026: „í kröfuyfirlit, að geta ýtt á breyta, að maður geti breytt úttekt, bætt við, afslætti, breytt magn, texta og
 * hvað sem er, t.d. rauður border í breytingamode, að þegar staðfest, að þá komi ný skýrsla, reikningur sem yfirskrifar hið fyrra,
 * breytir eða bakfærir, afturkallar úr payday ef þarf, og sé bara tilbúið í kröfuyfirliti strax … Og ef í payday að geta farið í
 * sama mode."
 *
 * Áður (16.12.2026): „✏️ Leiðrétta" bjó til drög, Agnar kláraði þau, kreditfærði gamla í sér glugga (með Payday-afturköllun í
 * hnakkanum), og sendi svo þann nýja — hvert skref sér smellur og ekkert sem hélt röðinni eða las til baka. Hér er sama leið í
 * EINNI staðfestingu. Sala-ritillinn (142) klárar nýju söluna; síðan keyrir `keyra()` hér það sem eftir er, og nýi reikningurinn
 * bíður ÓSENDUR í Kröfuyfirliti. Hann er ALDREI sendur héðan: lokasending er Agnars (payday-push stöðvar hann líka, 409
 * `leidretting_kredit`, þar til sá gamli er að fullu kreditfærður og krafan hans fallin).
 *
 * RÖÐIN (og af hverju):
 *   1. KLÁRA NÝJA (142, á undan `keyra`) — skaðlaust: ósend sala sem payday-push neitar að senda. Enginn situr uppi án gildandi
 *      reiknings þótt eitthvað bili á eftir.
 *   2. AFTURKALLA í Payday — á UNDAN kreditfærslunni (sama regla og 369: „FYRST afturkalla, SÍÐAN bakfæra"). Bili þetta stendur
 *      ekkert annað breytt, og krafa sem er enn lifandi er aldrei kreditfærð í bókunum.
 *   3. KREDITFÆRA gamla að fullu (26 `kreditFullt`, sama createCreditNote og kreditglugginn).
 *   4. SKÝRSLA (516): stemmir hún ekki við nýju söluna fæst ný (sú gamla „leyst af hólmi", engu eytt).
 *   5. LESIÐ TIL BAKA: ný sala final og ósend, gamla fullkreditfærð og merkjalaus. „Vistað" í viðmóti er ekki sönnun.
 *
 * FAIL-CLOSED: Payday-staðan er lesin úr speglinum (payday_invoices_slokk). Aðeins SENT er afturkallað. DRAFT (afturköllun gæti SENT
 * reikninginn — óprófað gegn Payday, 369:177), GREITT (endurgreiðsla er ákvörðun Agnars), óþekkt (spegillinn uppfærist kl. 10 og 15)
 * → stöðvast með skýringu og ekkert er snert. Hlutakredit sem fyrir er → stöðvast (fullt kredit ofan á það tvítæki).
 * Hvert skref er endurtakanlegt: sama staða lesin úr gögnunum aftur, svo „Staðfesta" eftir bilun heldur áfram þar sem frá var horfið.
 *
 * Prófað: test/breyta-reikningi.test.cjs (hrein áætlun + röðin með hermdum grunni og Payday).
 * ============================================================================================================================== */
(() => {
  if (window.BreytaReikningi) return;

  const LEIDR = /Leiðrétting á ([A-Z]{1,2}-?\d{3,})/;
  const sb = () => (window.DB && DB.sb) || null;
  const heil = (n) => Math.round(+n || 0);
  const kr = (n) => heil(n).toLocaleString('is-IS').replace(/,/g, '.') + ' kr';
  const stor = (s) => String(s || '').trim().toUpperCase();
  const MATI = { kort: 'kort', reidufe: 'reiðufé', reikningur: 'á reikning' };
  const lysir = (n) => Math.abs(+n || 0);

  /* ── HREIN ÁÆTLUN ───────────────────────────────────────────────────────────────────────────
   * ny: röð nýju sölunnar · gamall: röð gamla reikningsins · kreditar: kreditraðir hans (ekki void)
   * spegill: röð úr payday_invoices_slokk fyrir dk_invoice_id gamla (eða null)
   * Skilar { blockers[], skref[{id,heiti,gert,sleppa,ath}], nyNum, gamliNum, kreditFullt } — ekkert lesið, ekkert skrifað. */
  function kreditFull(gamall, kreditar) {
    const heild = lysir(gamall && gamall.samtals);
    const summa = (kreditar || []).filter((k) => k && k.status !== 'void').reduce((a, k) => a + lysir(k.samtals), 0);
    return { summa, fullt: heild > 0 && summa >= heild - 2, hluta: summa > 0 && summa < heild - 2 };
  }

  // 30.12.2026 (Agnar: „að geta breytt reikningnum og síðan þá bakfæra gamla og gera nýja innan sama gluggans"): STAÐGREIDD sala (kort eða
  // reiðufé) sem fór aldrei í Payday. Engin krafa er til að afturkalla og greiðslan fór um posann eða kassann, svo bakfærslan í bókunum er
  // óhætt skref; mismuninn gerir starfsmaður upp sjálfur og staðfestingin segir hann. Greiddur REIKNINGUR (krafa) stöðvar áfram.
  const STADGREITT = ['kort', 'reidufe'];
  function stadgreidd(s) {
    return !!s && !!s.paid_at && !s.is_credit && STADGREITT.indexOf(String(s.greitt_med || '')) >= 0 && !s.dk_invoice_id && !s.invoiced_at && !s.krafa_sent_at;
  }

  function aaetlun({ ny, gamall, kreditar, spegill, adrar }) {
    const blockers = [];
    const skref = [];
    const nyNum = (ny && ny.num) || '';
    const m = ny ? LEIDR.exec(String(ny.krafa_note || '')) : null;
    const gamliNum = (gamall && gamall.num) || (m && m[1]) || '';
    if (!ny) blockers.push('Nýja salan fannst ekki.');
    else {
      if (!m) blockers.push(nyNum + ' er ekki leiðrétting á öðrum reikningi (athugasemdin „Leiðrétting á R-…" vantar).');
      if (ny.is_credit) blockers.push(nyNum + ' er kreditfærsla.');
      if (ny.status === 'void') blockers.push(nyNum + ' er ógild.');
      if (ny.paid_at && !(stadgreidd(ny) && stadgreidd(gamall))) blockers.push(nyNum + ' er merkt greidd.');
      if (ny.invoiced_at || ny.krafa_sent_at || ny.dk_invoice_id) blockers.push(nyNum + ' hefur þegar verið send — breytingin er farin út.');
    }
    if (ny && m && !gamall) blockers.push('Gamli reikningurinn ' + gamliNum + ' fannst ekki.');
    // Tvær vélar með sama reikning opinn: önnur KLÁRUÐ leiðrétting á honum → ein bakfærsla á móti tveimur nýjum sölum. Stöðvast.
    const onnur = (adrar || []).find((x) => x && x.id !== (ny && ny.id));
    if (onnur) blockers.push(gamliNum + ' á ÞEGAR kláraða leiðréttingu: ' + (onnur.num || '') + '. Tvær mega ekki standa' + (ny && ny.id ? '; kreditfærðu aðra hvora (' + nyNum + ' eða ' + (onnur.num || '') + ')' : '') + '.');
    const kf = kreditFull(gamall, kreditar);
    let afturkalla = { id: 'afturkalla', heiti: 'Afturkalla kröfu ' + gamliNum + ' í Payday', gert: false, sleppa: false };
    if (gamall) {
      if (gamall.is_credit) blockers.push(gamliNum + ' er kreditfærsla.');
      if (gamall.status === 'void') blockers.push(gamliNum + ' er ógild sala — hún er ekki leiðrétt.');
      if (kf.hluta) blockers.push(gamliNum + ' er þegar hlutakreditfærður (' + kr(kf.summa) + ' af ' + kr(lysir(gamall.samtals)) + ') — fullt kredit ofan á það tvítæki. Kreditfærðu afganginn handvirkt.');
      if (gamall.paid_at && !kf.fullt && !stadgreidd(gamall)) blockers.push(gamliNum + ' er GREIDDUR — endurgreiðsla er ákvörðun Agnars, ekki afturköllun.');
      const opin = !!(gamall.dk_invoice_id && !gamall.paid_at);
      if (!gamall.dk_invoice_id) { afturkalla.sleppa = true; afturkalla.ath = (gamall.invoiced_at || gamall.krafa_sent_at) ? gamliNum + ' er merktur sendur en á ekkert Payday-númer — ekkert til að afturkalla, aðeins kreditfært' : 'engin Payday-krafa á ' + gamliNum; }
      else if (gamall.paid_at) { afturkalla.sleppa = true; afturkalla.ath = 'greiddur — ekkert til að afturkalla'; }
      else if (opin) {
        const st = stor(spegill && spegill.status);
        if (st === 'SENT') { /* afturkalla */ }
        else if (st === 'CANCELLED' || st === 'CREDIT') { afturkalla.gert = true; afturkalla.ath = 'Payday segir þegar ' + st; }
        else if (st === 'DRAFT') blockers.push(gamliNum + ' er aðeins DRÖG í Payday. Kerfið afturkallar ekki drög (það gæti SENT þau): eyddu drögunum í Payday og ýttu aftur á Staðfesta.');
        else if (st === 'PAID') blockers.push('Payday segir ' + gamliNum + ' GREIDDAN (spegillinn). Endurgreiðsla er ákvörðun Agnars, ekki afturköllun.');
        else blockers.push('Payday-staða ' + gamliNum + ' er óþekkt — spegillinn hefur ekki sótt hana (hann uppfærist kl. 10 og 15). Kerfið afturkallar ekki blint.');
      }
    }
    const nyStadgr = !!ny && STADGREITT.indexOf(String(ny.greitt_med || '')) >= 0;
    skref.push({ id: 'klara', heiti: 'Klára ' + nyNum + (nyStadgr ? ' (skráð greitt, ' + MATI[ny.greitt_med] + ')' : ' (ósendur)'), gert: !!(ny && ny.status === 'final'), sleppa: false });
    skref.push(afturkalla);
    skref.push({ id: 'kredit', heiti: 'Kreditfæra ' + gamliNum + ' að fullu', gert: !!kf.fullt, sleppa: false });
    skref.push({ id: 'skyrsla', heiti: 'Skýrsla — ný ef hún stemmir ekki', gert: false, sleppa: false });
    skref.push({ id: 'lesa', heiti: 'Lesa til baka: ' + nyNum + (nyStadgr ? ' greiddur, ' + gamliNum + ' bakfærður' : ' ósendur í Kröfuyfirliti'), gert: false, sleppa: false });
    return { blockers, skref, nyNum, gamliNum, kreditFullt: !!kf.fullt };
  }

  // Textinn sem Agnar staðfestir — nákvæmlega þau skref sem verða keyrð, í réttri röð.
  function lysing(p, ny, gamall) {
    const l = [];
    let n = 0;
    p.skref.forEach((s) => {
      if (s.sleppa) return;
      n += 1;
      l.push(n + '. ' + s.heiti + (s.gert ? ' — þegar gert' : '') + (s.ath && !s.gert ? ' (' + s.ath + ')' : ''));
    });
    return 'Staðfesta breytingu á ' + p.gamliNum + '?\n\nÞetta gerist, í þessari röð:\n' + l.join('\n') +
      '\n\n' + p.gamliNum + ': ' + kr(gamall && gamall.samtals) + '  →  ' + p.nyNum + ': ' + kr(ny && ny.samtals) +
      uppgjor(ny, gamall);
  }
  // Hvað starfsmaðurinn þarf að gera sjálfur eftir á. Kerfið hreyfir enga peninga.
  function uppgjor(ny, gamall) {
    const osendur = '\n\nNýi reikningurinn bíður ÓSENDUR í Kröfuyfirliti — þú sendir hann sjálfur. Ekkert er sent úr þessari röð.';
    if (!stadgreidd(gamall)) return osendur;
    const greitt = heil(gamall.samtals), nyja = heil(ny && ny.samtals), m = nyja - greitt, hvar = gamall.greitt_med === 'kort' ? 'í posanum' : 'úr kassanum';
    if (!ny || STADGREITT.indexOf(String(ny.greitt_med || '')) < 0)
      return '\n\n⚠ ' + kr(greitt) + ' voru skráðar greiddar (' + MATI[gamall.greitt_med] + '). Fór greiðslan í gegn þarf að endurgreiða hana ' + hvar + ', því nýi reikningurinn er ógreiddur.' + osendur;
    let t = '\n\nNýi reikningurinn er skráður greiddur (' + MATI[ny.greitt_med] + ').';
    if (ny.greitt_med !== gamall.greitt_med) t += '\n⚠ Greiðslumátinn breytist úr ' + MATI[gamall.greitt_med] + ' í ' + MATI[ny.greitt_med] + '.';
    if (m > 0) t += '\n⚠ Viðskiptavinurinn á eftir að greiða ' + kr(m) + '. Kerfið rukkar það ekki.';
    else if (m < 0) t += '\n⚠ Viðskiptavinurinn á inni ' + kr(-m) + '. Endurgreiddu það ' + hvar + '; kerfið gerir það ekki.';
    else t += ' Upphæðin er óbreytt, ekkert að gera upp.';
    return t;
  }

  /* ── LESTUR (ferskur, aldrei úr minni) ─────────────────────────────────────────────────────── */
  async function lesaStodu(SB, nyId) {
    const n = await SB.from('solur').select('*').eq('id', nyId).maybeSingle();
    if (n.error) throw new Error('Gat ekki lesið nýju söluna: ' + n.error.message);
    const ny = n.data || null;
    const m = ny ? LEIDR.exec(String(ny.krafa_note || '')) : null;
    return Object.assign({ ny }, m ? await lesaGamla(SB, m[1]) : { gamall: null, kreditar: [], spegill: null });
  }
  async function lesaGamla(SB, num) {
    let gamall = null, kreditar = [], spegill = null;
    const g = await SB.from('solur').select('*').eq('num', num).maybeSingle();
    if (g.error) throw new Error('Gat ekki lesið ' + num + ': ' + g.error.message);
    gamall = g.data || null;
    if (gamall) {
      const a = await SB.from('solur').select('id,num,samtals,status,is_credit').eq('credit_of', gamall.id);
      if (a.error) throw new Error('Gat ekki lesið kreditfærslur ' + gamall.num + ': ' + a.error.message);
      const b = await SB.from('solur').select('id,num,samtals,status,is_credit').eq('kredit_a', gamall.num);
      // 24.12.2026: brostinn lestur er ekki „engin kreditfærsla" — annars yrði önnur kreditnóta til ofan á þá sem er til.
      if (b.error) throw new Error('Gat ekki lesið kreditfærslur ' + gamall.num + ': ' + b.error.message);
      const seen = new Set();
      kreditar = [].concat(a.data || [], b.data || []).filter((k) => k && k.is_credit !== false && !seen.has(k.id) && seen.add(k.id));
      if (gamall.dk_invoice_id) {
        const s = await SB.from('payday_invoices_slokk').select('payday_id,status').eq('payday_id', String(gamall.dk_invoice_id)).maybeSingle();
        if (s.error) throw new Error('Gat ekki lesið Payday-spegilinn: ' + s.error.message);
        spegill = s.data || null;
      }
    }
    // Kláraðar leiðréttingar á þessum reikningi (ekki ógildar): fleiri en ein er tvítekning.
    const l = await SB.from('solur').select('id,num,samtals,status,is_credit,krafa_note').like('krafa_note', 'Leiðrétting á ' + num + '%');
    if (l.error) throw new Error('Gat ekki athugað aðrar leiðréttingar á ' + num + ': ' + l.error.message);
    let adrar = (l.data || []).filter((x) => x && !x.is_credit && x.status === 'final' && (LEIDR.exec(String(x.krafa_note || '')) || [])[1] === num);
    // Sjálf bakfærð leiðrétting telst ekki. Aðeins lesið þegar fleiri en ein er til (sjaldgæft).
    if (adrar.length > 1) {
      const lif = [];
      for (const x of adrar) {
        const k = await SB.from('solur').select('id,num,samtals,status,is_credit').eq('credit_of', x.id);
        if (k.error) throw new Error('Gat ekki lesið kreditfærslur ' + x.num + ': ' + k.error.message);
        if (!kreditFull(x, k.data || []).fullt) lif.push(x);
      }
      adrar = lif;
    }
    return { gamall, kreditar, spegill, adrar };
  }

  // Forskoðun ÁÐUR en nýja salan er til (142: breytt beint í glugga lokaða reikningsins). nyRod = drögin eins og þau yrðu. Ekkert skrifað.
  async function forskodaNyjan(nyRod, gamliNum, deps) {
    const SB = (deps && deps.SB) || sb();
    if (!SB) return { blockers: ['Engin gagnabankatenging'], texti: '', gamall: null };
    const st = await lesaGamla(SB, gamliNum);
    const p = aaetlun(Object.assign({ ny: Object.assign({ num: 'nýr reikningur' }, nyRod) }, st));
    const bl = p.blockers.slice();
    // Skrefin eins og þau eru lesin upp: nýi reikningurinn á ekkert númer enn, og búðarsala fylgir engri skýrslu.
    const medSkyrslu = !(stadgreidd(st.gamall) && !/uttekt|vinnublad/.test(String(st.gamall.source || '')));
    const skrefTexti = p.skref.filter((s) => s.id !== 'lesa' && (s.id !== 'skyrsla' || medSkyrslu))
      .map((s) => (s.id === 'klara' ? Object.assign({}, s, { heiti: s.heiti.replace('Klára nýr reikningur', 'Gera nýjan reikning') }) : s));
    // Er gamli sjálfur leiðrétting sem var aldrei kláruð (bakfærslan brást)? Þá stendur móðirin enn og yrði aldrei bakfærð.
    const mm = st.gamall && LEIDR.exec(String(st.gamall.krafa_note || ''));
    if (mm) {
      const mo = await lesaGamla(SB, mm[1]);
      if (mo.gamall && heil(mo.gamall.samtals) > 0 && !kreditFull(mo.gamall, mo.kreditar).fullt) bl.push(mm[1] + ' er enn óbakfærður. Kláraðu bakfærslu hans fyrst (takkinn er á ' + gamliNum + ').');
    }
    if (st.gamall && p.kreditFullt) bl.push(gamliNum + ' er þegar bakfærður.');
    return Object.assign({}, p, { blockers: bl, gamall: st.gamall, texti: bl.length ? '' : lysing(Object.assign({}, p, { skref: skrefTexti }), nyRod, st.gamall) });
  }

  // Forskoðun fyrir 142: ekkert skrifað.
  async function forskoda(nyId, deps) {
    const SB = (deps && deps.SB) || sb();
    if (!SB) return { blockers: ['Engin gagnabankatenging'], texti: '', skref: [] };
    const st = await lesaStodu(SB, nyId);
    const p = aaetlun(st);
    // Samtalan sem Agnar sér er sú sem er í ritlinum NÚNA (óvistuð drög bera enn gömlu töluna í grunninum).
    const nyRod = (deps && deps.nySamtals != null && st.ny) ? Object.assign({}, st.ny, { samtals: deps.nySamtals }) : st.ny;
    return Object.assign({}, p, { texti: p.blockers.length ? '' : lysing(p, nyRod, st.gamall) });
  }

  /* ── RÖÐIN ───────────────────────────────────────────────────────────────────────────────────
   * Keyrir skref 2–5 (nýja salan er þegar kláruð af 142). deps (öll valfrjáls, prófin setja sín):
   *   SB · fetchFn · kreditFullt(rod, astaeda) · skyrsla(nyId) → texti · framvinda(id, stada, texti) · hlé(ms) */
  async function keyra(nyId, deps) {
    const D = deps || {};
    const SB = D.SB || sb();
    const fetchFn = D.fetchFn || ((u, o) => fetch(u, o));
    const fram = D.framvinda || (() => {});
    const logg = [];
    const stoppa = (id, astaeda, stada) => {
      fram(id, 'villa', astaeda);
      // Aðeins R-númer og skref í skránni — aldrei kennitölur eða nöfn (repóið og villuskráin eru ekki einkamál kúnna).
      try { if (window.logProblem) window.logProblem('breyta_reikningi_stoppad', 'sala ' + nyId + ' · skref ' + id + ': ' + String(astaeda).replace(/\d{6}-?\d{4}/g, '…').slice(0, 160)); } catch (_) {}
      return { ok: false, stoppad: { skref: id, astaeda }, logg, stada };
    };
    if (!SB) return stoppa('klara', 'Engin gagnabankatenging');

    let st = await lesaStodu(SB, nyId);
    let p = aaetlun(st);
    if (p.blockers.length) return stoppa('klara', p.blockers.join(' · '), st);
    if (st.ny.status !== 'final') return stoppa('klara', st.ny.num + ' er ekki kláruð (staðan „' + (st.ny.status || 'drög') + '") — kláraðu hana fyrst.', st);
    const skrefAf = (id) => p.skref.find((s) => s.id === id);
    const stadgr = stadgreidd(st.ny);
    fram('klara', 'ok', p.nyNum + (stadgr ? ' kláruð — skráð greidd' : ' kláruð — ósend'));

    // 2. AFTURKALLA í Payday (á undan kreditfærslu)
    const a = skrefAf('afturkalla');
    if (a.sleppa || a.gert) fram('afturkalla', 'sleppt', a.ath || 'ekki þörf');
    else {
      fram('afturkalla', 'vinn', 'Afturkalla ' + p.gamliNum + ' í Payday…');
      let svar;
      try {
        const r = await fetchFn('/api/payday-push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'cancel', sale_id: st.gamall.id }) });
        const j = await r.json().catch(() => ({}));
        svar = { ok: r.ok && j && j.ok, villa: (j && j.error) || ('HTTP ' + r.status) };
      } catch (e) { svar = { ok: false, villa: String((e && e.message) || e) }; }
      if (!svar.ok) return stoppa('afturkalla', 'Afturköllun í Payday mistókst: ' + svar.villa + '. Kreditfærslan var EKKI gerð — ' + p.nyNum + ' er kláraður og ósendur, ' + p.gamliNum + ' er óbreyttur hjá okkur. Athugaðu stöðuna í Payday (afturköllun er tvö skref og gæti verið hálfnuð), svo má ýta aftur á Staðfesta.', st);
      st = await lesaStodu(SB, nyId);       // payday-push gleypir villu í clearSaleInvoiced — merkin lesin til baka
      const g = st.gamall || {};
      if (g.dk_invoice_id || g.invoiced_at || g.krafa_sent_at) return stoppa('afturkalla', 'Payday svaraði OK en sendimerkin á ' + p.gamliNum + ' standa enn (dk_invoice_id/invoiced_at/krafa_sent_at). Kreditfærslan var EKKI gerð. Athugaðu stöðuna í Payday og ýttu aftur á Staðfesta.', st);
      fram('afturkalla', 'ok', 'Krafa ' + p.gamliNum + ' afturkölluð í Payday');
    }

    // 3. KREDITFÆRA gamla að fullu — staðan lesin FERSK rétt áður (önnur vél gæti hafa kreditfært á meðan; þrengir kapphlaupsgluggann)
    st = await lesaStodu(SB, nyId);
    p = aaetlun(st);
    if (p.blockers.length) return stoppa('kredit', p.blockers.join(' · '), st);
    if (skrefAf('kredit').gert) fram('kredit', 'sleppt', p.gamliNum + ' er þegar fullkreditfærður');
    else {
      fram('kredit', 'vinn', 'Kreditfæri ' + p.gamliNum + '…');
      try {
        const kf = D.kreditFullt || (window.CreditInvoice && window.CreditInvoice.kreditFullt);
        if (!kf) throw new Error('Kreditfærslueiningin (26) hlóðst ekki');
        await kf(st.gamall, 'Leiðrétting — ný útgáfa ' + p.nyNum);
      } catch (e) { return stoppa('kredit', 'Kreditfærslan mistókst: ' + String((e && e.message) || e) + (stadgr ? '. ' : '. Krafan er afturkölluð í Payday en ') + p.gamliNum + ' er EKKI kreditfærður — opnaðu ' + p.nyNum + ' og kláraðu bakfærsluna þar.', st); }
      st = await lesaStodu(SB, nyId);
      if (!kreditFull(st.gamall, st.kreditar).fullt) return stoppa('kredit', 'Kreditfærsla ' + p.gamliNum + ' fannst ekki við lestur til baka — athugaðu Bókhald áður en þú reynir aftur (til að tvítaka ekki).', st);
      fram('kredit', 'ok', p.gamliNum + ' kreditfærður að fullu');
    }

    // 4. SKÝRSLA — má aldrei fella röðina (peningaskrefin eru búin); villa er sögð, ekki falin
    fram('skyrsla', 'vinn', 'Athuga skýrslu…');
    let skTexti = 'ekki athugað';
    try {
      const sk = D.skyrsla || ((id) => (window.SkyrslaSolu && window.SkyrslaSolu.eftirBreytingu
        ? window.SkyrslaSolu.eftirBreytingu(id, 'breyting', { anSpurningar: true }).then((j) => {
            if (!j) return 'athugun mistókst — athugaðu skýrsluna áður en krafan er send';
            if (!j.fylgir) return 'engin skýrsla fylgir þessari sölu';
            return (j.skyrsla && j.skyrsla.stemmir === false) ? 'ný skýrsla búin til (gamla leyst af hólmi)' : 'skýrslan stemmir áfram';
          })
        : Promise.resolve('skýrslu-einingin (516) hlóðst ekki')));
      skTexti = await sk(nyId);
      fram('skyrsla', 'ok', skTexti);
    } catch (e) { skTexti = 'skýrsluathugun mistókst: ' + String((e && e.message) || e); fram('skyrsla', 'varud', skTexti + ' — athugaðu skýrsluna áður en krafan er send'); }

    // 5. LESA TIL BAKA
    fram('lesa', 'vinn', 'Les til baka…');
    st = await lesaStodu(SB, nyId);
    const villur = [];
    const n = st.ny || {}, g = st.gamall || {};
    if (n.status !== 'final' || n.is_credit) villur.push(p.nyNum + ' er ekki kláruð');
    if (n.invoiced_at || n.krafa_sent_at || n.dk_invoice_id || (n.paid_at && !(stadgreidd(n) && stadgreidd(g)))) villur.push(p.nyNum + ' ber sendimerki');
    if (!kreditFull(g, st.kreditar).fullt) villur.push(p.gamliNum + ' er ekki fullkreditfærður');
    // Sendimerki án Payday-númers eru aðeins saga (ekkert til að afturkalla) — lifandi Payday-krafa á gamla er villan.
    if (g.dk_invoice_id && stor(st.spegill && st.spegill.status) === 'SENT') villur.push('krafa ' + p.gamliNum + ' er enn lifandi í Payday');
    if (villur.length) return stoppa('lesa', 'Lestur til baka stemmir ekki: ' + villur.join('; ') + '.', st);
    fram('lesa', 'ok', stadgr ? p.nyNum + ' er skráður greiddur — ' + kr(n.samtals) : p.nyNum + ' bíður ÓSENDUR í Kröfuyfirliti — ' + kr(n.samtals));
    return { ok: true, stadgr, nyNum: p.nyNum, gamliNum: p.gamliNum, skyrsla: skTexti, logg, stada: st };
  }

  /* ── FRAMVINDUGLUGGI ─────────────────────────────────────────────────────────────────────── */
  function framvindugluggi(p) {
    const ov = document.createElement('div');
    ov.id = '_br-fram';
    ov.style.cssText = 'position:fixed;inset:0;z-index:100090;background:rgba(15,23,42,.62);display:flex;align-items:center;justify-content:center;padding:14px;font-family:inherit';
    const heiti = { klara: p.skref[0].heiti, afturkalla: p.skref[1].heiti, kredit: p.skref[2].heiti, skyrsla: p.skref[3].heiti, lesa: p.skref[4].heiti };
    ov.innerHTML = '<div style="background:#fff;border:3px solid #b91c1c;border-radius:14px;width:min(520px,100%);max-height:100%;overflow:auto;box-shadow:0 30px 70px -20px rgba(0,0,0,.7)">' +
      '<div style="padding:14px 18px;background:#111;color:#fff;font-weight:800;font-size:17px;border-radius:10px 10px 0 0">✎ Breyting á ' + p.gamliNum + ' → ' + p.nyNum + '</div>' +
      '<div id="_br-skref" style="padding:12px 18px">' + Object.keys(heiti).map((k) =>
        '<div data-skref="' + k + '" style="display:flex;gap:10px;align-items:flex-start;padding:7px 0;border-bottom:1px solid #eef0f3;font-size:14px"><span class="_br-t" style="width:22px;flex:none;font-weight:800;color:#94a3b8">·</span>' +
        '<span><b>' + heiti[k].replace(/</g, '&lt;') + '</b><br><span class="_br-s" style="font-size:12.5px;color:#475569"></span></span></div>').join('') + '</div>' +
      '<div id="_br-nidur" style="padding:12px 18px;border-top:1px solid #e2e8f0;display:flex;gap:8px;justify-content:flex-end"></div></div>';
    document.body.appendChild(ov);
    const tak = { ok: ['✓', '#15803d'], sleppt: ['–', '#64748b'], vinn: ['…', '#b45309'], villa: ['✗', '#b91c1c'], varud: ['⚠', '#b45309'] };
    return {
      fram(id, stada, texti) {
        const r = ov.querySelector('[data-skref="' + id + '"]'); if (!r) return;
        const t = tak[stada] || tak.vinn;
        const tt = r.querySelector('._br-t'); tt.textContent = t[0]; tt.style.color = t[1];
        r.querySelector('._br-s').textContent = texti || '';
        if (stada === 'villa') r.style.background = '#fef2f2';
      },
      lokaTakki(texti, adhandlag) {
        const nidur = ov.querySelector('#_br-nidur');
        nidur.innerHTML = '<button type="button" style="height:42px;padding:0 20px;border-radius:9px;border:1px solid #000;background:#111;color:#fff;font:inherit;font-weight:700;cursor:pointer">' + texti + '</button>';
        nidur.firstChild.addEventListener('click', () => { ov.remove(); if (adhandlag) adhandlag(); });
      },
    };
  }

  // Aðalinngangur fyrir 142: nýja salan er þegar kláruð. Sýnir framvindu, keyrir röðina, lætur Kröfuyfirlit endurhlaðast.
  const _iGangi = new Set();   // sama vél: tvísmellur/tvö köll á sömu sölu keyra röðina einu sinni
  async function keyraMedGlugga(nyId) {
    if (_iGangi.has(String(nyId))) return { ok: false, stoppad: { skref: 'klara', astaeda: 'Röðin er þegar í gangi' } };
    _iGangi.add(String(nyId));
    try { return await keyraMedGluggaEinu(nyId); } finally { _iGangi.delete(String(nyId)); }
  }
  async function keyraMedGluggaEinu(nyId) {
    const SB = sb();
    let p;
    try { p = aaetlun(await lesaStodu(SB, nyId)); } catch (e) { alert('Gat ekki lesið stöðuna: ' + ((e && e.message) || e)); return { ok: false }; }
    const g = framvindugluggi(p);
    let r;
    try { r = await keyra(nyId, { framvinda: g.fram }); }
    catch (e) {
      r = { ok: false, stoppad: { skref: 'lesa', astaeda: String((e && e.message) || e) } }; g.fram('lesa', 'villa', r.stoppad.astaeda);
      try { if (window.logProblem) window.logProblem('breyta_reikningi_kast', 'sala ' + nyId + ': ' + String(r.stoppad.astaeda).slice(0, 160)); } catch (_) {}
    }
    const endurhlada = () => {
      try { window.App && App.refreshAll && App.refreshAll(); } catch (_) {}
      try { window.DB && DB.loadAll && DB.loadAll(); } catch (_) {}
      try { document.dispatchEvent(new CustomEvent('sale-edited', { detail: { id: nyId, finalize: true, breyting: true, ekkiSkyrsla: true } })); } catch (_) {}
      try { document.dispatchEvent(new CustomEvent('krofur-breytt', { detail: { id: nyId } })); } catch (_) {}
    };
    if (r.ok) { g.lokaTakki('✓ Búið — loka', endurhlada); try { window.Toast && Toast.show('✓ ' + r.nyNum + (r.stadgr ? ' tilbúinn · ' : ' tilbúinn og ósendur · ') + r.gamliNum + ' kreditfærður'); } catch (_) {} }
    else g.lokaTakki('Loka', endurhlada);
    return r;
  }

  // 24.12.2026: brostin leit er ekki „ekkert til". Notandinn fær að reyna aftur; hætti hann við er skilað null og ekkert verður til.
  async function lesaEdaReynaAftur(leit, texti) {
    for (;;) {
      let r = null;
      try { r = await leit(); } catch (e) { r = { error: e }; }
      if (r && !r.error) return r;
      try { if (window.logProblem) window.logProblem('breyta_reikningi_leit_brast', String((r && r.error && r.error.message) || 'ekkert svar').slice(0, 160)); } catch (_) {}
      const aftur = (window.Confirm && Confirm.show) ? await Confirm.show(texti, { okText: 'Reyna aftur', cancelText: 'Hætta við' }) : window.confirm(texti + '\n\nÍ lagi = reyna aftur');
      if (!aftur) return null;
    }
  }

  // „Breyta" úr Kröfuyfirliti. Sendur reikningur → leiðrétting (ein staðfesting, svo ritill í breytingahami); annars opnast ritillinn.
  async function opna(num) {
    const SB = sb(); const SE = window.SaleEditor;
    if (!SE) { alert('Sölu-ritillinn (142) hlóðst ekki — endurhladdu síðuna.'); return; }
    if (!SB) return SE.openByNum(num);
    const r = await lesaEdaReynaAftur(() => SB.from('solur').select('id,num,status,is_credit,paid_at,invoiced_at,krafa_sent_at,dk_invoice_id,greitt_med').eq('num', num).maybeSingle(),
      '⚠ Gat ekki lesið ' + num + '. Engu var breytt og ekkert varð til. Reyna aftur?');
    if (!r) return;
    const s = r.data;
    if (!s) return SE.openByNum(num);
    const sendur = s.status === 'final' && !s.is_credit && !s.paid_at && SE.erIPayday(s) && s.greitt_med === 'reikningur';
    if (!sendur) return SE.openByNum(num);
    // Leiðrétting á þessum reikningi er þegar til (ekki ógild)? Haltu áfram með hana í stað þess að búa til aðra.
    const e = await lesaEdaReynaAftur(() => SB.from('solur').select('id,num,status,is_credit,krafa_note').like('krafa_note', 'Leiðrétting á ' + s.num + '%'),
      '⚠ Gat ekki athugað hvort leiðrétting á ' + s.num + ' er þegar til. Ekkert var búið til. Reyna aftur?');
    if (!e) return;
    const til = (e.data || []).filter((x) => !x.is_credit && x.status !== 'void' && LEIDR.exec(String(x.krafa_note || '')) && LEIDR.exec(String(x.krafa_note))[1] === s.num);
    if (til.length) return SE.openById(til[til.length - 1].id);
    return SE.leidrettaById(s.id);
  }

  window.BreytaReikningi = { opna, forskoda, forskodaNyjan, keyra, keyraMedGlugga, LEIDR,
    // hrein föll fyrir test/breyta-reikningi.test.cjs
    _aaetlun: aaetlun, _kreditFull: kreditFull, _lysing: lysing, _stadgreidd: stadgreidd };
  console.log('[patch-580] breyta-reikningi installed — window.BreytaReikningi.{opna,forskoda,keyra}');
})();
/* === END 580 BREYTA REIKNINGI === */
