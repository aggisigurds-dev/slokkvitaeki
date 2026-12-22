/* 556-yfirsyn-log.js — undirlög Yfirsýnarinnar á Þjónustuborðinu: „Gögn" og „Kerfi" (10.12.2026).
 *
 * Agnar 10.12.2026: „bætt við takka svo það sé eins og hún snúist við eða opni á undirlagið, í svipuðu útliti, en þar
 * séu allir mælar, innsogstakkar, refresh takkar, dagsetning frá síðasta innsogi … stöðuna á öllu kerfinu,
 * gagnagrunni, tengingum". Rofinn Rekstur | Gögn | Kerfi býr í 523 (topHtml); þessi skrá teiknar lögin tvö.
 *
 * Gögnin: EITT kall, /api/kerfisyfirlit (kerfisyfirlit.cjs) — hún safnar stöðunni þjónsmegin. Hlaðið með borðinu
 * (10 mín. skyndiminni), ekki fyrst þegar lag er opnað: ljósin á rofanum og rauðu atriðin í „Þarf athygli" á
 * forsíðulaginu eiga að segja frá stoppi þótt enginn opni undirlögin.
 * Takkar: „Sækja" kallar Samstilling.keyra(id) í 420 (sömu innsog og Stjórnstöðin, engin ný leið). „Sækja allt" er
 * EIGIN listi (SAEKJA_ALLT) — ekki Samstilling.keyraAllt(), sem keyrir líka kostnaðarlestur og payday-sync-paid.
 * „Prófa" á tengingu kallar /api/kerfisheilsa?test=<id> fyrir EINA þjónustu í einu (aldrei allar: hvert próf kallar út).
 * Banki, Teya, Redder og Ajour fá aðeins hlekk: þau þurfa skrá, Admin-köku í Brunahólfi eða brúartölvu.
 * Bilað kall sýnir „ómælt" með ástæðu — aldrei 0 og aldrei grænt.
 *
 * API (523 kallar, allt varið með `window.YfirsynLog &&`): html(lag) · css() · smellur(el) · load(force) · ljos(lag) · athygli()
 */
