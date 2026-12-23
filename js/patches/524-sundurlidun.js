/* === SUNDURLIÐUN Á ÞJÓNUSTUBORÐI v1 (23.11.2026) ===
 *
 * Agnar (23.11): „geturðu sett inn að það opnist sundurliðun á flestum samantektunum sem borðið sýnir". Regla hans: VERKFÆRI, EKKI PLAGGAT —
 * hver samantekt sýnir hvað er á BAK við töluna og vísar á réttan vinnustað.
 *
 * EITT mynstur (ekki sérlausn á hverja tölu):
 *   · smellur á samantekt (eða Enter/bil á hausnum hennar) opnar sundurliðun INNI í borðinu, undir röndinni / undir tölunum; einn kafli opinn í einu,
 *     Esc eða ✕ lokar; haus-takkinn ber aria-expanded og aria-controls; snertimarkið er ≥ 44 px á síma;
 *   · gögn sem eru þegar í hleðslunni birtast strax; hin eru sótt LAZY úr /api/bord-sundurlidun þegar kaflinn opnast (aldrei í upphafshleðslu) og eru
 *     í minni í 60 s; mistakist sókn stendur „Ómælt — ástæða" með „Reyna aftur" — aldrei 0;
 *   · „Opna nánar →" vísar á réttan stað (Rekstrarskýrsla, Fjármála-yfirlit, Kröfu yfirlit, Afgreiðsla, Ársskoðun).
 * Engir töluútreikningar breytast hér: sundurliðunin BIRTIR það sem til er (hún les sömu skilyrði og talan sjálf, sjá bord-sundurlidun.cjs).
 *
 * Gestgjafar (523 röndin, 506 Einkaritarinn) kalla: Sundurlidun.attr(k) á samantektina, Sundurlidun.takki(k, innihald) á hausinn og
 * Sundurlidun.html(k, ctx, afbrigdi) þar sem kaflinn á að standa. 368 beinir `sd-`-smellum hingað (smellur), Esc (esc) og stílunum (css).
 * Sundurliðunin má bera nöfn kúnna: innskráð borð Agnars/Annþórs, sama aðgangsregla og röndin (yfirsyn.cjs) — lazy-fallið er lokað öðrum.
 */
