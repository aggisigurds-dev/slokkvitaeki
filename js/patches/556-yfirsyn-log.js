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
  const S = { d: null, villa: null, loading: false, at: 0, bannad: false, allt: false, prof: {}, aftur: false };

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
  function ljos(lag) { kikja(); return S.d && S.d.ljos && S.d.ljos[lag] ? S.d.ljos[lag] : 'gy'; }
  // Rauð atriði undirlaganna fyrir „Þarf athygli" á forsíðulaginu (523 athygli()).
  function athygli() {
    const a = S.d && Array.isArray(S.d.athygli) ? S.d.athygli : [];
    return a.map(x => ({ lit: x.lit, t5: 'yr-lag', v: x.lag, t: '<b>' + esc(x.t) + '</b> ' + esc(x.u || ''), titill: (x.titill ? String(x.titill).replace(/\.+$/, '') + '. ' : '') + 'Smelltu til að opna lagið.' }));
  }

  /* ── smáhlutir ─────────────────────────────────────────────────────────────── */
  const kort = (titill, haegri, inni, fotur) => '<div class="yr-k yr-lk6"><span class="yr-kl">' + esc(titill) + (haegri ? '<em>' + haegri + '</em>' : '') + '</span>' + inni +
    (fotur ? '<span class="yr-kf">' + fotur + '</span>' : '') + '</div>';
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

  /* ── LAG 2: GÖGN OG INNSOG ─────────────────────────────────────────────────── */
  function lindLina(l, takki, id) {
    if (!l) return lina('gy', 'ómælt', 'heimild vantar í svarið', '', '');
    if (l.omaelt) return lina('gy', esc(l.heiti), esc(l.omaelt), 'ómælt', takki);
    const undir = (l.nyjast ? 'nýjustu gögn ' + hve(l.nyjast) + ' · ' : '') + 'samstillt ' + hve(l.samstillt);
    return lina(l.lit, esc(l.heiti), id ? samUndir(id, undir) : undir, fin(l.aldur) ? l.aldur + ' d.' : '', takki, l.skyring);
  }
  function gognHtml(g) {
    const L = Array.isArray(g.lindir) ? g.lindir : null;
    const lind = k => L ? L.find(x => x.key === k) : null;
    const K = Array.isArray(g.keyrslur) ? g.keyrslur : null;
    const keyr = j => K ? K.find(x => x.job === j) : null;
    const keyrLina = (j, takki, id) => { const k = keyr(j); if (!k) return ''; const u = (id === 'payday-greitt' ? 'greiddar kröfur merktar · ' : '') + esc(k.aetlun) + (k.stada && !/^(success|ok)$/i.test(k.stada) ? ' · <u class="yr-lv">' + esc(k.stada) + '</u>' : ''); return lina(k.lit, id === 'payday-greitt' ? 'Payday greitt · Slökkvitæki' : esc(k.heiti), id ? samUndir(id, u) : u, hve(k.sidast), takki || ''); };
    const lindirKort = (titill, inni, fotur) => L ? kort(titill, '', '<div class="yr-ll">' + inni + '</div>', fotur) : omaeltKort(titill, g.lindir);

    const timar = lindirKort('Tímar og verk',
      lindLina(lind('timavera'), samTakki('timavera'), 'timavera') + lindLina(lind('ajour'), hlekkur(BHS + '/#ajour', 'Opna', 'Ajour á ekkert API: brúartölvan sækir. Opna Ajour-síðuna í Brunahólfi.')),
      led('gr') + 'Tímavera: skýið á 2 klst. fresti<s>|</s>Ajour: brúartölva 06:45');
    const st = samSt('kostnadur');
    const reikn = lindirKort('Reikningar og kröfur',
      lindLina(lind('invoices'), samTakki('payday-bh'), 'payday-bh') + lindLina(lind('payday-sl'), samTakki('payday-slokk'), 'payday-slokk') +
      keyrLina('payday-sync-cron', samTakki('payday-greitt', 'Merkja'), 'payday-greitt') +
      (sam() ? lina(st.villa ? 'rd' : 'gy', 'Kostnaður úr pósti', samUndir('kostnadur', 'viðhengi úr eldklar@ lesin og flokkuð'), st.tima ? hve(st.tima) : '', samTakki('kostnadur', 'Lesa')) : ''),
      'Payday greitt og Kostnaður eru ekki í „Sækja allt"');
    const banki = lindirKort('Banki og kort',
      lindLina(lind('bank'), '') + lindLina(lind('islandsbanki'), '') + lindLina(lind('teya'), ''),
      hlekkur(BHS + '/#dagurinn', 'Setja inn yfirlit', 'Bankayfirlit og Teya-skýrslur eru settar inn sem skrá í Bókhaldi Brunahólfs. Opna Daginn.'));
    const efni = lindirKort('Efni · Redder',
      lindLina(lind('redder'), hlekkur(BHS + '/#dagurinn', 'Opna', 'Redder er lesið af brúartölvunni og úr Drive. Opna Daginn í Brunahólfi.')) + keyrLina('redder-bridge') + keyrLina('redder-read'), '');

    const P = g.postholf || [];
    const postur = kort('Pósthólf', P.length + ' hólf', '<div class="yr-ll">' + P.map(p => {
      const undir = (p.leid === 'gmail' ? 'Gmail · skýið' : 'Thunderbird · brúartölvur') + (p.merki ? ' · ' + esc(p.merki) : '') +
        ' · lesið ' + hve(p.lesid || p.bru_sidast) + (p.tengt === false ? ' · <u class="yr-lv">ótengt</u>' : '');
      return lina(p.lit, esc(p.netfang), p.sam ? samUndir(p.sam, undir) : undir, p.nyjast ? hve(p.nyjast) : (fin(p.aldur) ? p.aldur + ' d.' : '—'),
        p.sam ? samTakki(p.sam, 'Lesa') : '', 'Nýjasti póstur ' + hve(p.nyjast || p.lesid));
    }).join('') + '</div>', 'Hægra megin: nýjasti póstur<s>|</s>Thunderbird-hólfin les brúin sjálf');

    const keyrslur = K ? kort('Sjálfvirkar keyrslur', K.filter(k => k.lit === 'gr').length + ' / ' + K.length + ' á áætlun',
      '<div class="yr-ll yr-ll-t">' + K.map(k => lina(k.lit, esc(k.heiti), esc(k.aetlun) + (k.hvar === 'brú' ? ' · brú' : ''), hve(k.sidast), '', k.stada ? 'Síðasta staða: ' + k.stada : 'Engin keyrsla skráð')).join('') + '</div>', '')
      : omaeltKort('Sjálfvirkar keyrslur', g.keyrslur);

    const gamalt = [].concat(L ? L.filter(x => x.lit === 'rd' || x.lit === 'or') : []).map(x => '<span class="yr-ach">' + led(x.lit) + '<b>' + esc(x.heiti) + '</b> ' + (fin(x.aldur) ? x.aldur + ' d.' : '') + '</span>').join('');
    const allt = sam() ? '<button type="button" class="yr-lb yr-lb-s' + (S.allt ? ' yr-lb-a' : '') + '" data-t5="yr-sam-allt"' + (S.allt || SAEKJA_ALLT.some(id => samSt(id).keyrir) ? ' disabled' : '') +
      ' title="Tímavera (30 d.), Payday Brunahólfs, Payday Slökkvitækja og Gmail-hólfin tvö — eitt í einu. Ekki banki, Teya, Redder, Ajour, kostnaður né greiðslumerking.">' + (S.allt ? 'Sæki allt…' : 'Sækja allt') + '</button>' : '';
    return '<div class="yr-grid yr-lg">' + timar + reikn + banki + efni + postur + keyrslur + '</div>' +
      '<div class="yr-foot yr-lf"><div class="yr-fl"><span class="yr-kl yr-fk">Gamalt eða úrelt</span><div class="yr-rail">' + (gamalt || '<span class="yr-ks">Allar gagnalindir ferskar</span>') + '</div></div>' +
      '<div class="yr-fl yr-lfh">' + allt + '</div></div>';
  }

  /* ── LAG 3: KERFI ──────────────────────────────────────────────────────────── */
  function kerfiHtml(k) {
    // Tengingar
    let teng;
    if (!ok(k.tengingar)) teng = omaeltKort('Tengingar', k.tengingar);
    else {
      const t = k.tengingar, alls = t.i_lagi + t.athuga + t.nidri;
      const ekki = t.thjonustur.filter(x => x.lit === 'rd' || x.lit === 'or');
      teng = kort('Tengingar', '', '<span class="yr-kn">' + t.i_lagi + '<small>/ ' + alls + ' í lagi</small></span>' +
        '<div class="yr-ll">' + ekki.map(x => lina(x.lit, esc(x.heiti), esc(x.skyring || x.hopur || ''), x.profad ? 'prófað ' + hve(x.profad) : 'aldrei prófað',
          x.prof ? '<button type="button" class="yr-lb' + (S.prof[x.id] ? ' yr-lb-a' : '') + '" data-t5="yr-prof" data-id="' + esc(x.id) + '"' + (S.prof[x.id] ? ' disabled' : '') + ' title="Prófa þessa einu tengingu núna (kallar á þjónustuna)">' + (S.prof[x.id] ? 'Prófa…' : 'Prófa') + '</button>' : '')).join('') +
        '<div class="yr-ld">' + t.thjonustur.filter(x => x.lit === 'gr' || x.lit === 'gy').map(x => '<span title="' + esc(x.heiti + ' — ' + (x.skyring || LITNAFN[x.lit])) + '">' + led(x.lit) + esc(String(x.heiti).split('@')[0].slice(0, 16)) + '</span>').join('') + '</div></div>',
        hlekkur(BHS + '/kerfisheilsa.html', 'Kerfisheilsa', 'Allar tengingar og lyklar, með leiðbeiningum') + (t.a_ekki_vid ? '<s>|</s>' + t.a_ekki_vid + ' á ekki við' : ''));
    }
    // Vélar
    let vel;
    if (!Array.isArray(k.velar)) vel = omaeltKort('Vélar', k.velar);
    else {
      const lif = k.velar.filter(v => v.lit === 'gr').length;
      const aldur = m => !fin(m) ? '—' : m < 90 ? m + ' mín.' : m < 2880 ? Math.round(m / 60) + ' klst.' : Math.round(m / 1440) + ' d.';
      vel = kort('Vélar', lif + ' / ' + k.velar.length + ' í sambandi', '<div class="yr-ll">' + k.velar.map(v => lina(v.lit, esc(v.vel), esc(v.heimild === 'heartbeat' ? (v.athugasemd || 'lífsmark') : 'sést aðeins í lotuskrá'), aldur(v.aldur_min), '')).join('') + '</div>',
        'Grænt ≤ 90 mín.<s>|</s>gult ≤ sólarhringur');
    }
    // Gagnagrunnur
    let gr;
    if (!ok(k.grunnur)) gr = omaeltKort('Gagnagrunnur', k.grunnur);
    else {
      const g = k.grunnur, v = g.villur;
      gr = kort('Gagnagrunnur', '', '<span class="yr-kn">' + tala(g.ms) + '<small>ms svartími</small></span><div class="yr-ll">' +
        (g.afrit ? lina(g.afrit.lit, 'Afrit gagna', 'á hverri nóttu kl. 03:00', hve(g.afrit.sidast), '') : lina('gy', 'Afrit gagna', 'keyrsluskráin náðist ekki', 'ómælt', '')) +
        (ok(v) ? lina(v.nytt ? 'or' : 'gr', 'Villuvakt', tala(v.atvik) + ' atvik á 7 dögum', tala(v.opnar) + ' óleystar' + (v.nytt ? ' · ' + v.nytt + ' nýjar' : ''), hlekkur(BHS + '/kerfisheilsa.html', 'Opna', 'Villuvaktin er efst í Kerfisheilsu'))
          : lina('gy', 'Villuvakt', esc((v && v.omaelt) || 'náðist ekki'), 'ómælt', '')) +
        '</div>', led(g.ms < 800 ? 'gr' : g.ms < 2500 ? 'or' : 'rd') + 'Supabase · mælt frá þjóni');
    }
    // Kúnnaminni
    let mi;
    if (!ok(k.minni)) mi = omaeltKort('Kúnnaminni', k.minni);
    else {
      const m = k.minni, hl = fin(m.felog) && m.af ? Math.round(m.felog / m.af * 100) : null;
      mi = kort('Kúnnaminni', tala(m.virkar) + ' færslur alls', '<span class="yr-kn">' + (hl == null ? '—' : hl + ' %') + '<small>' + tala(m.felog) + ' af ' + tala(m.af) + ' félögum</small></span>' +
        '<div class="yr-bar"><i style="width:' + (hl || 0) + '%"></i></div><div class="yr-ll">' +
        lina(m.lit, 'Biðstofa', m.bid ? 'elsti hefur beðið ' + m.elsti_dagar + ' d. · síðast samþykkt ' + hve(m.sidast_ur_bid) : 'ekkert bíður', '<b>' + tala(m.bid) + '</b> í bið',
          hlekkur(BHS + '/jarvis.html', 'Samþykkja', 'Biðstofan er á Jarvis-síðunni: Minnið — Charlize')) +
        lina(m.ny_vika >= 20 ? 'gr' : m.ny_vika > 0 ? 'or' : 'rd', 'Nýtt í kúnnaminni', 'vikan á undan: ' + tala(m.fyrri_vika), tala(m.ny_vika) + ' á 7 d.', '') +
        '</div>', tala(m.faerslur) + ' kúnnafærslur<s>|</s>' + tala(m.ureltar) + ' úreltar · ' + tala(m.rangar) + ' rangar');
    }
    // Útgáfur + agentar og lotur
    const u = k.utgafur && k.utgafur.bh, a = k.agentar, lo = k.lotur;
    const utg = kort('Útgáfa og agentar', '', '<div class="yr-ll">' +
      (ok(u) ? lina('gr', 'Brunahólf í loftinu', 'commit ' + esc(u.commit || '?'), hve(u.time), '') : lina('gy', 'Brunahólf í loftinu', esc((u && u.omaelt) || 'náðist ekki'), 'ómælt', '')) +
      (ok(a) ? lina(a.raudir ? 'or' : 'gr', a.agentar + ' agentar · ' + a.skills + ' skills', 'agentaskráin uppfærð ' + hve(a.nyjast), (a.raudir + a.gulir) + ' þarf að athuga', hlekkur(BHS + '/jarvis.html', 'Opna', 'Agentaskráin og Agentanetið á Jarvis'))
        : lina('gy', 'Agentar og skills', esc((a && a.omaelt) || 'náðist ekki'), 'ómælt', '')) +
      (ok(lo) ? lina(lo.olokid ? 'or' : 'gr', 'Lotur síðustu 7 daga', lo.olokid ? lo.olokid + ' snertu kúnna án þess að skrá í kúnnaminni' : 'allar skráðu það sem þær lærðu', tala(lo.lotur) + ' lotur', '')
        : lina('gy', 'Lotur', esc((lo && lo.omaelt) || 'náðist ekki'), 'ómælt', '')) +
      '</div>', '');
    return '<div class="yr-grid yr-lg yr-lg5">' + teng + vel + gr + mi + utg + '</div>';
  }

  function html(lag, snua) {
    kikja();
    // staða innsoganna í 420 (síðasti kostnaðarlestur o.fl.) lesin einu sinni þegar Gögn opnast fyrst
    if (lag === 'gogn' && !S.samLesid && sam() && sam().lesaStodu) { S.samLesid = true; Promise.resolve(sam().lesaStodu()).then(notify, () => {}); }
    const D = S.d;
    let inni;
    if (!D) inni = '<div class="yr-tomt">' + (S.villa ? led('or') + esc(S.villa) : 'Sæki stöðu kerfisins…') + '</div>';
    else inni = (S.villa ? '<div class="yr-villa">' + led('or') + esc(S.villa) + ' — sýni stöðuna frá kl. ' + esc(klukka(D.maelt_at)) + '</div>' : '') +
      (lag === 'kerfi' ? kerfiHtml(D.kerfi || {}) : gognHtml(D.gogn || {})) +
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
  function smellur(el) {
    const a = el && el.dataset && el.dataset.t5;
    if (a === 'yr-sam') { keyra(el.dataset.id).then(() => load(true)); return true; }
    if (a === 'yr-sam-allt') { keyraAllt(); return true; }
    if (a === 'yr-prof') { profa(el.dataset.id); return true; }
    return false;
  }

  function css() {
    return [
      // þrír dálkar á tölvu (listar þurfa breidd), tveir á spjaldtölvu, einn á síma
      '.yr-grid.yr-lg{grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch}',
      '.yr-grid.yr-lg5{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr) minmax(0,.9fr) minmax(0,1.15fr) minmax(0,1.2fr)}',
      '.yr-lw{transform-origin:50% 0}',
      '.yr-lw-snu{animation:yr-lag-snu .26s ease-out both}@keyframes yr-lag-snu{from{transform:perspective(1400px) rotateX(-70deg);opacity:0}to{transform:none;opacity:1}}',
      '@media (prefers-reduced-motion: reduce){.yr-lw-snu{animation:none}}',
      '.yr-lk6{gap:9px}.yr-lk6 .yr-kn{font-size:27px}',
      '.yr-ll{display:flex;flex-direction:column;gap:5px;min-width:0}',
      '.yr-ll-t{max-height:268px;overflow:auto;padding-right:2px}',
      '.yr-li{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;gap:9px;min-height:40px;padding:5px 8px 5px 10px;border-radius:10px;background:rgba(0,8,22,.45);box-shadow:inset 0 1px 3px rgba(0,0,0,.7),0 1px 0 rgba(255,255,255,.08)}',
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
      '.yr-lf{grid-template-columns:minmax(0,1fr) auto}.yr-lfh{justify-content:flex-end}',
      '.yr-lm{display:flex;align-items:center;gap:8px;padding:0 18px 12px;font-size:11.5px;color:#a9b8d0}',
      // ljós á rofanum Rekstur | Gögn | Kerfi (523 lagRofi)
      '.yr-seg button .yr-led{width:7px;height:7px;margin-right:6px;vertical-align:1px}',
      '@container yr (max-width: 1500px){.yr-grid.yr-lg5{grid-template-columns:repeat(3,minmax(0,1fr))}}',
      '@container yr (max-width: 1150px){.yr-grid.yr-lg,.yr-grid.yr-lg5{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      // sími: einn dálkur og takkar með raunverulegri stærð (530 stækkar ekki .yr-* snertifleti)
      '@container yr (max-width: 760px){.yr-act{flex-wrap:wrap}.yr-seg button{height:40px}.yr-grid.yr-lg,.yr-grid.yr-lg5{grid-template-columns:minmax(0,1fr)}.yr-li{min-height:56px;gap:2px 10px;grid-template-columns:auto minmax(0,1fr) auto}.yr-li .yr-lh{grid-column:2;grid-row:2;text-align:left}.yr-li .yr-lb{grid-column:3;grid-row:1 / span 2}.yr-lt b{white-space:normal}.yr-lb{height:48px;padding:0 16px;font-size:14px}.yr-kf .yr-lb{height:40px;font-size:13px}' +
        '.yr-lt b{font-size:14px}.yr-lt i,.yr-lh{font-size:12.5px}.yr-lt i{white-space:normal}.yr-ll-t{max-height:none}.yr-lf{grid-template-columns:minmax(0,1fr)}.yr-lf .yr-fl+.yr-fl{display:flex}.yr-lb-s{width:100%;height:52px}}',
    ].join('\n');
  }

  window.YfirsynLog = { html, css, smellur, load, ljos, athygli, S, version: '2026-12-10b' };
})();