(function () {
  'use strict';
  if (window.YfirsynLog) return;

  const NYTT = 10 * 60000;
  const BHS = 'https://brunaholf.netlify.app';
  const SAEKJA_ALLT = ['timavera', 'payday-bh', 'payday-slokk', 'postur-eldklar', 'postur-bokhald'];
  const S = { d: null, villa: null, loading: false, at: 0, bannad: false, allt: false, prof: {}, aftur: false, hl: null };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fin = x => typeof x === 'number' && isFinite(x);
  const tala = n => fin(n) ? Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '—';
  const ok = x => x && !x.omaelt;
  const k2 = x => String(x).padStart(2, '0');
  const klukka = s => { const t = new Date(s); return isNaN(t) ? '' : k2(t.getHours()) + ':' + k2(t.getMinutes()); };
  const dags = s => { const t = new Date(s); return isNaN(t) ? '' : k2(t.getDate()) + '.' + k2(t.getMonth() + 1) + '.'; };
  // „í dag 08:15" · „í gær 17:50" · „3 d. síðan (07.12.)"
  function hve(iso) {
    if (!iso) return '—';
    const d = new Date(iso); if (isNaN(d)) return '—';
    const nu = new Date();
    const dagar = Math.round((new Date(nu.getFullYear(), nu.getMonth(), nu.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    const bara = /^\d{4}-\d{2}-\d{2}$/.test(String(iso));        // dagsetning án tíma (nýjustu gögn)
    if (dagar <= 0) return 'í dag' + (bara ? '' : ' ' + klukka(iso));
    if (dagar === 1) return 'í gær' + (bara ? '' : ' ' + klukka(iso));
    return dagar + ' d. síðan (' + dags(iso) + ')';
  }
  // stutt form í þéttum töflum: „16:15" í dag, annars „í gær 17:50" / „3 d. síðan (07.12.)"
  const stutt = iso => { const h = hve(iso); return /^í dag \d/.test(h) ? h.slice(6) : h; };
  const notify = () => { try { if (window.Thjonustubord5 && Thjonustubord5.render) Thjonustubord5.render(); } catch (_) {} };
  const vandi = (kodi, texti) => { try { if (window.logProblem) window.logProblem(kodi, texti); } catch (_) {} };
  const led = (lit, titill) => '<i class="yr-led yr-led-' + (lit || 'gy') + '"' + (titill ? ' title="' + esc(titill) + '"' : '') + '></i>';
  const LITNAFN = { gr: 'í lagi', or: 'þarf að athuga', rd: 'stopp eða úrelt', gy: 'ómælt' };
  const sam = () => window.Samstilling || null;
  const samSt = id => (sam() && sam().ST && sam().ST[id]) || {};

  async function load(force) {
    if (S.bannad) return;
    if (S.loading) { if (force) S.aftur = true; return; }   // mæling á lofti: mælt aftur þegar hún klárast
    if (!force && S.at && Date.now() - S.at < NYTT) return;
    S.loading = true;
    try {
      const r = await fetch('/api/kerfisyfirlit', { credentials: 'same-origin', cache: 'no-store' });
      if (r.status === 401) S.villa = 'Innskráning vantar';
      else if (r.status === 403) { S.bannad = true; S.d = null; S.villa = null; }
      else if (!r.ok) { S.villa = 'Kerfisyfirlitið svaraði ' + r.status; vandi('kerfisyfirlit-svar', 'HTTP ' + r.status); }
      else { S.d = await r.json(); S.villa = null; }
    } catch (e) { S.villa = 'Kerfisyfirlitið náðist ekki — netið?'; vandi('kerfisyfirlit-net', String((e && e.message) || e).slice(0, 120)); }
    S.loading = false; S.at = Date.now();
    notify();
    if (S.aftur) { S.aftur = false; load(true); }
  }
  const kikja = () => { if (!S.loading && !S.bannad && (!S.at || Date.now() - S.at > NYTT)) setTimeout(() => load(), 0); };

  // Ljós lagsins á rofanum: versta staða þess. Grátt þar til mælt er eða ef kallið brást.
  // 'klara' er reiknað CLIENT-megin úr D.kerfi (þjónninn gefur ekki ljos.klara) — sama vegna heildarprósenta og klaraHtml notar.
  function ljos(lag) {
    kikja();
    if (lag === 'klara') {
      if (!S.d || !S.d.kerfi) return 'gy';
      const p = klaraMal(S.d.kerfi).pct;
      return p == null ? 'gy' : p >= 0.9 ? 'gr' : p >= 0.6 ? 'or' : 'rd';
    }
    return S.d && S.d.ljos && S.d.ljos[lag] ? S.d.ljos[lag] : 'gy';
  }
  // Rauð atriði undirlaganna fyrir „Þarf athygli" á forsíðulaginu (523 athygli()).
  function athygli() {
    const a = S.d && Array.isArray(S.d.athygli) ? S.d.athygli : [];
    return a.map(x => ({ lit: x.lit, t5: 'yr-lag', v: x.lag, t: '<b>' + esc(x.t) + '</b> ' + esc(x.u || ''), titill: (x.titill ? String(x.titill).replace(/\.+$/, '') + '. ' : '') + 'Smelltu til að opna lagið.' }));
  }

  /* ── smáhlutir ─────────────────────────────────────────────────────────────── */
  // Litlar línu-teiknaðar íkonur í kortahausum (17.12.2026, Agnar: „aðeins meira töff og skipulagt") — sami stíll og
  // .yr-ic annars staðar á röndinni (stroke=currentColor, 24×24 viðmið). Hreint skraut — engin merking í sjálfu sér.
  const ICO = {
    puls: '<path d="M3 12h3.2l1.8-5.5L12 19l2-9 1.6 2.5H21"/>',
    kvittun: '<path d="M6 2.5h12v18.5l-2.5-1.7-2.5 1.7-2.5-1.7-2.5 1.7-2-1.7V2.5z"/><path d="M9 7.5h6M9 11h6M9 14.5h4"/>',
    kort: '<rect x="2.3" y="5" width="19.4" height="14" rx="2.2"/><path d="M2.3 9.8h19.4"/>',
    klukka: '<circle cx="12" cy="12.5" r="8.7"/><path d="M12 7.3v5.6l3.6 2.4"/>',
    umslag: '<rect x="2.3" y="4.8" width="19.4" height="14.4" rx="2"/><path d="m3 6.6 9 7 9-7"/>',
    endurtaka: '<path d="M20.5 12a8.5 8.5 0 1 1-2.8-6.3"/><path d="M20.8 2.6v5.4h-5.4"/>',
    tengi: '<path d="M9 2.3v5.4M15 2.3v5.4M6.6 7.7h10.8v3a5.4 5.4 0 0 1-10.8 0v-3z"/><path d="M12 16.1v5.6"/>',
    vel: '<rect x="2.3" y="3.2" width="19.4" height="6.6" rx="1.6"/><rect x="2.3" y="13.6" width="19.4" height="6.6" rx="1.6"/><path d="M6 6.5h.01M6 16.9h.01"/>',
    db: '<ellipse cx="12" cy="5.3" rx="8" ry="2.7"/><path d="M4 5.3v13.4c0 1.5 3.6 2.7 8 2.7s8-1.2 8-2.7V5.3"/><path d="M4 12c0 1.5 3.6 2.7 8 2.7s8-1.2 8-2.7"/>',
    bok: '<path d="M4.3 4.2h11a2 2 0 0 1 2 2v13.6H6.3a2 2 0 0 1-2-2V4.2z"/><path d="M7.8 9h6.5M7.8 12.8h6.5"/>',
    skot: '<circle cx="12" cy="12" r="8.7"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>',
    folk: '<circle cx="12" cy="8" r="3.9"/><path d="M4.6 20.5c0-3.8 3.3-6.6 7.4-6.6s7.4 2.8 7.4 6.6"/>',
    net: '<circle cx="5.3" cy="7" r="2.1"/><circle cx="18.7" cy="7" r="2.1"/><circle cx="12" cy="17.5" r="2.1"/><path d="M7 8.3 10.4 15.7M17 8.3 13.6 15.7"/>',
    leit: '<circle cx="10.3" cy="10.3" r="6.6"/><path d="m20 20-4.3-4.3"/>',
    bot: '<rect x="4.5" y="8.5" width="15" height="10" rx="2.6"/><path d="M12 8.5V5"/><circle cx="12" cy="3.6" r="1.1"/><path d="M8.5 13.2h.01M15.5 13.2h.01" stroke-width="2.6"/>',
  };
  const ic = n => ICO[n] ? '<svg class="yr-ic" viewBox="0 0 24 24">' + ICO[n] + '</svg>' : '';
  // opt: { ic: 'lykill í ICO', cls: 'auka css klasi á kortið' } — valfrjálst, öll fyrri köll (4 viðföng) óbreytt.
  const kort = (titill, haegri, inni, fotur, opt) => { opt = opt || {};
    return '<div class="yr-k yr-lk6' + (opt.cls ? ' ' + opt.cls : '') + '"><span class="yr-kl">' + (opt.ic ? ic(opt.ic) : '') + esc(titill) + (haegri ? '<em>' + haegri + '</em>' : '') + '</span>' + inni +
    (fotur ? '<span class="yr-kf">' + fotur + '</span>' : '') + '</div>'; };
  const omaeltKort = (titill, x) => kort(titill, '', '<span class="yr-ks">ómælt</span>', led('or') + esc((x && x.omaelt) || 'heimild svaraði ekki'));
  // Ein lína: ljós · heiti + undirlína · gildi hægra megin · (takki)
  const lina = (lit, heiti, undir, haegri, takki, titill) => '<div class="yr-li"' + (titill ? ' title="' + esc(titill) + '"' : '') + '>' + led(lit, LITNAFN[lit]) +
    '<span class="yr-lt"><b>' + heiti + '</b>' + (undir ? '<i>' + undir + '</i>' : '') + '</span>' +
    (haegri ? '<span class="yr-lh">' + haegri + '</span>' : '') + (takki || '') + '</div>';
  // „Sækja"-takki: staðan (sæki… / ✓ / villa) kemur úr Samstilling.ST í 420.
  function samTakki(id, texti) {
    if (!sam()) return '';
    const st = samSt(id);
    return '<button type="button" class="yr-lb' + (st.keyrir ? ' yr-lb-a' : '') + '" data-t5="yr-sam" data-id="' + esc(id) + '"' + (st.keyrir || S.allt ? ' disabled' : '') +
      ' title="' + esc(st.villa ? 'Síðasta tilraun brást: ' + st.villa : 'Sækja núna') + '">' + (st.keyrir ? 'Sæki…' : (texti || 'Sækja')) + '</button>';
  }
  const samUndir = (id, annars) => { const st = samSt(id); return st.villa ? '<u class="yr-lv">brást: ' + esc(st.villa) + '</u>' : st.keyrir ? esc(st.skilabod || 'sæki…') : (st.skilabod && /^✓/.test(st.skilabod) ? esc(st.skilabod) : annars); };
  const hlekkur = (slod, texti, titill) => '<a class="yr-lb yr-lb-h" href="' + esc(slod) + '" target="_blank" rel="noopener" title="' + esc(titill || '') + '">' + esc(texti) + ' ↗</a>';

  /* ── mælar, kvarðar og gröf (10.12.2026, Agnar: „rennur allt svo saman í bara eins lista, mættir alveg sýna meira,
   *    graphs, mæla, kvarða") ─ sömu form og forsíðulagið í 523: bogamælir Ársþjónustunnar, sívalningssúlur „Greitt inn",
   *    staflastika. Ekkert hreyfist: 368 endurskrifar innerHTML við hverja teikningu og hreyfing myndi spilast aftur. ── */
  const BOGALIT = { gr: 'url(#yrArc)', or: '#ff9a3d', rd: '#f87171', gy: '#9fb0cc' };
  // Bogamælir: p = 0..1, lit ræður lit bogans, midja = stóra talan, undir = litla heitið
  function bogi(p, lit, midja, undir) {
    const f = fin(p) ? Math.max(0, Math.min(1, p)) : 0, h = Math.PI * (1 - f);
    const kx = (58 + 46 * Math.cos(h)).toFixed(1), ky = (58 - 46 * Math.sin(h)).toFixed(1), c = BOGALIT[lit] || BOGALIT.gy;
    return '<div class="yr-gauge yr-lbg yr-lbg-' + (lit || 'gy') + '"><svg viewBox="0 0 116 66" aria-hidden="true">' +
      '<path d="M5.0 58.0L0.0 58.0M7.6 41.6L4.7 40.7M15.1 26.8L12.7 25.1M26.8 15.1L25.1 12.7M41.6 7.6L40.7 4.7M58.0 5.0L58.0 0.0M74.4 7.6L75.3 4.7M89.2 15.1L90.9 12.7M100.9 26.8L103.3 25.1M108.4 41.6L111.3 40.7M111.0 58.0L116.0 58.0" stroke="rgba(200,215,240,.45)" stroke-width="1.2" stroke-linecap="round"/>' +
      '<path d="M12 58 A46 46 0 0 1 104 58" fill="none" stroke="rgba(0,0,0,.62)" stroke-width="15" stroke-linecap="round"/>' +
      '<path d="M12 58 A46 46 0 0 1 104 58" fill="none" stroke="rgba(160,190,235,.22)" stroke-width="9" stroke-linecap="round"/>' +
      (fin(p) ? '<path d="M12 58 A46 46 0 0 1 104 58" fill="none" stroke="' + c + '" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="' + (f * 100).toFixed(1) + ' 100"/>' +
        '<circle cx="' + kx + '" cy="' + ky + '" r="6.2" fill="url(#yrKnob)" stroke="rgba(0,0,0,.4)" stroke-width=".8"/>' : '') +
      '</svg><span class="yr-gv">' + midja + '</span><span class="yr-gs">' + esc(undir || '') + '</span></div>';
  }
  // Kvarði: f = staða merkisins 0..1 · lit = litur merkisins · svaedi = [gult frá, rautt frá] (0..1) eða null = hlutlaus
  // kvarði (reglan um ferskleika býr annars staðar; hér er aðeins sýnt HVAR á kvarðanum gildið er).
  function kvardi(f, lit, svaedi, titill) {
    const x = fin(f) ? Math.max(0, Math.min(1, f)) : null;
    const z = svaedi ? 'linear-gradient(90deg,rgba(34,197,94,.5) 0 ' + (svaedi[0] * 100).toFixed(1) + '%,rgba(242,193,78,.5) ' + (svaedi[0] * 100).toFixed(1) + '% ' + (svaedi[1] * 100).toFixed(1) + '%,rgba(248,113,113,.55) ' + (svaedi[1] * 100).toFixed(1) + '% 100%)' : '';
    return '<span class="yr-kv' + (svaedi ? '' : ' yr-kv-h') + '"' + (z ? ' style="background:' + z + '"' : '') + (titill ? ' title="' + esc(titill) + '"' : '') + '>' +
      (x == null ? '' : '<i class="yr-led-' + (lit || 'gy') + '" style="left:' + (4 + x * 92).toFixed(1) + '%"></i>') + '</span>';
  }
  // gildi + kvarði hægra megin í línu
  const kvLina = (texti, f, lit, svaedi, titill) => '<span class="yr-lq">' + kvardi(f, lit, svaedi, titill) + '<small>' + texti + '</small></span>';
  // Súlur: gildi (null = ómælt), merki undir, síðasta súlan er „núna" (appelsínugul, ókláruð). villur = rauður depill á súlu.
  function sulur(gildi, merki, o) {
    o = o || {};
    const max = Math.max(1, ...gildi.map(v => fin(v) ? v : 0)), sid = gildi.length - 1;
    return '<div class="yr-lch"><div class="yr-bars">' + gildi.map((v, i) => '<div class="' + (i === sid ? 'yr-nu' : '') + '" title="' + esc((o.titlar ? o.titlar[i] : merki[i]) + ': ' + (fin(v) ? tala(v) : 'ómælt') + (o.eining ? ' ' + o.eining : '') + (o.villur && o.villur[i] ? ' · ' + o.villur[i] + ' brugðust' : '') + (i === sid && o.nuna ? ' (' + o.nuna + ')' : '')) + '">' +
        (o.villur && o.villur[i] ? '<u class="yr-bv"></u>' : '') + '<i style="height:' + (fin(v) ? Math.max(v ? 6 : 0, v / max * 100).toFixed(1) : 0) + '%"></i></div>').join('') + '</div>' +
      '<div class="yr-mo">' + gildi.map((v, i) => '<span class="' + (i === sid ? 'yr-nu' : '') + '"><b>' + (fin(v) ? tala(v) : '—') + '</b>' + esc(merki[i]) + '</span>').join('') + '</div></div>';
  }
  // Smásúlur í línu (póstar á dag)
  function smasulur(gildi, titill) {
    if (!Array.isArray(gildi)) return '';
    const max = Math.max(1, ...gildi);
    return '<span class="yr-sp" title="' + esc(titill) + '">' + gildi.map((v, i) => '<i' + (i === gildi.length - 1 ? ' class="yr-nu"' : '') + ' style="height:' + Math.max(v ? 14 : 5, v / max * 100).toFixed(0) + '%"></i>').join('') + '</span>';
  }
  // Staflastika: [{n, kl, t}] — kl er yr-s-* flokkur
  function stafli(hlutar, aria) {
    const alls = hlutar.reduce((a, x) => a + (x.n || 0), 0) || 1;
    return '<span class="yr-sb yr-sb-l" role="img" aria-label="' + esc(aria || '') + '">' + hlutar.filter(x => x.n > 0).map(x => '<i class="' + x.kl + '" style="width:' + (x.n / alls * 100).toFixed(1) + '%" title="' + esc(x.t + ': ' + x.n) + '"></i>').join('') + '</span>';
  }
  const skyring = hlutar => '<div class="yr-lsk">' + hlutar.map(x => '<span>' + led(x.led) + esc(x.t) + ' <b>' + tala(x.n) + '</b></span>').join('') + '</div>';
  // Framvindulína: heiti · stika · n / af. Smellur (hl) opnar listann yfir þá sem vantar atriðið.
  const framv = (heiti, n, af, titill, hl) => {
    const inn = '<span>' + esc(heiti) + '</span><span class="yr-bar' + (af && n >= af ? ' yr-bar-gr' : '') + '"><i style="width:' + (af ? Math.round(n / af * 100) : 0) + '%"></i></span><b>' + tala(n) + '<small> / ' + tala(af) + '</small></b>';
    const opid = S.hl && S.hl.atriði === hl;
    if (!hl) return '<div class="yr-fv"' + (titill ? ' title="' + esc(titill) + '"' : '') + '>' + inn + '</div>';
    return '<button type="button" class="yr-fv yr-fv-hn' + (opid ? ' yr-fv-on' : '') + '" data-t5="yr-hl" data-hl="' + esc(hl) + '" title="' + esc(titill || heiti) + ' — smelltu til að sjá hverjir vantar">' + inn + '</button>';
  };
  // Ljósaröð: eitt ljós per atriði (gagnalind, hólf, keyrsla)
  const ljosarod = (heiti, atr) => { const gr = atr.filter(x => x.lit === 'gr').length; return '<div class="yr-lr2"><span>' + esc(heiti) + '</span><span class="yr-lrd">' + atr.map(x => '<i class="yr-led yr-led-' + (x.lit || 'gy') + '" title="' + esc(x.t + ' — ' + LITNAFN[x.lit || 'gy']) + '"></i>').join('') + '</span><b>' + gr + '<small> / ' + atr.length + '</small></b></div>'; };
  const VIKUD = ['sun', 'mán', 'þri', 'mið', 'fim', 'fös', 'lau'];
  const vikud = d => { const t = new Date(d + 'T12:00:00Z'); return isNaN(t) ? '' : VIKUD[t.getUTCDay()]; };
  const brunnur = (vinstri, haegri) => '<div class="yr-ars yr-lars">' + vinstri + '<div class="yr-rt">' + haegri + '</div></div>';

  /* ── LAG 2: GÖGN OG INNSOG ─────────────────────────────────────────────────── */
  function lindLina(l, takki, id) {
    if (!l) return lina('gy', 'ómælt', 'heimild vantar í svarið', '', '');
    if (l.omaelt) return lina('gy', esc(l.heiti), esc(l.omaelt), 'ómælt', takki);
    const undir = (l.nyjast ? 'gögn ' + hve(l.nyjast) + ' · ' : '') + 'sótt ' + hve(l.samstillt);
    // hlutlaus aldurskvarði 0–7 dagar: sýnir hvar lindin stendur; liturinn er úrskurður data-sources-status
    return lina(l.lit, esc(l.heiti), id ? samUndir(id, undir) : undir, fin(l.aldur) ? kvLina(l.aldur + ' d.', l.aldur / 7, l.lit, null, 'Aldur nýjustu gagna á kvarðanum 0–7 dagar') : '', takki, l.skyring);
  }
  function gognHtml(g) {
    const L = Array.isArray(g.lindir) ? g.lindir : null;
    const lind = k => L ? L.find(x => x.key === k) : null;
    const K = Array.isArray(g.keyrslur) ? g.keyrslur : null;
    const keyr = j => K ? K.find(x => x.job === j) : null;
    const keyrLina = (j, takki, id) => { const k = keyr(j); if (!k) return ''; const u = (id === 'payday-greitt' ? 'greiddar kröfur merktar · ' : '') + esc(k.aetlun) + (k.stada && !/^(success|ok)$/i.test(k.stada) ? ' · <u class="yr-lv">' + esc(k.stada) + '</u>' : ''); return lina(k.lit, id === 'payday-greitt' ? 'Payday greitt · Slökkvitæki' : esc(k.heiti), id ? samUndir(id, u) : u, hve(k.sidast), takki || ''); };
    const lindirKort = (titill, inni, fotur, icoKey, cls) => L ? kort(titill, '', '<div class="yr-ll">' + inni + '</div>', fotur, { ic: icoKey, cls: cls }) : omaeltKort(titill, g.lindir);

    const timar = lindirKort('Tímar, verk og efni',
      lindLina(lind('timavera'), samTakki('timavera'), 'timavera') + lindLina(lind('ajour'), hlekkur(BHS + '/#ajour', 'Opna', 'Ajour á ekkert API: brúartölvan sækir. Opna Ajour-síðuna í Brunahólfi.')) +
      lindLina(lind('redder'), hlekkur(BHS + '/#dagurinn', 'Opna', 'Redder er lesið af brúartölvunni og úr Drive. Opna Daginn í Brunahólfi.')),
      led('gr') + 'Tímavera: skýið á 2 klst. fresti<s>|</s>Ajour og Redder: brúartölva', 'klukka');
    const st = samSt('kostnadur');
    const reikn = lindirKort('Reikningar og kröfur',
      lindLina(lind('invoices'), samTakki('payday-bh'), 'payday-bh') + lindLina(lind('payday-sl'), samTakki('payday-slokk'), 'payday-slokk') +
      keyrLina('payday-sync-cron', samTakki('payday-greitt', 'Merkja'), 'payday-greitt') +
      (sam() ? lina(st.villa ? 'rd' : 'gy', 'Kostnaður úr pósti', samUndir('kostnadur', 'viðhengi úr eldklar@ lesin og flokkuð'), st.tima ? hve(st.tima) : '', samTakki('kostnadur', 'Lesa')) : ''),
      'Payday greitt og Kostnaður eru ekki í „Sækja allt"', 'kvittun');
    const banki = lindirKort('Banki og kort',
      lindLina(lind('bank'), '') + lindLina(lind('islandsbanki'), '') + lindLina(lind('teya'), ''),
      hlekkur(BHS + '/#dagurinn', 'Setja inn yfirlit', 'Bankayfirlit og Teya-skýrslur eru settar inn sem skrá í Bókhaldi Brunahólfs. Opna Daginn.'), 'kort');

    const P = g.postholf || [];
    const D7 = Array.isArray(g.dagar) ? g.dagar : [];
    const postAlls = P.every(p => Array.isArray(p.dag)) ? P.reduce((a, p) => a + p.dag.reduce((x, y) => x + y, 0), 0) : null;
    const postur = kort('Pósthólf', postAlls == null ? P.length + ' hólf' : tala(postAlls) + ' póstar á 7 d.', '<div class="yr-ll">' + P.map(p => {
      const undir = (p.leid === 'gmail' ? 'Gmail · skýið' : 'Thunderbird · brúartölvur') + (p.merki ? ' · ' + esc(p.merki) : '') +
        ' · lesið ' + hve(p.lesid || p.bru_sidast) + (p.tengt === false ? ' · <u class="yr-lv">ótengt</u>' : '');
      const n7 = Array.isArray(p.dag) ? p.dag.reduce((x, y) => x + y, 0) : null;
      return lina(p.lit, esc(p.netfang), p.sam ? samUndir(p.sam, undir) : undir,
        '<span class="yr-lq">' + smasulur(p.dag, 'Póstar á dag síðustu 7 daga: ' + (p.dag || []).join(' · ') + ' (alls ' + n7 + ')') + '<small>' + (p.nyjast ? hve(p.nyjast) : (fin(p.aldur) ? p.aldur + ' d.' : '—')) + '</small></span>',
        p.sam ? samTakki(p.sam, 'Lesa') : '', 'Nýjasti póstur ' + hve(p.nyjast || p.lesid));
    }).join('') + '</div>', 'Súlur: póstar á dag í 7 daga<s>|</s>Thunderbird-hólfin les brúin sjálf', { ic: 'umslag' });

    // Sjálfvirkar keyrslur: súlur á dag + þétt tafla (ljós · heiti · síðast). Enginn skrunlisti.
    const KD = Array.isArray(g.keyrslur_dag) ? g.keyrslur_dag : null;
    let keyrslur;
    if (!K) keyrslur = omaeltKort('Sjálfvirkar keyrslur', g.keyrslur);
    else {
      const kAlls = KD ? KD.reduce((a, x) => a + (x.n || 0), 0) : null, kVill = KD && KD.every(x => fin(x.villur)) ? KD.reduce((a, x) => a + x.villur, 0) : null;
      keyrslur = kort('Sjálfvirkar keyrslur', K.filter(k => k.lit === 'gr').length + ' / ' + K.length + ' á áætlun',
        (KD ? '<div class="yr-row"><span class="yr-kn">' + tala(kAlls) + '<small>keyrslur á 7 d.</small></span>' +
            (kVill == null ? '' : '<span class="yr-kp ' + (kVill ? 'yr-r' : 'yr-g') + '">' + (kVill ? kVill + (kVill === 1 ? ' brást' : ' brugðust') : 'engin brást') + '</span>') + '</div>' +
            sulur(KD.map(x => x.n), KD.map(x => vikud(x.d)), { villur: KD.map(x => x.villur), eining: 'keyrslur', nuna: 'dagurinn ekki búinn', titlar: KD.map(x => vikud(x.d) + ' ' + dags(x.d + 'T12:00:00Z')) })
          : '<span class="yr-ks">' + led('gy') + 'Keyrslur á dag: ' + esc((g.keyrslur_dag && g.keyrslur_dag.omaelt) || 'ómælt') + '</span>') +
        '<div class="yr-kt">' + K.map(k => '<span title="' + esc(k.heiti + ' · ' + k.aetlun + (k.hvar === 'brú' ? ' · brúartölva' : '') + ' · ' + (k.stada ? 'síðasta staða: ' + k.stada : 'engin keyrsla skráð')) + '">' + led(k.lit, LITNAFN[k.lit]) + '<b>' + esc(k.heiti) + '</b><em>' + stutt(k.sidast) + '</em></span>').join('') + '</div>', '', { ic: 'endurtaka' });
    }

    // Gagnastaða: einn mælir yfir allt lagið + eitt ljós per atriði
    const allir = [].concat(L ? L.map(x => ({ lit: x.lit, t: x.heiti })) : [], P.map(x => ({ lit: x.lit, t: x.netfang })), K ? K.map(x => ({ lit: x.lit, t: x.heiti })) : []);
    const tel = lit => allir.filter(x => x.lit === lit).length, nGr = tel('gr'), nOr = tel('or'), nRd = tel('rd'), nGy = tel('gy');
    const elsta = L ? L.filter(x => fin(x.aldur)).sort((a, b) => b.aldur - a.aldur)[0] : null;
    // 17.12.2026 (Agnar: „aðeins meira töff og skipulagt", en halda þétt): Gagnastaða er mikilvægasta kortið í
    // laginu og fær gyllta rönd (.yr-k-top) + íkonu til að skera sig úr — en stendur áfram í 3-dálka röðinni svo
    // hæðin vex ekki (full breidd var reynd og bætti 125 px hæð við án þess að bæta neinu við innihaldið).
    const stada = kort('Gagnastaða', allir.length + ' atriði vöktuð',
      brunnur(bogi(allir.length ? nGr / allir.length : null, nRd ? 'rd' : nOr ? 'or' : 'gr', allir.length ? Math.round(nGr / allir.length * 100) + '<small>%</small>' : '—', 'í lagi'),
        '<span class="yr-kn">' + nGr + '<small>/ ' + allir.length + '</small></span>' +
        (elsta ? '<span class="yr-ks">elst: <b>' + esc(elsta.heiti) + '</b> ' + elsta.aldur + ' d.</span>' : '')) +
      stafli([{ n: nGr, kl: 'yr-s-gr', t: 'Í lagi' }, { n: nOr, kl: 'yr-s-am', t: 'Þarf að athuga' }, { n: nRd, kl: 'yr-s-rd', t: 'Stopp eða úrelt' }, { n: nGy, kl: 'yr-s-gy', t: 'Ómælt' }], 'Staða vaktaðra atriða') +
      skyring([{ led: 'gr', t: 'í lagi', n: nGr }, { led: 'or', t: 'athuga', n: nOr }, { led: 'rd', t: 'stopp', n: nRd }].concat(nGy ? [{ led: 'gy', t: 'ómælt', n: nGy }] : [])) +
      '<div class="yr-ll">' + (L ? ljosarod('Gagnalindir', L.map(x => ({ lit: x.lit, t: x.heiti }))) : '') + ljosarod('Pósthólf', P.map(x => ({ lit: x.lit, t: x.netfang }))) + (K ? ljosarod('Keyrslur', K.map(x => ({ lit: x.lit, t: x.heiti }))) : '') + '</div>',
      'Eitt ljós per atriði · haltu yfir til að sjá heitið', { ic: 'puls', cls: 'yr-k-top' });

    const gamalt = [].concat(L ? L.filter(x => x.lit === 'rd' || x.lit === 'or') : []).map(x => '<span class="yr-ach">' + led(x.lit) + '<b>' + esc(x.heiti) + '</b> ' + (fin(x.aldur) ? x.aldur + ' d.' : '') + '</span>').join('');
    const allt = sam() ? '<button type="button" class="yr-lb yr-lb-s' + (S.allt ? ' yr-lb-a' : '') + '" data-t5="yr-sam-allt"' + (S.allt || SAEKJA_ALLT.some(id => samSt(id).keyrir) ? ' disabled' : '') +
      ' title="Tímavera (30 d.), Payday Brunahólfs, Payday Slökkvitækja og Gmail-hólfin tvö — eitt í einu. Ekki banki, Teya, Redder, Ajour, kostnaður né greiðslumerking.">' + (S.allt ? 'Sæki allt…' : 'Sækja allt') + '</button>' : '';
    // 13.12.2026 (Agnar: „færa til að skipuleggja betur"): það sem þarf að gera (gamalt eða úrelt + Sækja allt) efst, síðan
    // staðan, reikningar og banki; keyrslurnar og pósthólfin (skrár til uppflettingar) neðar.
    return '<div class="yr-foot yr-lf"><div class="yr-fl"><span class="yr-kl yr-fk">Gamalt eða úrelt</span><div class="yr-rail">' + (gamalt || '<span class="yr-ks">Allar gagnalindir ferskar</span>') + '</div></div>' +
      '<div class="yr-fl yr-lfh">' + allt + '</div></div>' +
      '<div class="yr-grid yr-lg">' + stada + reikn + banki + timar + postur + keyrslur + '</div>';
  }

  /* ── LAG 3: KERFI ──────────────────────────────────────────────────────────── */
  // Gangur bókhaldsins: sömu tölur og „Gangurinn" í Bókhaldi Brunahólfs, bæði félög hlið við hlið (aldrei lögð saman),
  // og breytingin frá núllpunktinum (fyrsta mæling sögunnar, 10.12.2026).
  const mkr = n => fin(n) ? (n / 1e6).toFixed(1).replace('.', ',') : '—';
  const formerki = (n, eining) => (n > 0 ? '+' : n < 0 ? '−' : '±') + String(Math.abs(Math.round(n * 10) / 10)).replace('.', ',') + (eining || '');
  function bokhaldHtml(b) {
    if (!ok(b)) return '<div class="yr-lbreid">' + omaeltKort('Bókhald · gangurinn', b) + '</div>';
    const saga = Array.isArray(b.saga) ? b.saga : null, null0 = saga && saga[0];
    const felag = f => {
      if (!f.faerslur) return '<div class="yr-lbf"><span class="yr-lbh">' + esc(f.heiti) + '</span><span class="yr-ks">Ekkert bankayfirlit lesið inn fyrir ' + esc(b.ar) + '.</span></div>';
      const n0 = null0 && null0[f.felag], rod = saga ? saga.filter(x => x[f.felag] && fin(x[f.felag].pct_kr)) : [];
      const fra = saga && saga.length > 1 && n0 && fin(n0.pct_kr) && fin(f.pct_kr) ? { pct: f.pct_kr - n0.pct_kr, skjol: f.parad.n - n0.parad_n, vantar: f.vantar.n - n0.vantar_n } : null;
      const totKr = f.alls.kr || 1;
      const rad = (lit, heiti, x) => {
        const p = Math.round((x.kr || 0) / totKr * 100);
        return '<tr><td class="yr-tb-n">' + led(lit) + esc(heiti) + '</td>' +
          '<td class="yr-tb-b"><span class="yr-bar' + (lit === 'gr' ? ' yr-bar-gr' : '') + '"><i style="width:' + p + '%"></i></span></td>' +
          '<td class="yr-tb-v">' + tala(x.n) + '</td>' +
          '<td class="yr-tb-e"><b>' + mkr(x.kr) + '</b><small> m</small></td></tr>';
      };
      return '<div class="yr-lbf yr-ktbl-box">' +
        '<div class="yr-ktbl-bh"><b>' + esc(f.heiti) + '</b><span>' + tala(f.parad.n) + ' / ' + tala(f.alls.n) + ' útborg.</span>' +
          (rod.length > 1 ? smasulur(rod.slice(-14).map(x => x[f.felag].pct_kr), 'Tilbúið % eftir dögum') : '') + '</div>' +
        '<div class="yr-ktbl-bm">' +
          '<span class="yr-ktbl-pct">' + (fin(f.pct_kr) ? f.pct_kr + '%' : '—') + '<small> tilbúið</small></span>' +
          '<span class="yr-ktbl-kr"><b>' + mkr(f.parad.kr) + '</b><small> / ' + mkr(f.alls.kr) + ' m.kr</small></span>' +
          (fra ? '<span class="yr-kp ' + (fra.pct > 0 ? 'yr-g' : 'yr-a') + '" title="Breyting frá ' + esc(dags(null0.d + 'T12:00:00Z')) + ': ' + formerki(fra.skjol) + ' skjöl, ' + formerki(fra.vantar) + ' vantar">' + formerki(fra.pct, ' %-stig') + '</span>' : '') +
        '</div>' +
        stafli([{ n: f.parad.kr, kl: 'yr-s-gr', t: 'Skjal tengt (kr.)' }, { n: f.tillaga.kr, kl: 'yr-s-am', t: 'Tillögur (kr.)' }, { n: f.skyring.kr, kl: 'yr-s-b2', t: 'Þarf skýringu (kr.)' }, { n: f.vantar.kr, kl: 'yr-s-rd', t: 'Vantar skjal (kr.)' }], 'Útborganir eftir stöðu skjals') +
        '<table class="yr-tbl"><tbody>' +
          rad('gr', 'Skjal tengt', f.parad) + rad('am', 'Tillögur', f.tillaga) + rad('bl', 'Þarf skýringu', f.skyring) + rad('rd', 'Vantar skjal', f.vantar) +
        '</tbody></table></div>';
    };
    return '<div class="yr-lbreid">' + kort('Bókhald · gangurinn ' + esc(b.ar), 'eftir upphæð',
      '<div class="yr-lb2">' + b.felog.map(felag).join('') + '</div>',
      led('gr') + 'tilbúið = útborgun með tengt skjal<s>|</s>' + (saga ? 'mælt daglega frá ' + esc(dags(null0.d + 'T12:00:00Z')) + ' · ' + saga.length + ' mæl.' : 'saga ómæld') +
      '<a class="yr-lnk" href="' + BHS + '/#bokhald" target="_blank" rel="noopener">Opna Bókhald ↗</a>', { ic: 'bok' }) + '</div>';
  }

  // Gangur gagnagrunnsins (Agnar 11.12.2026) — þétt yfirlittafla
  function gagnagrunnurHtml(gg) {
    if (!ok(gg) || !Array.isArray(gg.ar)) return '<div class="yr-lbreid">' + omaeltKort('Gagnagrunnur · gangurinn', gg) + '</div>';
    const A = gg.ar.filter(x => x.excel_reikn > 0);
    if (!A.length) return '<div class="yr-lbreid">' + omaeltKort('Gagnagrunnur · gangurinn', { omaelt: 'engin ár með gögnum' }) + '</div>';
    const p = (a, b) => b > 0 ? Math.round(a / b * 100) : null;
    const v = A[A.length - 1];
    const tP = p(v.kerfi_tengt, v.kerfi_reikn);
    const exAlls = A.reduce((s, x) => s + x.excel_reikn, 0), kAlls = A.reduce((s, x) => s + x.kerfi_reikn, 0);
    const vantarAlls = A.reduce((s, x) => s + x.vantar_i_kerfi, 0), daudir = A.reduce((s, x) => s + x.hlekkir_daudir, 0);
    const kTot = v.kerfi_reikn || 1;
    const tegRad = (lit, heiti, n) => {
      const pct = Math.round((n || 0) / kTot * 100);
      return '<tr><td class="yr-tb-n">' + led(lit) + esc(heiti) + '</td>' +
        '<td class="yr-tb-b"><span class="yr-bar' + (lit === 'gr' ? ' yr-bar-gr' : '') + '"><i style="width:' + pct + '%"></i></span></td>' +
        '<td class="yr-tb-e"><b>' + tala(n) + '</b></td><td class="yr-tb-p">' + pct + '%</td></tr>';
    };

    const vinstri = '<div class="yr-lbf yr-ktbl-box">' +
      '<div class="yr-ktbl-bh"><b>Árið ' + esc(v.ar) + '</b><span>' + tala(v.kerfi_tengt) + ' / ' + tala(v.kerfi_reikn) + ' tengd</span></div>' +
      '<div class="yr-ktbl-bm">' +
        '<span class="yr-ktbl-pct">' + (tP == null ? '—' : tP + '%') + '<small> tengt</small></span>' +
        '<span class="yr-ktbl-kr"><b>' + tala(v.kerfi_reikn) + '</b><small> reikningar</small></span>' +
        (v.vantar_i_kerfi ? '<span class="yr-kp yr-r">' + tala(v.vantar_i_kerfi) + ' vantar</span>' : '<span class="yr-kp yr-g">allt komið inn</span>') +
      '</div>' +
      stafli([{ n: v.k_uttekt, kl: 'yr-s-gr', t: 'Úttektir' }, { n: v.k_brunak, kl: 'yr-s-b2', t: 'Brunakerfi' }, { n: v.k_bud, kl: 'yr-s-am', t: 'Búðarsala' }, { n: v.k_ovisst, kl: 'yr-s-gy', t: 'Óvíst' }], 'Reikningar ' + v.ar + ' í kerfinu eftir tegund') +
      '<table class="yr-tbl"><tbody>' +
        tegRad('gr', 'Úttektir', v.k_uttekt) + tegRad('bl', 'Brunakerfi', v.k_brunak) + tegRad('am', 'Búðarsala', v.k_bud) + tegRad('gy', 'Óvíst', v.k_ovisst) +
      '</tbody></table></div>';

    const arRows = A.map(x => {
      const pct = x.excel_reikn ? Math.min(100, Math.round(x.kerfi_reikn / x.excel_reikn * 100)) : 0;
      return '<tr title="' + esc(x.ar + ': ' + x.kerfi_reikn + ' af ' + x.excel_reikn + ' Excel-reikningum · ' + x.vantar_i_kerfi + ' vantar') + '">' +
        '<td class="yr-tb-y">' + esc(String(x.ar)) + '</td>' +
        '<td class="yr-tb-b"><span class="yr-bar' + (x.kerfi_reikn >= x.excel_reikn ? ' yr-bar-gr' : '') + '"><i style="width:' + pct + '%"></i></span></td>' +
        '<td class="yr-tb-v">' + tala(x.kerfi_reikn) + '<small> / ' + tala(x.excel_reikn) + '</small></td>' +
        '<td class="yr-tb-p">' + (x.excel_reikn ? Math.round(x.kerfi_reikn / x.excel_reikn * 100) + '%' : '—') + '</td></tr>';
    }).join('');
    const haegri = '<div class="yr-lbf yr-ktbl-box">' +
      '<div class="yr-ktbl-bh"><b>Excel → kerfi</b><span>' + tala(kAlls) + ' / ' + tala(exAlls) + ' reikningar</span></div>' +
      '<div class="yr-ktbl-bm">' +
        '<span class="yr-ktbl-kr"><b>' + tala(vantarAlls) + '</b><small> vantar alls</small></span>' +
        (daudir ? '<span class="yr-kp yr-r">' + tala(daudir) + ' dauðir hlekkir</span>' : '<span class="yr-kp yr-g">engir dauðir</span>') +
      '</div>' +
      '<table class="yr-tbl"><thead><tr><th>Ár</th><th>Framvinda</th><th class="yr-tb-r">Komið / Excel</th><th class="yr-tb-r">%</th></tr></thead>' +
      '<tbody>' + arRows + '</tbody></table></div>';

    return '<div class="yr-lbreid">' + kort('Gagnagrunnur · gangurinn', 'Stólpi → kerfi',
      '<div class="yr-lb2">' + vinstri + haegri + '</div>',
      led(tP != null && tP >= 90 ? 'gr' : 'or') + 'tengt = reikningur í kerfinu með skjal eða tæki tengt<s>|</s>gloppan er að mestu búðarsala (úttektir ~89% inni)' +
      '<a class="yr-lnk" href="' + BHS + '/#gagnagrunnur" target="_blank" rel="noopener">Opna Gagnagrunn ↗</a>', { ic: 'db' }) + '</div>';
  }

  /* ── LAG 4: KLÁRA — allt sem á eftir að fylla inn til að klára kerfið ────────── */
  // Agnar 11.12.2026 (beiðni #34): „4. flipann þarna sem samantekt yfir allt sem ég er að reyna að filla inn til að klára
  // kerfið almennilega." SAMSETNING úr gögnum sem eru ÞEGAR í D.kerfi (gagnagrunnur, minni, hunter, lotur) — engin ný SQL.
  // Hver braut: búið / alls + hve mikið er eftir. Heildarprósentan er VEGIN — gagnagrunnurinn (reikningar í kerfið) er
  // aðalverkið (×3), kúnnaminni ×2, sölulisti ×1, lotur ×1. „atriði eftir" = vantandi reikningar + dauðir hlekkir + félög án
  // færslu + óútfylltir sölulista-reitir + lotur án skráningar. Hver braut varin: ómæld braut telur hvorki í prósentu né
  // fjölda (sést ekki, hrynur ekki). Þetta er roll-up af því sem Gögn/Kerfi sýna þegar — athygli() á forsíðunni er ósnert.
  // Raunveruleg flokkun Stólpa-reikninga per ár (kerfisyfirlit.cjs → v_stolpi_flokkun; flokkur úr reikningar_rename_log:
  // Akstur/Skýrslugerð = úttekt, annað verslun). thj = úttektar-/brunakerfisreikningar sem eru án staðar eða utan kerfis ·
  // bud = búðarsölur utan kerfis (á ekki að tengja) · ofl = reikningar í ári sem er ekki fullflokkað (<90 %) og enn með gloppu.
  // null = viewið náðist ekki (þá sýnir spjaldið áætlunina).
  function stolpiFlokkun(A) {
    if (!Array.isArray(A) || !A.some(x => fin(x.flokkad))) return null;
    let thj = 0, bud = 0, ofl = 0, utan = 0; const oflAr = [];
    A.forEach(x => {
      thj += (x.thj_an_stadar || 0) + (x.thj_utan_kerfis || 0); bud += x.verslun_utan_kerfis || 0;
      // utan = Stólpa-reikningar sem eru ekki í kerfinu yfirleitt (úttekt utan kerfis + búðarsölur utan kerfis) — SAMA flokkun,
      // aðeins summan sem vantaði svo „komið inn" + „eftir" leggist á Stólpa alls (19.12.2026: 3.493 + 1.602 með 1.860 búðarsölur „sleppum" stóðst ekki).
      utan += (x.thj_utan_kerfis || 0) + (x.verslun_utan_kerfis || 0);
      const sa = x.stolpi_alls || 0, f = x.flokkad || 0;
      if (sa && f < sa * 0.9 && (x.kerfi_reikn || 0) < sa) { ofl += sa - f; oflAr.push(x.ar); }
    });
    return { thj: thj, bud: bud, ofl: ofl, oflAr: oflAr, utan: utan };
  }
  const KL_BRAUT = { reikn: { kl: 'yr-s-am', led: 'am' }, daudir: { kl: 'yr-s-rd', led: 'rd' }, minni: { kl: 'yr-s-b2', led: 'bl' }, hunter: { kl: 'yr-s-gy', led: 'gy' }, lotur: { kl: 'yr-s-gr', led: 'gr' }, amber: { kl: 'yr-s-bl', led: 'bl' }, gleymt: { kl: 'yr-s-or', led: 'or' } };
  function klaraMal(k) {
    k = k || {};
    const B = [];
    let daudir = null, A = null;
    const gg = k.gagnagrunnur;
    if (ok(gg) && Array.isArray(gg.ar)) {
      A = gg.ar.filter(x => x.excel_reikn > 0);   // sömu síun og gagnagrunnurHtml: fela ár án Excel-reikninga (2020–2022) úr línum OG summum
      if (A.length) {
        daudir = A.reduce((s, x) => s + (x.hlekkir_daudir || 0), 0);
        const ex = A.reduce((s, x) => s + (x.excel_reikn || 0), 0), kk = A.reduce((s, x) => s + (x.kerfi_reikn || 0), 0);
        // 100%-línan = heildarfjöldi reikninga úr Stólpa (incl. kredit), Agnar 11.12.2026 #45. „eftir" = aðeins
        // þjónustureikningar (búðarsölur/Staðgreitt sleppt, #47): markmið (Stólpi − Staðgreitt) − þjónusta komin, gólf 0 per ár.
        const sa = A.reduce((s, x) => s + (x.stolpi_alls || 0), 0);
        // 12.12.2026: raunveruleg flokkun (v_stolpi_flokkun) þegar hún er til — úttektir án staðar/utan kerfis + óflokkaðir
        // reikningar; annars gamla áætlunin (allt ekki-staðgreitt talið þjónusta, sem ofmat verkið: 1.684 í stað ~116).
        const fl = stolpiFlokkun(A);
        const sEftir = fl ? fl.thj + fl.ofl : A.reduce((s, x) => s + Math.max(0, ((x.stolpi_alls || 0) - (x.stolpi_stadgreitt || 0)) - Math.max(0, (x.kerfi_reikn || 0) - (x.k_bud || 0))), 0);
        // 19.12.2026 (Agnar: „tölur skrítnar á yfirliti"): áður bu = kk = ALLIR reikningar í kerfinu (5.395, líka þeir sem komu aldrei úr
        // Stólpa) á móti alls = Stólpi (5.095) → 5.395 / 5.095 = 106 %. Nú: grunnurinn er það sem telst til verksins — Stólpi alls að frádregnum
        // búðarsölum utan kerfis (sleppum, #47) — og „búið" = grunnur − eftir, aldrei yfir grunninn. Sama „eftir" og áður (32), engin ný mæling.
        const sleppt = fl ? fl.bud : A.reduce((s, x) => s + Math.max(0, (x.stolpi_stadgreitt || 0) - (x.k_bud || 0)), 0);
        const grunnur = Math.max(0, (sa || ex) - sleppt), buRe = Math.max(0, grunnur - sEftir);
        if (ex) B.push({ key: 'reikn', heiti: 'Reikningar í kerfið', bu: buRe, alls: grunnur, eftir: sEftir, v: 3,
          undir: tala(buRe) + ' af ' + tala(grunnur) + ' komið inn · ' + tala(sleppt) + ' búðarsölur sleppt' + (fl ? '' : ' (áætlað)'),
          skyr: tala(sEftir) + ' úttektir eru komnar inn en vantar stað (eða eru ekki komnar inn). Búðarsölur (' + tala(sleppt) + ') eru ekki taldar með — á ekki að tengja þær (Agnar 11.12.2026)' });
      }
    }
    const m = k.minni;
    if (ok(m) && fin(m.felog) && m.af) B.push({ key: 'minni', heiti: 'Kúnnaminni — þekja félaga', bu: m.felog, alls: m.af, eftir: Math.max(0, m.af - m.felog), v: 2, ein: 'félögum með færslu' });
    const h = k.hunter;
    if (ok(h) && h.alls) {
      const reitir = [h.netfang, h.tengilidur, h.naesta_skref, h.simi, h.kennitala, h.tengt];
      const bu = reitir.reduce((x, y) => x + (y || 0), 0), alls = reitir.length * h.alls;
      B.push({ key: 'hunter', heiti: 'Sölulisti — reitir fylltir', bu: bu, alls: alls, eftir: Math.max(0, alls - bu), v: 1, ein: 'reitum fylltir' });
    }
    const lo = k.lotur;
    if (ok(lo) && fin(lo.lotur) && lo.lotur) B.push({ key: 'lotur', heiti: 'Lotur sem skrá í kúnnaminni', bu: lo.lotur - (lo.olokid || 0), alls: lo.lotur, eftir: lo.olokid || 0, v: 1, ein: 'lotum skráðar' });
    // 17.12.2026 (Agnar, JARVIS „Meginmarkmið — Skýrsluþekja 2026"): tvær af þeim brautum hingað — EKKI allar fimm
    // (hinar þrjár — Rukkuð án skýrslu, Skýrsla án reiknings, Reikningur án skýrslu — eru annaðhvort of líkar
    // „Reikningar í kerfið" að ofan eða sama tegund gloppu og „Skoðuð en engin skýrsla"). bu/alls hér er
    // „staðir/félög ÁN þessarar sérstöku gloppu" — sama form og minni/hunter, svo talan fær alvöru framvindustiku
    // í Brautirnar-listanum, ekki bara punkt í súlunni (eins og Dauðir hlekkir).
    const sv = k.skyrsluvakt;
    if (ok(sv) && fin(sv.amber_felog) && fin(sv.stadir_i_thjonustu) && sv.stadir_i_thjonustu)
      B.push({ key: 'amber', heiti: 'Skoðuð en engin skýrsla', bu: Math.max(0, sv.stadir_i_thjonustu - sv.amber_felog), alls: sv.stadir_i_thjonustu, eftir: sv.amber_felog, v: 1, ein: 'stöðum án þessarar gloppu' });
    if (ok(sv) && fin(sv.gleymd_felog) && fin(sv.felog_i_thjonustu) && sv.felog_i_thjonustu)
      B.push({ key: 'gleymt', heiti: 'Gleymd félög', bu: Math.max(0, sv.felog_i_thjonustu - sv.gleymd_felog), alls: sv.felog_i_thjonustu, eftir: sv.gleymd_felog, v: 1, ein: 'félögum ekki gleymd' });
    // „búið" fer aldrei yfir heildina (5.395 / 5.095 sást 19.12.2026) og „eftir" er það sem lesandinn sér fyrst í hverri línu
    B.forEach(b => { b.bu = Math.min(Math.max(0, b.bu || 0), b.alls || 0); b.pct = b.alls ? b.bu / b.alls : null; });
    const vigt = B.filter(b => b.pct != null);
    const pct = vigt.length ? vigt.reduce((s, b) => s + b.pct * b.v, 0) / vigt.reduce((s, b) => s + b.v, 0) : null;
    const eftirAlls = B.reduce((s, b) => s + (fin(b.eftir) ? b.eftir : 0), 0) + (fin(daudir) ? daudir : 0);
    return { B: B, daudir: daudir, A: A, pct: pct, eftirAlls: eftirAlls };
  }
  function klaraHtml(k, maelt) {
    const mal = klaraMal(k || {}), B = mal.B, daudir = mal.daudir, A = mal.A, pct = mal.pct, eftirAlls = mal.eftirAlls;
    if (!B.length && !fin(daudir)) return '<div class="yr-lbreid">' + omaeltKort('Að klára kerfið', { omaelt: 'engin af brautunum mældist' }) + '</div>';
    const plit = pct == null ? 'gy' : pct >= 0.9 ? 'gr' : pct >= 0.6 ? 'or' : 'rd';

    const dl = fin(daudir) && daudir > 0 ? { key: 'daudir', heiti: 'Dauðir hlekkir', eftir: daudir, undir: 'tenglar sem svara ekki', skyr: 'Hlekkir á skjöl sem svara ekki lengur — þarf að endurtengja' } : null;
    const radad = B.concat(dl ? [dl] : []).sort((a, b) => (b.eftir || 0) - (a.eftir || 0));
    const hlutar = radad.filter(b => b.eftir > 0).map(b => ({ n: b.eftir, kl: KL_BRAUT[b.key].kl, led: KL_BRAUT[b.key].led, t: b.heiti }));

    const brautRows = radad.map(b => {
      const hefurHeild = fin(b.alls) && b.alls > 0;
      const p = hefurHeild ? Math.min(100, Math.round(b.bu / b.alls * 100)) : 0;
      const fyllt = hefurHeild && b.eftir <= 0;
      const undir = b.undir || (hefurHeild ? tala(b.bu) + ' af ' + tala(b.alls) + ' ' + (b.ein || 'komið') : '');
      const titill = b.heiti + ': ' + tala(b.eftir) + ' eftir' + (hefurHeild ? ' · ' + tala(b.bu) + ' af ' + tala(b.alls) + ' búið' : '') + (b.skyr ? ' · ' + b.skyr : '');
      return '<tr title="' + esc(titill) + '">' +
        '<td class="yr-tb-n">' + led(KL_BRAUT[b.key].led) + esc(b.heiti) + '</td>' +
        '<td class="yr-tb-b"><span class="yr-bar' + (fyllt ? ' yr-bar-gr' : '') + '"><i style="width:' + p + '%"></i></span></td>' +
        '<td class="yr-tb-v">' + (hefurHeild ? tala(b.bu) + '<small> / ' + tala(b.alls) + '</small>' : '<small>' + esc(undir) + '</small>') + '</td>' +
        '<td class="yr-tb-e"><b>' + (b.eftir > 0 ? tala(b.eftir) : '<small>búið</small>') + '</b></td></tr>';
    }).join('');

    const r = B.find(x => x.key === 'reikn');
    let rInfo = null;
    if (r && A) {
      const SA = A.reduce((s, x) => s + (x.stolpi_alls || 0), 0);
      const KKin = A.reduce((s, x) => s + (x.kerfi_reikn || 0), 0);
      const KKtal = A.reduce((s, x) => s + Math.min(x.kerfi_reikn || 0, x.stolpi_alls || 0), 0);
      const NYar = A.filter(x => (x.kerfi_reikn || 0) > (x.stolpi_alls || 0)).map(x => String(x.ar));
      const NY = A.reduce((s, x) => s + Math.max(0, (x.kerfi_reikn || 0) - (x.stolpi_alls || 0)), 0);
      const EFTIRtal = A.reduce((s, x) => s + Math.max(0, (x.stolpi_alls || 0) - (x.kerfi_reikn || 0)), 0);
      const EFTIRbud = A.reduce((s, x) => s + Math.max(0, (x.stolpi_stadgreitt || 0) - (x.k_bud || 0)), 0);
      const FL = stolpiFlokkun(A);
      const EFTIR = FL ? FL.utan + FL.ofl : EFTIRtal;
      const KK = FL ? Math.max(0, SA - EFTIR) : KKtal;
      const EFTIRthj = Math.max(0, EFTIRtal - EFTIRbud);
      const NYtxt = NYar.length ? ' (' + NYar.join(', ') + ')' : '';
      const uU = A.reduce((s, x) => s + (x.k_uttekt || 0), 0);
      const uB = A.reduce((s, x) => s + (x.k_brunak || 0), 0);
      const uD = A.reduce((s, x) => s + (x.k_bud || 0), 0);
      const uO = A.reduce((s, x) => s + (x.k_ovisst || 0), 0);
      const tP = SA ? Math.round(KK / SA * 100) : null, rlit = tP == null ? 'gy' : tP >= 90 ? 'gr' : tP >= 70 ? 'or' : 'rd';
      const arRows = A.map(x => {
        const fl = fin(x.p_uttekt_skyrsla);
        if (!fl) return '<tr><td class="yr-tb-y">' + esc(String(x.ar)) + '</td><td colspan="3" class="yr-tb-v"><small>gögn vantar</small></td></tr>';
        const uA = x.p_uttekt_skyrsla || 0, uT = x.p_uttekt_bada || 0, uP = uA ? Math.round(uT / uA * 100) : 0;
        const bA = x.p_brunak_skyrsla || 0, bT = x.p_brunak_bada || 0, bP = bA ? Math.round(bT / bA * 100) : 0;
        const budMax = x.verslun_alls || 0, budTengt = x.verslun_tengt || 0, budP = budMax ? Math.round(budTengt / budMax * 100) : 0;
        const cell = (t, a, p, tit) => '<td title="' + esc(tit) + '"><div class="yr-tb-cell"><span class="yr-bar' + (a && t >= a ? ' yr-bar-gr' : '') + '"><i style="width:' + p + '%"></i></span><span class="yr-tb-v">' + tala(t) + '<small>/' + tala(a) + '</small></span></div></td>';
        return '<tr><td class="yr-tb-y">' + esc(String(x.ar)) + '</td>' +
          cell(uT, uA, uP, x.ar + ': ' + uT + ' af ' + uA + ' framkvæmdum úttektum eiga pöraðan reikning') +
          cell(bT, bA, bP, x.ar + ': ' + bT + ' af ' + bA + ' framkvæmdum brunakerfisúttektum eiga pöraðan reikning') +
          cell(budTengt, budMax, budP, x.ar + ': búðarsölur — ' + budTengt + ' af ' + budMax + ' tengdar (samanburður)') +
          '</tr>';
      }).join('');
      rInfo = { SA, KKin, KK, NY, NYtxt, EFTIR, EFTIRbud, EFTIRthj, FL, uU, uB, uD, uO, tP, rlit, arRows };
    }

    const H = k.heilleiki, hlOk = ok(H), hlD = hlOk ? (H.denom || 0) : 0;
    const hlAvg = hlOk && hlD ? HL_ATR.reduce((s, a) => s + (H[a[1]] || 0), 0) / (HL_ATR.length * hlD) : null;
    const hlLit = hlAvg == null ? 'gy' : hlAvg >= 0.8 ? 'gr' : hlAvg >= 0.5 ? 'or' : 'rd';

    const m = k.minni, mPct = ok(m) && fin(m.felog) && m.af ? Math.round(m.felog / m.af * 100) : null;
    const h = k.hunter, hPct = ok(h) && h.alls ? Math.round([h.netfang, h.tengilidur, h.naesta_skref, h.simi, h.kennitala, h.tengt].reduce((x, y) => x + (y || 0), 0) / (6 * h.alls) * 100) : null;
    const a = k.agentar, aAlls = ok(a) ? (fin(a.alls) ? a.alls : a.agentar + a.skills) : 0, aGr = ok(a) ? Math.max(0, aAlls - a.gulir - a.raudir) : 0;

    const topStrip = '<div class="yr-lbreid"><div class="yr-ktbl-top">' +
      '<div class="yr-kpi yr-k-top">' +
        '<div class="yr-kpi-h"><span>' + led(plit) + 'Að klára kerfið</span><b>' + (pct == null ? '—' : Math.round(pct * 100) + '%') + '</b></div>' +
        '<div class="yr-kpi-s"><b>' + tala(eftirAlls) + '</b> atriði eftir · vegið yfirlit</div>' +
        (hlutar.length ? stafli(hlutar, 'Atriði eftir að fylla inn') : '') +
      '</div>' +
      '<div class="yr-kpi">' +
        '<div class="yr-kpi-h"><span>' + led(rInfo ? rInfo.rlit : 'gy') + 'Reikningar (Stólpi → kerfi)</span><b>' + (rInfo && rInfo.tP != null ? rInfo.tP + '%' : '—') + '</b></div>' +
        (rInfo ? '<div class="yr-kpi-s"><b>' + tala(rInfo.EFTIR) + '</b> eftir · ' + (rInfo.FL ? tala(rInfo.FL.thj) + ' úttektir' : 'áætl. ' + tala(rInfo.EFTIRthj)) + (rInfo.NY ? ' · <span class="yr-kpi-gr">+' + tala(rInfo.NY) + ' umfram</span>' : '') + '</div>' +
          stafli([{ n: rInfo.uU, kl: 'yr-s-gr', t: 'Slökkvitæki' }, { n: rInfo.uB, kl: 'yr-s-b2', t: 'Brunakerfi' }, { n: rInfo.uD, kl: 'yr-s-am', t: 'Búðarsala' }, { n: rInfo.uO, kl: 'yr-s-gy', t: 'Óvíst' }], 'Í kerfinu eftir þjónustutegund')
          : '<div class="yr-kpi-s">ómælt</div>') +
      '</div>' +
      '<div class="yr-kpi">' +
        '<div class="yr-kpi-h"><span>' + led(hlLit) + 'Heilleiki kúnnaskrár</span><b>' + (hlAvg == null ? '—' : Math.round(hlAvg * 100) + '%') + '</b></div>' +
        '<div class="yr-kpi-s">' + (hlOk ? '<b>' + tala(hlD) + '</b> fyrirtæki í þjónustu · meðalfylling' : 'ómælt') + '</div>' +
        (hlOk ? '<div class="yr-bar' + (hlAvg >= 0.8 ? ' yr-bar-gr' : '') + '"><i style="width:' + Math.round((hlAvg || 0) * 100) + '%"></i></div>' : '') +
      '</div>' +
      '<div class="yr-kpi">' +
        '<div class="yr-kpi-h"><span>Stuðningsgögn</span><small>yfirlit</small></div>' +
        '<div class="yr-kpi-mini">' +
          '<span>' + led(ok(m) ? m.lit : 'gy') + 'Minni <b>' + (mPct != null ? mPct + '%' : '—') + '</b>' + (ok(m) && m.bid ? ' (' + tala(m.bid) + ' bið)' : '') + '</span>' +
          '<span class="yr-bar' + (mPct >= 80 ? ' yr-bar-gr' : '') + '"><i style="width:' + (mPct || 0) + '%"></i></span>' +
          '<span>' + led(ok(h) ? 'or' : 'gy') + 'Hunter <b>' + (hPct != null ? hPct + '%' : '—') + '</b>' + (ok(h) ? ' (' + tala(h.alls) + ')' : '') + '</span>' +
          '<span class="yr-bar' + (hPct >= 80 ? ' yr-bar-gr' : '') + '"><i style="width:' + (hPct || 0) + '%"></i></span>' +
          '<span>' + led(ok(a) && a.raudir ? 'rd' : ok(a) && a.gulir ? 'or' : ok(a) ? 'gr' : 'gy') + 'Agentar <b>' + (ok(a) ? tala(a.agentar) : '—') + '</b>' + (ok(a) ? ' (' + aGr + '/' + a.gulir + '/' + a.raudir + ')' : '') + '</span>' +
          (ok(a) ? stafli([{ n: aGr, kl: 'yr-s-gr', t: 'Í lagi' }, { n: a.gulir, kl: 'yr-s-am', t: 'Gulir' }, { n: a.raudir, kl: 'yr-s-rd', t: 'Rauðir' }], 'Staða agentaskrárinnar') : '<span class="yr-bar"></span>') +
        '</div>' +
      '</div>' +
    '</div></div>';

    const brautCard = kort('Brautirnar — staða', 'mest eftir efst',
      '<table class="yr-tbl"><thead><tr><th>Braut</th><th>Framvinda</th><th class="yr-tb-r">Búið / Alls</th><th class="yr-tb-r">Eftir</th></tr></thead>' +
      '<tbody>' + brautRows + '</tbody></table>',
      led(plit) + 'vegin heild: ' + (pct == null ? '—' : Math.round(pct * 100) + '%') + ' · ' + tala(eftirAlls) + ' atriði eftir', { ic: 'skot', cls: 'yr-k-top' });

    const arCard = !rInfo
      ? omaeltKort('Reikningar eftir ári', k.gagnagrunnur)
      : kort('Reikningar eftir ári', tala(rInfo.KK) + ' / ' + tala(rInfo.SA) + ' úr Stólpa',
        '<div class="yr-ktbl-badges">' +
          (rInfo.FL
            ? '<span class="yr-kp ' + (rInfo.FL.thj ? 'yr-a' : 'yr-g') + '">' + (rInfo.FL.thj ? tala(rInfo.FL.thj) + ' úttektir án staðar' : 'allar úttektir tengdar') + '</span>' +
              '<span class="yr-kp yr-ks">' + tala(rInfo.FL.bud) + ' búðarsölur (sleppum)</span>' +
              (rInfo.FL.ofl ? '<span class="yr-kp yr-ks">' + tala(rInfo.FL.ofl) + ' óflokkað</span>' : '')
            : '<span class="yr-kp yr-ks">áætlað: ' + tala(rInfo.EFTIRthj) + ' þjón. · ' + tala(rInfo.EFTIRbud) + ' búð</span>') +
          (rInfo.NY ? '<span class="yr-kp yr-g">+' + tala(rInfo.NY) + ' umfram Stólpa' + esc(rInfo.NYtxt) + '</span>' : '') +
          (fin(daudir) ? '<span class="yr-kp ' + (daudir ? 'yr-r' : 'yr-g') + '">' + tala(daudir) + ' dauðir</span>' : '') +
        '</div>' +
        '<table class="yr-tbl yr-tbl-ar"><thead><tr><th>Ár</th><th>Slökkvitæki</th><th>Brunakerfi</th><th>Búðarsala</th></tr></thead>' +
        '<tbody>' + rInfo.arRows + '</tbody></table>',
        led(rInfo.rlit) + 'Stólpi (' + tala(rInfo.SA) + ') · komið ' + tala(rInfo.KK) + '<a class="yr-lnk" href="' + BHS + '/#gagnagrunnur" target="_blank" rel="noopener">Opna Gagnagrunn ↗</a>', { ic: 'kvittun' });

    const midRow = '<div class="yr-lbreid yr-ktbl-2col">' + brautCard + arCard + '</div>';

    return '<div class="yr-grid yr-lg yr-lgs yr-ktbl-wrap">' + topStrip + midRow + heilleikiKort(k) +
      '<span class="yr-glbl">Stuðningsgögn — kúnnaminni, sölulisti, agentar</span>' +
      minniKort(k, maelt) + hunterKort(k) + agentarLoturKort(k) + '</div>';
  }

  // Heilleiki kúnnaskrár (Agnar 11.12.2026, #42–#44): hve margir af fyrirtækjunum í þjónustu hafa hvert atriði fyllt —
  // netfang, sími, landnúmer, skýrsla+reikningur, tæki, skjöl, teikningar, gátt, samskipti. Ekki einn langur listi (#44):
  // bogamælir (meðalfylling) + stöplastika „mest ófyllt" + hópaðir framvindustikur í tveimur dálkum. Lifandi úr
  // v_heilleiki_kunnaskra gegnum /api/kerfisyfirlit (D.kerfi.heilleiki). Grunnur = fyrirtæki í þjónustu (650).
  const HL_ATR = [
    ['Netfang', 'netfang', 't'], ['Sími', 'simi', 't'], ['Landnúmer tengt', 'landnr_tengt', 't'],
    ['Tæki skráð', 'taeki', 's'], ['Skýrsla til', 'skyrsla', 's'], ['Par klárað', 'par', 's'], ['Reikningur ársins', 'reikningur', 's'], ['Skýrsla=Reikn=Tæki', 'srt', 's'],
    ['Skjöl tengd', 'skjal_tengt', 'd'], ['Hlekkur í lagi', 'skjal_link_ok', 'd'], ['Reikningsskjal', 'reikningdoc', 'd'], ['Skýrsluskjal', 'skyrsludoc', 'd'], ['Bæði skjöl', 'badir_skjol', 'd'], ['Skjöl yfirfarin', 'skjal_yfirfarin', 'd'],
    ['Teikningar m/ hæðum', 'teikningar_haedir', 'f'], ['Byggingarupplýsingar', 'byggingarupplysingar', 'f'], ['Búnaðargreining', 'bunadargreining', 'f'],
    ['Osamræmislaust', 'osamraemislaus', 'a'], ['Samskipti', 'samskipti', 'a'], ['Í þjónustugátt', 'gatt', 'a'], ['Virkur samningur', 'samningur', 'a'],
  ];
  const HL_SK = ['yr-s-rd', 'yr-s-am', 'yr-s-b2', 'yr-s-gy', 'yr-s-gr'], HL_LED = ['rd', 'am', 'bl', 'gy', 'gr'];
  function heilleikiKort(k) {
    const H = k.heilleiki;
    if (!ok(H)) return '<div class="yr-lbreid">' + omaeltKort('Heilleiki kúnnaskrár', H) + '</div>';
    const d = H.denom || 0, litP = (p) => p == null ? 'gy' : p >= 0.8 ? 'gr' : p >= 0.5 ? 'or' : 'rd';
    const avg = d ? HL_ATR.reduce((s, a) => s + (H[a[1]] || 0), 0) / (HL_ATR.length * d) : null;
    const row = (a) => {
      const val = H[a[1]] || 0, pct = d ? Math.round(val / d * 100) : 0;
      const opid = S.hl && S.hl.atriði === a[1];
      return '<tr class="yr-tbl-click' + (opid ? ' yr-tbl-on' : '') + '" data-t5="yr-hl" data-hl="' + esc(a[1]) + '" title="' + esc(a[0] + ': ' + tala(val) + ' af ' + tala(d) + ' (' + pct + '%) — smelltu til að sjá hverjir vantar') + '">' +
        '<td class="yr-tb-n">' + esc(a[0]) + '</td>' +
        '<td class="yr-tb-b"><span class="yr-bar' + (d && val >= d ? ' yr-bar-gr' : '') + '"><i style="width:' + pct + '%"></i></span></td>' +
        '<td class="yr-tb-v">' + tala(val) + '<small>/' + tala(d) + '</small></td>' +
        '<td class="yr-tb-p">' + pct + '%</td></tr>';
    };
    const grpTbl = (seks) => '<table class="yr-tbl yr-tbl-hl"><tbody>' +
      seks.map(([heiti, fl]) => '<tr class="yr-tbl-grp"><th colspan="4">' + esc(heiti) + '</th></tr>' +
        HL_ATR.filter((a) => a[2] === fl).map(row).join('')).join('') + '</tbody></table>';
    const gaps = HL_ATR.map((a) => ({ t: a[0], k: a[1], n: Math.max(0, d - (H[a[1]] || 0)) })).sort((x, y) => y.n - x.n).slice(0, 5)
      .map((x, i) => ({ n: x.n, led: HL_LED[i], t: x.t, k: x.k }));
    const gapSk = '<div class="yr-ktbl-gaps"><span class="yr-lyf">Mest ófyllt:</span>' +
      gaps.map((x) => '<button type="button" class="yr-hlg" data-t5="yr-hl" data-hl="' + esc(x.k) + '" title="Sjá fyrirtækin sem vantar: ' + esc(x.t) + '">' + led(x.led) + esc(x.t) + ' <b>' + tala(x.n) + '</b></button>').join('') +
      '</div>';
    const col1 = grpTbl([['Tengiliður', 't'], ['Fasteign og teikningar', 'f']]);
    const col2 = grpTbl([['Þjónustuskrá (árið)', 's'], ['Annað', 'a']]);
    const col3 = grpTbl([['Skjöl (Drive)', 'd']]);
    return '<div class="yr-lbreid">' + kort('Heilleiki kúnnaskrár', (avg == null ? '—' : Math.round(avg * 100) + '% · ') + tala(d) + ' í þjónustu',
      gapSk + '<div class="yr-ktbl-hl3">' + col1 + col2 + col3 + '</div>' + heilleikiListiHtml(),
      led(litP(avg)) + 'smelltu á línu til að sjá fyrirtækin sem vantar atriðið', { ic: 'folk' }) + '</div>';
  }
  function heilleikiListiHtml() {
    const h = S.hl;
    if (!h) return '';
    const heiti = h.heiti || (HL_ATR.find(a => a[1] === h.atriði) || ['Atriði'])[0];
    if (h.loading) {
      return '<div class="yr-hlp" role="status"><span class="yr-lbh">' + esc(heiti) + '<em>sæki listann…</em></span></div>';
    }
    if (h.villa) {
      return '<div class="yr-hlp"><span class="yr-lbh">' + esc(heiti) + '</span><span class="yr-ks">' + led('or') + esc(h.villa) + '</span>' +
        '<button type="button" class="yr-lb" data-t5="yr-hl-loka">Loka</button></div>';
    }
    const n = Array.isArray(h.vantar) ? h.vantar.length : 0;
    const radir = (h.vantar || []).map(x =>
      '<a class="yr-hlr" href="#company/' + encodeURIComponent(x.id) + '" data-t5="yr-fyr" data-fid="' + esc(x.id) + '">' +
        '<b>' + esc(x.nafn || '(ónefnt)') + '</b><i>' + esc(x.heimilisfang || '') + '</i></a>').join('');
    return '<div class="yr-hlp">' +
      '<span class="yr-lbh">' + esc(heiti) + '<em>' + tala(n) + (h.denom ? ' af ' + tala(h.denom) : '') + ' vantar</em></span>' +
      '<div class="yr-hlact"><input type="search" class="yr-hli" data-hl-leit="1" placeholder="Leita í listanum…" autocomplete="off">' +
      '<button type="button" class="yr-lb" data-t5="yr-hl-loka">Loka lista</button></div>' +
      '<div class="yr-hll">' + (radir || '<span class="yr-ks">Ekkert vantar — þetta atriði er fyllt.</span>') + '</div></div>';
  }

  // Kúnnaminni, Hunter og Agentar&lotur búa núna á Klára-laginu (allt sem verið er að fylla inn til að klára kerfið) í stað
  // Kerfi — Agnar 11.12.2026 (#38–#40): „sumt fór á 3. flipann, hann er of stór — raðaðu flipunum tveimur, of mikið dautt
  // svæði." Kerfi heldur innviðunum (tengingar · gagnagrunnur · vélar · gangur); Klára heldur fylla-inn-verkinu. Bæði lögin
  // enda á 2 breiðum röðum + 1 fullri 3-dálka röð (5 spjöld hvort), og yr-lgs (align-items:start) sker burt teygða svæðið.
  function minniKort(k, maelt) {
    if (!ok(k.minni)) return omaeltKort('Kúnnaminni', k.minni);
    const m = k.minni, hl = fin(m.felog) && m.af ? m.felog / m.af : null, pct = hl == null ? null : Math.round(hl * 100);
    const V = Array.isArray(m.vikur) ? m.vikur : null;
    return kort('Kúnnaminni', (pct != null ? pct + '% · ' : '') + tala(m.virkar) + ' færslur',
      '<div class="yr-ktbl-stat"><span><b>' + tala(m.felog) + '</b><small> / ' + tala(m.af) + ' félög</small></span>' +
        (V ? smasulur(V, 'Nýjar færslur á viku (síðustu 8 vikur)') : '') + '</div>' +
      '<table class="yr-tbl"><tbody>' +
        '<tr><td class="yr-tb-n">' + led(m.lit) + 'Biðstofa</td><td class="yr-tb-v">' + (m.bid ? tala(m.bid) + ' í bið · ' + (m.elsti_dagar || 0) + ' d.' : 'ekkert bíður') + '</td><td class="yr-tb-e">' + hlekkur(BHS + '/jarvis.html', 'Samþykkja', 'Biðstofan er á Jarvis-síðunni') + '</td></tr>' +
      '</tbody></table>',
      tala(m.faerslur) + ' kúnnafærslur · ' + tala(m.ureltar) + ' úreltar · ' + tala(m.rangar) + ' rangar', { ic: 'net' });
  }
  function hunterKort(k) {
    const h = k.hunter;
    if (!ok(h)) return omaeltKort('Hunter · sölulisti', h);
    const unnid = (h.stada && h.stada.unnid) || 0, reitir = [h.netfang, h.tengilidur, h.naesta_skref, h.simi, h.kennitala, h.tengt];
    const fyllt = reitir.reduce((x, y) => x + (y || 0), 0) / (reitir.length * h.alls);
    const NAFN = { bidur: 'bíður', svar: 'svar', sidar: 'síðar', hafnad: 'hafnað', rangt: 'rangt', unnid: 'unnið' };
    const flds = [['Netfang', h.netfang], ['Tengiliður', h.tengilidur], ['Næsta skref', h.naesta_skref], ['Sími', h.simi], ['Kennitala', h.kennitala], ['Tengt félagi', h.tengt]];
    const cells = flds.map(([n, v]) => {
      const p = h.alls ? Math.round((v || 0) / h.alls * 100) : 0;
      return '<div class="yr-ktbl-hf"><span>' + esc(n) + '</span><span class="yr-bar' + (h.alls && v >= h.alls ? ' yr-bar-gr' : '') + '"><i style="width:' + p + '%"></i></span><b>' + tala(v) + '<small>/' + tala(h.alls) + '</small></b></div>';
    }).join('');
    return kort('Hunter · sölulisti', Math.round(fyllt * 100) + '% · ' + h.alls + ' aðilar',
      '<div class="yr-ktbl-badges"><span class="yr-kp yr-ks">' + tala(h.sent) + ' sent</span><span class="yr-kp yr-a">' + tala(h.svar) + ' svar</span><span class="yr-kp yr-g">' + tala(unnid) + ' unnið</span></div>' +
      '<div class="yr-ktbl-hgrid">' + cells + '</div>',
      Object.keys(h.stada || {}).sort((x, y) => h.stada[y] - h.stada[x]).map(s => esc(NAFN[s] || s) + ' ' + h.stada[s]).join(' · ') +
      '<button type="button" class="yr-lnk" data-t5="yr-fara" data-to="hunter">Opna ›</button>', { ic: 'leit' });
  }
  function agentarLoturKort(k) {
    const u = k.utgafur && k.utgafur.bh, a = k.agentar, lo = k.lotur;
    const aAlls = ok(a) ? (fin(a.alls) ? a.alls : a.agentar + a.skills) : 0, aGr = ok(a) ? Math.max(0, aAlls - a.gulir - a.raudir) : 0;
    const LD = ok(lo) && Array.isArray(lo.dag) && Array.isArray(lo.dagar) ? lo : null;
    return kort('Agentar og lotur', ok(a) ? a.agentar + ' agentar · ' + a.skills + ' skills' : '',
      '<div class="yr-ktbl-stat">' +
        (ok(a) ? '<span class="yr-ktbl-ag">' + led('gr') + aGr + ' ' + led('am') + a.gulir + ' ' + led('rd') + a.raudir + '</span>' : '<span class="yr-ks">ómælt</span>') +
        (LD ? smasulur(LD.dag, 'Lotur á dag (síðustu 7 dagar)') : '') +
      '</div>' +
      '<table class="yr-tbl"><tbody>' +
        (ok(lo) ? '<tr><td class="yr-tb-n">' + led(lo.olokid ? 'or' : 'gr') + tala(lo.lotur) + ' lotur (7 d.)</td><td class="yr-tb-v">' + (lo.olokid ? lo.olokid + ' án skráningar' : 'allar skráðar') + '</td><td class="yr-tb-e">' + hlekkur(BHS + '/jarvis.html', 'Opna', 'Agentaskráin á Jarvis') + '</td></tr>'
          : '<tr><td class="yr-tb-n">' + led('gy') + 'Lotur</td><td colspan="2" class="yr-tb-v">ómælt</td></tr>') +
        (ok(u) ? '<tr><td class="yr-tb-n">' + led('gr') + 'Brunahólf í loftinu</td><td class="yr-tb-v">' + esc(u.commit || '?') + '</td><td class="yr-tb-e">' + hve(u.time) + '</td></tr>'
          : '<tr><td class="yr-tb-n">' + led('gy') + 'Brunahólf</td><td colspan="2" class="yr-tb-v">ómælt</td></tr>') +
      '</tbody></table>',
      (ok(a) ? 'agentaskrá uppfærð ' + hve(a.nyjast) : '') +
      '<a class="yr-lnk" href="' + BHS + '/#jarvis" target="_blank" rel="noopener">Agentanetið ↗</a>', { ic: 'bot' });
  }

  // Claude-skipanirnar á agentaborðinu í Jarvis (Agnar 13.12.2026: „setja síðan link af borðinu inn á þjónustuborð Agnar inní
  // yfirlitsgluggann þar sem tengingarnar eru"). Stendur líka þegar tengingarnar mælast ekki — hlekkurinn þarf engin gögn.
  const CLAUDE_SKIPANIR = hlekkur(BHS + '/jarvis.html#claude-skipanir', 'Claude-skipanir', 'Það sem þú skrifar í Claude-lotu og hvernig það er ræst: /improve, /cli-anything, teymin, skills og agentar');
  function kerfiHtml(k, maelt) {
    let teng;
    if (!ok(k.tengingar)) teng = kort('Tengingar', '', '<span class="yr-ks">ómælt</span>', led('or') + esc((k.tengingar && k.tengingar.omaelt) || 'heimild svaraði ekki') + '<s>|</s>' + CLAUDE_SKIPANIR, { ic: 'tengi', cls: 'yr-k-top' });
    else {
      const t = k.tengingar, alls = t.i_lagi + t.athuga + t.nidri, tlit = t.nidri ? 'rd' : t.athuga ? 'or' : 'gr';
      const ekki = t.thjonustur.filter(x => x.lit === 'rd' || x.lit === 'or');
      teng = kort('Tengingar', t.skodad ? 'skoðað ' + hve(t.skodad) : '',
        '<div class="yr-ktbl-bm">' +
          '<span class="yr-ktbl-pct">' + t.i_lagi + '<small>/' + alls + ' í lagi</small></span>' +
          (t.athuga ? '<span class="yr-kp yr-a">' + t.athuga + ' athuga</span>' : '') +
          (t.nidri ? '<span class="yr-kp yr-r">' + t.nidri + ' niðri</span>' : '') +
        '</div>' +
        stafli([{ n: t.i_lagi, kl: 'yr-s-gr', t: 'Í lagi' }, { n: t.athuga, kl: 'yr-s-am', t: 'Athuga' }, { n: t.nidri, kl: 'yr-s-rd', t: 'Niðri' }], 'Staða tenginga') +
        (ekki.length ? '<div class="yr-ll">' + ekki.map(x => lina(x.lit, esc(x.heiti), esc(x.skyring || x.hopur || ''), x.profad ? 'prófað ' + hve(x.profad) : 'aldrei prófað',
          x.prof ? '<button type="button" class="yr-lb' + (S.prof[x.id] ? ' yr-lb-a' : '') + '" data-t5="yr-prof" data-id="' + esc(x.id) + '"' + (S.prof[x.id] ? ' disabled' : '') + '>' + (S.prof[x.id] ? 'Prófa…' : 'Prófa') + '</button>' : '')).join('') + '</div>' : '') +
        '<div class="yr-ld">' + t.thjonustur.filter(x => x.lit === 'gr' || x.lit === 'gy').map(x => '<span title="' + esc(x.heiti + ' — ' + (x.skyring || LITNAFN[x.lit])) + '">' + led(x.lit) + esc(String(x.heiti).split('@')[0].slice(0, 30)) + '</span>').join('') + '</div>',
        hlekkur(BHS + '/kerfisheilsa.html', 'Kerfisheilsa', 'Allar tengingar og lyklar') + CLAUDE_SKIPANIR + (t.a_ekki_vid ? '<s>|</s>' + t.a_ekki_vid + ' á ekki við' : ''), { ic: 'tengi', cls: 'yr-k-top' });
    }
    let vel;
    if (!Array.isArray(k.velar)) vel = omaeltKort('Vélar', k.velar);
    else {
      const lif = k.velar.filter(v => v.lit === 'gr').length;
      const aldur = m => !fin(m) ? '—' : m < 90 ? m + ' mín.' : m < 2880 ? Math.round(m / 60) + ' klst.' : Math.round(m / 1440) + ' d.';
      const MAXM = 43200, lf = m => Math.log(1 + Math.max(0, m)) / Math.log(1 + MAXM);
      const vRows = k.velar.map(v => {
        const uppr = v.heimild === 'heartbeat' ? (v.athugasemd || 'lífsmark') : 'lotuskrá';
        const kv = fin(v.aldur_min) ? kvLina(aldur(v.aldur_min), lf(v.aldur_min), v.lit, [lf(90), lf(1440)], 'Tími frá síðasta lífsmarki. Grænt ≤ 90 mín., gult ≤ 24 klst.') : '—';
        return '<tr><td class="yr-tb-n">' + led(v.lit) + esc(v.vel) + '</td><td class="yr-tb-v"><small>' + esc(uppr) + '</small></td><td class="yr-tb-e">' + kv + '</td></tr>';
      }).join('');
      vel = kort('Vélar', lif + ' / ' + k.velar.length + ' í sambandi',
        '<table class="yr-tbl"><thead><tr><th>Vél</th><th class="yr-tb-r">Heimild</th><th class="yr-tb-r">Síðast</th></tr></thead><tbody>' + vRows + '</tbody></table>',
        'grænt ≤ 90 mín. · gult ≤ sólarhringur', { ic: 'vel' });
    }
    let gr;
    if (!ok(k.grunnur)) gr = omaeltKort('Gagnagrunnur', k.grunnur);
    else {
      const g = k.grunnur, v = g.villur, glit = g.ms < 800 ? 'gr' : g.ms < 2500 ? 'or' : 'rd';
      gr = kort('Gagnagrunnur', 'Supabase',
        '<div class="yr-ktbl-bm">' +
          '<span class="yr-ktbl-pct">' + tala(g.ms) + '<small> ms</small></span>' +
          '<span class="yr-kp ' + (glit === 'gr' ? 'yr-g' : glit === 'or' ? 'yr-a' : 'yr-r') + '">' + (glit === 'gr' ? 'snöggur' : glit === 'or' ? 'hægur' : 'mjög hægur') + '</span>' +
        '</div>' +
        '<div class="yr-kvs">' + kvardi(g.ms / 3000, glit, [800 / 3000, 2500 / 3000], 'Svartími (0–3000 ms). Grænt < 800 ms, gult < 2.500 ms.') + '</div>' +
        '<table class="yr-tbl"><tbody>' +
          (g.afrit ? '<tr><td class="yr-tb-n">' + led(g.afrit.lit) + 'Afrit gagna</td><td class="yr-tb-v"><small>kl. 03:00</small></td><td class="yr-tb-e">' + hve(g.afrit.sidast) + '</td></tr>'
            : '<tr><td class="yr-tb-n">' + led('gy') + 'Afrit gagna</td><td colspan="2" class="yr-tb-v">ómælt</td></tr>') +
          (ok(v) ? '<tr><td class="yr-tb-n">' + led(v.nytt ? 'or' : 'gr') + 'Villuvakt</td><td class="yr-tb-v">' + tala(v.opnar) + ' óleystar' + (v.nytt ? ' · ' + v.nytt + ' nýjar' : '') + '</td><td class="yr-tb-e">' + hlekkur(BHS + '/kerfisheilsa.html', 'Opna', 'Villuvaktin í Kerfisheilsu') + '</td></tr>'
            : '<tr><td class="yr-tb-n">' + led('gy') + 'Villuvakt</td><td colspan="2" class="yr-tb-v">ómælt</td></tr>') +
        '</tbody></table>',
        led(glit) + 'mælt frá þjóni kl. ' + esc(klukka(maelt)), { ic: 'db' });
    }
    return '<div class="yr-grid yr-lg yr-ktbl-wrap">' + teng + gr + vel + bokhaldHtml(k.bokhald) + gagnagrunnurHtml(k.gagnagrunnur) + '</div>';
  }

  function html(lag, snua) {
    kikja();
    // staða innsoganna í 420 (síðasti kostnaðarlestur o.fl.) lesin einu sinni þegar Gögn opnast fyrst
    if (lag === 'gogn' && !S.samLesid && sam() && sam().lesaStodu) { S.samLesid = true; Promise.resolve(sam().lesaStodu()).then(notify, () => {}); }
    const D = S.d;
    let inni;
    if (!D) inni = '<div class="yr-tomt">' + (S.villa ? led('or') + esc(S.villa) : 'Sæki stöðu kerfisins…') + '</div>';
    else inni = (S.villa ? '<div class="yr-villa">' + led('or') + esc(S.villa) + ' — sýni stöðuna frá kl. ' + esc(klukka(D.maelt_at)) + '</div>' : '') +
      (lag === 'klara' ? klaraHtml(D.kerfi || {}, D.maelt_at) : lag === 'kerfi' ? kerfiHtml(D.kerfi || {}, D.maelt_at) : gognHtml(D.gogn || {})) +
      '<div class="yr-lm">' + led(S.loading ? 'or' : 'gr') + (S.loading ? 'Mæli aftur…' : 'Mælt kl. ' + esc(klukka(D.maelt_at))) + ' · ↻ efst mælir allt upp á nýtt</div>';
    return '<div class="yr-lw' + (snua ? ' yr-lw-snu' : '') + '">' + inni + '</div>';
  }

  /* ── aðgerðir ──────────────────────────────────────────────────────────────── */
  async function keyra(id) {
    const s = sam(); if (!s || !s.keyra || samSt(id).keyrir) return;      // sama innsog keyrir aldrei tvisvar í einu
    const p = s.keyra(id);          // setur ST[id].keyrir strax
    notify();
    try { await p; } catch (e) { vandi('kerfisyfirlit-saekja', id + ': ' + String((e && e.message) || e).slice(0, 120)); }
    if (samSt(id).villa) vandi('kerfisyfirlit-saekja', id + ': ' + samSt(id).villa);     // 420 gleypir villuna í ST.villa — hún sést á línunni og fer í villuskrá
    notify();
  }
  async function keyraAllt() {
    if (S.allt) return;
    S.allt = true; notify();
    for (const id of SAEKJA_ALLT) await keyra(id);
    S.allt = false;
    await load(true);
  }
  async function profa(id) {
    if (S.prof[id]) return;
    S.prof[id] = true; notify();
    try {
      const r = await fetch(BHS + '/api/kerfisheilsa?test=' + encodeURIComponent(id), { cache: 'no-store' });
      if (!r.ok) vandi('kerfisyfirlit-prof', id + ': HTTP ' + r.status);
    } catch (e) { vandi('kerfisyfirlit-prof', id + ': ' + String((e && e.message) || e).slice(0, 120)); }
    delete S.prof[id];
    await load(true);
  }
  async function opnaHeilleiki(dalkur) {
    if (!dalkur) return;
    if (S.hl && S.hl.atriði === dalkur && !S.hl.loading) { S.hl = null; notify(); return; }
    const heiti = (HL_ATR.find(a => a[1] === dalkur) || [dalkur])[0];
    S.hl = { atriði: dalkur, heiti, loading: true, vantar: null, villa: null };
    notify();
    try {
      const r = await fetch('/api/kerfisyfirlit?heilleiki=' + encodeURIComponent(dalkur), { credentials: 'same-origin', cache: 'no-store' });
      if (r.status === 401) throw new Error('Innskráning vantar');
      if (r.status === 403) throw new Error('Þetta lag er aðeins fyrir stjórnanda');
      if (!r.ok) throw new Error('Listinn svaraði ' + r.status);
      const j = await r.json();
      if (!S.hl || S.hl.atriði !== dalkur) return;
      S.hl = { atriði: dalkur, heiti: j.heiti || heiti, loading: false, vantar: j.vantar || [], n: j.n, denom: j.denom, villa: null };
    } catch (e) {
      if (!S.hl || S.hl.atriði !== dalkur) return;
      S.hl = { atriði: dalkur, heiti, loading: false, vantar: null, villa: String((e && e.message) || e).slice(0, 160) };
      vandi('heilleiki-listi', dalkur + ': ' + String((e && e.message) || e).slice(0, 120));
    }
    notify();
  }
  function smellur(el) {
    const a = el && el.dataset && el.dataset.t5;
    if (a === 'yr-sam') { keyra(el.dataset.id).then(() => load(true)); return true; }
    if (a === 'yr-sam-allt') { keyraAllt(); return true; }
    if (a === 'yr-prof') { profa(el.dataset.id); return true; }
    if (a === 'yr-hl') { opnaHeilleiki(el.dataset.hl); return true; }
    if (a === 'yr-hl-loka') { S.hl = null; notify(); return true; }
    if (a === 'yr-fyr') { try { location.hash = '#company/' + (el.dataset.fid || ''); } catch (_) {} return true; }
    return false;
  }
  document.addEventListener('input', function (e) {
    const path = e.composedPath ? e.composedPath() : [e.target];
    const t = path.find(n => n && n.getAttribute && n.getAttribute('data-hl-leit'));
    if (!t) return;
    const q = String(t.value || '').toLowerCase();
    const box = t.closest && t.closest('.yr-hlp');
    const list = box && box.querySelector('.yr-hll');
    if (!list) return;
    list.querySelectorAll('a.yr-hlr').forEach(a => { a.hidden = !!(q && a.textContent.toLowerCase().indexOf(q) < 0); });
  }, true);

  function css() {
    return [
      // þrír dálkar á tölvu (listar þurfa breidd), tveir á spjaldtölvu, einn á síma
      '.yr-grid.yr-lg{grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch;gap:8px}',
      '.yr-grid.yr-lgs{align-items:start}',   /* Kerfi + Klára: spjöld teygjast ekki — ekkert dautt svæði undir stuttu spjaldi (Agnar #39) */
      '.yr-grid.yr-lg5{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr) minmax(0,.9fr) minmax(0,1.15fr) minmax(0,1.2fr)}',
      '.yr-lw{transform-origin:50% 0}',
      '.yr-lw-snu{animation:yr-lag-snu .26s ease-out both}@keyframes yr-lag-snu{from{transform:perspective(1400px) rotateX(-70deg);opacity:0}to{transform:none;opacity:1}}',
      '@media (prefers-reduced-motion: reduce){.yr-lw-snu{animation:none}}',
      '.yr-lk6{gap:6px;padding:11px 13px 9px}.yr-lk6 .yr-kn{font-size:26px}',
      // íkona í kortahaus (17.12.2026): sama .yr-ic grunnstíll, aðeins minni og með sama appelsínugula ljóma og hitt merkið
      '.yr-kl .yr-ic{width:14px;height:14px;flex:none}',
      // „mikilvægasta kortið" í laginu (Gagnastaða/Tengingar) — mjó gyllt rönd efst, sami hreimur og málmhausinn (.yr-mb::after)
      '.yr-k-top{box-shadow:inset 0 1px 0 rgba(255,255,255,.24),inset 0 0 0 1px rgba(255,176,102,.3),inset 0 -1px 0 rgba(0,0,0,.55),0 0 0 1px rgba(0,0,0,.5),0 16px 26px -14px rgba(0,0,0,.95),0 0 28px -14px rgba(255,138,31,.5)}',
      '.yr-k-top::before{content:"";position:absolute;left:14px;right:14px;top:0;height:2px;border-radius:2px;background:linear-gradient(90deg,#ffb066,#ff6702 55%,rgba(255,103,2,0));box-shadow:0 0 12px rgba(255,103,2,.55)}',
      // þröng flokka-skil milli hópa korta (sjá klaraHtml — „Stuðningsgögn")
      '.yr-glbl{grid-column:1/-1;display:flex;align-items:center;gap:10px;margin:2px 2px -2px;font-size:10.5px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;color:#93aad0}',
      '.yr-glbl::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(160,190,235,.4),rgba(160,190,235,0))}',
      '.yr-ll{display:flex;flex-direction:column;gap:4px;min-width:0}',
      '.yr-ll.yr-ll2{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;align-items:start}',   /* Vélar: 2 dálkar svo háa spjaldið verði ekki hærra en Tengingar/Gagnagrunnur — drepur dauða bilið (Agnar #41) */
      '.yr-ll-t{max-height:268px;overflow:auto;padding-right:2px}',
      '.yr-li{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;gap:9px;min-height:36px;padding:4px 8px 4px 10px;border-radius:9px;background:rgba(0,8,22,.45);box-shadow:inset 0 1px 3px rgba(0,0,0,.7),0 1px 0 rgba(255,255,255,.08)}',
      '.yr-lt{display:flex;flex-direction:column;min-width:0}',
      '.yr-lt b{font-size:13px;font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.yr-lt i{font-style:normal;font-size:11.5px;color:#a9b8d0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.yr-lh{font-size:12px;color:#dbe6f6;white-space:nowrap;text-align:right}.yr-lh b{font-weight:600;color:#fff}',
      '.yr-lv{text-decoration:none;color:#ffaaa3}',
      '.yr-lb{flex:none;display:inline-flex;align-items:center;justify-content:center;height:30px;padding:0 12px;border-radius:9px;border:1px solid rgba(160,190,235,.35);background:linear-gradient(180deg,rgba(255,255,255,.14),rgba(0,8,24,.4));color:#fff!important;font:600 12px Poppins,system-ui,sans-serif;text-decoration:none!important;white-space:nowrap;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 3px 6px -2px rgba(0,0,0,.6)}',
      '.yr-lb:hover{border-color:rgba(255,176,102,.7)}.yr-lb:focus-visible{outline:2px solid #ffb066;outline-offset:2px}',
      '.yr-lb[disabled]{opacity:.55;cursor:progress}.yr-lb-a{border-color:rgba(255,138,31,.7);color:#ffb37a!important}',
      '.yr-lb-h{color:#dbe6f6!important;font-weight:500}',
      '.yr-lb-s{height:36px;padding:0 18px;font-size:13px;border-color:rgba(255,138,31,.6);background:linear-gradient(180deg,rgba(255,138,31,.3),rgba(120,40,0,.35))}',
      '.yr-kf .yr-lb{height:24px;padding:0 9px;font-size:11px}',
      '.yr-ld{display:flex;flex-wrap:wrap;gap:4px 10px;padding:5px 2px 0;font-size:11.5px;color:#b8c6dd}.yr-ld span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}.yr-ld .yr-led{width:7px;height:7px}',
      '.yr-bar{height:6px;border-radius:999px;background:rgba(0,8,22,.6);box-shadow:inset 0 1px 2px rgba(0,0,0,.7);overflow:hidden}.yr-bar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#ff7a1a,#ffc08a)}',
      // mælar, kvarðar og gröf undirlaganna
      '.yr-lars{padding:8px 10px 6px}.yr-lars .yr-rt{gap:6px}.yr-gauge.yr-lbg .yr-gv{font-size:22px;text-shadow:0 1px 0 rgba(0,0,0,.6)}.yr-gauge.yr-lbg .yr-gv small{font-size:12px;margin-left:1px}',
      '.yr-lbg-gr svg path:nth-of-type(4){filter:drop-shadow(0 0 6px rgba(34,197,94,.8))}.yr-lbg-or svg path:nth-of-type(4){filter:drop-shadow(0 0 6px rgba(255,138,31,.85))}.yr-lbg-rd svg path:nth-of-type(4){filter:drop-shadow(0 0 6px rgba(248,113,113,.85))}',
      '.yr-kv{position:relative;display:block;height:7px;border-radius:999px;background:rgba(0,6,20,.6);box-shadow:inset 0 1px 2px rgba(0,0,0,.8),0 1px 0 rgba(255,255,255,.09)}',
      '.yr-kv-h{background:repeating-linear-gradient(90deg,rgba(200,215,240,.7) 0 1px,rgba(120,150,200,.22) 1px calc(100% / 7))}',
      '.yr-kv i{--c:#4ade80;position:absolute;top:50%;width:11px;height:11px;margin:-5.5px 0 0 -5.5px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,var(--c) 55%);box-shadow:0 0 0 1.5px rgba(0,8,22,.9),0 0 8px var(--c)}',
      '.yr-lq{display:inline-flex;align-items:center;gap:8px}.yr-lq .yr-kv{width:58px}.yr-lq small{min-width:34px;font-size:12px;color:#dbe6f6;text-align:right;white-space:nowrap}',
      '.yr-kvs{padding:2px 6px 0}.yr-kvs .yr-kv{height:10px}.yr-kvs .yr-kv i{width:15px;height:15px;margin:-7.5px 0 0 -7.5px}.yr-kvs .yr-ax{margin-top:3px}',
      '.yr-lch{display:flex;flex-direction:column;gap:3px}.yr-lch .yr-bars{height:40px;gap:6px}.yr-lch .yr-mo{gap:6px}.yr-lch .yr-mo b{font-size:11.5px}',
      '.yr-bv{position:absolute;left:50%;top:-2px;width:7px;height:7px;margin-left:-3.5px;border-radius:50%;background:#f87171;box-shadow:0 0 6px #f87171;z-index:2}',
      '.yr-lyf{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:#a9b8d0}',
      '.yr-sp{display:inline-flex;align-items:flex-end;gap:2px;height:20px;padding:0 1px;border-bottom:1px solid rgba(255,255,255,.16)}.yr-sp i{display:block;width:5px;border-radius:2px 2px 0 0;background:linear-gradient(180deg,#a9bbd8,#5a7198)}.yr-sp .yr-nu{background:linear-gradient(180deg,#ffb066,#e85d00);box-shadow:0 0 6px -1px rgba(255,103,2,.9)}',
      '.yr-s-gy{background:linear-gradient(180deg,#c3cfe2,#7386a6)}',
      '.yr-lsk{display:flex;flex-wrap:wrap;gap:3px 14px;font-size:12px;color:#b8c6dd}.yr-lsk span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}.yr-lsk b{font-weight:600;color:#fff}.yr-lsk .yr-led{width:7px;height:7px}',
      '.yr-lr2{display:grid;grid-template-columns:86px minmax(0,1fr) auto;align-items:center;gap:8px;min-height:26px;padding:3px 10px;border-radius:9px;background:rgba(0,8,22,.45);box-shadow:inset 0 1px 3px rgba(0,0,0,.7),0 1px 0 rgba(255,255,255,.08);font-size:12px;color:#b8c6dd}',
      '.yr-lrd{display:flex;flex-wrap:wrap;gap:5px}.yr-lrd .yr-led{width:9px;height:9px}.yr-lr2 b{font-size:13px;font-weight:600;color:#fff}.yr-lr2 small,.yr-fv small{font-weight:500;color:#a9b8d0}',
      '.yr-kt{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 5px}',
      '.yr-kt span{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:7px;min-height:22px;padding:2px 7px;border-radius:8px;background:rgba(0,8,22,.45);box-shadow:inset 0 1px 3px rgba(0,0,0,.7),0 1px 0 rgba(255,255,255,.08);font-size:11.5px}',
      '.yr-kt b{font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.yr-kt em{font-style:normal;color:#a9b8d0;white-space:nowrap}.yr-kt .yr-led{width:7px;height:7px}',
      '.yr-fvs{display:flex;flex-direction:column;gap:6px}.yr-fv{display:grid;grid-template-columns:86px minmax(0,1fr) 58px;align-items:center;gap:9px;font-size:12px;color:#b8c6dd}.yr-fv b{font-weight:600;color:#fff;text-align:right;white-space:nowrap}',
      '.yr-fv .yr-bar{height:8px}.yr-bar-gr i{background:linear-gradient(90deg,#16a34a,#86efac)}',
      '.yr-fv-hn{width:100%;margin:0;padding:4px 0;border:0;background:transparent;font:inherit;color:inherit;text-align:left;cursor:pointer;border-radius:8px}',
      '.yr-fv-hn:hover .yr-bar,.yr-fv-on .yr-bar{box-shadow:0 0 0 1px rgba(255,176,102,.7)}',
      '.yr-fv-hn:focus-visible{outline:2px solid #ffb066;outline-offset:2px}',
      '.yr-hlg{display:inline-flex;align-items:center;gap:6px;margin:0;padding:0;border:0;background:none;color:#b8c6dd;font:inherit;cursor:pointer;white-space:nowrap}.yr-hlg b{font-weight:600;color:#fff}.yr-hlg:hover{color:#fff}',
      '.yr-hlp{display:flex;flex-direction:column;gap:8px;margin-top:12px;padding:12px;border-radius:12px;background:rgba(0,8,22,.45);box-shadow:inset 0 1px 3px rgba(0,0,0,.7),0 1px 0 rgba(255,255,255,.08)}',
      '.yr-hlact{display:flex;gap:8px;align-items:center;flex-wrap:wrap}',
      '.yr-hli{flex:1;min-width:140px;height:36px;padding:0 12px;border-radius:9px;border:1px solid rgba(160,190,235,.35);background:rgba(0,8,22,.55);color:#fff;font:13px Poppins,system-ui,sans-serif}',
      '.yr-hll{display:flex;flex-direction:column;gap:4px;max-height:min(52vh,420px);overflow:auto;padding-right:2px}',
      '.yr-hlr{display:flex;flex-direction:column;gap:1px;padding:8px 10px;border-radius:9px;background:rgba(0,8,22,.45);box-shadow:inset 0 1px 3px rgba(0,0,0,.7),0 1px 0 rgba(255,255,255,.08);text-decoration:none!important;color:#fff}',
      '.yr-hlr b{font-size:13.5px;font-weight:600;color:#fff}.yr-hlr i{font-style:normal;font-size:12px;color:#a9b8d0}',
      '.yr-hlr:hover{border:0;box-shadow:inset 0 1px 3px rgba(0,0,0,.7),0 0 0 1px rgba(255,176,102,.7)}',
      '.yr-trk{display:flex;flex-direction:column;align-items:flex-start;gap:3px;min-width:0}',
      '.yr-tr{min-width:max-content;display:flex;align-items:baseline;gap:6px;height:22px;padding:0 9px;border-radius:6px;font-size:11px;line-height:22px;color:#eaf0fa;white-space:nowrap;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 2px 5px -2px rgba(0,0,0,.7)}.yr-tr b{font-size:13.5px;font-weight:600;color:#fff}',
      '.yr-tr1{background:linear-gradient(180deg,#5d77a3,#33496d)}.yr-tr2{background:linear-gradient(180deg,#ff9a3d,#c94400)}.yr-tr3{background:linear-gradient(180deg,#34c36b,#15803d)}',
      '.yr-kf .yr-lnk{flex:none;text-decoration:none}',
      // bókhaldsspjaldið spannar alla röðina; félögin tvö hlið við hlið
      '.yr-lbreid{grid-column:1 / -1;display:flex}.yr-lbreid>.yr-k{flex:1;min-width:0}',
      '.yr-lb2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.yr-lbf{display:flex;flex-direction:column;gap:6px;min-width:0;padding:9px 11px;border-radius:12px;background:rgba(0,8,22,.3);box-shadow:inset 0 0 0 1px rgba(160,190,235,.14)}',
      '.yr-lbh{display:flex;align-items:baseline;gap:10px;font-size:14px;font-weight:600;color:#fff}.yr-lbh em{margin-left:auto;font-style:normal;font-size:11.5px;font-weight:500;color:#a9b8d0;white-space:nowrap}',
      '.yr-lbks{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}',
      '.yr-lbk{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:1px 7px;padding:5px 8px;border-radius:9px;background:rgba(0,8,22,.45);box-shadow:inset 0 1px 3px rgba(0,0,0,.7),0 1px 0 rgba(255,255,255,.08)}',
      '.yr-lbk i{font-style:normal;font-size:11.5px;color:#b8c6dd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.yr-lbk b{grid-column:2;font-size:17px;font-weight:600;line-height:1.1;color:#fff}.yr-lbk small{grid-column:2;font-size:11px;color:#a9b8d0}.yr-lbk .yr-led{width:8px;height:8px}',
      '.yr-s-b2{background:linear-gradient(180deg,#a9c6ff,#3b6fd6);box-shadow:inset 0 1px 0 rgba(225,236,255,.6),0 0 8px rgba(91,143,240,.7)}',
      '.yr-lars .yr-sp{align-self:flex-start;height:18px}',
      '@container yr (max-width: 1150px){.yr-lbks{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '.yr-lf{grid-template-columns:minmax(0,1fr) auto}.yr-lfh{justify-content:flex-end}',
      '.yr-lm{display:flex;align-items:center;gap:8px;padding:0 18px 10px;font-size:11.5px;color:#a9b8d0}',
      // 13.12.2026: „Gamalt eða úrelt" stendur efst í Gögnum — allt sést (brotnar í línur, ekkert dofnar út)
      '.yr-lf{padding-bottom:10px}.yr-lf .yr-fl{height:auto;min-height:44px;padding-top:6px;padding-bottom:6px}.yr-lf .yr-rail{flex-wrap:wrap;overflow:visible;-webkit-mask-image:none;mask-image:none}',
      '.yr-fvs-l .yr-fv{grid-template-columns:clamp(112px,36%,168px) minmax(0,1fr) 66px}.yr-fvs-l .yr-fv>span:first-child{white-space:normal;overflow-wrap:anywhere;line-height:1.25}',
      // 19.12.2026: „↳ brunakerfi" / „↳ búð" brotnaði í tvær línur í 44 px dálki → 84 px
      '.yr-fvs-w .yr-fv{grid-template-columns:84px minmax(0,1fr) 112px}',
      // global regla í appinu (.muted, small → #3a4250 !important) gerði einingarorðin við stóru tölurnar („atriði eftir", „reikningar eftir í Stólpa") og „/ 334" ólæsileg á navy
      '.yr-fr .yr-kn small,.yr-fr .yr-fv small{color:#c6d4ea !important}.yr-fr .yr-kn small{white-space:normal}',
      // Brautirnar (Klára): heiti + aukalína „búið af heild" til vinstri, „N eftir" til hægri (19.12.2026)
      '.yr-fvs-l .yr-fv.yr-fe{grid-template-columns:clamp(124px,40%,196px) minmax(0,1fr) 78px}.yr-fe-l{font-weight:500;font-size:12px;line-height:1.25;color:#e3ecf9;white-space:normal;overflow-wrap:anywhere}',
      '.yr-fe-u{display:block;margin-top:2px;font-style:normal;font-weight:400;font-size:11px;line-height:1.3;color:#c6d4ea}.yr-fe-e{font-style:normal;font-weight:500;font-size:11px;color:#c6d4ea}',
      '.yr-lb2.yr-lb3{grid-template-columns:repeat(3,minmax(0,1fr))}',
      '@container yr (max-width: 1150px){.yr-lb2.yr-lb3{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '@container yr (max-width: 760px){.yr-lb2.yr-lb3{grid-template-columns:minmax(0,1fr)}}',
      '@container yr (max-width: 760px){.yr-lf .yr-fl{flex-wrap:wrap;padding-left:10px}.yr-lf .yr-rail{flex:1 1 100%}.yr-lf .yr-lfh{padding:0;border:0;background:none;box-shadow:none}}',
      // ljós á rofanum Rekstur | Gögn | Kerfi (523 lagRofi)
      '.yr-seg button .yr-led{width:7px;height:7px;margin-right:6px;vertical-align:1px}',
      '@container yr (max-width: 1500px){.yr-grid.yr-lg5{grid-template-columns:repeat(3,minmax(0,1fr))}}',
      '@container yr (max-width: 1150px){.yr-grid.yr-lg,.yr-grid.yr-lg5{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      // sími: einn dálkur og takkar með raunverulegri stærð (530 stækkar ekki .yr-* snertifleti)
      '@container yr (max-width: 760px){.yr-act{flex-wrap:wrap}.yr-seg button{height:40px}.yr-grid.yr-lg,.yr-grid.yr-lg5{grid-template-columns:minmax(0,1fr)}.yr-li{min-height:56px;gap:2px 10px;grid-template-columns:auto minmax(0,1fr) auto}.yr-li .yr-lh{grid-column:2;grid-row:2;text-align:left}.yr-li .yr-lb{grid-column:3;grid-row:1 / span 2}.yr-lt b{white-space:normal}.yr-lb{height:48px;padding:0 16px;font-size:14px}.yr-kf .yr-lb{height:40px;font-size:13px}' +
        '.yr-lb2{grid-template-columns:minmax(0,1fr)}.yr-lbh{flex-wrap:wrap}.yr-lk6 .yr-kf{flex-wrap:wrap;white-space:normal;overflow:visible;gap:4px 6px}.yr-lk6 .yr-kf .yr-lnk{font-size:13px;padding:6px 0}.yr-kt{grid-template-columns:minmax(0,1fr)}.yr-kt span{min-height:34px;font-size:13px}.yr-lq .yr-kv{width:84px}.yr-fv,.yr-lr2,.yr-lsk{font-size:13px}.yr-tr{height:26px;line-height:26px;font-size:12px}' +
        '.yr-lt b{font-size:14px}.yr-lt i,.yr-lh{font-size:12.5px}.yr-lt i{white-space:normal}.yr-ll-t{max-height:none}.yr-lf{grid-template-columns:minmax(0,1fr)}.yr-lf .yr-fl+.yr-fl{display:flex}.yr-lb-s{width:100%;height:52px}' +
        '.yr-fv-hn{min-height:44px;padding:6px 0}.yr-hli{height:44px;font-size:16px}.yr-hlr{min-height:48px;padding:10px 12px}.yr-hlr b{font-size:15px}}',
      // Klára: þétt yfirlittafla (minni hæð, allt á einum skjá)
      '.yr-ktbl-wrap{gap:6px}',
      '.yr-ktbl-top{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;width:100%}',
      '.yr-kpi{position:relative;display:flex;flex-direction:column;gap:4px;padding:8px 11px;border-radius:12px;background:rgba(4,14,34,.72);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),inset 0 0 0 1px rgba(160,190,235,.18),0 8px 18px -12px rgba(0,0,0,.9)}',
      '.yr-kpi-h{display:flex;align-items:baseline;justify-content:space-between;gap:6px;font-size:12px;font-weight:600;color:#dbe6f6}',
      '.yr-kpi-h span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.yr-kpi-h b{font-size:18px;line-height:1;color:#fff}.yr-kpi-h small{font-size:11px;font-weight:500;color:#a9b8d0}',
      '.yr-kpi-s{font-size:11.5px;color:#a9b8d0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.yr-kpi-s b{color:#fff;font-weight:600}',
      '.yr-kpi-gr{color:#4ade80;font-weight:600}',
      '.yr-kpi-mini{display:grid;grid-template-columns:minmax(0,1fr) 52px;align-items:center;gap:3px 8px;font-size:11.5px;color:#b8c6dd}.yr-kpi-mini>span:nth-child(odd){display:inline-flex;align-items:center;gap:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.yr-kpi-mini b{color:#fff;font-weight:600}.yr-kpi-mini .yr-bar,.yr-kpi-mini .yr-sb{display:block;width:100%;height:5px}',
      '.yr-ktbl-2col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%}',
      '.yr-ktbl-badges{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:2px}',
      '.yr-tbl{width:100%;border-collapse:collapse;font-size:11.5px;color:#c9d6eb}',
      '.yr-tbl th{font-size:10px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#8fa6cc;text-align:left;padding:2px 5px 4px;border-bottom:1px solid rgba(160,190,235,.18)}',
      '.yr-tbl th.yr-tb-r,.yr-tbl td.yr-tb-v,.yr-tbl td.yr-tb-e,.yr-tbl td.yr-tb-p{text-align:right}',
      '.yr-tbl td{padding:3px 5px;border-bottom:1px solid rgba(160,190,235,.08);vertical-align:middle;white-space:nowrap}',
      '.yr-tbl tr:last-child td{border-bottom:0}',
      '.yr-tb-n{display:flex;align-items:center;gap:6px;max-width:190px;overflow:hidden;text-overflow:ellipsis;color:#e6eefb}',
      '.yr-tb-n .yr-led{width:6px;height:6px;flex:none}',
      '.yr-tb-b{width:32%;min-width:48px}.yr-tb-b .yr-bar{display:block;width:100%}.yr-tb-b .yr-bar,.yr-tb-cell .yr-bar{height:5px}',
      '.yr-tb-v{color:#dbe6f6;font-variant-numeric:tabular-nums}.yr-tb-v small{color:#9db2d4 !important}',
      '.yr-tb-e b{color:#fff;font-weight:600;font-variant-numeric:tabular-nums}.yr-tb-e small{color:#4ade80 !important;font-weight:600}',
      '.yr-tb-p{color:#9db2d4;width:32px;font-variant-numeric:tabular-nums}',
      '.yr-tb-y{font-weight:700;color:#fff;width:36px}',
      '.yr-tb-cell{display:grid;grid-template-columns:minmax(36px,1fr) auto;align-items:center;gap:5px}',
      '.yr-ktbl-gaps{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;padding-bottom:2px}',
      '.yr-ktbl-hl3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 12px}',
      '.yr-tbl-grp th{padding:5px 4px 2px;font-size:10px;color:#ffb066;border-bottom:1px solid rgba(255,176,102,.22)}',
      '.yr-tbl-hl tr.yr-tbl-grp:first-child th{padding-top:1px}',
      '.yr-tbl-click{cursor:pointer}.yr-tbl-click:hover td{background:rgba(255,255,255,.05);color:#fff}',
      '.yr-tbl-on td{background:rgba(255,138,31,.14);color:#fff}',
      '.yr-ktbl-stat{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 0;font-size:12px;color:#b8c6dd}.yr-ktbl-stat b{font-size:16px;color:#fff}.yr-ktbl-stat small{color:#9db2d4 !important}',
      '.yr-ktbl-ag{display:inline-flex;align-items:center;gap:6px;font-weight:600;color:#fff}',
      '.yr-ktbl-hgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 10px}',
      '.yr-ktbl-hf{display:grid;grid-template-columns:72px minmax(0,1fr) auto;align-items:center;gap:5px;font-size:11px;color:#b8c6dd}',
      '.yr-ktbl-hf span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.yr-ktbl-hf .yr-bar{height:5px}.yr-ktbl-hf b{color:#fff;font-weight:600}.yr-ktbl-hf small{color:#9db2d4 !important}',
      '.yr-ktbl-box{padding:8px 10px;gap:5px}',
      '.yr-ktbl-bh{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:#a9b8d0}.yr-ktbl-bh b{font-size:13px;color:#fff}.yr-ktbl-bh span{margin-left:auto;font-size:11px;white-space:nowrap}',
      '.yr-ktbl-bm{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 10px}',
      '.yr-ktbl-pct{font-size:20px;font-weight:700;line-height:1;color:#fff}.yr-ktbl-pct small{font-size:11px;font-weight:500;color:#9db2d4 !important}',
      '.yr-ktbl-kr{font-size:13px;color:#dbe6f6}.yr-ktbl-kr b{font-size:15px;color:#fff}.yr-ktbl-kr small{font-size:11px;color:#9db2d4 !important}',
      '@container yr (max-width: 1150px){.yr-ktbl-top{grid-template-columns:repeat(2,minmax(0,1fr))}.yr-ktbl-2col,.yr-ktbl-hl3{grid-template-columns:minmax(0,1fr)}}',
      '@container yr (max-width: 760px){.yr-ktbl-top,.yr-ktbl-hgrid{grid-template-columns:minmax(0,1fr)}}',
      // 17.12.2026 (Agnar: „laga flipa-röðina svo 'Klára' klippist ekki af"): fjórir takkar (Rekstur|Gögn|Kerfi|Klára)
      // í einni óskiptri röð eru breiðari en 523's .yr-mb (overflow:hidden) á símabreidd — síðasti bókstafurinn í „Klára"
      // klipptist því af þegjandi í stað þess að síðan segði til um það. Brýtur rofann í 2×2 í staðinn fyrir eina mjóa röð.
      '@container yr (max-width: 460px){.yr-seg-lag{flex-wrap:wrap;height:auto}.yr-seg-lag button{flex:1 1 44%;justify-content:center}}',
    ].join('\n');
  }

  window.YfirsynLog = { html, css, smellur, load, ljos, athygli, S, version: '2026-12-18e' };
})();