(() => {
  if (window.Sundurlidun) return;

  const SLOD = '/api/bord-sundurlidun';
  const MINNI_MS = 60000;
  const REKSTUR = 'https://brunaholf.netlify.app/rekstur';
  const BH_VEFUR = 'https://brunaholf.netlify.app';
  const S = { opid: null, gogn: {}, villa: {}, bid: {}, at: {}, ctx: {} };
  const REG = {};

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fin = x => typeof x === 'number' && isFinite(x);
  const isk = n => fin(n) ? Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.').replace('-', '−') : '—';
  const mkr = n => fin(n) ? (n / 1e6).toFixed(2).replace('.', ',').replace('-', '−') : '—';
  // m (2 sæti) frá 5.000 kr., annars krónur — „0,00“/„-0,00“ líta út eins og núll (sama regla og í 523)
  const upph = n => !fin(n) ? 'ómælt' : (n === 0 || Math.abs(n) >= 5000) ? mkr(n) + ' m' : isk(n) + ' kr';
  const krT = n => fin(n) ? isk(n) + ' kr' : 'ómælt';
  const MAN = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
  const manHeiti = iso => { const m = /^\d{4}-(\d{2})/.exec(String(iso || '')); return m ? MAN[+m[1] - 1] : ''; };
  const dd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? (+m[3]) + '.' + (+m[2]) + '.' : ''; };
  const notify = () => { try { if (window.Bord368 && Bord368.render) Bord368.render(); } catch (_) {} };
  const rot = () => { try { return window.Bord368 && Bord368.root ? Bord368.root() : null; } catch (_) { return null; } };

  /* ── lazy-sókn ──────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
  const lyk = (e, qs) => e + (qs || '');
  function saekja(e, qs, force) {
    const l = lyk(e, qs), f = S.at[l];
    if (S.bid[l]) return;
    if (!force && f && Date.now() - f < MINNI_MS) return;
    S.bid[l] = true; S.villa[l] = null;
    let fyrr = null;
    fetch(SLOD + '?e=' + encodeURIComponent(e) + (qs || ''), { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } })
      .then(r => { fyrr = r; return r.json().catch(() => ({})); })
      .then(j => {
        if (!fyrr.ok) S.villa[l] = fyrr.status === 401 ? 'innskráning vantar' : fyrr.status === 403 ? 'aðeins fyrir Agnar og Annþór' : (j && j.error) || ('svar ' + fyrr.status);
        else if (!j || typeof j !== 'object') S.villa[l] = 'óvænt snið';
        else S.gogn[l] = j;
      })
      .catch(() => { S.villa[l] = 'náði ekki sambandi við þjóninn'; })
      .then(() => { delete S.bid[l]; S.at[l] = Date.now(); if (S.opid) notify(); });
  }
  const gogn = (lazy, c) => {
    const qs = lazy.qs ? lazy.qs(c) : '', l = lyk(lazy.e, qs);
    if (S.villa[l]) return { villa: S.villa[l], l };
    if (S.gogn[l] && S.at[l] && Date.now() - S.at[l] < MINNI_MS) return { data: S.gogn[l], l };
    if (!S.bid[l]) setTimeout(() => saekja(lazy.e, qs), 0);
    return S.gogn[l] ? { data: S.gogn[l], l } : { bid: true, l };      // gömul gögn standa meðan ný eru sótt
  };

  /* ── HTML-hjálparar ───────────────────────────────────────────────────────────────────────────────────────────────────────── */
  const om = t => '<p class="sd-om">Ómælt — ' + esc(t) + '</p>';
  const tafla = (lysing, haus, rader) => '<div class="sd-skrun" role="region" tabindex="0" aria-label="' + esc(lysing) + '"><table class="sd-t"><thead><tr>' +
    haus.map((h, i) => '<th scope="col"' + (i ? ' class="n"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
    rader.map(r => '<tr' + (r.k ? ' class="' + r.k + '"' : '') + '>' + r.c.map((x, i) => '<td' + (i ? ' class="n"' : '') + '>' + x + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  // hluti { n, kr, rod[] } úr bord-sundurlidun.cjs: heildin (n, kr) og stærstu raðirnar
  function hlutaHtml(titill, h, opt) {
    if (!h) return '';
    const o = opt || {};
    const rader = (h.rod || []).map(r => ({ c: [esc(r.nr), esc(r.kunni), esc(isk(r.kr)), esc(r.dagar != null ? r.dagar + ' d' : (r.dags ? dd(r.dags) : ''))] }));
    return '<div class="sd-hl"><h4>' + esc(titill) + ' <span class="sd-n">' + esc(h.n) + ' · ' + esc(krT(h.kr)) + '</span></h4>' +
      (rader.length ? tafla(titill, ['Númer', 'Kúnni', 'Kr.', o.dalkur || 'Aldur'], rader) : '<p class="sd-m">Engar raðir.</p>') +
      (h.n > (h.rod || []).length ? '<p class="sd-m">Sýni ' + (h.rod || []).length + ' stærstu af ' + esc(h.n) + '.</p>' : '') + '</div>';
  }
  const felag = (nafn, o, f) => '<div class="sd-felag"><h3>' + esc(nafn) + '</h3>' + (!o ? om('gögn vantar') : o.omaelt ? om(o.omaelt) : f(o)) + '</div>';

  /* ── skrá yfir sundurliðanir ──────────────────────────────────────────────────────────────────────────────────────────────── */
  const skra = (k, d) => { REG[k] = d; };
  const LINKUR = { kroBh: { t: 'Kröfu yfirlit ›', href: BH_VEFUR + '/#krofuyfirlit' }, kroSl: { t: 'Kröfur SL ›', href: '/reikningar-bid.html' }, fjarm: { t: 'Fjármála-yfirlit ›', href: BH_VEFUR + '/#fjarmalyfirlit' } };

  // Ársþjónusta — AÐEINS AppSettings yfirsyn_ars (153 geymir: sömu tölur og Ársskoðun sýnir). Hver röð hefur EINA heimild; ekkert er sótt úr Ársskoðun héðan.
  // Mánaðaskiptingin (eftir skoðunarmánuði) er EKKI birt: 153 flytur hana ekki út og reglan er flókin (afskráð félög, fact-check, opnar ferðir) —
  // að endurreikna hana hér væri ný töluregla. Hún er í Ársskoðun (mánaðar-flögurnar).
  skra('ars', {
    titill: 'Ársþjónusta', hlekkir: [{ t: 'Opna Ársskoðun ›', to: 'arsskodun' }],
    render(_, c) {
      const a = c && c.ars;
      if (!a || !fin(a.total)) return om('virðið reiknast á Ársskoðun — opnaðu hana til að sjá sundurliðun');
      const pst = fin(a.buid) && a.total > 0 ? Math.round(a.buid / a.total * 100) : null;
      const eftir = fin(a.buid) ? Math.max(0, a.total - a.buid) : null;
      return '<p class="sd-m">Virði ' + esc(a.ar || '') + ' án vsk: <b>' + esc(upph(a.total)) + '</b>, þar af búið <b>' + esc(upph(a.buid)) + '</b>' + (pst != null ? ' (' + pst + ' %)' : '') + '.</p>' +
        tafla('Ársþjónusta eftir stöðu', ['Staða', 'Staðir', 'Virði'], [
          { c: ['Búið ' + esc(a.ar || ''), esc(isk(a.buidStadir)), esc(upph(a.buid))] },
          { c: ['Eftir', esc(isk(a.eftirStadir)), esc(upph(eftir))] },
          { c: ['↳ þar af á eftir áætlun (skoðunarmánuður kominn)', esc(isk(a.komin)), '—'] },
          { k: 'sd-sam', c: ['Samtals', esc(isk(a.stadir)), esc(upph(a.total))] },
        ]) +
        (fin(a.raun) && a.stadir > 0 ? '<p class="sd-m">Reiknað úr reiknivél (raun): ' + esc(isk(a.raun)) + ' af ' + esc(isk(a.stadir)) + ' stöðum — hitt er áætlun.</p>' : '') +
        '<p class="sd-m">Skipting eftir skoðunarmánuði er ekki birt hér (Ársskoðun flytur hana ekki út) — hún er í Ársskoðun, mánaðar-flögurnar.</p>';
    },
  });

  // Virði mánaðarins — Rekstrarskýrsla (D.rekstur): SL tekjur á söludegi + BH unnið
  skra('virdi', {
    titill: 'Virði mánaðarins', hlekkir: [{ t: 'Rekstrarskýrsla ›', href: REKSTUR + '#tekjulidir-bh' }],
    render(_, c) {
      const rek = c && c.rek;
      if (!rek || rek.omaelt || !rek.badir || !rek.sl || !rek.bh) return om((rek && rek.omaelt) || 'Rekstrarskýrslan náðist ekki');
      const nu = manHeiti(rek.timabil && rek.timabil[3] && rek.timabil[3].fra), fyrr = manHeiti(rek.timabil && rek.timabil[4] && rek.timabil[4].fra);
      const bh = rek.bh;
      return '<p class="sd-m">Án vsk. Tvær ólíkar heimildir lagðar hlið við hlið: SL = tekjur á söludegi, BH = unnið (áætlun úr tímum og götum).</p>' +
        tafla('Virði mánaðarins', ['', nu || 'Mánuðurinn', fyrr || 'Fyrri mánuður'], [
          { c: ['SL sala (söludagur)', esc(upph(rek.sl.tekjur[3])), esc(upph(rek.sl.tekjur[4]))] },
          { c: ['BH unnið', esc(upph(bh.virdi[3])), esc(upph(bh.virdi[4]))] },
          { c: ['↳ tímar × taxti', esc(upph(bh.tima[3])), esc(upph(bh.tima[4]))] },
          { c: ['↳ Landspítalagöt', esc(upph(bh.lshV[3])), esc(upph(bh.lshV[4]))] },
          { c: ['↳ Heklureitsgöt', esc(upph(bh.hekV[3])), esc(upph(bh.hekV[4]))] },
          { k: 'sd-sam', c: ['Samtals', esc(upph(rek.badir.tekjur[3])), esc(upph(rek.badir.tekjur[4]))] },
        ]) + '<p class="sd-m">„Unnið í mánuðinum“ sýnir SL eftir skoðunarmánuði og verkstæði eftir klart_at (önnur regla en söludagur); BH-talan er sú sama.</p>';
    },
  });

  // Greitt inn, m. vsk — D.greitt.manudir (yfirsyn.cjs greittInn): SL Payday · SL búð · BH Payday · BH handfært (R-númer)
  const greittHtml = c => {
    const gi = c && c.D && c.D.greitt;
    if (!gi || gi.omaelt || !Array.isArray(gi.manudir)) return om((gi && gi.omaelt) || 'greiðslurnar náðust ekki');
    const M = gi.manudir;
    const hand = M.filter(m => m.bh_hand_reikn && m.bh_hand_reikn.length);
    return '<p class="sd-m">Með vsk — peningarnir sem komu inn, eftir greiðsludegi. Sömu mengi og Rekstrarskýrslan, upphæð með vsk.</p>' +
      tafla('Greitt inn eftir mánuðum', ['Mánuður', 'SL kröfur', 'SL búð', 'BH Payday', 'BH handfært', 'Alls'],
        M.map((m, i) => ({ k: i === M.length - 1 ? 'sd-nu' : '', c: [esc(manHeiti(m.fra) + (i === M.length - 1 ? ' til dags' : '')), esc(upph(m.sl_payday)), esc(upph(m.sl_bud)), esc(upph(m.bh_payday)), esc(upph(m.bh_hand)), '<b>' + esc(upph(m.alls)) + '</b>'] }))) +
      (hand.length ? '<p class="sd-m">Handfært í Kröfu yfirliti (merkt greitt, ekki í Payday): ' + hand.map(m => '<b>' + esc(manHeiti(m.fra)) + '</b> ' + m.bh_hand_reikn.map(esc).join(', ')).join(' · ') + '.</p>' : '<p class="sd-m">Engir handfærðir reikningar í þessum mánuðum.</p>');
  };
  skra('greitt', { titill: 'Greitt inn', hlekkir: [LINKUR.fjarm], render: (_, c) => greittHtml(c) });

  // Á leiðinni inn — LAZY (kröfulistar): ósent · ógreitt · þar af >45 d · á bið, stærstu 8
  skra('leid', {
    titill: 'Á leiðinni inn', hlekkir: [LINKUR.kroBh, LINKUR.kroSl], lazy: { e: 'leid' },
    render(g) {
      return '<p class="sd-m">Með vsk. Ósent + ógreitt + ósótt eru ólíkar stöður á sama fé — ekki lagt saman við virðið.</p><div class="sd-tvo">' +
        felag('Slökkvitæki', g.sl, o => hlutaHtml('Ósent kröfur', o.osent) + hlutaHtml('Ógreitt', o.ogreitt) + hlutaHtml('Þar af eldri en 45 d', o.eldri45) + hlutaHtml('Á bið', o.a_bid)) +
        felag('Brunahólf', g.bh, o => hlutaHtml('Ósent drög', o.osent, { dalkur: 'Aldur' }) + hlutaHtml('Ógreitt', o.ogreitt) + hlutaHtml('Þar af eldri en 45 d', o.eldri45)) + '</div>';
    },
  });

  // Unnið í mánuðinum — S.r (/api/rekstur-yfirlit): SL hlutar + 4 mánuðir hvort félag
  skra('unnid', {
    titill: 'Unnið í mánuðinum', hlekkir: [{ t: 'Tekjuliðir SL ›', href: REKSTUR + '#tekjulidir' }, { t: 'Tekjuliðir BH ›', href: REKSTUR + '#tekjulidir-bh' }, LINKUR.fjarm],
    render(_, c) {
      const r = c && c.r;
      if (!r) return om(c && c.rVilla ? c.rVilla : 'sæki samtölu mánaðarins');
      const sl = r.slokkvitaeki, bh = r.brunaholf, um = sl && !sl.omaelt ? sl.unnid_manudur : null;
      const raed = (b, nafn) => {
        if (!b || b.omaelt || !Array.isArray(b.man)) return '<p class="sd-om">' + esc(nafn) + ': ómælt — ' + esc((b && b.omaelt) || 'gögn vantar') + '</p>';
        return tafla(nafn + ' — fjórir síðustu mánuðir', ['Mánuður', 'Unnið', 'Reikningsfært', 'Greitt', 'Ógefið út'],
          b.man.slice(-4).map((m, i, a) => ({ k: i === a.length - 1 ? 'sd-nu' : '', c: [esc(manHeiti(m.man + '-01')), esc(m.unnid == null ? 'ómælt' : upph(m.unnid)), esc(m.reikningsfaert == null ? 'ómælt' : upph(m.reikningsfaert)),
            esc(m.greitt == null ? 'ómælt' : upph(m.greitt)), esc(m.ogefid == null ? 'ómælt' : upph(m.ogefid))] })));
      };
      const bm = bh && bh.man && bh.man[bh.man.length - 1], h = (bm && bm.hlutar) || {};
      return '<p class="sd-m">Án vsk, hvort félag fyrir sig — aldrei lagt saman. Ógefið út = unnið − reikningsfært (neikvætt = reikningar fyrir vinnu fyrri mánaða).</p><div class="sd-tvo">' +
        '<div class="sd-felag"><h3>Slökkvitæki</h3>' + (um ? tafla('Slökkvitæki í mánuðinum', ['Hluti', 'Kr.'], [
          { c: ['Úttektir (ársþjónusta, brunakerfi, slökkvikerfi)', esc(upph(um.skodanir))] }, { c: ['Verkstæði (þegar tækið er klárt)', esc(upph(um.verkstaedi))] },
          { c: ['Verslun', esc(upph(um.verslun))] }, { k: 'sd-sam', c: ['Samtals · ' + esc(isk(um.taeki)) + ' tæki', esc(upph(um.samtals))] }]) : om((sl && sl.omaelt) || 'samtala mánaðarins vantar')) + raed(sl, 'Slökkvitæki') + '</div>' +
        '<div class="sd-felag"><h3>Brunahólf</h3>' + (bm && bm.unnid != null ? tafla('Brunahólf í mánuðinum', ['Hluti', 'Kr.'], [
          { c: ['Tímar × taxti', esc(upph(h.tima))] }, { c: ['Landspítalagöt', esc(upph(h.landspitali))] }, { c: ['Heklureitsgöt', esc(upph(h.heklureitur))] },
          { k: 'sd-sam', c: ['Unnið samtals (áætlun)', esc(upph(bm.unnid))] }]) : om((bm && bm.omaelt) || (bh && bh.omaelt) || 'gögn vantar')) + raed(bh, 'Brunahólf') + '</div></div>';
    },
  });

  // Ósótt tæki — LAZY: aldur 0–7 / 8–30 / >30 d og elstu 8
  const osottHtml = g => {
    const a = g.aldur || {};
    return '<p class="sd-m">Tilbúin tæki sem bíða þess að vera sótt. Aldur frá klart_at, annars frá innlögn.</p>' +
      tafla('Ósótt tæki eftir aldri', ['Aldur', 'Tæki', 'Virði'], [
        { c: ['0–7 dagar', esc(isk(a.d0_7 && a.d0_7.n)), esc(krT(a.d0_7 && a.d0_7.kr))] }, { c: ['8–30 dagar', esc(isk(a.d8_30 && a.d8_30.n)), esc(krT(a.d8_30 && a.d8_30.kr))] },
        { c: ['Eldri en 30 dagar', esc(isk(a.yfir30 && a.yfir30.n)), esc(krT(a.yfir30 && a.yfir30.kr))] },
        ...(a.othekkt && a.othekkt.n ? [{ c: ['Aldur óþekktur', esc(isk(a.othekkt.n)), esc(krT(a.othekkt.kr))] }] : []),
        { k: 'sd-sam', c: ['Samtals', esc(isk(g.n)), esc(krT(g.kr))] }]) +
      hlutaHtml('Elstu tækin', { n: (g.elstu || []).length, kr: (g.elstu || []).reduce((s, r) => s + (r.kr || 0), 0), rod: g.elstu || [] }, { dalkur: 'Aldur' }).replace(/<p class="sd-m">Sýni[^<]*<\/p>/, '');
  };
  skra('osott', { titill: 'Ósótt tæki', hlekkir: [{ t: 'Afgreiðsla ›', to: 'afgreidsla' }], lazy: { e: 'osott' }, render: osottHtml });

  // Þarf athygli — hver ábending opnar listann á bak við sig
  skra('a-bh45', {
    titill: 'Brunahólf — reikningar eldri en 45 d', hlekkir: [LINKUR.kroBh],
    render(_, c) {
      const bh = c && c.D && c.D.krofur && c.D.krofur.bh;
      if (!bh || bh.omaelt || !bh.eldri45) return om((bh && bh.omaelt) || 'Kröfu yfirlit Brunahólfs náðist ekki');
      const l = (bh.eldri45.reikn || []).slice().sort((a, b) => b.kr - a.kr);
      return '<p class="sd-m">Ógreiddir reikningar með gjalddaga fyrir meira en 45 dögum. Aldur = dagar frá gjalddaga.</p>' +
        hlutaHtml('Eldri en 45 d', { n: l.length, kr: l.reduce((s, r) => s + r.kr, 0), rod: l.slice(0, 12) }, { dalkur: 'Aldur' });
    },
  });
  skra('a-sl45', { titill: 'Slökkvitæki — kröfur eldri en 45 d', hlekkir: [LINKUR.kroSl], lazy: { e: 'leid' }, render: g => felag('Slökkvitæki', g.sl, o => hlutaHtml('Ógreitt, eldri en 45 d', o.eldri45)) });
  skra('a-bid', { titill: 'Slökkvitæki — kröfur á bið', hlekkir: [LINKUR.kroSl], lazy: { e: 'leid' }, render: g => felag('Slökkvitæki', g.sl, o => hlutaHtml('Á bið', o.a_bid)) });
  skra('a-osott30', { titill: 'Ósótt tæki eldri en 30 d', hlekkir: [{ t: 'Afgreiðsla ›', to: 'afgreidsla' }], lazy: { e: 'osott' }, render: osottHtml });
  skra('a-greitt', { titill: 'Greitt inn — borið saman við meðaltal', hlekkir: [LINKUR.fjarm], render: (_, c) => greittHtml(c) });

  // Opin mál — flokkað úr S.rows (368 reiknar og sendir með ctx.opin)
  skra('opin', {
    titill: 'Opin mál eftir flokki',
    render(_, c) {
      const o = c && c.opin;
      if (!Array.isArray(o) || !o.length) return om('flokkunin er ekki tiltæk');
      const sam = o.reduce((s, x) => s + x.n, 0), mine = o.reduce((s, x) => s + x.mine, 0);
      return tafla('Opin mál eftir flokki', ['Flokkur', 'Á borðinu', 'Þar af þín'], o.map(x => ({ c: [esc(x.heiti), esc(isk(x.n)), esc(isk(x.mine))] })).concat([{ k: 'sd-sam', c: ['Samtals', esc(isk(sam)), esc(isk(mine))] }]));
    },
  });

  // Einkaritarinn: Greitt / Kröfur sendar síðustu 7 daga (LAZY, til stundarinnar sem tölurnar voru skrifaðar) og Nýir í þjónustu
  // Samanburður við töluna á flísinni: Einkaritarinn skrifaði hana á ákveðinni stundu; listinn er sóttur fyrir sama 7 daga glugga. Stemmi n og kr ekki
  // er það sagt berum orðum (gögn geta hafa breyst eftir að tölurnar voru skrifaðar) — aldrei látið líta út eins og þær stemmi.
  const ekTala = (c, grein) => {
    const o = c && c.tolur && c.tolur[grein];
    if (!o) return null;
    const sl = o.slokkvitaeki, bh = o.brunaholf;
    return o.samtals || (sl && bh ? { fjoldi: (sl.fjoldi || 0) + (bh.fjoldi || 0), kr: (sl.kr || 0) + (bh.kr || 0) } : null);
  };
  const ekGluggi = (g, nafnT, c, grein) => {
    const t = ekTala(c, grein), ok = g.sl && !g.sl.omaelt && g.bh && !g.bh.omaelt;
    let sam = '';
    if (t && ok) {
      const n = g.sl.n + g.bh.n, kr = g.sl.kr + g.bh.kr, st = n === t.fjoldi && kr === t.kr;
      sam = '<p class="sd-m ' + (st ? 'sd-ok' : 'sd-ovist') + '" role="status">' + (st ? '✓ Stemmir við töluna á flísinni (' + esc(n) + ' · ' + esc(krT(kr)) + ').'
        : '✗ Stemmir EKKI við töluna á flísinni: listinn ' + esc(n) + ' · ' + esc(krT(kr)) + ', flísin ' + esc(t.fjoldi) + ' · ' + esc(krT(t.kr)) + ' — gögnin hafa breyst eftir að Einkaritarinn skrifaði.') + '</p>';
    }
    const gluggi = g.nu_gilt === false
      ? '<p class="sd-m">Listinn er fyrir síðustu 7 daga frá núna — tölurnar á flísinni eru eldri en 3 sólarhringa og er ekki hægt að endurskapa gluggann þeirra.</p>'
      : '<p class="sd-m">7 dagar fram að ' + esc(g.til ? dd(g.til) + ' kl. ' + String(g.til).slice(11, 16) : '') + ' — sama stund og Einkaritarinn skrifaði tölurnar.</p>';
    return gluggi + sam + '<div class="sd-tvo">' + felag('Slökkvitæki', g.sl, o => hlutaHtml(nafnT, o, { dalkur: 'Dags.' })) + felag('Brunahólf', g.bh, o => hlutaHtml(nafnT, o, { dalkur: 'Dags.' })) + '</div>';
  };
  const ekQs = c => (c && c.nu ? '&nu=' + encodeURIComponent(c.nu) : '');
  skra('ek-greitt', { titill: 'Greitt síðustu 7 daga', hlekkir: [LINKUR.fjarm], lazy: { e: 'ek_greitt', qs: ekQs }, render: (g, c) => ekGluggi(g, 'Greiddar kröfur', c, 'greitt') });
  skra('ek-sendar', { titill: 'Kröfur sendar síðustu 7 daga', hlekkir: [LINKUR.fjarm], lazy: { e: 'ek_sendar', qs: ekQs }, render: (g, c) => ekGluggi(g, 'Sendar kröfur', c, 'sendar') });
  skra('ek-nyir', {
    titill: 'Nýir í þjónustu síðustu 7 daga',
    render(_, c) {
      const l = c && c.nyir;
      if (!Array.isArray(l)) return om('Einkaritarinn skilaði ekki listanum');
      if (!l.length) return '<p class="sd-m">Enginn nýr í þjónustu í vikunni.</p>';
      return tafla('Nýir í þjónustu', ['Fyrirtæki', 'Skráð'], l.map(x => ({ c: [x.id ? '<button type="button" class="sd-lk" data-t5="yr-fara" data-to="company/' + esc(x.id) + '">' + esc(x.nafn) + ' ›</button>' : esc(x.nafn), esc(dd(x.dags))] })));
    },
  });

  /* ── birting ────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
  const opid = () => S.opid;
  const attr = k => ' data-t5="sd-skipta" data-sk="' + esc(k) + '"';
  const takki = (k, innihald, klasi) => '<button type="button" class="sd-b' + (klasi ? ' ' + klasi : '') + '"' + attr(k) + ' aria-expanded="' + (S.opid === k) + '"' + (S.opid === k ? ' aria-controls="sd-p-' + esc(k) + '"' : '') + '>' + innihald + '</button>';
  function hlekkirHtml(d) {
    return (d.hlekkir || []).map(l => l.to
      ? '<button type="button" class="sd-lk sd-nanar" data-t5="yr-fara" data-to="' + esc(l.to) + '">' + esc(l.t) + '</button>'
      : '<a class="sd-lk sd-nanar" href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.t) + '</a>').join('');
  }
  function html(k, ctx, afbrigdi) {
    const d = REG[k];
    if (!d || S.opid !== k) return '';
    S.ctx[k] = ctx;
    let inni;
    try {
      if (d.lazy) {
        const g = gogn(d.lazy, ctx);
        inni = g.villa ? '<p class="sd-om">Ómælt — ' + esc(g.villa) + ' <button type="button" class="sd-lk" data-t5="sd-aftur" data-sk="' + esc(k) + '">Reyna aftur</button></p>'
          : g.data ? d.render(g.data, ctx) : '<p class="sd-m" role="status">Sæki …</p>';
        if (g.data && g.l && S.bid[g.l]) inni += '<p class="sd-m" role="status">Endurnýja …</p>';
      } else inni = d.render(null, ctx);
    } catch (e) { inni = om('sundurliðunin gat ekki birst (' + String((e && e.message) || e).slice(0, 80) + ')'); }
    return '<section class="sd sd-' + esc(afbrigdi || 'dark') + '" id="sd-p-' + esc(k) + '" role="region" aria-label="' + esc('Sundurliðun: ' + d.titill) + '">' +
      '<header class="sd-h"><b>' + esc(d.titill) + '</b><span class="sd-g"></span>' + hlekkirHtml(d) +
      '<button type="button" class="sd-x" data-t5="sd-loka" data-sk="' + esc(k) + '" aria-label="Loka sundurliðun" title="Loka (Esc)">✕</button></header>' + inni + '</section>';
  }

  function fokus(k) {
    const f = () => {
      try {
        const r = rot(), b = r && r.querySelector('button[data-t5="sd-skipta"][data-sk="' + String(k).replace(/"/g, '') + '"]');
        if (b && b.focus) b.focus({ preventScroll: true });
      } catch (_) {}
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(f)); else setTimeout(f, 30);
  }
  function loka() { const k = S.opid; if (!k) return false; S.opid = null; notify(); fokus(k); return true; }

  function smellur(el, e) {
    const a = el && el.dataset && el.dataset.t5, k = el && el.dataset && el.dataset.sk;
    if (a === 'sd-skipta') {
      // hlekkur INNI í samantektinni vinnur sitt verk (opnast í nýjum flipa) — hann opnar ekki sundurliðunina
      const lnk = e && e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (lnk && el.contains(lnk)) return true;
      if (!REG[k]) return false;
      S.opid = S.opid === k ? null : k;
      notify(); fokus(k);
      return true;
    }
    if (a === 'sd-loka') { loka(); return true; }
    if (a === 'sd-aftur') { const d = REG[k]; if (d && d.lazy) { Object.keys(S.villa).forEach(l => { if (l.indexOf(d.lazy.e) === 0) S.villa[l] = null; }); saekja(d.lazy.e, d.lazy.qs ? d.lazy.qs(S.ctx[k]) : '', true); } notify(); return true; }
    return false;
  }
  const esc_ = () => loka();

  function css() {
    return [
      '.sd{margin:0 14px 12px;padding:12px 14px 14px;border-radius:14px;font-size:13px;line-height:1.45;text-align:left}',
      '.sd-dark{color:#e6edf8;background:linear-gradient(180deg,rgba(255,255,255,.06),rgba(0,8,24,.35));box-shadow:inset 0 1px 0 rgba(255,255,255,.18),inset 0 0 0 1px rgba(150,185,235,.22)}',
      '.sd-ljos{margin:0;color:var(--ink);background:var(--panel);border:1px solid var(--rule2);border-radius:4px}',
      '.sd-h{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:0 0 8px}.sd-h b{font-size:12px;letter-spacing:.1em;text-transform:uppercase}.sd-g{flex:1 1 auto}',
      '.sd-x{appearance:none;border:0;background:rgba(255,255,255,.1);color:inherit;width:34px;height:34px;border-radius:8px;font:600 15px inherit;cursor:pointer}.sd-ljos .sd-x{background:var(--rule2)}',
      '.sd-lk{appearance:none;background:none;border:0;padding:0;margin:0;font:inherit;font-weight:600;color:#ffb37a;cursor:pointer;text-decoration:none}.sd-ljos .sd-lk{color:var(--link,#1565c0)}.sd-lk:hover{text-decoration:underline}',
      '.sd-nanar{white-space:nowrap}',
      '.sd-m{margin:6px 0;font-size:12.5px;color:#b8c6dd;overflow-wrap:anywhere}.sd-ljos .sd-m{color:var(--mute)}.sd-m b{color:#fff}.sd-ljos .sd-m b{color:var(--ink)}',
      '.sd-ok{color:#86efac!important}.sd-ovist{color:#fcd34d!important}.sd-ljos .sd-ok{color:#0a6b30!important}.sd-ljos .sd-ovist{color:#8a5a00!important}.sd-chev{margin-left:6px;font-size:10px;opacity:.7}',
      '.sd-om{margin:6px 0;font-size:12.5px;color:#fca5a5}.sd-ljos .sd-om{color:#b3220f}',
      '.sd h3{margin:10px 0 4px;font-size:13px;font-weight:700}.sd h4{margin:10px 0 4px;font-size:12px;font-weight:700;color:#dfe6f2}.sd-ljos h4{color:var(--ink)}.sd-n{font-weight:500;color:#b8c6dd}.sd-ljos .sd-n{color:var(--mute)}',
      '.sd-tvo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px 22px}.sd-felag{min-width:0}',
      '.sd-skrun{overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:8px;box-shadow:inset 0 0 0 1px rgba(150,185,235,.18)}.sd-ljos .sd-skrun{box-shadow:inset 0 0 0 1px var(--rule2)}',
      '.sd-t{width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums}.sd-t th{padding:6px 9px;font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;font-weight:700;color:#a9b8d0;text-align:left;white-space:nowrap}',
      '.sd-t td{padding:6px 9px;border-top:1px solid rgba(255,255,255,.08);white-space:nowrap}.sd-t .n{text-align:right}.sd-t td:first-child{white-space:normal;min-width:110px}',
      '.sd-ljos .sd-t th{color:var(--mute)}.sd-ljos .sd-t td{border-top-color:var(--rule2)}',
      '.sd-sam td{font-weight:700;border-top:2px solid rgba(255,138,31,.55)}.sd-nu td{font-weight:600;background:rgba(255,255,255,.05)}',
      '.sd-b{appearance:none;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;padding:0;margin:0}',
      '.sd-b:focus-visible,.sd-lk:focus-visible,.sd-x:focus-visible{outline:2px solid #ffb066;outline-offset:2px;border-radius:6px}',
      '@container yr (max-width:760px){.sd{margin:0 14px 12px}.sd-tvo{grid-template-columns:minmax(0,1fr)}.sd-x{width:44px;height:44px}.sd-lk,.sd-b{min-height:44px;display:inline-flex;align-items:center}}',
      '@media (pointer:coarse){.sd-x{width:44px;height:44px}.sd-lk,.sd-b{min-height:44px}}',
      '@media (max-width:760px){.sd-tvo{grid-template-columns:minmax(0,1fr)}}',
    ].join('\n');
  }

  window.Sundurlidun = { html, takki, attr, smellur, esc: esc_, css, opid, loka, S, REG, version: '2026-11-23' };
})();
