/* 410 — ÞJÓNUSTU-TENGINGAR: þrír verð-gluggar í Vörur og þjónusta  (24.09.2026)
 *
 * Af hverju þessi pappi er til (Agnar 24.09.2026):
 *   Reikningur á Línuborun (R-001011) rukkaði 2× „Léttvatn 9 L" sem
 *   „Léttvatnstæki 6L. yfirferð" á 3.150 kr. Tvær ástæður, báðar í 129:
 *
 *     a) `SIZELESS_SVC` (/léttv|lettv|abf|froð|brunaslang|reykskynj|teppi/)
 *        HENDIR stærðinni áður en leitað er. Það var rétt fyrir brunaslöngur
 *        og teppi, en léttvatn, froða og ABF HAFA stærðir — 2L, 6 L, 9 L.
 *        Fyrirspurnin verður því bara „lettvatn" og eina léttvatnsvaran
 *        vinnur með fullu skori, hver sem stærð tækisins er.
 *     b) Aðalleitin `findMatchingServices` hefur ENGAN stærðarvörð. Varaleiðin
 *        `findReplacementProduct` fékk slíkan vörð 16.06.2026 („never bill a
 *        9 kg price for a 6 kg unit") — aðalleitin sat eftir.
 *
 *   Ný 9 L vara ein og sér lagar þetta EKKI; (a) hendir stærðinni áfram.
 *   Skráð tenging er leiðin fram hjá ágiskuninni.
 *
 *   Þrjú reikningsflæði verðleggja þjónustu og ENGIN tvö gera það eins:
 *     🧯 Slökkvitæki   → nafnaleit í `vorur` (flokkur Þjónusta), engin skráð tenging
 *     🚨 Brunakerfi    → eigin verðlisti í app_settings.brunakerfi_verdlisti
 *     🍳 Slökkvikerfi  → handslegið verð í hverja skýrslu (slokkvikerfi_skodanir.kostnadur)
 *
 *   Þessi pappi gefur hverju flæði glugga þar sem SÉST hvað er tengt við hvað,
 *   hægt er að skipta um tengingu, og hægt er að búa til nýja þjónustulínu með
 *   verði sem birtist samstundis í tengi-listunum.
 *
 * GEYMSLA — `thjonustu_tengingar` (Supabase, búin til 24.09.2026):
 *   flokkur + lykill  →  vara_id.  Skráð tenging á ALLTAF að ganga fyrir
 *   nafnaleit. Tenging sem vantar á að verða sýnileg og rauð, ekki þögul.
 *   CLAUDE.md-reglan um samstillingu milli véla: þetta eru VERÐ á reikninga,
 *   svo ekkert af þessu má lifa í localStorage.
 *
 * Pappinn á GLUGGANA. `js/vorur.js` á takkana sem opna þá (CLAUDE.md regla 4 —
 * tveir pappar mega aldrei eiga sama hnútinn).
 */
(function () {
  'use strict';

  var AUÐK = 'p410';
  // 16.11.2026 (Agnar: „nýtt co2 5kg kemur út sem notað … get ekki breytt því í tengingar"):
  // þriðja þjónustan — Nýtt. Fyrir nýtt tæki rukkar 129 endurnýjunarverð (findReplacementProduct),
  // hrein nafnaleit sem fann „Notaðir 5kg CO₂ kútar" fyrir nýjan CO₂ 5kg. Nú má festa tenginguna
  // (tegund+stærð+nyitt → rétt vara) hér, og 129/128/210 spyrja hana á undan ágiskuninni.
  var SVAR_KIND = [['yfirferd', 'Yfirferð'], ['hledsla', 'Hleðsla'], ['nyitt', 'Nýtt']];
  var SVAR_LINUR = [
    ['skodun',  '🍳 Skoðun slökkvikerfis', 'stk'],
    ['vinna',   '🛠 Vinna',                'klst'],
    ['skyrsla', '📄 Skýrslugerð',          'stk'],
    ['akstur',  '🚗 Akstur',               'stk']
  ];

  var FLOKKAR = {
    // 09.11.2026: sjálfgefin sýn er verðlisti (sama snið og brunakerfi); tengingarnar búa í ✎ Tengingar (undirTengingar)
    slokkvitaeki: { tákn: '🧯', titill: 'Slökkvit. þjónusta — verð',
      undir: 'Verðlisti slökkvitækjaþjónustu og hvaða tæki hver liður telur',
      undirTengingar: 'Hvaða þjónustulína ársskoðunin rukkar fyrir hverja tegund og stærð' },
    brunakerfi:   { tákn: '🚨', titill: 'Brunak. þjónusta — verð',
      undir: 'Verðlisti brunakerfisskýrslunnar og hvaða búnaðarlínu hver liður telur' },
    slokkvikerfi: { tákn: '🍳', titill: 'Slökkvikerfis þjónusta — verð',
      undir: 'Sjálfgefin verð á línurnar í slökkvikerfisskýrslunni' },
    // 14.10.2026 (Agnar: „setja verðlista fyrir verkstæði varahlutirnir í dökk metal gráu"): vörurnar í flokknum
    // Varahlutir — þær sem verkstæðið setur á verk (78/430) — með verði, birgðum og ✎ Vara. Takkinn er í 469.
    verkstaedi:   { tákn: '🔧', titill: 'Verkstæði · varahlutir — verð',
      undir: 'Varahlutirnir sem verkstæðið setur á verk — verð, birgðir og ✎ beint á vöruna' },
    // 14.10.2026 12:29 (Agnar: „nýjan lista þarna fyrir vinnuliði … eigum eftir að ákveða verð þar almennilega.
    // Uppsetning á slökkvitæki, upps. á skilti. Síðan bara bæta við línum. Tengjum það síðar"): frjáls listi,
    // heiti + verð án vsk, býr í app_settings.vinnulidir_verdlisti — tengist engu enn.
    vinnulidir:   { tákn: '🛠', titill: 'Vinnuliðir — verð',
      undir: 'Vinna sem er ekki vara: uppsetning, vinna á staðnum. Verð ákveðin hér, tengingar koma síðar' }
  };

  // ── gögn ────────────────────────────────────────────────────────────────
  var G = { vorur: [], tengingar: {}, tegundir: [], bkListi: null, hlaðið: false };

  function SB() { return (window.DB && DB.sb) || null; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function kr(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr'; }   // reiknað hér: toLocaleString('is-IS') skrifar „1,240“ í Chrome og Edge
  // verðreitir brunakerfis-listans: „16.670" ↔ 16670 (þúsundapunktur), „1,5" ↔ 1.5 — sama lesning og 273 num()
  function verdTala(v) { var s = String(v == null ? '' : v).replace(/\s/g, '').replace(/\.(?=\d{3}(?:[.,]|$))/g, '').replace(',', '.'); var n = parseFloat(s); return isFinite(n) ? n : null; }
  function verdInn(v) { var n = verdTala(v); if (n == null) return ''; return Number.isInteger(n) ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : String(n).replace('.', ','); }
  // Nýr liður neðst í brunakerfis-listann — sama vistun og verðin (savePriceItems í 273)
  async function baetaVidLid(rot) {
    var BK = window.BrunakerfiSkyrsla; if (!BK || !BK.priceItems || !BK.savePriceItems) return;
    var nafnEl = rot.querySelector('#' + AUÐK + '-nyr-nafn'), verdEl = rot.querySelector('#' + AUÐK + '-nyr-verd'), tegEl = rot.querySelector('#' + AUÐK + '-nyr-teg'), takki = rot.querySelector('#' + AUÐK + '-nyr-baeta');
    var nafn = String(nafnEl.value || '').trim(), n = verdTala(verdEl.value);
    if (!nafn) { nafnEl.focus(); segja('Skrifaðu heiti liðarins', true); return; }
    if (n == null || n < 0) { verdEl.classList.add('villa'); verdEl.focus(); segja('Ógilt verð — skrifaðu tölu, t.d. 14.500', true); return; }
    var items = BK.priceItems().map(function (x) { return { name: x.name, price: x.price, link: x.link, teg: x.teg }; });
    if (items.some(function (x) { return String(x.name).trim().toLowerCase() === nafn.toLowerCase(); })) { nafnEl.classList.add('villa'); segja('„' + nafn + '“ er þegar í listanum — breyttu verðinu í röðinni', true); return; }
    items.push({ name: nafn, price: n, link: '', teg: tegEl.value === 'vara' ? 'vara' : 'thjonusta' });
    takki.disabled = true;
    try {
      var ok = await BK.savePriceItems(items);
      if (ok) { segja(nafn + ': ' + kr(n) + ' bætt við ✓'); try { await hlada(true); } catch (_) {} teikna(); var r = document.querySelector('#' + AUÐK + '-nyr-nafn'); if (r) r.focus(); }
      else { try { await hlada(true); } catch (_) {} teikna(); }   // úrelt / net — 273 sýndi skilaboðin, listinn endurlesinn (innslátturinn stendur ekki eftir; sjá skilaboðin)
    } catch (e) { segja('Vistun brást: ' + String((e && e.message) || e), true); }
    finally { if (takki.isConnected) takki.disabled = false; }
  }
  // Eitt verð breytt í 410 → allur listinn vistaður um 273 (úreldingarvörðurinn þar ræður). Reiturinn segir satt:
  // grænn rammi = vistað, rauður = ekki vistað (gildið stendur í reitnum þar til listinn er endurlesinn).
  async function vistaVerd(inp) {
    var BK = window.BrunakerfiSkyrsla; if (!BK || !BK.priceItems || !BK.savePriceItems) return;
    var n = verdTala(inp.value);
    if (n == null || n < 0) { inp.classList.add('villa'); segja('Ógilt verð — skrifaðu tölu, t.d. 14.500', true); return; }
    var items = BK.priceItems().map(function (x) { return { name: x.name, price: x.price, link: x.link, teg: x.teg }; });
    var it = items[+inp.dataset.vi];
    if (!it || it.name !== inp.dataset.nafn) it = items.filter(function (x) { return x.name === inp.dataset.nafn; })[0];
    if (!it) { inp.classList.add('villa'); segja('Fann ekki liðinn „' + inp.dataset.nafn + '“ í listanum — endurhlaða gluggann', true); return; }
    if (it.price === n) { inp.classList.remove('villa'); inp.value = verdInn(n); return; }
    inp.disabled = true;
    try {
      var ok = await BK.savePriceItems(items.map(function (x) { return x === it ? { name: x.name, price: n, link: x.link, teg: x.teg } : x; }));
      if (ok) { inp.classList.remove('villa'); inp.classList.add('ok'); inp.value = verdInn(n); segja(it.name + ': ' + kr(n) + ' vistað ✓'); setTimeout(function () { inp.classList.remove('ok'); }, 1800); }
      else { inp.classList.add('villa'); try { await hlada(true); } catch (_) {} teikna(); }   // úrelt / net: 273 sýndi skilaboðin — listinn endurlesinn
    } catch (e) { inp.classList.add('villa'); segja('Vistun brást: ' + String((e && e.message) || e), true); }
    finally { inp.disabled = false; }
  }
  function krVsk(n, vsk) { return kr((Number(n) || 0) * (1 + (Number(vsk) || 24) / 100)); }

  // ── nafnaleitin úr 129, orðrétt, svo glugginn sýni það sem GERIST í dag ──
  // Þessi hermun má ALDREI víkja frá 129; víki hún, lýgur glugginn.
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/ð/g, 'd').replace(/þ/g, 'th')
      .replace(/æ/g, 'ae').replace(/[áàâ]/g, 'a').replace(/[éèê]/g, 'e')
      .replace(/[íìî]/g, 'i').replace(/[óòô]/g, 'o').replace(/[úùû]/g, 'u')
      .replace(/[ýỳ]/g, 'y').replace(/ö/g, 'o')
      .replace(/[₀-₉]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x2080 + 0x30); })
      .replace(/[⁰¹²³⁴-⁹]/g, function (ch) {
        var m = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
        return m[ch] || ch;
      })
      .replace(/[._,()]/g, ' ')
      .replace(/(\d)([a-z])/g, '$1 $2')
      .replace(/\s+/g, ' ').trim();
  }
  function tokenMatches(q, n) {
    if (q === n) return true;
    if (q.length < 4 || n.length < 4) return false;
    var st = Math.min(q.length, n.length, 5);
    if (q.slice(0, st) === n.slice(0, st)) return true;
    if (q.indexOf(n) >= 0 || n.indexOf(q) >= 0) return true;
    return false;
  }
  // 129 hendir stærðinni fyrir þessar tegundir áður en leitað er. Listinn er
  // orðréttur úr 129 (SIZELESS_SVC); víki hann, lýgur glugginn.
  var STAERDARLAUS = /léttv|lettv|abf|froð|frod|brunaslang|brunaslöng|brunaslong|hose|reykskynj|hitaskynj|smoke|teppi|blanket/i;
  var erStaerd = function (t) { return /^\d/.test(t); };

  // 24.09.2026 (Agnar: „eitthvað tvítak þarna") — 129 steypir tegundum saman í
  // FJÖLSKYLDU áður en hún reiknar (ABC Duft, PFC Duft og Duft = „Duft"; CO2 og
  // CO₂ = „CO₂") og LES tenginguna með fjölskyldu-heitinu. Glugginn skrifaði
  // hráa heitið, svo „ABC Duft|2 kg|yfirferd" hefði aldrei lesist. Sama röðun
  // hér og í 129 normalizeTypeFamily — víki hún, deyja tengingarnar þegjandi.
  function fjolskylda(t) {
    var s = String(t || '').toLowerCase();
    if (!s.trim() || s === '(vantar)') return '—';
    if (/\bduft\b|\babc\b|\bpfc\b/.test(s)) return 'Duft';
    if (/co2|co₂|co_?2|kolsyr|kolsýr/.test(s)) return 'CO₂';
    if (/léttv|lettv|abf|froð|frod/.test(s)) return 'Léttvatn';
    if (/brunaslang|brunaslöng|brunaslong|hose/.test(s)) return 'Brunaslanga';
    if (/reykskynj|smoke/.test(s)) return 'Reykskynjari';
    if (/teppi|blanket/.test(s)) return 'Eldvarnateppi';
    return t || '—';
  }
  // Steypir röðum sýnarinnar saman eftir fjölskyldu + stærð; hráu heitin
  // fylgja með (`hra`) svo sjáist hvað liggur undir hverri línu.
  function steypaTegundir(radir) {
    var m = {}, ut = [];
    (radir || []).forEach(function (t) {
      var teg = fjolskylda(t.tegund), st = String(t.staerd || '').trim();
      var k = teg + '|' + st;
      if (!m[k]) { m[k] = { tegund: teg, staerd: st, fjoldi: 0, hra: [] }; ut.push(m[k]); }
      m[k].fjoldi += Number(t.fjoldi) || 0;
      if (t.tegund !== teg && m[k].hra.indexOf(t.tegund) < 0) m[k].hra.push(t.tegund);
    });
    ut.sort(function (a, b) { return b.fjoldi - a.fjoldi; });
    return ut;
  }

  // ── SKRÁIN — tegundir og stærðir (taeki_tegundir) ────────────────────────
  // Fellilistarnir (73 fjölda-skráning, 132 stærðardálkur) lesa héðan í stað
  // harðkóðaðra lista. Hleðst við ræsingu svo hún sé tilbúin þegar gluggi opnast;
  // sé hún ekki komin falla þeir á gömlu listana sína. `window.TaekiTegundir`.
  var Skra = (function () {
    var radir = null, lofad = null;
    function setja(r) { radir = (r || []).slice().sort(function (a, b) { return (a.rod - b.rod) || String(a.tegund).localeCompare(String(b.tegund), 'is'); }); }
    function hlada() {
      if (lofad) return lofad;
      var sb = SB();
      if (!sb) return Promise.resolve([]);
      lofad = sb.from('taeki_tegundir').select('*').eq('virk', true).order('rod')
        .then(function (r) { if (!r.error) setja(r.data || []); return radir || []; })
        .catch(function () { return radir || []; });
      return lofad;
    }
    function tegundir() {
      var ut = [];
      (radir || []).forEach(function (r) { if (ut.indexOf(r.tegund) < 0) ut.push(r.tegund); });
      return ut;
    }
    function staerdir(tegund) {
      var f = fjolskylda(tegund), ut = [];
      (radir || []).forEach(function (r) {
        if (r.tegund === tegund || fjolskylda(r.tegund) === f) {
          var s = r.staerd || '—';
          if (ut.indexOf(s) < 0) ut.push(s);
        }
      });
      return ut;
    }
    return { setja: setja, hlada: hlada, tegundir: tegundir, staerdir: staerdir,
      klar: function () { return !!radir; } };
  })();
  window.TaekiTegundir = Skra;
  // Ræsing: létt sókn, engin biðröð — sé DB ekki komið reynir 73 aftur við opnun.
  setTimeout(function () { try { Skra.hlada(); } catch (_) {} }, 1500);

  async function skraTegund(tegund, staerd) {
    var sb = SB(); if (!sb) throw new Error('Engin gagnabankatenging');
    tegund = String(tegund || '').trim(); staerd = String(staerd || '').trim();
    if (staerd === '—') staerd = '';
    if (!tegund) throw new Error('Tegund vantar');
    var r = await sb.from('taeki_tegundir')
      .upsert({ tegund: tegund, staerd: staerd, virk: true, uppfaert: new Date().toISOString(),
        uppfaert_af: (window.state && state.currentUser) || null }, { onConflict: 'tegund,staerd' })
      .select().single();
    if (r.error) throw r.error;
    return r.data;
  }
  // Fjarlægir línu sem ENGIN tæki bera: skráar-raðirnar og tengingar hennar.
  async function eydaLinu(t) {
    var sb = SB(); if (!sb) throw new Error('Engin gagnabankatenging');
    var nofn = [t.tegund].concat(t.hra || []);
    var r1 = await sb.from('taeki_tegundir').delete().in('tegund', nofn).eq('staerd', t.staerd);
    if (r1.error) throw r1.error;
    var lyklar = SVAR_KIND.map(function (k) { return t.tegund + '|' + t.staerd + '|' + k[0]; });
    var r2 = await sb.from('thjonustu_tengingar').delete().eq('flokkur', 'slokkvitaeki').in('lykill', lyklar);
    if (r2.error) throw r2.error;
    lyklar.forEach(function (l) { delete G.tengingar['slokkvitaeki//' + l]; });
  }

  // Lag 3 í 129: reykskynjara-afbrigði fara BEINT á söluvöru.
  function reykAfbrigdi(tegund, staerd) {
    if (!/reykskynj|smoke/.test(norm(tegund))) return null;
    var st = norm(staerd), vil = null;
    if (/batter/.test(st)) vil = 'reykskynjari';
    else if (/langl/.test(st)) vil = 'reykskynjari 2';
    else if (/samteng/.test(st)) vil = 'reykskynjari 3';
    if (!vil) return null;
    for (var i = 0; i < G.vorur.length; i++) if (norm(G.vorur[i].nafn) === vil) return G.vorur[i];
    return null;
  }

  // Lag 1 í 129: aðalleitin. ENGINN stærðarvörður — það er hluti af villunni.
  function adalleit(tegund, leitarStaerd, thjonusta) {
    var q = norm(tegund + ' ' + leitarStaerd).split(' ').filter(Boolean);
    var best = null;
    for (var i = 0; i < G.vorur.length; i++) {
      var p2 = G.vorur[i], n = norm(p2.nafn);
      var erH = /hledsla/.test(n), erY = /yfirferd/.test(n);
      if (!erH && !erY) continue;
      if (thjonusta === 'hledsla' && !erH) continue;
      if (thjonusta === 'yfirferd' && !erY) continue;
      var nt = n.split(' ').filter(Boolean), passa = 0, sterk = 0;
      for (var j = 0; j < q.length; j++) {
        var qt = q[j];
        /* jshint loopfunc:true */
        if (nt.some(function (x) { return tokenMatches(qt, x); })) { passa++; if (qt.length >= 3) sterk++; }
      }
      if (!sterk) continue;
      var skor = passa / Math.max(1, q.length);
      if (skor < 0.5) continue;
      if (!best || skor > best.skor) best = { vara: p2, skor: skor, nt: nt };
    }
    return best;
  }

  // Lag 2 í 129: endurnýjunarverð (teppi o.fl.). ÞESSI hefur stærðarvörð.
  function varaleit(tegund, staerd) {
    var q = norm(tegund + ' ' + staerd).split(' ').filter(Boolean);
    var qStaerd = q.some(erStaerd), best = null;
    for (var i = 0; i < G.vorur.length; i++) {
      var p2 = G.vorur[i], n = norm(p2.nafn);
      if (/hledsla|yfirferd/.test(n)) continue;
      var nt = n.split(' ').filter(Boolean), passa = 0, sterk = 0, staerdSammala = false;
      for (var j = 0; j < q.length; j++) {
        var qt = q[j];
        /* jshint loopfunc:true */
        if (nt.some(function (x) { return tokenMatches(qt, x); })) {
          passa++; if (qt.length >= 3) sterk++; if (erStaerd(qt)) staerdSammala = true;
        }
      }
      if (!sterk) continue;
      if (qStaerd && nt.some(erStaerd) && !staerdSammala) continue;
      var skor = passa / Math.max(1, q.length);
      if (skor >= 0.5 && (!best || skor > best.skor)) best = { vara: p2, skor: skor };
    }
    return best;
  }

  // Heildarhermun: skilar { vara, leid, staerdHunsud, staerdRong } eða null.
  // `leid` segir HVAÐA lag 129 notaði, svo merkið í töflunni sé ekki ágiskun.
  function nafnaleit(tegund, staerd, thjonusta) {
    var reyk = reykAfbrigdi(tegund, staerd);
    if (reyk) return { vara: reyk, leid: 'afbrigdi', staerdHunsud: false, staerdRong: false };
    // Nýtt: engin þjónustulína (yfirferð/hleðsla) á við — 129 rukkar endurnýjunar-/söluverð
    // vöru (findReplacementProduct). Hermum hana með sama stærðarverðinum (varaleit), svo
    // dálkurinn sýni sömu ágiskun og reikningurinn þar til tengingin er fest.
    if (thjonusta === 'nyitt') {
      var vn = varaleit(tegund, staerd);
      if (!vn) return null;
      var vnTolur = norm(vn.vara.nafn).split(' ').filter(erStaerd);
      var tnTolur = norm(tegund + ' ' + staerd).split(' ').filter(erStaerd);
      return { vara: vn.vara, leid: 'vara', staerdHunsud: false, staerdRong: false,
        staerdVantar: !tnTolur.length && vnTolur.length > 0 };
    }
    var hunsud = STAERDARLAUS.test(tegund);
    var leitarStaerd = hunsud ? '' : staerd;
    var a = adalleit(tegund, leitarStaerd, thjonusta);
    if (a) {
      // Ber varan sömu stærð og tækið? Sami vörður og `findReplacementProduct`
      // fékk 16.06.2026 — aðeins árekstur telst villa. Beri annað hvort enga
      // stærð (t.d. „Yfirferð Brunaslanga" á 30 m slöngu) er ekkert að.
      var taekiTolur = norm(tegund + ' ' + staerd).split(' ').filter(erStaerd);
      var voruTolur = a.nt.filter(erStaerd);
      var arekstur = taekiTolur.length > 0 && voruTolur.length > 0 &&
        !taekiTolur.some(function (t) { return voruTolur.indexOf(t) >= 0; });
      return {
        vara: a.vara, leid: 'adal',
        // Stærðinni var hent OG varan ber aðra stærð → öll tæki tegundarinnar
        // fá þetta verð, hver sem stærð þeirra er. Það er Línuborun-villan.
        staerdHunsud: hunsud && arekstur,
        staerdRong: !hunsud && arekstur,
        // 24.09: tækið ber ENGA stærð en varan gerir það („ABC Duft —" → „Duft 2 kg").
        // Vörðurinn í 129 sleppir þessu (rétt fyrir slöngur), en hér er verðið
        // handahófskennt — fyrsta duft-varan sem leitin hitti. Rautt, ekki blátt.
        staerdVantar: !taekiTolur.length && voruTolur.length > 0
      };
    }
    var v = varaleit(tegund, staerd);
    if (v) {
      var vTolur = norm(v.vara.nafn).split(' ').filter(erStaerd);
      var tTolur = norm(tegund + ' ' + staerd).split(' ').filter(erStaerd);
      return { vara: v.vara, leid: 'vara', staerdHunsud: false, staerdRong: false,
        staerdVantar: !tTolur.length && vTolur.length > 0 };
    }
    return null;
  }

  // ── hleðsla ─────────────────────────────────────────────────────────────
  async function hlada(thvinga) {
    if (G.hlaðið && !thvinga) return;
    var sb = SB();
    if (!sb) throw new Error('Engin gagnabankatenging');
    var svör = await Promise.all([
      // 129 leitar í ÖLLUM virkum vörum, ekki bara flokknum Þjónusta (t.d.
      // Eldvarnarteppi undir „Eldvarnir" — þar er rukkað endurnýjunarverð).
      // Hermunin hér verður að hafa sama mengi, annars lýgur hún.
      sb.from('vorur').select('id,nafn,flokkur,verd_an_vsk,vsk_prosenta,virkt,birgdir')
        .eq('virkt', true).order('nafn'),
      sb.from('thjonustu_tengingar').select('*'),
      sb.from('v_taeki_tegundir').select('*').order('fjoldi', { ascending: false }),
      // Skráin (taeki_tegundir, 24.09) — tegundir/stærðir sem Agnar hefur skráð,
      // líka þær sem ekkert tæki ber enn (t.d. Léttvatn 9 L áður en fyrsta selst).
      sb.from('taeki_tegundir').select('*').eq('virk', true).order('rod')
    ]);
    if (svör[0].error) throw svör[0].error;
    if (svör[1].error) throw svör[1].error;
    G.vorur = svör[0].data || [];
    G.tengingar = {};
    (svör[1].data || []).forEach(function (t) { G.tengingar[t.flokkur + '//' + t.lykill] = t; });
    G.skra = svör[3].error ? [] : (svör[3].data || []);
    Skra.setja(G.skra);
    // Sýnin getur vantað á eldri afritum — þá stendur listinn tómur frekar en að glugginn hrynji.
    // Línur = tæki í skránni ∪ skráðar tegundir/stærðir ∪ skráðar tengingar (fjöldi 0 ef engin tæki).
    var hraar = (svör[2].error ? [] : (svör[2].data || [])).slice();
    G.skra.forEach(function (s) { hraar.push({ tegund: s.tegund, staerd: s.staerd, fjoldi: 0 }); });
    Object.keys(G.tengingar).forEach(function (k) {
      var t = G.tengingar[k];
      if (t.flokkur === 'slokkvitaeki' && t.tegund) hraar.push({ tegund: t.tegund, staerd: t.staerd || '', fjoldi: 0 });
    });
    G.tegundir = steypaTegundir(hraar);
    G.tegundaVilla = svör[2].error ? String(svör[2].error.message || svör[2].error) : '';
    try {
      G.bkListi = (window.AppSettings && AppSettings.path)
        ? AppSettings.path('brunakerfi_verdlisti') : null;
    } catch (e) { G.bkListi = null; }
    G.hlaðið = true;
  }

  function teng(flokkur, lykill) { return G.tengingar[flokkur + '//' + lykill] || null; }
  function vara(id) {
    for (var i = 0; i < G.vorur.length; i++) if (String(G.vorur[i].id) === String(id)) return G.vorur[i];
    return null;
  }

  async function vistaTengingu(flokkur, lykill, varaId, aukalegt) {
    var sb = SB(); if (!sb) throw new Error('Engin gagnabankatenging');
    var röð = Object.assign({
      flokkur: flokkur, lykill: lykill,
      vara_id: varaId ? Number(varaId) : null,
      uppfaert: new Date().toISOString(),
      uppfaert_af: (window.state && state.currentUser) || null
    }, aukalegt || {});
    var r = await sb.from('thjonustu_tengingar')
      .upsert(röð, { onConflict: 'flokkur,lykill' }).select().single();
    if (r.error) throw r.error;
    G.tengingar[flokkur + '//' + lykill] = r.data;
    // 129 (ársskoðunar-útreikningurinn) og 128 (fjölda-glugginn) eiga skyndiminni
    // af tengingunum — segja þeim að það sé úrelt svo nýja verðið sjáist strax.
    try { window.dispatchEvent(new CustomEvent('thjonustu-tengingar-breytt', { detail: r.data })); } catch (_) {}
    return r.data;
  }

  // Ný þjónustulína í `vorur` — sama dálkamynstur og vorur.js notar.
  async function nyThjonusta(nafn, verdMedVsk, vskPct) {
    var sb = SB(); if (!sb) throw new Error('Engin gagnabankatenging');
    var vsk = Number(vskPct) || 24;
    var anVsk = Math.round(((Number(verdMedVsk) || 0) / (1 + vsk / 100)) * 100) / 100;
    var r = await sb.from('vorur').insert({
      nafn: String(nafn || '').trim(), flokkur: 'Þjónusta',
      verd_an_vsk: anVsk, vsk_prosenta: vsk, birgdir: 0, virkt: true
    }).select().single();
    if (r.error) throw r.error;
    G.vorur.push(r.data);
    G.vorur.sort(function (a, b) { return String(a.nafn).localeCompare(String(b.nafn), 'is'); });
    return r.data;
  }

  // ── útlit ───────────────────────────────────────────────────────────────
  function stilar() {
    if (document.getElementById(AUÐK + '-stil')) return;
    var st = document.createElement('style');
    st.id = AUÐK + '-stil';
    // B32 (Agnar 30.09: „ljótur og ekki í þema síðunnar“) — Brunastál C: málmhaus með hnoðum, Playfair-titill, MONO-merki,
    // silfurtakkar 4 px, plötur í stað pastel-pilla. Klasar og ídenti óbreytt — hlustararnir finna allt sitt.
    st.textContent = [
      '#' + AUÐK + '-bak{position:fixed;inset:0;z-index:12000;background:rgba(8,10,14,.66);',
      '  display:flex;align-items:flex-start;justify-content:center;padding:28px 16px;overflow:auto;font-family:\"IBM Plex Sans\",system-ui,-apple-system,sans-serif}',
      // overflow:clip (ekki hidden) svo hausinn geti staðið fastur efst meðan bakgrunnurinn skrunar — 14.10.2026, sími:
      // langi listinn ýtti ✕ upp undir app-hausinn og ekki var hægt að loka glugganum.
      '#' + AUÐK + '-gluggi{width:min(1120px,100%);background:#fff;border:1px solid #000;border-radius:12px;',
      '  box-shadow:0 30px 60px -20px rgba(0,0,0,.7),0 2px 6px rgba(0,0,0,.3);overflow:hidden;overflow:clip;font:inherit}',
      '#' + AUÐK + '-haus{position:sticky;top:-28px;z-index:3;display:flex;align-items:center;gap:14px;padding:12px 26px;',
      '  background:linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%);color:#fff;border-bottom:1px solid #000;box-shadow:inset 0 1px 0 rgba(255,255,255,.1)}',
      '#' + AUÐK + '-haus::before,#' + AUÐK + '-haus::after{content:"";position:absolute;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#f4f6f8 0%,#aab1bb 40%,#3b3f46 100%);box-shadow:0 1px 1px rgba(0,0,0,.7);pointer-events:none}',
      '#' + AUÐK + '-haus::before{left:9px}#' + AUÐK + '-haus::after{right:9px}',
      'html body #' + AUÐK + '-haus h2{margin:0;font-family:\"Playfair Display\",Georgia,serif;font-size:19px;font-weight:800;letter-spacing:-.01em;'
        + 'color:#fff!important;text-shadow:0 1px 0 rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.35)}',
      '#' + AUÐK + '-haus p{margin:3px 0 0;font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:11px;letter-spacing:.04em;color:#d5dbe6}',
      '#' + AUÐK + '-loka{margin-left:auto;background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);color:#eef1f4;border:1px solid #000;box-shadow:inset 0 1px 0 rgba(255,255,255,.14);',
      '  flex:none;width:32px;height:32px;border-radius:4px;font-size:15px;cursor:pointer;line-height:1}',
      '#' + AUÐK + '-loka:hover{filter:brightness(1.25)}',
      // ✎ Breyta verðlista — silfurtakki í horninu við hlið ✕ (sami málmur og 442 .ssp-btn)
      '#' + AUÐK + '-breyta,#' + AUÐK + '-tengingar{margin-left:auto;height:32px;padding:0 12px;border-radius:4px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);color:#1f2530;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.25);font-family:\"IBM Plex Sans\",system-ui,sans-serif;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}',
      '#' + AUÐK + '-breyta:hover,#' + AUÐK + '-tengingar:hover{box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 0 0 1px rgba(201,42,42,.35),0 2px 6px rgba(0,0,0,.25)}',
      '#' + AUÐK + '-haus:has(#' + AUÐK + '-breyta) #' + AUÐK + '-loka,#' + AUÐK + '-haus:has(#' + AUÐK + '-tengingar) #' + AUÐK + '-loka{margin-left:8px}',
      // aukatakkar (hausTakki): sami silfurtakki; sá fyrsti ýtir röðinni til hægri, hinir liggja þétt, og hausinn má brotna í tvær línur
      '.' + AUÐK + '-aukat{margin-left:0;height:32px;padding:0 12px;border-radius:4px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);color:#1f2530;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.25);font-family:\"IBM Plex Sans\",system-ui,sans-serif;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}',
      '.' + AUÐK + '-aukat:hover{box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 0 0 1px rgba(201,42,42,.35),0 2px 6px rgba(0,0,0,.25)}',
      '.' + AUÐK + '-aukat + .' + AUÐK + '-aukat,.' + AUÐK + '-aukat ~ #' + AUÐK + '-breyta,.' + AUÐK + '-aukat ~ #' + AUÐK + '-tengingar,.' + AUÐK + '-aukat ~ #' + AUÐK + '-loka{margin-left:0}',
      // Titillinn gefur eftir (undirlínan styttist með …) svo takkarnir haldist í einni línu; þrengist enn brotna þeir hægra megin.
      '#' + AUÐK + '-haus:has(.' + AUÐK + '-aukat){flex-wrap:wrap;gap:8px 10px;justify-content:flex-end}',
      '#' + AUÐK + '-haus:has(.' + AUÐK + '-aukat) > div{flex:1 1 230px;min-width:0;margin-right:auto}',
      '#' + AUÐK + '-haus:has(.' + AUÐK + '-aukat) > div p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      // Búa til tilboð + Prenta verðlista — sami silfurtakki, sitja milli ✎ Breyta og ✕
      '#' + AUÐK + '-tilbod,#' + AUÐK + '-prenta{margin-left:8px;height:32px;padding:0 12px;border-radius:4px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);color:#1f2530;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.25);font-family:\"IBM Plex Sans\",system-ui,sans-serif;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}',
      '#' + AUÐK + '-tilbod:hover,#' + AUÐK + '-prenta:hover{box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 0 0 1px rgba(201,42,42,.35),0 2px 6px rgba(0,0,0,.25)}',
      // verðreitir brunakerfis-listans (442 .reitur): 96px, hægri-jafnað mono, grænt/rautt eftir vistun
      '.' + AUÐK + '-verd{width:96px;height:30px;box-sizing:border-box;padding:0 8px;text-align:right;font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:12.5px;color:#141822;background:#eef1f6;border:1px solid rgba(20,24,34,.14);border-radius:6px;box-shadow:inset 0 2px 5px rgba(0,0,0,.12)}',
      '.' + AUÐK + '-verd:focus{outline:none;border-color:rgba(201,42,42,.55);box-shadow:inset 0 2px 5px rgba(0,0,0,.12),0 0 0 2px rgba(201,42,42,.18)}',
      '.' + AUÐK + '-verd.ok{border-color:#1f9d57;box-shadow:inset 0 2px 5px rgba(0,0,0,.12),0 0 0 2px rgba(31,157,87,.25)}',
      '.' + AUÐK + '-verd.villa{border-color:#e0453c;box-shadow:inset 0 2px 5px rgba(0,0,0,.12),0 0 0 2px rgba(224,69,60,.25)}',
      '.' + AUÐK + '-verd[disabled]{opacity:.6}',
      // 09.11.2026 (Agnar: „raðað eða skipulagt listana aðeins … mjóar línur og litlir stafir"): hópaskipting í
      // verðlistunum — þunn lína + litlir hástafir sem hópheiti, flýtihnappar milli hópa, fastur dálkahaus
      '.' + AUÐK + '-tafla tr.' + AUÐK + '-hopur td{padding:16px 10px 5px;background:#fff;border-bottom:1px solid rgba(20,24,34,.38);font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:10px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#3a4250}',
      '.' + AUÐK + '-tafla tr.' + AUÐK + '-hopur:hover td{background:#fff}',
      '.' + AUÐK + '-tafla tbody tr.' + AUÐK + '-hopur:first-child td{padding-top:10px}',
      '.' + AUÐK + '-tafla tr.' + AUÐK + '-hopur{scroll-margin-top:36px}',
      '.' + AUÐK + '-hopur-fj{margin-left:10px;font-weight:500;letter-spacing:.06em;color:#8f98a8}',
      '.' + AUÐK + '-tafla tr.' + AUÐK + '-vidb td:first-child{padding-left:26px;font-weight:500;color:#3a4250}',
      // heitareitir listanna eru flatir (listinn helst skimanlegur) og verða að reitum við hover/fókus — grænt/rautt eftir vistun.
      // !important: þema-reglan `input:not([type=checkbox]):not(…)…` (sex :not) er sérhæfari en klasi + element og ræður annars rammanum.
      '.' + AUÐK + '-tafla input.' + AUÐK + '-nafn{background:transparent!important;border-color:transparent!important;box-shadow:none!important;padding:0 6px;margin-left:-6px;min-width:0;width:calc(100% + 6px);font-weight:700;color:#0f172a}',
      '.' + AUÐK + '-tafla input.' + AUÐK + '-nafn:hover{background:#f4f6f9!important;border-color:rgba(20,24,34,.14)!important}',
      '.' + AUÐK + '-tafla input.' + AUÐK + '-nafn:focus{outline:none;background:#fff!important;border-color:rgba(201,42,42,.55)!important;box-shadow:0 0 0 2px rgba(201,42,42,.18)!important}',
      '.' + AUÐK + '-tafla input.' + AUÐK + '-nafn.ok{background:#fff!important;border-color:#1f9d57!important;box-shadow:0 0 0 2px rgba(31,157,87,.25)!important}',
      '.' + AUÐK + '-tafla input.' + AUÐK + '-nafn.villa{background:#fff!important;border-color:#e0453c!important;box-shadow:0 0 0 2px rgba(224,69,60,.25)!important}',
      '.' + AUÐK + '-tafla tr.' + AUÐK + '-vidb input.' + AUÐK + '-nafn{font-weight:500;color:#3a4250}',
      '.' + AUÐK + '-tengill{font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:11px;color:#6b7483}',
      '.' + AUÐK + '-hopar{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}',
      '.' + AUÐK + '-hopar-takki{height:24px;padding:0 9px;border-radius:3px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);color:#1f2530;box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 1px 2px rgba(0,0,0,.12);font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;white-space:nowrap}',
      '.' + AUÐK + '-hopar-takki:hover{box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 0 0 1px rgba(201,42,42,.35),0 1px 3px rgba(0,0,0,.2)}',
      '.' + AUÐK + '-hopar-takki span{margin-left:5px;font-weight:500;color:#6b7483}',
      '.' + AUÐK + '-tafla th{position:sticky;top:-18px;z-index:2}',   // -18px = padding-top á #p410-efni (Chrome mælir sticky frá efnisreit, ekki bólstrun) — annars sést bil fyrir ofan hausinn þar sem raðir skruna í gegn
      '.' + AUÐK + '-verd[readonly]{background:#f4f6f9;box-shadow:none;color:#3a4250;cursor:default}',
      '.' + AUÐK + '-mvsk{display:block;margin-top:2px;font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:10px;color:#6b7483;white-space:nowrap}',
      '.' + AUÐK + '-athugun{margin:0 0 12px;padding:10px 12px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;font-size:12.5px;color:#92400e;line-height:1.5}',
      '.' + AUÐK + '-athugun ul{margin:6px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:5px}',
      '.' + AUÐK + '-athugun li{display:flex;align-items:center;gap:10px;flex-wrap:wrap;color:#141822}',
      '.' + AUÐK + '-athugun li > span:nth-child(2){flex:1 1 220px}',
      '.' + AUÐK + '-kr{font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:11.5px;color:#6b7483;margin-left:4px}',
      // nýr liður neðst: hvít röð undir töflunni (sama bakki og línur töflunnar)
      '.' + AUÐK + '-nyr{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px;padding:10px 12px;background:#fff;border-radius:8px;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),inset 0 0 0 1px rgba(20,24,34,.12),0 2px 4px rgba(10,14,22,.14)}',
      '.' + AUÐK + '-nyr input[type=text]:not(.' + AUÐK + '-verd){flex:1 1 220px;min-width:0;height:30px;box-sizing:border-box;padding:0 10px;font-family:\"IBM Plex Sans\",system-ui,sans-serif;font-size:13px;color:#141822;background:#eef1f6;border:1px solid rgba(20,24,34,.14);border-radius:6px;box-shadow:inset 0 2px 5px rgba(0,0,0,.12)}',
      '.' + AUÐK + '-nyr input.villa{border-color:#e0453c}',
      '.' + AUÐK + '-nyr select{height:30px;padding:0 8px;font-family:\"IBM Plex Sans\",system-ui,sans-serif;font-size:12.5px;color:#141822;background:#eef1f6;border:1px solid rgba(20,24,34,.14);border-radius:6px}',
      '#' + AUÐK + '-nyr-baeta{height:30px;padding:0 12px;border-radius:6px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);color:#1f2530;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);font-family:\"IBM Plex Sans\",system-ui,sans-serif;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}',
      '#' + AUÐK + '-nyr-baeta[disabled]{opacity:.38;pointer-events:none}',
      '.' + AUÐK + '-sia-rod{display:flex;align-items:center;gap:10px;margin:0 0 8px}',
      '.' + AUÐK + '-sia{flex:1 1 260px;max-width:360px;height:32px;box-sizing:border-box;padding:0 12px;font-family:\"IBM Plex Sans\",system-ui,sans-serif;font-size:13px;color:#141822;background:#eef1f6;border:1px solid rgba(20,24,34,.14);border-radius:8px;box-shadow:inset 0 2px 5px rgba(0,0,0,.12)}',
      '.' + AUÐK + '-sia:focus{outline:none;border-color:rgba(201,42,42,.55);box-shadow:inset 0 2px 5px rgba(0,0,0,.12),0 0 0 2px rgba(201,42,42,.18);background:#fff}',
      '.' + AUÐK + '-fjoldi{font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#3a4250;height:24px;padding:0 9px;display:inline-flex;align-items:center;border-radius:3px;border:1px solid rgba(20,24,34,.12);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 1px 2px rgba(0,0,0,.12);white-space:nowrap}',
      '.' + AUÐK + '-nytt input.' + AUÐK + '-inp:not(.' + AUÐK + '-verd){flex:1 1 240px;min-width:0;height:30px;box-sizing:border-box;padding:0 10px;font-family:\"IBM Plex Sans\",system-ui,sans-serif;font-size:13px;color:#141822;background:#eef1f6;border:1px solid rgba(20,24,34,.14);border-radius:6px;box-shadow:inset 0 2px 5px rgba(0,0,0,.12)}',
      '.' + AUÐK + '-nytt input.' + AUÐK + '-verd{width:96px}',
      '.' + AUÐK + '-nyr.' + AUÐK + '-nytt{margin:8px 0 0;padding:10px 12px;background:#fff;background-image:none;border:0;border-radius:8px;display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
      '.' + AUÐK + '-nyr.' + AUÐK + '-nytt label{display:none}',
      '.' + AUÐK + '-nytt .' + AUÐK + '-takki{height:30px;padding:0 12px;border-radius:6px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);color:#1f2530;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);font-family:\"IBM Plex Sans\",system-ui,sans-serif;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}',
      '.' + AUÐK + '-vl-nafn{width:100%;min-width:220px;height:30px;box-sizing:border-box;padding:0 10px;font-family:\"IBM Plex Sans\",system-ui,sans-serif;font-size:13px;font-weight:600;color:#141822;background:#eef1f6;border:1px solid rgba(20,24,34,.14);border-radius:6px;box-shadow:inset 0 2px 5px rgba(0,0,0,.12)}',
      '.' + AUÐK + '-vl-nafn.ok{border-color:#1f9d57}.' + AUÐK + '-vl-nafn.villa{border-color:#e0453c}',
      '#' + AUÐK + '-vl-baeta{height:30px;padding:0 12px;border-radius:6px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);color:#1f2530;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);font-family:\"IBM Plex Sans\",system-ui,sans-serif;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}',
      '#' + AUÐK + '-ny-vara{height:30px;padding:0 12px;border-radius:6px;border:1px solid rgba(52,168,98,.55);background:linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%);color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 2px 6px rgba(0,0,0,.35);font-family:\"IBM Plex Sans\",system-ui,sans-serif;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}',
      '.' + AUÐK + '-nyr-ath{flex:1 1 100%;font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:11px;color:#6b7483;line-height:1.5}',
      // Verð-dálkurinn í slökkvitækja-glugganum: verð m. vsk feitt, undir því þjónusta/vara · án vsk, svo ✎ Vara
      '.' + AUÐK + '-verdd{text-align:right;white-space:nowrap}',
      '.' + AUÐK + '-tvi td.' + AUÐK + '-kind{vertical-align:top;min-width:250px}',
      '.' + AUÐK + '-hl{display:flex;flex-direction:column;gap:5px}',
      '.' + AUÐK + '-hl .' + AUÐK + '-leit{max-width:none}',
      '.' + AUÐK + '-vl{display:flex;align-items:center;gap:8px;white-space:nowrap}',
      '.' + AUÐK + '-vl b{font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:12.5px;color:#141822}',
      '.' + AUÐK + '-vl small{font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:10px;color:#6b7483}',
      '.' + AUÐK + '-hl-st{white-space:nowrap}',
      '.' + AUÐK + '-verdd b{display:block;font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:12.5px;color:#141822}',
      '.' + AUÐK + '-verdd small{display:block;font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:10px;color:#6b7483;margin:1px 0 4px}',
      '.' + AUÐK + '-vara-takki{height:22px;padding:0 8px;border-radius:3px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);color:#1f2530;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);font-family:\"IBM Plex Sans\",system-ui,sans-serif;font-size:11px;font-weight:700;cursor:pointer}',
      '.' + AUÐK + '-vara-takki:hover{box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 0 0 1px rgba(201,42,42,.35),0 2px 6px rgba(0,0,0,.14)}',
      '#' + AUÐK + '-efni{padding:18px 22px 22px;max-height:calc(100vh - 150px);overflow:auto;background:#f4f6f9}',
      '.' + AUÐK + '-h3{margin:20px 0 8px;font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:11px;font-weight:700;color:#3a4250;',
      '  text-transform:uppercase;letter-spacing:.14em}',
      '.' + AUÐK + '-h3:first-child{margin-top:0}',
      '#' + AUÐK + '-efni > p{color:#3a4250}',
      '.' + AUÐK + '-tafla{width:100%;border-collapse:separate;border-spacing:0;font-size:13px;background:#fff;border-radius:6px;overflow:hidden;overflow:clip;',
      '  box-shadow:inset 0 1px 0 rgba(255,255,255,.9),inset 0 0 0 1px rgba(20,24,34,.12),0 2px 4px rgba(10,14,22,.14)}',
      '.' + AUÐK + '-tafla th{text-align:left;font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:10px;text-transform:uppercase;',
      '  letter-spacing:.14em;color:#eef1f4;padding:8px 10px;background:linear-gradient(180deg,#2b2f37,#15171c);border-bottom:1px solid #000;font-weight:700;text-shadow:0 1px 1px rgba(0,0,0,.5)}',
      '.' + AUÐK + '-tafla td{padding:7px 10px;border-bottom:1px solid rgba(20,24,34,.08);vertical-align:middle;color:#1f2530}',
      '.' + AUÐK + '-tafla td[style*="font-weight:700"]{color:#141822!important}',
      '.' + AUÐK + '-tafla tr:hover td{background:#f7f8fb}',
      '.' + AUÐK + '-val{width:100%;max-width:290px;padding:6px 8px;background:#eef1f6;color:#141822;border:1px solid rgba(20,24,34,.14);border-radius:4px;box-shadow:inset 0 2px 5px rgba(0,0,0,.18);font-family:"IBM Plex Sans",system-ui,-apple-system,sans-serif;font-size:12.5px}',
      '.' + AUÐK + '-val.vantar{border-color:#b42318;box-shadow:inset 0 2px 5px rgba(0,0,0,.18),0 0 0 1px rgba(180,35,24,.35)}',
      // leitarreiturinn (kom í stað fellilistans 24.09)
      '.' + AUÐK + '-leit{position:relative;max-width:320px}',
      '.' + AUÐK + '-leit-inp{width:100%;box-sizing:border-box;padding:6px 8px;background:#eef1f6;color:#141822;border:1px solid rgba(20,24,34,.14);border-radius:4px;box-shadow:inset 0 2px 5px rgba(0,0,0,.18);font-family:"IBM Plex Sans",system-ui,-apple-system,sans-serif;font-size:12.5px}',
      '.' + AUÐK + '-leit.vantar .' + AUÐK + '-leit-inp{border-color:#b42318;box-shadow:inset 0 2px 5px rgba(0,0,0,.18),0 0 0 1px rgba(180,35,24,.35)}',
      '.' + AUÐK + '-leit-inp:focus{outline:2px solid rgba(20,24,34,.5);outline-offset:-1px;background:#fff}',
      '.' + AUÐK + '-leit-listi{position:fixed;z-index:12500;max-height:320px;overflow:auto;',
      '  background:#fff;border:1px solid #000;border-radius:6px;box-shadow:0 18px 40px -12px rgba(0,0,0,.6);padding:4px}',
      '.' + AUÐK + '-leit-hopur{font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:9.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#6b7483;padding:6px 8px 3px}',
      '.' + AUÐK + '-leit-kostur{display:flex;justify-content:space-between;gap:10px;width:100%;text-align:left;border:0;background:none;',
      '  padding:6px 8px;border-radius:4px;font:inherit;font-size:12.5px;color:#141822;cursor:pointer}',
      '.' + AUÐK + '-leit-kostur span{color:#6b7483;white-space:nowrap;font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:11.5px}',
      '.' + AUÐK + '-leit-kostur.tom{color:#8f98a8;font-style:italic}',
      '.' + AUÐK + '-leit-kostur:hover,.' + AUÐK + '-leit-kostur.virk{background:#eef1f6}',
      '.' + AUÐK + '-leit-kostur.valin{font-weight:700;background:#e4f3ea}',
      // röðunarhausar + staðfesta-takki
      '.' + AUÐK + '-haus{cursor:pointer;user-select:none;white-space:nowrap}',
      '.' + AUÐK + '-haus:hover{color:#fff}',
      '.' + AUÐK + '-haus.virk{color:#f0d48a}',
      '.' + AUÐK + '-or{margin-left:4px;font-size:10px;opacity:.55}',
      '.' + AUÐK + '-haus.virk .' + AUÐK + '-or{opacity:1}',
      '.' + AUÐK + '-stadfesta{margin-left:6px;height:22px;padding:0 8px;border-radius:3px;border:1px solid rgba(52,168,98,.55);background:linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%);',
      '  color:#fff;font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:9.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;vertical-align:middle;text-shadow:0 1px 1px rgba(0,0,0,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.18)}',
      '.' + AUÐK + '-stadfesta:hover{filter:brightness(1.2)}',
      '.' + AUÐK + '-stadfesta:disabled{opacity:.5;cursor:default}',
      '.' + AUÐK + '-eyda{margin-left:6px;background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);border:1px solid rgba(20,24,34,.14);color:#1f2530;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1);border-radius:4px;font-family:"IBM Plex Sans",system-ui,-apple-system,sans-serif;font-weight:600;cursor:pointer;color:#b42318;',
      '  font-size:10.5px;font-weight:800;padding:1px 6px;vertical-align:middle}',
      '.' + AUÐK + '-eyda:hover{background:#fbeeee}',
      '.' + AUÐK + '-tafla tr.' + AUÐK + '-fokus td{background:rgba(211,171,78,.18) !important;box-shadow:inset 0 0 0 1px rgba(211,171,78,.6)}',
      '.' + AUÐK + '-inp{padding:7px 9px;background:#eef1f6;color:#141822;border:1px solid rgba(20,24,34,.14);border-radius:4px;box-shadow:inset 0 2px 5px rgba(0,0,0,.18);font-family:"IBM Plex Sans",system-ui,-apple-system,sans-serif;font-size:13px}',
      '.' + AUÐK + '-takki{background:linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%);color:#fff;border:1px solid rgba(52,168,98,.55);text-shadow:0 1px 1px rgba(0,0,0,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 2px 5px rgba(0,0,0,.3);',
      '  padding:8px 14px;border-radius:4px;font:inherit;font-family:\"IBM Plex Sans\",system-ui,-apple-system,sans-serif;font-weight:700;font-size:12.5px;cursor:pointer}',
      '.' + AUÐK + '-takki.grar{background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);border:1px solid rgba(20,24,34,.14);color:#1f2530;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1);border-radius:4px;font-family:"IBM Plex Sans",system-ui,-apple-system,sans-serif;font-weight:600;cursor:pointer}',
      '.' + AUÐK + '-merki{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:3px;border:1px solid rgba(20,24,34,.12);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 1px 2px rgba(0,0,0,.12);color:#11141c;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:9.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap}',
      '.' + AUÐK + '-m-skrad{background:linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%);border-color:rgba(52,168,98,.55);color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.55)}',
      '.' + AUÐK + '-m-sjalf{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);border-color:#000;color:#eef1f4;text-shadow:0 1px 1px rgba(0,0,0,.4)}',
      '.' + AUÐK + '-m-rangt{background:linear-gradient(145deg,#0d0102 0%,#380506 20%,#6c0d10 43%,#971515 53%,#420607 74%,#100102 100%);border-color:rgba(190,32,28,.55);color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.55)}',
      '.' + AUÐK + '-m-ekkert{background:linear-gradient(145deg,#171001 0%,#3d2b05 20%,#8a6410 43%,#d3ab4e 53%,#5a3f07 74%,#171001 100%);border-color:rgba(190,150,60,.5);color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.5)}',
      '.' + AUÐK + '-nytt{margin-top:14px;padding:14px;background:#eef1f6;background-image:linear-gradient(180deg,rgba(255,255,255,.9),rgba(20,30,60,.05));border:1px solid rgba(20,24,34,.12);border-radius:6px;box-shadow:inset 0 1px 0 rgba(255,255,255,.9);',
      '  display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}',
      '.' + AUÐK + '-nytt label{display:block;font-family:\"JetBrains Mono\",ui-monospace,monospace;font-size:9.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#6b7483;margin-bottom:4px}',
      '#' + AUÐK + '-stada{padding:8px 26px;font-size:12.5px;font-weight:700;display:none;font-family:\"JetBrains Mono\",ui-monospace,monospace}',
      '@media(max-width:700px){.' + AUÐK + '-val{max-width:none}',
      '  .' + AUÐK + '-tafla thead{display:none}',
      '  .' + AUÐK + '-tafla td{display:block;border:0;padding:3px 0}',
      '  .' + AUÐK + '-tafla tr{display:block;padding:10px 0;border-bottom:1px solid #e2e8f0}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function segja(texti, villa) {
    var s = document.getElementById(AUÐK + '-stada');
    if (!s) return;
    s.textContent = texti;
    s.style.display = texti ? 'block' : 'none';
    s.style.background = villa ? '#fef2f2' : '#ecfdf5';
    s.style.color = villa ? '#991b1b' : '#166534';
    if (texti && !villa) setTimeout(function () { if (s.textContent === texti) segja(''); }, 3200);
  }

  // 24.09 (Agnar: „Mátt setja upp leitarglugga") — fellilistinn með 60+ vörum
  // vék fyrir leitarreit: skrifa hluta úr heiti („9l yfir"), listi síast með
  // sömu norm() og leitin sjálf, smellur/Enter vistar. Sama data-teng samskipta-
  // regla og áður, svo vistunarleiðin er óbreytt.
  function voruTexti(p) { return p.nafn + ' · ' + krVsk(p.verd_an_vsk, p.vsk_prosenta); }
  function valHtml(validId, auðkenni, vantar) {
    var v = validId ? vara(validId) : null;
    return '<div class="' + AUÐK + '-leit' + (vantar ? ' vantar' : '') + '" data-teng="' + esc(auðkenni) + '" data-val="' + esc(validId || '') + '">' +
      '<input type="text" class="' + AUÐK + '-leit-inp" autocomplete="off" spellcheck="false" ' +
        'value="' + esc(v ? voruTexti(v) : '') + '" placeholder="Leita að vöru eða þjónustu…" ' +
        'title="Skrifaðu hluta úr heiti — listinn síast. Enter eða smellur vistar.">' +
      '<div class="' + AUÐK + '-leit-listi" hidden></div></div>';
  }
  // Leitarniðurstöður: þjónustulínur fyrst (95% tilvika), aðrar vörur á eftir
  // (129 rukkar endurnýjunarverð af teppum o.fl.). Tóm fyrirspurn sýnir allt.
  function leitaVorur(q) {
    var t = norm(q).split(' ').filter(Boolean);
    var passar = G.vorur.filter(function (p) {
      if (!t.length) return true;
      var n = norm(p.nafn) + ' ' + norm(p.flokkur);
      return t.every(function (x) { return n.indexOf(x) >= 0; });
    });
    passar.sort(function (a, b) {
      var ta = a.flokkur === 'Þjónusta' ? 0 : 1, tb = b.flokkur === 'Þjónusta' ? 0 : 1;
      return ta - tb || String(a.nafn).localeCompare(String(b.nafn), 'is');
    });
    return passar;
  }
  function teiknaLeitarlista(rot, q) {
    var listi = rot.querySelector('.' + AUÐK + '-leit-listi');
    if (!listi) return;
    var valid = rot.dataset.val || '';
    var nidur = leitaVorur(q), h = '';
    h += '<button type="button" class="' + AUÐK + '-leit-kostur tom" data-id="">— engin tenging —</button>';
    var flokkur = null;
    nidur.slice(0, 60).forEach(function (p) {
      var fl = p.flokkur === 'Þjónusta' ? 'Þjónusta' : 'Aðrar vörur';
      if (fl !== flokkur) { flokkur = fl; h += '<div class="' + AUÐK + '-leit-hopur">' + fl + '</div>'; }
      h += '<button type="button" class="' + AUÐK + '-leit-kostur' + (String(p.id) === String(valid) ? ' valin' : '') + '" data-id="' + p.id + '">' +
        esc(p.nafn) + ' <span>' + krVsk(p.verd_an_vsk, p.vsk_prosenta) + '</span></button>';
    });
    if (!nidur.length) h += '<div class="' + AUÐK + '-leit-hopur">Engin vara passar við „' + esc(q) + '"</div>';
    if (nidur.length > 60) h += '<div class="' + AUÐK + '-leit-hopur">… ' + (nidur.length - 60) + ' fleiri — skrifaðu meira</div>';
    listi.innerHTML = h;
    listi.hidden = false;
    // Listinn er position:fixed (ekki absolute í reitnum) — annars klippir skrun-
    // ílátið #p410-efni hann af á neðstu línunum og hann er óaðgengilegur þar.
    var inp = rot.querySelector('.' + AUÐK + '-leit-inp');
    var r = (inp || rot).getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight || 800;
    var plass = vh - r.bottom - 12;
    var upp = plass < 180 && r.top > plass;      // lítið pláss fyrir neðan → opna upp
    listi.style.left = r.left + 'px';
    listi.style.width = Math.max(r.width, 260) + 'px';
    listi.style.maxHeight = Math.min(320, Math.max(120, upp ? r.top - 12 : plass)) + 'px';
    if (upp) { listi.style.top = 'auto'; listi.style.bottom = (vh - r.top + 3) + 'px'; }
    else { listi.style.bottom = 'auto'; listi.style.top = (r.bottom + 3) + 'px'; }
  }
  function felaLeitarlista(rot) {
    var listi = rot && rot.querySelector('.' + AUÐK + '-leit-listi');
    if (listi) listi.hidden = true;
    // Textinn í reitnum á að sýna það sem ER vistað, ekki hálfskrifaða leit.
    var inp = rot && rot.querySelector('.' + AUÐK + '-leit-inp');
    if (inp) { var v = rot.dataset.val ? vara(rot.dataset.val) : null; inp.value = v ? voruTexti(v) : ''; }
  }

  // ── gluggi 1: slökkvitæki ───────────────────────────────────────────────
  // ── röðun (Agnar 24.09: „Mátt setja sort á allt") ──────────────────────
  // Sjálfgefið: flest tæki efst — það sem er mest í húfi. Smellur á haus
  // raðar; sami haus aftur snýr röðinni. Stærð raðast eftir tölunni fremst
  // („2 kg" < „6 kg" < „12 kg"), ekki stafrófsröð.
  var RODUN = { dalkur: 'tegund', upp: true };   // 14.10.2026 (Agnar): sjálfgefið eftir tegund (var: flest tæki efst)
  function stTala(s) { var m = String(s || '').match(/\d+([.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : NaN; }
  function bera(a, b, dalkur) {
    if (dalkur === 'taeki') return a.fjoldi - b.fjoldi;
    if (dalkur === 'verd') return (a.verd || 0) - (b.verd || 0);
    if (dalkur === 'staerd') {
      var x = stTala(a.staerd), y = stTala(b.staerd);
      if (!isNaN(x) && !isNaN(y) && x !== y) return x - y;
      if (isNaN(x) !== isNaN(y)) return isNaN(x) ? 1 : -1;
    }
    var s1 = String(a[dalkur] || ''), s2 = String(b[dalkur] || '');
    return s1.localeCompare(s2, 'is');
  }

  // Allar línur (tegund · stærð · yfirferð/hleðsla) með stöðu og vali — sameiginlegt verðlista-sýninni og tengingar-sýninni.
  // Út úr htmlSlokkvitaeki() 09.11.2026 óbreytt (stöðurnar og hermunin á 129 eru sú sama í báðum sýnum).
  function reiknaLinur() {
    var linur = [];
    G.tegundir.forEach(function (t) {
      SVAR_KIND.forEach(function (kind) {
        var lyk = t.tegund + '|' + t.staerd + '|' + kind[0];
        var tg = teng('slokkvitaeki', lyk);
        var giska = tg && tg.vara_id ? null : nafnaleit(t.tegund, t.staerd, kind[0]);
        var valinn = tg && tg.vara_id ? tg.vara_id : (giska ? giska.vara.id : '');
        var vantar = false, fl, txt, titl;
        var v = valinn ? vara(valinn) : null;
        if (tg && tg.ekki_rukka) {
          fl = 'ekkert'; txt = 'EKKI RUKKAÐ'; titl = 'Skráð sem lína sem á ekki að rukkast.';
        } else if (tg && tg.vara_id && !(v && Number(v.verd_an_vsk) > 0)) {
          // 14.10.2026 (Agnar: „vantar kannski verð fyrir 1 kg, 9 kg, 12 kg"): línan er til og tengd en ber ekkert verð —
          // ársskoðunin rukkaði annars 0 kr þegjandi. Rautt, og ✎ Vara fer beint þangað sem verðið er sett.
          fl = 'rangt'; txt = 'VERÐ VANTAR'; titl = 'Tengda línan er til en verðið er óákveðið — ársskoðunin rukkar 0 kr þar til það er sett (✎ Vara).';
          vantar = true;
        } else if (tg && tg.vara_id) {
          fl = 'skrad'; txt = 'SKRÁÐ'; titl = 'Skráð tenging — ágiskun kemur hvergi við sögu.';
        } else if (!giska) {
          fl = 'ekkert'; txt = 'EKKERT VERÐ'; titl = 'Hvorki þjónustulína né endurnýjunarvara fannst. Línan verður verðlaus.';
          vantar = true;
        } else if (giska.staerdRong) {
          fl = 'rangt'; txt = 'RÖNG STÆRÐ'; titl = 'Ágiskunin hittir á vöru af annarri stærð — rangt verð.';
          vantar = true;
        } else if (giska.staerdHunsud) {
          fl = 'rangt'; txt = 'STÆRÐ HUNSUÐ'; titl = 'Tegundin er í SIZELESS_SVC, svo stærðinni er hent fyrir leit. ' +
            'Öll tæki af þessari tegund fá sama verð, hver sem stærðin er.';
          vantar = true;
        } else if (giska.staerdVantar) {
          fl = 'rangt'; txt = 'STÆRÐ VANTAR'; titl = 'Tækin bera enga stærð en varan gerir það — leitin tók fyrstu vöruna sem ' +
            'passaði við heitið. Skráðu tenginguna eða stærðina á tækjunum.';
          vantar = true;
        } else if (giska.leid === 'afbrigdi') {
          fl = 'sjalf'; txt = 'AFBRIGÐI'; titl = 'Föst vörpun reykskynjara-afbrigðis á söluvöru.';
        } else if (giska.leid === 'vara') {
          fl = 'sjalf'; txt = 'ENDURNÝJUN'; titl = 'Engin yfirferð/hleðsla til — rukkað endurnýjunarverð vörunnar.';
        } else {
          fl = 'sjalf'; txt = 'GISKAÐ'; titl = 'Nafnaleit hitti á vöru með passandi stærð.';
        }
        linur.push({
          t: t, kind: kind, lyk: lyk, tg: tg, valinn: valinn, vantar: vantar,
          fl: fl, txt: txt, titl: titl,
          tegund: t.tegund, staerd: t.staerd, fjoldi: t.fjoldi, thjonusta: kind[1],
          vara: v ? v.nafn : '', stada: txt,
          // 14.10.2026 (Agnar): verðið sýnilegt í eigin dálki + hvort tengda línan er þjónusta eða vara
          verd: v ? (Number(v.verd_an_vsk) || 0) : 0, varaId: v ? v.id : '', varaFl: v ? (v.flokkur === 'Þjónusta' ? 'þjónusta' : 'vara') : ''
        });
      });
    });
    return linur;
  }

  // ── gluggi 1: slökkvitæki — tvær sýnir (09.11.2026) ─────────────────────────
  // Agnar 09.11.2026: „Mér fynnst skelfilega erfitt að notast við slökkvitækjaþjónustuverðin, geturðu sett sama format og er
  // á brunakerfisþjónustunni". Sjálfgefið er nú VERÐLISTI í sama sniði og htmlBrunakerfi(): Liður · Verð (án vsk) í reit sem
  // vistast við breytingu · „Telur búnaðarlínu". Hver þjónustulína kemur EINU SINNI þótt mörg tæki deili henni (áður sama
  // verðið í fjórum röðum fyrir Brunaslöngur og ✎ Vara þurfti til að breyta því). Verðið býr á vörunni (vorur.verd_an_vsk) —
  // sami reitur og Birgðir (36) og ✎ Vara skrifa. Tengingarnar (tegund · stærð → lína, ✓ Staðfesta, ný tegund) eru óbreyttar og
  // búa í hinni sýninni: ✎ Tengingar í hausnum. Línur sem fá rangt verð eða ekkert á reikning birtast efst svo þær týnist ekki.
  var _syn = 'verd';   // 'verd' | 'tengingar' — aðeins meðan glugginn er opinn; opna() velur sýnina
  var _nySyn = false;  // true rétt á meðan teikna() teiknar nýja sýn (sjá teikna)
  function skiptaSyn(syn) { _syn = syn; _sia = ''; _nySyn = true; try { teikna(); } finally { _nySyn = false; } var ef = document.getElementById(AUÐK + '-efni'); if (ef) ef.scrollTop = 0; }
  function htmlSlokkvitaeki() { return _syn === 'tengingar' ? htmlSlokkvitaekiTengingar() : htmlSlokkvitaekiVerd(); }

  // toLocaleString('is-IS') fellur stundum í en-US — sniðið er reiknað hér (sama regla og verdInn)
  function tugaDot(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function verdSnid(n) {   // 4345.97 → „4.345,97" · 3150 → „3.150" · 3387.1 → „3.387,1"
    var x = Number(n); if (!isFinite(x)) return '';
    var d = (Math.round(x * 100) / 100).toFixed(2).split('.');
    var heil = d[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return d[1] === '00' ? heil : heil + ',' + d[1].replace(/0$/, '');
  }
  function mvskTexti(an, vsk) { var n = Number(an); return isFinite(n) ? tugaDot(n * (1 + (Number(vsk) || 24) / 100)) + ' kr m/vsk' : ''; }
  function mvskUppfaera(inp) {
    var s = inp.parentNode && inp.parentNode.querySelector('.' + AUÐK + '-mvsk'); if (!s) return;
    var n = verdTala(inp.value);
    s.textContent = n == null ? '' : mvskTexti(n, inp.dataset.vsk);
  }

  // ── Sjálfgildi úttektar á ÞJÓNI + heiti á línum (09.11.2026) ───────────────────────────────────────────────────────
  // Agnar 09.11.2026: „já öll verð og textar eiga að vera breytilegir þarna, þetta er grunnurinn fyrir allt annað".
  // Akstur og Skýrslugerð (verð OG heiti á reikningslínu) voru föst í kóða (window.SlokkVisitDefaults, 129). Breytingin býr nú í
  // app_settings.slokk_visit_defaults og er lögð ofan á SAMA hlutinn á staðnum — 129 (úttektarskoðun), 165 (reikningsleið) og
  // 488 (viðbótarúttekt) lesa hann við notkun, svo engin þeirra fékk nýja heimild; óbreytt gildi falla á kóðann. Gildir aðeins
  // þar sem ferðin hefur ekki þegar handslegið verð (trip.drive / trip.skyrslugerd). Kynslóðin sem lendir á miðri síðu (önnur
  // vél vistar) berst um AppSettings.onChange; breytist gildi er 129 beðin um að teikna töfluna aftur.
  var SVD_LYKILL = 'slokk_visit_defaults';
  window.SlokkVisitDefaults = window.SlokkVisitDefaults || { akstur: 3600, driveQty: 1, skyrslugerd: 4600 };   // sama og 129 — röð hleðslu skiptir ekki máli
  var SVD_KODI = { akstur: 3600, driveQty: 1, skyrslugerd: 4600 };   // sjálfgildin í kóðanum — það sem gildir þegar ekkert er vistað á þjóni
  // Hluturinn er ALLTAF byggður upp á nýtt úr kóðanum + því sem er á þjóni (ekki lagt ofan á það sem var), svo gildi sem hverfur af
  // þjóni (eða úrelt staðbundið skyndiminni AppSettings) skilur ekki eftir gamla tölu í úttektinni.
  function svdBeita() {
    var D = window.SlokkVisitDefaults; if (!D) return false;
    var s = null;
    try { s = (window.AppSettings && AppSettings.path) ? AppSettings.path(SVD_LYKILL) : null; } catch (_) {}
    if (!s || typeof s !== 'object') s = {};
    var fyrir = JSON.stringify(D);
    ['akstur', 'skyrslugerd', 'driveQty'].forEach(function (k) {
      var n = s[k]; n = (n === null || n === undefined || n === '') ? NaN : Number(n);
      D[k] = (isFinite(n) && n >= 0) ? n : SVD_KODI[k];
    });
    ['akstur_heiti', 'skyrslugerd_heiti'].forEach(function (k) {
      var t = typeof s[k] === 'string' ? s[k].replace(/\s+/g, ' ').trim() : '';
      if (t) D[k] = t; else delete D[k];   // tómt = sjálfgefið heiti („Akstur" / „Skýrslugerð")
    });
    if (JSON.stringify(D) !== fyrir) { try { window.dispatchEvent(new CustomEvent('thjonustu-tengingar-breytt', { detail: { svd: true } })); } catch (_) {} }
    return true;
  }
  (function svdAskrift(n) {
    if (window.AppSettings && AppSettings.onChange) { svdBeita(); AppSettings.onChange(svdBeita); }
    else if (n < 150) setTimeout(function () { svdAskrift(n + 1); }, 100);
  })(0);

  // Verð eða heiti Aksturs / Skýrslugerðar breytt í listanum → AppSettings.save (atómísk sameining, aðeins þessi lykill).
  // Reiturinn segir satt: grænn = vistað, rauður = EKKI vistað (AppSettings geymir þá í biðröð og reynir aftur).
  async function vistaSvd(inp, hvad) {
    var lykill = hvad === 'verd' ? inp.dataset.svd : inp.dataset.svdHeiti;
    var KODI = { akstur: 'Akstur', skyrslugerd: 'Skýrslugerð' }, kodi = KODI[lykill], D = window.SlokkVisitDefaults || {};
    if (!kodi) return;
    if (!(window.AppSettings && AppSettings.save)) { inp.classList.add('villa'); segja('Stillingar (85) eru ekki hlaðnar — ekkert vistað', true); return; }
    var patch = {}, lysing;
    if (hvad === 'verd') {
      var n = verdTala(inp.value);
      if (n == null || n < 0) { inp.classList.add('villa'); segja('Ógilt verð — skrifaðu tölu, t.d. 3.600', true); return; }
      n = Math.round(n * 100) / 100;
      if (Number(D[lykill]) === n) { inp.classList.remove('villa'); inp.value = verdSnid(n); mvskUppfaera(inp); return; }
      patch[lykill] = n; lysing = kodi + ': ' + verdSnid(n) + ' kr án vsk';
    } else {
      var t = String(inp.value || '').replace(/\s+/g, ' ').trim() || kodi;   // tómt = aftur á sjálfgefið heiti
      var nuna = D[lykill + '_heiti'] || kodi;
      if (t === nuna) { inp.classList.remove('villa'); inp.value = nuna; return; }
      patch[lykill + '_heiti'] = (t === kodi) ? '' : t; lysing = 'Heiti á reikningslínu: „' + t + '“';
    }
    var pk = {}; pk[SVD_LYKILL] = patch;
    inp.disabled = true;
    try {
      var ok = await AppSettings.save(pk);
      if (!ok) { inp.classList.add('villa'); segja('Vistaðist EKKI strax — geymt og reynt aftur. Ekki loka vafranum.', true); return; }
      svdBeita();
      inp.classList.remove('villa'); inp.classList.add('ok');
      if (hvad === 'verd') { inp.value = verdSnid(D[lykill]); mvskUppfaera(inp); } else { inp.value = D[lykill + '_heiti'] || kodi; }
      segja(lysing + ' vistað ✓ — gildir í úttektum sem hafa ekki handslegið verð');
      setTimeout(function () { inp.classList.remove('ok'); }, 1800);
    } catch (e) {
      inp.classList.add('villa'); segja('Vistaðist EKKI: ' + String((e && e.message) || e), true);
    } finally { inp.disabled = false; }
  }

  // Gátt (kúnnavefurinn, netlify/functions/gatt.cjs ~1540–1547) FINNUR þjónustulínur á HEITINU. Speglað hér: breyting sem tekur línu
  // úr þeim hópi hefði fengið kúnnann til að missa hana úr verðskránni þegjandi, svo spurt er fyrst. Víki gatt.cjs, víkur þetta.
  // (Akstur og Skýrslugerð eru EKKI lengur hér: frá 09.11.2026 les gáttin þær úr slokk_visit_defaults, sjá _gatt-serkjor.cjs.)
  var GATT_THJ = /^(Duft \d+ kg\. ABC (yfirferð|hleðsla)|Léttvatnstækis? \d+L\. (yfirferð|hleðsla)|CO₂ [25] kg\. (yfirferð|yfirferd|hleðsla)|Slökkvitæki 9L léttvatn yfirferð)$/i;
  function gattFinnur(flokkur, nafn) {
    var n = String(nafn || '').trim();
    if (flokkur === 'Þjónusta') return GATT_THJ.test(n) || /^Yfirferð Brunaslanga$/i.test(n);
    return false;
  }
  // Heiti línu (vorur.nafn) breytt beint í listanum. Sama skrif og ✎ Vara. Heitið ER reikningstextinn og nafnaleitin í 129 les það
  // (óskráðar tengingar) — breytingin sést á næstu teikningu listans (GISKAÐ / Þarf að skoða).
  async function vistaVoruNafn(inp) {
    var v = vara(inp.dataset.varaNafn);
    if (!v) { inp.classList.add('villa'); segja('Fann ekki línuna í vörulistanum — endurhlaða gluggann', true); return; }
    var t = String(inp.value || '').replace(/\s+/g, ' ').trim();
    if (!t) { inp.classList.add('villa'); inp.value = v.nafn; segja('Heitið má ekki vera tómt', true); return; }
    if (t === v.nafn) { inp.classList.remove('villa'); inp.value = v.nafn; return; }
    if (G.vorur.some(function (p) { return p.id !== v.id && String(p.nafn).trim().toLowerCase() === t.toLowerCase(); })) {
      inp.classList.add('villa'); segja('„' + t + '“ er þegar til í vörulistanum — veldu annað heiti', true); return;
    }
    if (gattFinnur(v.flokkur, v.nafn) && !gattFinnur(v.flokkur, t)) {
      var spurn = 'Kúnnavefurinn (Gátt) finnur þessa línu á heitinu „' + v.nafn + '“. Nýja heitið „' + t + '“ passar ekki við það sem hann leitar að, ' +
        'svo línan hverfur úr verðskrá kúnnans þar til heitið passar aftur. Breyta samt?';
      var ja = (window.Confirm && Confirm.show) ? await Confirm.show(spurn) : window.confirm(spurn);
      if (!ja) { inp.value = v.nafn; inp.classList.remove('villa'); segja('Heiti óbreytt'); return; }
    }
    var sb = SB();
    if (!sb) { inp.classList.add('villa'); segja('Engin gagnabankatenging — ekkert vistað', true); return; }
    inp.disabled = true;
    try {
      var r = await sb.from('vorur').update({ nafn: t }).eq('id', v.id).select('id,nafn').maybeSingle();
      if (r.error || !r.data) throw new Error((r.error && r.error.message) || 'engin röð uppfærð');
      var gamla = v.nafn; v.nafn = r.data.nafn;
      try { if (window.POS && typeof POS.invalidateVorur === 'function') POS.invalidateVorur(); } catch (_) {}
      try { window.dispatchEvent(new CustomEvent('thjonustu-tengingar-breytt', { detail: { vara_id: v.id, nafn: v.nafn } })); } catch (_) {}
      inp.classList.remove('villa'); inp.classList.add('ok'); inp.value = v.nafn; inp.setAttribute('aria-label', 'Heiti línu: ' + v.nafn);
      var vi = inp.closest('tr') && inp.closest('tr').querySelector('[data-vara-verd]'); if (vi) vi.setAttribute('aria-label', 'Verð án vsk: ' + v.nafn);
      segja('Heiti: „' + gamla + '“ → „' + v.nafn + '“ vistað ✓');
      setTimeout(function () { inp.classList.remove('ok'); }, 1800);
    } catch (e) {
      inp.classList.add('villa'); segja('Vistaðist EKKI: ' + String((e && e.message) || e), true);
    } finally { inp.disabled = false; }
  }
  // Heiti liðar í brunakerfislistanum → allur listinn vistaður um 273 (sami úreldingarvörður og verðin). Verðreiturinn í sömu röð ber
  // data-nafn (gamla heitið) sem vistaVerd notar til að finna liðinn — hann er uppfærður með, annars hittir næsta verð ekki.
  async function vistaBkNafn(inp) {
    var BK = window.BrunakerfiSkyrsla; if (!BK || !BK.priceItems || !BK.savePriceItems) return;
    var gamla = inp.dataset.nafn, t = String(inp.value || '').replace(/\s+/g, ' ').trim();
    if (!t) { inp.classList.add('villa'); inp.value = gamla; segja('Heitið má ekki vera tómt', true); return; }
    if (t === gamla) { inp.classList.remove('villa'); inp.value = gamla; return; }
    var items = BK.priceItems().map(function (x) { return { name: x.name, price: x.price, link: x.link, teg: x.teg }; });
    var it = items[+inp.dataset.bkNafn]; if (!it || it.name !== gamla) it = items.filter(function (x) { return x.name === gamla; })[0];
    if (!it) { inp.classList.add('villa'); segja('Fann ekki liðinn „' + gamla + '“ í listanum — endurhlaða gluggann', true); return; }
    if (items.some(function (x) { return x !== it && String(x.name).trim().toLowerCase() === t.toLowerCase(); })) {
      inp.classList.add('villa'); segja('„' + t + '“ er þegar í listanum — veldu annað heiti', true); return;
    }
    inp.disabled = true;
    try {
      var ok = await BK.savePriceItems(items.map(function (x) { return x === it ? { name: t, price: x.price, link: x.link, teg: x.teg } : x; }));
      if (ok) {
        inp.classList.remove('villa'); inp.classList.add('ok'); inp.dataset.nafn = t; inp.value = t; inp.setAttribute('aria-label', 'Heiti liðar: ' + t);
        var vi = inp.closest('tr') && inp.closest('tr').querySelector('[data-vi]'); if (vi) { vi.dataset.nafn = t; vi.setAttribute('aria-label', 'Verð án vsk: ' + t); }
        segja('Heiti: „' + gamla + '“ → „' + t + '“ vistað ✓');
        setTimeout(function () { inp.classList.remove('ok'); }, 1800);
      } else { inp.classList.add('villa'); try { await hlada(true); } catch (_) {} teikna(); }   // úrelt / net: 273 sýndi skilaboðin — listinn endurlesinn
    } catch (e) {
      inp.classList.add('villa'); segja('Vistun brást: ' + String((e && e.message) || e), true);
    } finally { inp.disabled = false; }
  }

  // ── hópaskipting verðlistanna (09.11.2026) ────────────────────────────────
  // hopar = [{ id, heiti, radir: [<tr>…], eining: [eintala, fleirtala] }] — hausröð (þunn lína + litlir hástafir + fjöldi) á undan
  // hverjum hóp og flýtihnappar milli hópa. Hausraðirnar teljast ekki sem raðir (beitaSiu) og hverfa þegar sían tæmir hóp.
  function fjoldiTxt(n, eining) { return n + ' ' + (n === 1 ? eining[0] : eining[1]); }
  function hopaTafla(hopar) {
    var haus = '', chips = '';
    hopar.forEach(function (H) {
      if (!H.radir.length) return;
      haus += '<tr class="' + AUÐK + '-hopur" data-hopur="' + esc(H.id) + '"><td colspan="3">' + esc(H.heiti) +
        '<span class="' + AUÐK + '-hopur-fj">' + fjoldiTxt(H.radir.length, H.eining) + '</span></td></tr>' + H.radir.join('');
      chips += '<button type="button" class="' + AUÐK + '-hopar-takki" data-hopur-id="' + esc(H.id) + '" title="Fara í hópinn ' + esc(H.heiti) + '">' +
        esc(H.heiti) + '<span>' + H.radir.length + '</span></button>';
    });
    return { tbody: haus, chips: chips && hopar.filter(function (H) { return H.radir.length; }).length > 1 ? '<div class="' + AUÐK + '-hopar">' + chips + '</div>' : '' };
  }
  // fyrirsögn og undirtexti hauss eftir sýn (✎ Tengingar ↔ ← Verðlisti)
  function uppfaeraHaus() {
    if (_flokkur !== 'slokkvitaeki') return;
    var f = FLOKKAR.slokkvitaeki, tengdar = _syn === 'tengingar';
    var b = document.getElementById(AUÐK + '-tengingar'), p = document.querySelector('#' + AUÐK + '-haus p');
    if (b) {
      b.textContent = tengdar ? '← Verðlisti' : '✎ Tengingar';
      b.title = tengdar ? 'Aftur í verðlistann' : 'Tengingar — hvaða tegund og stærð hver þjónustulína telur';
    }
    if (p) p.textContent = tengdar ? f.undirTengingar : f.undir;
  }

  // Verð þjónustulínu breytt beint í listanum → vorur.verd_an_vsk (án vsk). Sama skrif og Birgðir (36 vistaSoluverd);
  // POS.invalidateVorur() svo Sala og reikningaflæðin lesi nýja verðið strax. Reiturinn segir satt: grænn = vistað,
  // rauður = EKKI vistað (gildið stendur áfram í reitnum). Listinn er ekki endurteiknaður — aðeins reiturinn (Stöðugt viðmót).
  async function vistaVoruVerd(inp) {
    var v = vara(inp.dataset.varaVerd);
    if (!v) { inp.classList.add('villa'); segja('Fann ekki línuna í vörulistanum — endurhlaða gluggann', true); return; }
    var n = verdTala(inp.value);
    if (n == null || n < 0) { inp.classList.add('villa'); segja('Ógilt verð — skrifaðu tölu, t.d. 3.150', true); return; }
    n = Math.round(n * 100) / 100;
    if (v.verd_an_vsk != null && Number(v.verd_an_vsk) === n) { inp.classList.remove('villa'); inp.value = verdSnid(n); mvskUppfaera(inp); return; }
    var sb = SB();
    if (!sb) { inp.classList.add('villa'); segja('Engin gagnabankatenging — ekkert vistað', true); return; }
    inp.disabled = true;
    try {
      var r = await sb.from('vorur').update({ verd_an_vsk: n }).eq('id', v.id).select('id,verd_an_vsk').maybeSingle();
      if (r.error || !r.data) throw new Error((r.error && r.error.message) || 'engin röð uppfærð');
      v.verd_an_vsk = r.data.verd_an_vsk;
      try { if (window.POS && typeof POS.invalidateVorur === 'function') POS.invalidateVorur(); } catch (_) {}
      try { window.dispatchEvent(new CustomEvent('thjonustu-tengingar-breytt', { detail: { vara_id: v.id, verd_an_vsk: n } })); } catch (_) {}
      inp.classList.remove('villa'); inp.classList.add('ok'); inp.value = verdSnid(n); mvskUppfaera(inp);
      segja(v.nafn + ': ' + verdSnid(n) + ' kr án vsk vistað ✓');
      setTimeout(function () { inp.classList.remove('ok'); }, 1800);
    } catch (e) {
      inp.classList.add('villa'); segja('Vistaðist EKKI: ' + String((e && e.message) || e), true);
    } finally { inp.disabled = false; }
  }

  function htmlSlokkvitaekiVerd() {
    var h = '<div class="' + AUÐK + '-h3">Verðlisti slökkvitækjaþjónustu</div>';
    if (G.tegundaVilla) {
      return h + '<div style="padding:12px;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;color:#991b1b;font-size:12.5px">' +
        'Tækjategundir sóttust ekki: ' + esc(G.tegundaVilla) + '</div>';
    }
    h += '<p style="margin:0 0 10px;font-size:12px;color:#5b6573;line-height:1.5">' +
      'Þjónustulínurnar sem ársskoðunin og reikningarnir rukka eftir. Verðið og heitið býr á vörunni sjálfri (sama og í Vörur og þjónusta). ' +
      '<b>Öll verð og heiti má breyta beint hér</b> (vistast um leið og farið er úr reitnum, fyrir allar vélar) — heitið er textinn á reikningnum. ' +
      'Hvaða tegund og stærð hver liður telur og nýjar tengingar: <b>✎ Tengingar</b> í hausnum.</p>';

    // ── gögn: ein röð per þjónustulína, með því sem hún telur ──
    var STADA = { skrad: 0, sjalf: 1, rangt: 2, ekkert: 3 };
    var linur = reiknaLinur();
    var radir = {}, rodina = [], athuga = {}, giskad = 0;
    function fa(id) {
      var k = String(id);
      if (!radir[k]) { radir[k] = { v: vara(id), notkun: {}, uses: [], kindRod: 1 }; rodina.push(radir[k]); }
      return radir[k];
    }
    linur.forEach(function (L) {
      if (L.kind[0] === 'nyitt') return;   // Nýtt-tengingar búa aðeins í tengingar-sýninni; verðlistinn er óbreyttur
      var ekkiRukka = !!(L.tg && L.tg.ekki_rukka), k = L.tegund + '|' + L.staerd;
      if (L.valinn && !ekkiRukka && vara(L.valinn)) {
        var R = fa(L.valinn);
        var U = R.notkun[k] || (R.notkun[k] = { tegund: L.tegund, staerd: L.staerd, fjoldi: L.fjoldi, kinds: [], fl: 'skrad', txt: '', titl: '' });
        U.kinds.push(L.kind[0]);
        if (STADA[L.fl] > STADA[U.fl]) { U.fl = L.fl; U.txt = L.txt; U.titl = L.titl; }
      }
      if (L.fl === 'sjalf') giskad++;
      if (!ekkiRukka && (L.fl === 'ekkert' || L.fl === 'rangt')) {
        var A = athuga[k] || (athuga[k] = { k: k, tegund: L.tegund, staerd: L.staerd, fjoldi: L.fjoldi, kinds: [], fl: 'ekkert', txts: [], titl: L.titl });
        A.kinds.push(L.kind[0]);
        if (L.fl === 'rangt') A.fl = 'rangt';
        if (A.txts.indexOf(L.txt) < 0) A.txts.push(L.txt);
      }
    });
    // þjónustulínur sem ekkert tæki telur — sýndar líka (eins og „— ekki talið —" í brunakerfislistanum)
    G.vorur.forEach(function (p) { if (p.flokkur === 'Þjónusta') fa(p.id); });
    rodina.forEach(function (R) {
      R.uses = Object.keys(R.notkun).map(function (k) { return R.notkun[k]; });
      R.uses.sort(function (a, b) { return bera(a, b, 'tegund') || bera(a, b, 'staerd'); });
      R.kindRod = R.uses.some(function (u) { return u.kinds.indexOf('yfirferd') >= 0; }) ? 0 : 1;
    });
    rodina.sort(function (a, b) {
      var an = a.uses.length ? 0 : 1, bn = b.uses.length ? 0 : 1;
      if (an !== bn) return an - bn;
      if (an === 0) {
        var r = bera(a.uses[0], b.uses[0], 'tegund') || bera(a.uses[0], b.uses[0], 'staerd') || (a.kindRod - b.kindRod);
        if (r) return r;
      }
      return String(a.v.nafn).localeCompare(String(b.v.nafn), 'is');
    });

    // ── Þarf að skoða: tegundir/stærðir sem fá rangt verð eða ekkert á reikning ──
    var ath = Object.keys(athuga).map(function (k) { return athuga[k]; });
    function kindTxt(kinds) {
      return SVAR_KIND.filter(function (x) { return kinds.indexOf(x[0]) >= 0; }).map(function (x) { return x[1].toLowerCase(); }).join(' + ');
    }
    if (ath.length) {
      ath.sort(function (a, b) { return (b.fjoldi - a.fjoldi) || bera(a, b, 'tegund') || bera(a, b, 'staerd'); });
      h += '<div class="' + AUÐK + '-athugun"><b>Þarf að skoða · ' + ath.length + '</b> — fá rangt verð eða ekkert á reikning. ' +
        'Veldu línu í ✎ Tengingar:<ul>' + ath.map(function (A) {
          return '<li><span class="' + AUÐK + '-merki ' + AUÐK + '-m-' + A.fl + '" title="' + esc(A.titl) + '">' + esc(A.txts.join(' · ')) + '</span>' +
            '<span><b>' + esc(A.tegund) + '</b> ' + esc(A.staerd || 'án stærðar') + ' · ' + kindTxt(A.kinds) + ' · ' +
            (A.fjoldi ? tugaDot(A.fjoldi) + ' tæki' : 'engin tæki') + '</span>' +
            '<button type="button" class="' + AUÐK + '-vara-takki" data-tengja="' + esc(A.k) + '" title="Opna Tengingar á þessari línu">Tengja</button></li>';
        }).join('') + '</ul></div>';
    }
    if (giskad) {
      h += '<p style="margin:0 0 8px;font-size:11.5px;color:#6b7483;line-height:1.5">' + giskad + ' línur eiga enga skráða tengingu — ársskoðunin giskar á þjónustulínu (merkt GISKAÐ hér að neðan). ' +
        '„✓ Staðfesta" í ✎ Tengingar festir ágiskunina.</p>';
    }

    // ── taflan: Liður · Verð (án vsk) · Telur búnaðarlínu ──
    function telurHtml(R) {
      if (!R.uses.length) return '<em style="color:#94a3b8">— ekki talið —</em>';
      var hop = [], idx = {};
      R.uses.forEach(function (U) {
        var H = idx[U.tegund];
        if (!H) { H = idx[U.tegund] = { tegund: U.tegund, st: [], fjoldi: 0, kinds: [], fl: 'skrad', txt: '', titl: '' }; hop.push(H); }
        H.st.push(U.staerd || ''); H.fjoldi += U.fjoldi;
        U.kinds.forEach(function (k) { if (H.kinds.indexOf(k) < 0) H.kinds.push(k); });
        if (STADA[U.fl] > STADA[H.fl]) { H.fl = U.fl; H.txt = U.txt; H.titl = U.titl; }
      });
      return hop.map(function (H) {
        return '<div style="margin:1px 0"><b style="color:#141822">' + esc(H.tegund) + '</b> ' +
          esc(H.st.map(function (x) { return x || 'án stærðar'; }).join(' · ')) +
          ' <span style="color:#94a3b8">· ' + kindTxt(H.kinds) + ' · ' + (H.fjoldi ? tugaDot(H.fjoldi) + ' tæki' : 'engin tæki') + '</span>' +
          (H.fl !== 'skrad' ? ' <span class="' + AUÐK + '-merki ' + AUÐK + '-m-' + H.fl + '" title="' + esc(H.titl) + '">' + esc(H.txt) + '</span>' : '') + '</div>';
      }).join('');
    }
    function radHtml(R) {
      var v = R.v, an = v.verd_an_vsk;
      return '<tr data-vara="' + esc(v.id) + '"><td style="font-weight:700;color:#0f172a">' +
        '<input class="' + AUÐK + '-vl-nafn ' + AUÐK + '-nafn" type="text" data-vara-nafn="' + esc(v.id) + '" value="' + esc(v.nafn) + '" aria-label="Heiti línu: ' + esc(v.nafn) + '" title="Heitið er textinn á reikningnum — breytist um leið og farið er úr reitnum">' +
        (v.flokkur !== 'Þjónusta' ? '<small style="font-weight:500;color:#845400;margin-left:6px">vara</small>' : '') + '</td>' +
        '<td style="text-align:right;white-space:nowrap">' +
          '<input class="' + AUÐK + '-verd' + (an == null ? ' villa' : '') + '" type="text" inputmode="decimal" data-vara-verd="' + esc(v.id) + '" data-vsk="' + esc(v.vsk_prosenta || 24) + '" ' +
            'value="' + esc(an == null ? '' : verdSnid(an)) + '" placeholder="vantar" aria-label="Verð án vsk: ' + esc(v.nafn) + '"> <span class="' + AUÐK + '-kr">kr</span>' +
          '<small class="' + AUÐK + '-mvsk">' + esc(an == null ? '' : mvskTexti(an, v.vsk_prosenta)) + '</small></td>' +
        '<td style="color:#5b6573;overflow-wrap:anywhere">' + telurHtml(R) + '</td></tr>';
    }
    // Akstur og Skýrslugerð (Agnar 09.11.2026: „vantar … Akstur og skýrslugerð, verðin sem eru default í úttektarskoðuninni" og svo
    // „öll verð og textar eiga að vera breytilegir"): sjálfgildi úttektarinnar — verð OG heiti á reikningslínu — búa í
    // app_settings.slokk_visit_defaults (sjá svdBeita) og eru lögð ofan á window.SlokkVisitDefaults sem 129, 165 og 488 lesa.
    var D = window.SlokkVisitDefaults || { akstur: 3600, driveQty: 1, skyrslugerd: 4600 };
    function fastRad(lykill, nafnKodi, an, telur) {
      var nafn = D[lykill + '_heiti'] || nafnKodi;
      return '<tr data-fast="' + lykill + '"><td style="font-weight:700;color:#0f172a">' +
          '<input class="' + AUÐK + '-vl-nafn ' + AUÐK + '-nafn" type="text" data-svd-heiti="' + lykill + '" value="' + esc(nafn) + '" aria-label="Heiti á reikningslínu: ' + esc(nafnKodi) + '" title="Heitið er textinn á reikningslínunni — tómt = „' + esc(nafnKodi) + '“"></td>' +
        '<td style="text-align:right;white-space:nowrap"><input class="' + AUÐK + '-verd" type="text" inputmode="decimal" data-svd="' + lykill + '" data-vsk="24" value="' + esc(verdSnid(an)) + '" ' +
          'aria-label="Verð án vsk: ' + esc(nafn) + '"> <span class="' + AUÐK + '-kr">kr</span>' +
          '<small class="' + AUÐK + '-mvsk">' + esc(mvskTexti(an, 24)) + '</small></td>' +
        '<td style="color:#5b6573">' + telur + '</td></tr>';
    }
    // hópar: ein tegund = einn hópur (tegundaröð listans), svo fastar línur úttektarinnar, svo línur sem ekkert tæki telur
    var hopar = [], hIdx = {};
    function hopur(id, heiti) { if (!hIdx[id]) { hIdx[id] = { id: id, heiti: heiti, radir: [], eining: ['lína', 'línur'] }; hopar.push(hIdx[id]); } return hIdx[id]; }
    rodina.forEach(function (R) { if (R.uses.length) hopur('t:' + R.uses[0].tegund, R.uses[0].tegund).radir.push(radHtml(R)); });
    var fast = hopur('fast', 'Akstur og skýrslugerð');
    fast.radir.push(fastRad('akstur', 'Akstur', D.akstur, '<b style="color:#141822">Úttektarskoðun</b> <span style="color:#94a3b8">· á hverja heimsókn · × ' + esc(D.driveQty != null ? D.driveQty : 1) + ' · gildir ef verð er ekki handslegið</span>'));
    fast.radir.push(fastRad('skyrslugerd', 'Skýrslugerð', D.skyrslugerd, '<b style="color:#141822">Úttektarskoðun</b> <span style="color:#94a3b8">· á hverja heimsókn · gildir ef verð er ekki handslegið</span>'));
    rodina.forEach(function (R) { if (!R.uses.length) hopur('onnur', 'Aðrar þjónustulínur').radir.push(radHtml(R)); });
    var hh = hopaTafla(hopar);
    h += hh.chips + '<table class="' + AUÐK + '-tafla"><thead><tr>' +
      '<th>Liður</th><th style="text-align:right">Verð (án vsk)</th><th>Telur búnaðarlínu</th></tr></thead><tbody>' + hh.tbody + '</tbody></table>';
    return h + nyttSvaediHtml();
  }

  function htmlSlokkvitaekiTengingar() {
    var h = '<div class="' + AUÐK + '-h3">Tengingar — tegund og stærð → þjónustulína</div>';
    if (G.tegundaVilla) {
      h += '<div style="padding:12px;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;color:#991b1b;font-size:12.5px">' +
        'Tækjategundir sóttust ekki: ' + esc(G.tegundaVilla) + '</div>';
      return h;
    }
    h += '<p style="margin:0 0 10px;font-size:12px;color:#5b6573;line-height:1.5">' +
      'Sé engin tenging skráð giskar ársskoðunin á þjónustulínu út frá heitinu — og hún krefst þess EKKI ' +
      'að stærðin passi. Þess vegna fékk „Léttvatn 9 L" verð 6 L tækisins. Rauðar línur eru þær sem ' +
      'giskið hittir ekki á rétta stærð. Val í reitnum vistast strax; „✓ Staðfesta" festir rétta ágiskun. ' +
      '<b>Nýtt</b>-dálkurinn tengir nýtt tæki við sölu-/endurnýjunarvöru (t.d. „CO₂ 5 kg · nýtt" → nýir kútar) — ' +
      'annars giskar reikningurinn og getur lent á rangri vöru eins og notuðum kútum.</p>';

    // 1) Reikna allar línur fyrst, 2) raða, 3) teikna.
    var linur = reiknaLinur();
    linur.sort(function (a, b) {
      var r = bera(a, b, RODUN.dalkur);
      if (r) return RODUN.upp ? r : -r;
      // jafntefli: flest tæki efst, svo tegund/stærð/þjónusta — óháð stefnu
      return bera(a, b, 'tegund') || bera(a, b, 'staerd') || (b.fjoldi - a.fjoldi) || bera(a, b, 'thjonusta');
    });

    function haus(dalkur, heiti, still) {
      var virk = RODUN.dalkur === dalkur;
      return '<th class="' + AUÐK + '-haus' + (virk ? ' virk' : '') + '" data-rodun="' + dalkur + '"' +
        (still ? ' style="' + still + '"' : '') + ' title="Raða eftir ' + esc(heiti.toLowerCase()) + '">' +
        heiti + '<span class="' + AUÐK + '-or">' + (virk ? (RODUN.upp ? '▲' : '▼') : '⇅') + '</span></th>';
    }
    // 14.10.2026 (Agnar: „default sort eftir tegundum … einhverjar tvítalningar"): EIN röð per tegund + stærð með
    // Yfirferð og Hleðslu hlið við hlið — áður tvær raðir fyrir hverja tegund, sem las eins og tvítalning. Innihald
    // hvorrar þjónustu er óbreytt: leitarreitur (tenging vistast strax), verð með ✎ Vara, staða og ✓ Staðfesta.
    var hopar = new Map();
    linur.forEach(function (L) {
      var k = L.tegund + '|' + L.staerd;
      if (!hopar.has(k)) hopar.set(k, { t: L.t, tegund: L.tegund, staerd: L.staerd, fjoldi: L.fjoldi, k: k, kinds: {} });
      hopar.get(k).kinds[L.kind[0]] = L;
    });
    function hluti(L) {
      if (!L) return '<span style="color:#cbd5e1">—</span>';
      var merki = '<span class="' + AUÐK + '-merki ' + AUÐK + '-m-' + L.fl + '" title="' + esc(L.titl) + '">' + L.txt + '</span>';
      // „✓ Staðfesta" — Agnar: „hvernig staðfesti ég?". Val í listanum vistast strax, en sé ágiskunin RÉTT kviknar
      // enginn atburður við að velja það sem þegar stendur. Takkinn vistar það sem sést sem skráða tengingu.
      var stadfesta = (!L.tg || !L.tg.vara_id) && L.valinn
        ? ' <button type="button" class="' + AUÐK + '-stadfesta" data-teng="' + esc('slokkvitaeki|' + L.lyk) + '" ' +
          'data-vara="' + esc(L.valinn) + '" title="Vista það sem stendur í reitnum sem skráða tengingu">✓ Staðfesta</button>'
        : '';
      // Verð tengdu línunnar + þjónusta/vara + „✎ Vara" sem fer á vöruna til að breyta verðinu (Agnar 14.10). Verðið býr í vorur.
      var verd = L.varaId
        ? '<div class="' + AUÐK + '-vl">' + (L.verd > 0
            ? '<b>' + esc(krVsk(L.verd, (vara(L.varaId) || {}).vsk_prosenta)) + '</b><small>' + L.varaFl + ' · ' + kr(L.verd) + ' án vsk</small>'
            : '<b style="color:#b91c1c">verð óákveðið</b><small>' + L.varaFl + ' · settu verðið á vöruna</small>') +
          '<button type="button" class="' + AUÐK + '-vara-takki" data-vara-opna="' + esc(L.varaId) + '" title="Opna „' + esc(L.vara) + '“ í Vörur og þjónusta — þar breytirðu verðinu">✎ Vara</button></div>'
        : '';
      return '<div class="' + AUÐK + '-hl">' + valHtml(L.valinn, 'slokkvitaeki|' + L.lyk, L.vantar) + verd + '<div class="' + AUÐK + '-hl-st">' + merki + stadfesta + '</div></div>';
    }
    h += '<table class="' + AUÐK + '-tafla ' + AUÐK + '-tvi"><thead><tr>' +
      haus('tegund', 'Tegund') + haus('staerd', 'Stærð') + haus('taeki', 'Tæki', 'text-align:right') +
      '<th>Yfirferð — tengd lína · verð · staða</th><th>Hleðsla — tengd lína · verð · staða</th>' +
      '<th>Nýtt — tengd lína · verð · staða</th></tr></thead><tbody>';
    hopar.forEach(function (H) {
      var hra = H.t.hra && H.t.hra.length
        ? '<div style="font-size:10.5px;font-weight:400;color:#94a3b8">' + esc(H.t.hra.join(' · ')) + '</div>' : '';
      // Lína sem engin tæki bera (bara skráð) má hverfa — ✕ við fjöldann.
      var eyda = H.fjoldi === 0
        ? ' <button type="button" class="' + AUÐK + '-eyda" data-linu="' + esc(H.k) + '" title="Fjarlægja þessa tegund/stærð úr skránni (engin tæki bera hana)">✕</button>' : '';
      h += '<tr data-linu="' + esc(H.k) + '"><td style="font-weight:700;color:#0f172a">' + esc(H.tegund) + hra + '</td>' +
        '<td>' + esc(H.staerd || '—') + '</td>' +
        '<td style="text-align:right;color:#5b6573;white-space:nowrap">' + (H.fjoldi || '<span style="color:#cbd5e1">0</span>') + eyda + '</td>' +
        '<td class="' + AUÐK + '-kind">' + hluti(H.kinds[SVAR_KIND[0][0]]) + '</td>' +
        '<td class="' + AUÐK + '-kind">' + hluti(H.kinds[SVAR_KIND[1][0]]) + '</td>' +
        '<td class="' + AUÐK + '-kind">' + hluti(H.kinds[SVAR_KIND[2][0]]) + '</td></tr>';
    });
    h += '</tbody></table>';
    // + Bæta við tegund/stærð (Agnar 24.09: „ég geti bætt við t.d. öðrum stærðum,
    // tegundum") — fer í taeki_tegundir og birtist strax í fellilistunum (73/132).
    var tegundaListi = '';
    Skra.tegundir().forEach(function (t) { tegundaListi += '<option value="' + esc(t) + '">'; });
    h += '<div class="' + AUÐK + '-h3" style="margin-top:14px">Ný tegund eða stærð</div>' +
      '<div class="' + AUÐK + '-nytt">' +
        '<div style="flex:1 1 200px"><label>Tegund</label>' +
          '<input id="' + AUÐK + '-tt-tegund" class="' + AUÐK + '-inp" style="width:100%" list="' + AUÐK + '-tt-tegundir" ' +
          'placeholder="t.d. Léttvatn eða ný tegund"><datalist id="' + AUÐK + '-tt-tegundir">' + tegundaListi + '</datalist></div>' +
        '<div style="flex:0 0 150px"><label>Stærð</label>' +
          '<input id="' + AUÐK + '-tt-staerd" class="' + AUÐK + '-inp" style="width:100%" placeholder="t.d. 9 L (má vera tóm)"></div>' +
        '<button id="' + AUÐK + '-tt-vista" type="button" class="' + AUÐK + '-takki">+ Bæta við</button>' +
      '</div>' +
      '<p style="margin:8px 0 0;font-size:11.5px;color:#94a3b8">' +
      'Línan birtist hér að ofan með 0 tæki og í fellilistunum Tegund/Stærð þegar tæki eru skráð. ' +
      'Skrifaðu stærðina eins og hún á að standa á tækinu („6 L", „2 kg", „30 m").</p>';
    return h + nyttSvaediHtml();
  }

  // ── gluggi 2: brunakerfi ────────────────────────────────────────────────
  function htmlBrunakerfi() {
    // 14.10.2026 (Agnar: „fyrri listinn ætti að geta breytt verðunum, og verðlistinn sé meira hvernig tengist"):
    // verðin eru reitir hér og vistast um savePriceItems í 273 — sama geymsla (app_settings.brunakerfi_verdlisti),
    // sami úreldingarvörður (önnur vél breytti listanum → ekkert vistað, listinn endurlesinn). Tengingar og nýir
    // liðir fara áfram í ritilinn (✎ Breyta verðlista í hausnum).
    var BK = window.BrunakerfiSkyrsla;
    var listi = (BK && BK.priceItems) ? BK.priceItems() : ((G.bkListi && Array.isArray(G.bkListi.items)) ? G.bkListi.items : null);
    var h = '<div class="' + AUÐK + '-h3">Verðlisti brunakerfisskýrslunnar</div>';
    h += '<p style="margin:0 0 10px;font-size:12px;color:#5b6573;line-height:1.5">' +
      'Sami listi og brunakerfisskýrslan sækir verðin í — býr í <code>app_settings.brunakerfi_verdlisti</code>, ekki í vörulistanum. ' +
      '<b>Verð má breyta beint hér</b> (vistast um leið og farið er úr reitnum, fyrir allar vélar). ' +
      'Tengingar, heiti og nýir liðir: <b>✎ Breyta verðlista</b> í hausnum.</p>';
    if (!listi || !listi.length) {
      h += '<div style="padding:14px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;font-size:12.5px;color:#92400e">' +
        'Enginn verðlisti fannst — opnaðu ✎ Breyta verðlista til að vista hann fyrst.</div>';
      return h;
    }
    // 09.11.2026 (Agnar, með rauðum strikum á skjáskoti: „raðað eða skipulagt listana aðeins … mjóar línur og litlir stafir
    // fyrir vörur"): listinn skiptist í hópa — Skoðun · Vinna og akstur · (Önnur þjónusta) · Vörur — með þunnri línu og litlum
    // hástöfum á undan hverjum. Röðin INNAN hóps er sú sem vistuð er í listanum; `i` er áfram vísitalan í fullum lista
    // (data-vi), svo vistunin hittir réttan lið þótt hóparnir birtist í annarri röð en hann er vistaður í. „+ 6-9m hæð"
    // o.þ.h. (álag á línuna fyrir ofan) er dregið inn undir hana. Hópurinn er ráðinn af heitinu/teg — liður sem er nýr
    // og passar hvergi lendir í „Önnur þjónusta" frekar en að týnast.
    function hopurLidar(it) {
      if (it.teg === 'vara') return 'vorur';
      var n = String(it.name || '').trim();
      if (/^(akstur|vinna)/i.test(n)) return 'vinna';
      if (/^(skoðun|\+|samantekt)/i.test(n)) return 'skodun';
      return 'annad';
    }
    var HOPAR_BK = [['skodun', 'Skoðun'], ['vinna', 'Vinna og akstur'], ['annad', 'Önnur þjónusta'], ['vorur', 'Vörur']];
    var bkHopar = HOPAR_BK.map(function (x) { return { id: x[0], heiti: x[1], radir: [], eining: ['liður', 'liðir'] }; });
    listi.forEach(function (it, i) {
      var vidb = /^\s*\+/.test(String(it.name || ''));
      var rad = '<tr' + (vidb ? ' class="' + AUÐK + '-vidb"' : '') + '><td style="font-weight:700;color:#0f172a">' +
        (BK && BK.savePriceItems
          ? '<input class="' + AUÐK + '-vl-nafn ' + AUÐK + '-nafn" type="text" data-bk-nafn="' + i + '" data-nafn="' + esc(it.name) + '" value="' + esc(it.name) + '" aria-label="Heiti liðar: ' + esc(it.name) + '">'
          : esc(it.name)) + '</td>' +
        '<td style="text-align:right">' + (BK && BK.savePriceItems
          ? '<input class="' + AUÐK + '-verd" type="text" inputmode="decimal" data-vi="' + i + '" data-nafn="' + esc(it.name) + '" value="' + esc(verdInn(it.price)) + '" aria-label="Verð án vsk: ' + esc(it.name) + '"> <span class="' + AUÐK + '-kr">kr</span>'
          : kr(it.price)) + '</td>' +
        '<td style="color:#5b6573;overflow-wrap:anywhere">' + (it.link ? '<span class="' + AUÐK + '-tengill">' + esc(it.link) + '</span>' : '<em style="color:#94a3b8">— ekki talið —</em>') + '</td></tr>';
      var id = hopurLidar(it);
      bkHopar.filter(function (H) { return H.id === id; })[0].radir.push(rad);
    });
    var bh = hopaTafla(bkHopar);
    h += bh.chips + '<table class="' + AUÐK + '-tafla"><thead><tr>' +
      '<th>Liður</th><th style="text-align:right">Verð (án vsk)</th><th>Telur búnaðarlínu</th>' +
      '</tr></thead><tbody>' + bh.tbody + '</tbody></table>';
    // nýr liður neðst (Agnar 14.10: „og bætt við línu neðst") — heiti · verð · þjónusta/vara; tengingin er valin í ritlinum
    if (BK && BK.savePriceItems) {
      h += '<div class="' + AUÐK + '-nyr" id="' + AUÐK + '-nyr">' +
        '<input id="' + AUÐK + '-nyr-nafn" type="text" placeholder="Nýr liður, t.d. Vinna rafvirkja" aria-label="Heiti nýs liðar">' +
        '<input id="' + AUÐK + '-nyr-verd" class="' + AUÐK + '-verd" type="text" inputmode="decimal" placeholder="14.500" aria-label="Verð án vsk"> <span class="' + AUÐK + '-kr">kr án vsk</span>' +
        '<select id="' + AUÐK + '-nyr-teg" aria-label="Tegund liðar"><option value="thjonusta">Þjónusta</option><option value="vara">Vara</option></select>' +
        '<button type="button" id="' + AUÐK + '-nyr-baeta">+ Bæta við neðst</button>' +
        '<span class="' + AUÐK + '-nyr-ath">Vistast strax í sama lista — liðurinn er þá valkostur í brunakerfisskýrslunni. Tengingu við búnaðarlínu velurðu í ✎ Breyta verðlista.</span>' +
        '</div>';
    }
    return h;
  }

  // Prenta verðlista (Agnar 02.11.2026: „bætt við prenta verðlista fyrir brunakerfisþjónustuna"): sami listi og
  // glugginn sýnir, á A4 með haus eins og 150 prentar — liður · verð án vsk · verð m/vsk. Búnaðartengingin er innri
  // og fer ekki á blaðið. Glugginn opnast strax í smellinum (annars blokkar vafrinn hann); verð sem er enn að vistast
  // (reiturinn óvirkur meðan savePriceItems keyrir) er beðið eftir svo blaðið sýni vistaða verðið, ekki það gamla.
  function prentaBrunakerfi() {
    var w = window.open('', '_blank');
    if (!w) { segja('Vafrinn blokkaði nýjan glugga — leyfðu sprettiglugga fyrir þessa síðu.', true); return; }
    var reynt = 0;
    (function skrifa() {
      if (document.querySelector('#' + AUÐK + '-efni .' + AUÐK + '-verd[disabled]') && reynt++ < 50) { setTimeout(skrifa, 100); return; }
      w.document.open();
      w.document.write(prentHtmlBrunakerfi());
      w.document.close();
    })();
  }

  // 30.12.2026 (Skjalasnið 604; Agnar: „fyndu kanski öll skjöl … og samræmdu útlitið á þeim öllum"): verðskráin prentast í útliti
  // Heildarsamningsins þegar sniðið er hlaðið og virkt. Prentleiðin er sú sama (nýr gluggi, hnappur efst, prentglugginn opnast sjálfur).
  // Gamli smiðurinn stendur óbreyttur til vara: án sniðsins, með neyðarrofanum (app_settings.skjalasnid.gamalt) eða bregðist nýi
  // smiðurinn. Prentun stoppar aldrei á útlitinu.
  function prentHtmlBrunakerfi() {
    var S = window.Skjalasnid;
    if (S && S.virkt && S.virkt()) {
      try { return nyttPrentHtmlBrunakerfi(S); }
      catch (e) { try { if (window.logProblem) window.logProblem('skjalasnid_pdf_brast', 'verðskrá brunakerfisþjónustu: ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {} }
    }
    return gamlaPrentHtmlBrunakerfi();
  }

  // SAMA EFNI og gamlaPrentHtmlBrunakerfi: sami listi, sömu hópar og sömu verð (kr). Aðeins útlitið er nýtt.
  function nyttPrentHtmlBrunakerfi(S) {
    var VSK = 24;   // sami fasti og í gamla smiðnum hér að neðan; breytist annar verður hinn að fylgja
    var BK = window.BrunakerfiSkyrsla;
    var listi = (BK && BK.priceItems) ? BK.priceItems() : ((G.bkListi && Array.isArray(G.bkListi.items)) ? G.bkListi.items : []);
    var radir = [];
    [['thjonusta', 'Þjónusta'], ['vara', 'Vörur']].forEach(function (hp) {
      var l = (listi || []).filter(function (it) { return (it.teg === 'vara' ? 'vara' : 'thjonusta') === hp[0]; });
      if (!l.length) return;
      radir.push({ fy: hp[1] });
      l.forEach(function (it) { var n = Number(it.price) || 0; radir.push([it.name, kr(n), { h: '<b>' + S.esc(kr(n * (1 + VSK / 100))) + '</b>' }]); });
    });
    if (!radir.length) radir.push({ kl: 'da', c: ['Enginn verðlisti fannst', '', ''] });
    var nu = new Date(), dags = nu.getDate() + '.' + (nu.getMonth() + 1) + '.' + nu.getFullYear();
    var heiti = 'Þjónusta við brunaviðvörunarkerfi';
    S.nytt();
    var efni = S.adilar(
        // seljandinn og fóturinn, orðrétt úr gamla skjalinu
        { eb: 'Seljandi', nafn: 'Slökkvitæki ehf', linur: ['Helluhraun 10, 220 Hafnarfirði', 'kt. 600508-0400 · vsknr. 98107', 'Sími 565-4080 · slokkvitaeki@brunaholf.is'] },
        { eb: 'Verðlisti', nafn: heiti, linur: ['Dags.: ' + dags] }) +
      S.kort('Verðskrá', S.tafla(['Liður', ['Verð án VSK', 'r'], ['Verð m/VSK', 'r']], radir, { breiddir: ['', '124px', '124px'] }), { nr: false }) +
      // neðanmálið og fóturinn í EINUM reit (tveir .at-reitir hlið við hlið fengju báðir pláss ofan við sig)
      '<div class="at">' + S.esc('Öll verð eru í íslenskum krónum. VSK ' + VSK + ' %.') + '<br>' + S.esc('Slökkvitæki ehf · Helluhraun 10, 220 Hafnarfirði · kt. 600508-0400 · Sími 565-4080') + '</div>';
    return S.skjal({
      titill: 'Verðskrá brunakerfisþjónustu — Slökkvitæki ehf',
      // .tt-: stikan með prenthnappnum, aðeins á skjá
      css: '.tt-stika{position:sticky;top:0;z-index:5;display:flex;justify-content:flex-end;padding:10px 24px;background:#f6faff;border-bottom:1px solid #cdd9ea}' +
        '.tt-stika button{padding:9px 18px;border:0;border-radius:7px;border-bottom:3px solid #ff6702;background:linear-gradient(180deg,#12396c,#092248);color:#fff;font:600 13px Poppins,system-ui,sans-serif;cursor:pointer}' +
        '@media print{.tt-stika{display:none!important}}',
      sidur: ['<div class="tt-stika"><button type="button" onclick="window.print()">Prenta / Vista PDF</button></div>',
        S.sida({ heiti: 'Verðskrá brunakerfisþjónustu', pilla: dags, eb: 'Verðskrá', titill: heiti, efni: efni, k: 1 }),
        // Gamla skjalið opnaði prentgluggann 200 ms eftir hleðslu. Hér er fyrst beðið eftir letrinu, því sniðið raðar síðunum aftur
        // þegar það lendir; komi letrið ekki (ekkert net) prentast samt, mest 3 sekúndum eftir að skjalið hlóðst.
        '<script>addEventListener("load",function(){var b=0,p=function(){if(b)return;b=1;setTimeout(function(){window.print()},200)};setTimeout(p,3000);' +
        'try{Promise.all(["400","500","600","700"].map(function(w){return document.fonts.load(w+" 12px Poppins","Þjónusta")})).then(p,p)}catch(e){p()}})<\/script>']
    });
  }

  // Gamla útlitið, óbreytt (30.12.2026: hét prentHtmlBrunakerfi).
  function gamlaPrentHtmlBrunakerfi() {
    var VSK = 24;
    var BK = window.BrunakerfiSkyrsla;
    var listi = (BK && BK.priceItems) ? BK.priceItems() : ((G.bkListi && Array.isArray(G.bkListi.items)) ? G.bkListi.items : []);
    var hopar = [['thjonusta', 'Þjónusta'], ['vara', 'Vörur']];
    var radir = hopar.map(function (hp) {
      var l = (listi || []).filter(function (it) { return (it.teg === 'vara' ? 'vara' : 'thjonusta') === hp[0]; });
      if (!l.length) return '';
      return '<tr class="hopur"><td colspan="3">' + hp[1] + '</td></tr>' + l.map(function (it) {
        var n = Number(it.price) || 0;
        return '<tr><td>' + esc(it.name) + '</td><td class="r">' + kr(n) + '</td><td class="r b">' + kr(n * (1 + VSK / 100)) + '</td></tr>';
      }).join('');
    }).join('');
    var logo = (window.SlokkLogo && SlokkLogo.imgHtml) ? SlokkLogo.imgHtml({ heightPx: 80, absoluteUrl: true })
      : '<img src="' + window.location.origin + '/img/logo.png?v=20260520b" alt="Slökkvitæki" style="height:80px;width:240px;object-fit:contain" onerror="this.style.display=\'none\'">';
    var nu = new Date(), dags = nu.getDate() + '.' + (nu.getMonth() + 1) + '.' + nu.getFullYear();   // toLocaleDateString('is-IS') gaf „02/11/2026" í Chromium
    return '<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>Verðskrá brunakerfisþjónustu — Slökkvitæki ehf</title><style>' +
      '@page{size:A4;margin:16mm 14mm}' +
      'body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:0;padding:0;font-size:12.5px;line-height:1.45;background:#fff}' +
      '.wrap{max-width:780px;margin:0 auto;padding:18px 24px}' +
      '.head{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;padding-bottom:14px;border-bottom:2px solid #0f172a}' +
      '.logo{display:flex;gap:12px;align-items:center}.logo img{max-height:54px}' +
      '.co-info{font-size:11px;color:#475569;line-height:1.45}.co-info b{color:#0f172a;font-size:14px}' +
      '.doc-title{text-align:right}.doc-title h1{margin:0;font-size:22px;letter-spacing:.5px}' +
      '.doc-title .sub{color:#dc2626;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.08em;margin-top:2px}' +
      '.doc-title .meta{font-size:11px;color:#475569;margin-top:8px}' +
      'table{width:100%;border-collapse:collapse;margin-top:18px;font-size:12px}' +
      'th{background:#f1f5f9;color:#475569;text-transform:uppercase;font-size:10px;letter-spacing:.04em;padding:8px 10px;text-align:left;border-bottom:2px solid #e2e8f0}' +
      'th.r,td.r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}' +
      'td{padding:7px 10px;border-bottom:1px solid #e5e7eb;vertical-align:top}td.b{font-weight:700}' +
      'tr{break-inside:avoid}thead{display:table-header-group}' +
      'tr.hopur td{padding:9px 10px;background:#fef2f2;color:#991b1b;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.05em}' +
      '.ath{margin-top:14px;font-size:11px;color:#475569}' +
      '.foot{margin-top:28px;padding-top:10px;border-top:1px solid #e2e8f0;text-align:center;font-size:10.5px;color:#64748b}' +
      '.stika{position:sticky;top:0;display:flex;justify-content:flex-end;gap:8px;padding:10px 24px;background:#f1f5f9;border-bottom:1px solid #e2e8f0}' +
      '.stika button{padding:8px 16px;border:1px solid #0f172a;border-radius:6px;background:#0f172a;color:#fff;font:700 12.5px Arial,sans-serif;cursor:pointer}' +
      '@media print{.stika{display:none}}' +
      '</style></head><body>' +
      '<div class="stika"><button type="button" onclick="window.print()">Prenta / Vista PDF</button></div>' +
      '<div class="wrap"><div class="head">' +
        '<div class="logo">' + logo + '<div class="co-info"><b>Slökkvitæki ehf</b><br>Helluhraun 10, 220 Hafnarfirði<br>kt. 600508-0400 · vsknr. 98107<br>Sími 565-4080 · slokkvitaeki@brunaholf.is</div></div>' +
        '<div class="doc-title"><h1>Verðskrá</h1><div class="sub">Þjónusta við brunaviðvörunarkerfi</div><div class="meta">Dags.: <strong>' + esc(dags) + '</strong></div></div>' +
      '</div>' +
      '<table><thead><tr><th>Liður</th><th class="r" style="width:120px">Verð án VSK</th><th class="r" style="width:120px">Verð m/VSK</th></tr></thead>' +
      '<tbody>' + (radir || '<tr><td colspan="3" style="padding:14px;color:#94a3b8;font-style:italic;text-align:center">Enginn verðlisti fannst</td></tr>') + '</tbody></table>' +
      '<div class="ath">Öll verð eru í íslenskum krónum. VSK ' + VSK + ' %.</div>' +
      '<div class="foot">Slökkvitæki ehf · Helluhraun 10, 220 Hafnarfirði · kt. 600508-0400 · Sími 565-4080</div>' +
      '</div><script>window.addEventListener("load",function(){setTimeout(function(){window.print()},200)})<\/script></body></html>';
  }

  // ── gluggi 3: slökkvikerfi ──────────────────────────────────────────────
  function htmlSlokkvikerfi() {
    var h = '<div class="' + AUÐK + '-h3">Sjálfgefin verð á línur slökkvikerfisskýrslunnar</div>';
    h += '<p style="margin:0 0 10px;font-size:12px;color:#5b6573;line-height:1.5">' +
      'Í dag er verðið slegið inn í hverja skýrslu fyrir sig. Tengirðu línu við þjónustulínu ' +
      'kemur verð hennar sjálfkrafa inn sem uppástunga — handslegið verð í skýrslunni gengur ' +
      'alltaf fyrir.</p>';
    // 14.10.2026 (Agnar: „samræma uppröðunina milli listanna"): sömu dálkar og slökkvitækja-glugginn — Liður ·
    // Tengd vara · Verð (m. vsk feitt, þjónusta/vara · án vsk, ✎ Vara) — og „Ný þjónustulína" neðst í sama formi.
    h += '<table class="' + AUÐK + '-tafla"><thead><tr>' +
      '<th>Liður</th><th>Eining</th><th>Tengd vara</th><th style="text-align:right">Verð</th></tr></thead><tbody>';
    SVAR_LINUR.forEach(function (L) {
      var tg = teng('slokkvikerfi', L[0]);
      var v = tg && tg.vara_id ? vara(tg.vara_id) : null;
      h += '<tr><td style="font-weight:700;color:#0f172a">' + L[1] + '</td>' +
        '<td style="color:#5b6573">' + L[2] + '</td>' +
        '<td>' + valHtml(tg ? tg.vara_id : '', 'slokkvikerfi|' + L[0], false) + '</td>' +
        '<td class="' + AUÐK + '-verdd">' + (v
          ? '<div class="' + AUÐK + '-vl" style="justify-content:flex-end"><b>' + esc(krVsk(v.verd_an_vsk, v.vsk_prosenta)) + '</b><small>' + (v.flokkur === 'Þjónusta' ? 'þjónusta' : 'vara') + ' · ' + kr(v.verd_an_vsk) + ' án vsk</small>' +
            '<button type="button" class="' + AUÐK + '-vara-takki" data-vara-opna="' + esc(v.id) + '" title="Opna „' + esc(v.nafn) + '“ í Vörur og þjónusta — þar breytirðu verðinu">✎ Vara</button></div>'
          : '<em style="color:#94a3b8">handslegið í skýrsluna</em>') + '</td></tr>';
    });
    h += '</tbody></table>';
    return h + nyttSvaediHtml();
  }

  function nyttSvaediHtml() {
    // sama „+ Bæta við neðst"-röð og í brunakerfi/vinnuliðum (14.10): heiti · verð m/vsk · vsk % · takki · skýring
    return '<div class="' + AUÐK + '-nyr ' + AUÐK + '-nytt">' +
        '<input id="' + AUÐK + '-n-nafn" class="' + AUÐK + '-inp" type="text" placeholder="Ný þjónustulína, t.d. Léttvatnstæki 9L. yfirferð" aria-label="Heiti nýrrar þjónustulínu">' +
        '<input id="' + AUÐK + '-n-verd" class="' + AUÐK + '-inp ' + AUÐK + '-verd" type="number" min="0" step="1" placeholder="verð" aria-label="Verð m/vsk"> <span class="' + AUÐK + '-kr">kr m/vsk</span>' +
        '<input id="' + AUÐK + '-n-vsk" class="' + AUÐK + '-inp ' + AUÐK + '-verd" type="number" value="24" style="width:64px" aria-label="VSK %"> <span class="' + AUÐK + '-kr">% vsk</span>' +
        '<button id="' + AUÐK + '-n-vista" class="' + AUÐK + '-takki" type="button">+ Stofna og bæta neðst</button>' +
        '<span class="' + AUÐK + '-nyr-ath">Fer í vörulistann sem þjónusta og birtist samstundis í tengi-listunum.</span>' +
      '</div>';
  }

  // ── opna / teikna ───────────────────────────────────────────────────────
  var _flokkur = 'slokkvitaeki';

  // ── gluggi 4: verkstæði · varahlutir ─────────────────────────────────────
  function htmlVerkstaedi() {
    var listi = G.vorur.filter(function (p) { return p.flokkur === 'Varahlutir' && p.virkt !== false; })
      .sort(function (a, b) { return String(a.nafn).localeCompare(String(b.nafn), 'is'); });
    var h = '<div class="' + AUÐK + '-h3">Varahlutir — flokkurinn „Varahlutir" í vörulistanum</div>';
    h += '<p style="margin:0 0 10px;font-size:12px;color:#5b6573;line-height:1.5">' +
      'Sömu vörur og verkstæðið velur á verk. Verðið býr á vörunni sjálfri — <b>✎ Vara</b> opnar hana í ritlinum; ' +
      'birgðirnar eru úr Birgðum.</p>';
    if (!listi.length) { h += '<div style="padding:14px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;font-size:12.5px;color:#92400e">Engin virk vara í flokknum Varahlutir.</div>'; }
    else {
      h += '<table class="' + AUÐK + '-tafla"><thead><tr><th>Vara</th><th style="text-align:right">Verð m. vsk</th><th style="text-align:right">Án vsk</th><th style="text-align:right">Birgðir</th><th></th></tr></thead><tbody>';
      listi.forEach(function (p) {
        h += '<tr><td style="font-weight:700;color:#0f172a">' + esc(p.nafn) + '</td>' +
          '<td style="text-align:right;font-family:\'JetBrains Mono\',ui-monospace,monospace">' + esc(krVsk(p.verd_an_vsk, p.vsk_prosenta)) + '</td>' +
          '<td style="text-align:right;font-family:\'JetBrains Mono\',ui-monospace,monospace;color:#5b6573">' + esc(kr(p.verd_an_vsk)) + '</td>' +
          '<td style="text-align:right;font-family:\'JetBrains Mono\',ui-monospace,monospace;color:#5b6573">' + (p.birgdir != null ? esc(String(p.birgdir)) : '<span style="color:#cbd5e1">—</span>') + '</td>' +
          '<td style="text-align:right;white-space:nowrap"><button type="button" class="' + AUÐK + '-vara-takki" data-vara-opna="' + esc(p.id) + '" title="Opna „' + esc(p.nafn) + '“ í Vörur og þjónusta — þar breytirðu verði og birgðum">✎ Vara</button></td></tr>';
      });
      h += '</tbody></table>';
    }
    h += '<div class="' + AUÐK + '-nyr" style="justify-content:flex-end"><span class="' + AUÐK + '-nyr-ath" style="flex:1 1 auto">Nýr varahlutur: stofnaðu vöru í flokknum Varahlutir — hún birtist hér og á verkstæðinu.</span>' +
      '<button type="button" id="' + AUÐK + '-ny-vara" data-ny-vara="Varahlutir">+ Ný vara</button></div>';
    return h;
  }

  // ── gluggi 5: vinnuliðir (app_settings.vinnulidir_verdlisti) ─────────────
  var VINNULIDIR_SEED = [{ name: 'Uppsetning á slökkvitæki', price: 0 }, { name: 'Uppsetning á skilti', price: 0 }];
  // Listinn í minni lotunnar eftir vistun — AppSettings.path getur verið á eftir þjóninum þar til næsta load() (mælt
  // 14.10 í forskoðun: nýr liður vistaðist en hvarf við endurteikningu). Núllað við opnun gluggans (ferskt af þjóni).
  var VL = { items: null };
  function vinnulidir() {
    if (VL.items) return VL.items.map(function (x) { return { name: x.name, price: x.price }; });
    var g = null;
    try { g = window.AppSettings && AppSettings.path && AppSettings.path('vinnulidir_verdlisti'); } catch (_) {}
    var items = g && Array.isArray(g.items) ? g.items : VINNULIDIR_SEED;
    return items.map(function (x) { return { name: String(x.name || ''), price: Number(x.price) || 0 }; });
  }
  async function vistaVinnulidi(items) {
    if (!(window.AppSettings && AppSettings.save)) throw new Error('AppSettings ekki tiltækt');
    if (typeof AppSettings.load === 'function') { try { await AppSettings.load(); } catch (_) {} }   // ferskt af þjóni, ekki úr ræsiminni
    var ok = await AppSettings.save({ vinnulidir_verdlisti: { items: items, updated_at: new Date().toISOString() } });
    if (!ok) throw new Error('vistun skilaði ósatt');
    VL.items = items.map(function (x) { return { name: x.name, price: x.price }; });
  }
  function htmlVinnulidir() {
    var items = vinnulidir();
    var h = '<div class="' + AUÐK + '-h3">Vinnuliðir — heiti og verð án vsk</div>';
    h += '<p style="margin:0 0 10px;font-size:12px;color:#5b6573;line-height:1.5">' +
      'Listi fyrir vinnu sem er ekki vara (uppsetning, vinna á staðnum). <b>Verð vistast um leið og farið er úr reitnum</b>, fyrir allar vélar. ' +
      '0 kr = verð óákveðið. Tengingar við skýrslur og reikninga koma síðar.</p>';
    h += '<table class="' + AUÐK + '-tafla"><thead><tr><th>Liður</th><th style="text-align:right">Verð (án vsk)</th><th></th></tr></thead><tbody>';
    items.forEach(function (it, i) {
      h += '<tr><td><input class="' + AUÐK + '-vl-nafn" type="text" data-vi="' + i + '" value="' + esc(it.name) + '" aria-label="Heiti vinnuliðar"></td>' +
        '<td style="text-align:right"><input class="' + AUÐK + '-verd ' + AUÐK + '-vl-verd" type="text" inputmode="decimal" data-vi="' + i + '" value="' + esc(it.price ? verdInn(it.price) : '') + '" placeholder="óákveðið" aria-label="Verð án vsk"> <span class="' + AUÐK + '-kr">kr</span></td>' +
        '<td style="text-align:right"><button type="button" class="' + AUÐK + '-eyda" data-vl-eyda="' + i + '" title="Fjarlægja liðinn">✕</button></td></tr>';
    });
    h += '</tbody></table>';
    h += '<div class="' + AUÐK + '-nyr" id="' + AUÐK + '-vl-nyr">' +
      '<input id="' + AUÐK + '-vl-nyr-nafn" type="text" placeholder="Nýr vinnuliður, t.d. Uppsetning á slöngukefli" aria-label="Heiti nýs vinnuliðar">' +
      '<input id="' + AUÐK + '-vl-nyr-verd" class="' + AUÐK + '-verd" type="text" inputmode="decimal" placeholder="verð" aria-label="Verð án vsk"> <span class="' + AUÐK + '-kr">kr án vsk</span>' +
      '<button type="button" id="' + AUÐK + '-vl-baeta">+ Bæta við neðst</button>' +
      '<span class="' + AUÐK + '-nyr-ath">Vistast strax. Verðið má skilja eftir autt þar til það er ákveðið.</span></div>';
    return h;
  }
  async function vinnulidurBreyting(rot, hvad, el) {
    var items = vinnulidir();
    if (hvad === 'eyda') { var i = +el.dataset.vlEyda; if (!(i >= 0 && i < items.length)) return; var fjarl = items.splice(i, 1)[0]; }
    else if (hvad === 'baeta') {
      var nafnEl = rot.querySelector('#' + AUÐK + '-vl-nyr-nafn'), verdEl = rot.querySelector('#' + AUÐK + '-vl-nyr-verd');
      var nafn = String(nafnEl.value || '').trim(); if (!nafn) { nafnEl.focus(); segja('Skrifaðu heiti liðarins', true); return; }
      var n = verdEl.value.trim() ? verdTala(verdEl.value) : 0; if (n == null || n < 0) { verdEl.classList.add('villa'); segja('Ógilt verð', true); return; }
      if (items.some(function (x) { return x.name.trim().toLowerCase() === nafn.toLowerCase(); })) { nafnEl.classList.add('villa'); segja('„' + nafn + '“ er þegar í listanum', true); return; }
      items.push({ name: nafn, price: n });
    } else {   // reitur breytt
      var k = +el.dataset.vi; if (!(k >= 0 && k < items.length)) return;
      if (hvad === 'nafn') { var nn = String(el.value || '').trim(); if (!nn) { el.classList.add('villa'); segja('Heiti má ekki vera autt', true); return; } items[k].name = nn; }
      else { var nv = el.value.trim() ? verdTala(el.value) : 0; if (nv == null || nv < 0) { el.classList.add('villa'); segja('Ógilt verð', true); return; } if (items[k].price === nv) { el.classList.remove('villa'); return; } items[k].price = nv; }
      el.disabled = true;
    }
    try {
      await vistaVinnulidi(items);
      if (hvad === 'eyda') segja('„' + fjarl.name + '“ fjarlægt'); else if (hvad === 'baeta') segja('Bætt við ✓'); else segja('Vistað ✓');
      if (hvad === 'nafn' || hvad === 'verd') { el.disabled = false; el.classList.remove('villa'); el.classList.add('ok'); setTimeout(function () { el.classList.remove('ok'); }, 1800); if (hvad === 'verd') el.value = items[+el.dataset.vi].price ? verdInn(items[+el.dataset.vi].price) : ''; }
      else teikna();
    } catch (e) { if (el && el.disabled) el.disabled = false; if (el && el.classList) el.classList.add('villa'); segja('Vistun brást: ' + String((e && e.message) || e), true); }
  }

  // Sía efst í hverjum lista (14.10, samræming): sami reitur alls staðar, síar raðir töflunnar á texta; textinn lifir
  // endurteikningar (vistun teiknar listann aftur) og núllast við opnun annars lista.
  var _sia = '';
  function siaHtml() {
    return '<div class="' + AUÐK + '-sia-rod"><input class="' + AUÐK + '-sia" type="search" placeholder="Sía listann…" value="' + esc(_sia) + '" aria-label="Sía listann">' +
      '<span class="' + AUÐK + '-fjoldi" aria-live="polite"></span></div>';
  }
  function beitaSiu(efni) {
    var q = _sia.trim().toLowerCase();
    var tafla = efni.querySelector('.' + AUÐK + '-tafla'); if (!tafla) return;
    var alls = 0, synd = 0, haus = null, hausSynd = 0;
    // hópahausar (verðlistarnir) teljast ekki sem raðir og hverfa þegar sían skilur enga línu eftir í hópnum
    function lokaHaus() { if (haus) haus.hidden = !!q && !hausSynd; }
    tafla.querySelectorAll('tbody tr').forEach(function (tr) {
      if (tr.classList.contains(AUÐK + '-hopur')) { lokaHaus(); haus = tr; hausSynd = 0; return; }
      alls++;
      var inn = !q || tr.textContent.toLowerCase().indexOf(q) >= 0 || Array.prototype.some.call(tr.querySelectorAll('input'), function (i) { return String(i.value || '').toLowerCase().indexOf(q) >= 0; });
      tr.hidden = !inn; if (inn) { synd++; hausSynd++; }
    });
    lokaHaus();
    var f = efni.querySelector('.' + AUÐK + '-fjoldi');
    if (f) f.textContent = q ? synd + ' af ' + alls : alls + (alls === 1 ? ' röð' : ' raðir');
  }
  function teikna() {
    var efni = document.getElementById(AUÐK + '-efni');
    if (!efni) return;
    // sýnaskipti (✎ Tengingar ↔ Verðlisti) varðveita ekki skrunstöðu — ný sýn byrjar efst (eða á línunni sem var valin)
    var aftur = (!_nySyn && window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(efni) : null;
    efni.innerHTML = _flokkur === 'slokkvitaeki' ? htmlSlokkvitaeki()
      : _flokkur === 'brunakerfi' ? htmlBrunakerfi() : _flokkur === 'verkstaedi' ? htmlVerkstaedi() : _flokkur === 'vinnulidir' ? htmlVinnulidir() : htmlSlokkvikerfi();
    // sían fer á undan fyrstu töflunni — sama staðsetning í öllum listunum (hópahnapparnir, ef þeir eru, sitja undir henni)
    var anker = efni.querySelector('.' + AUÐK + '-hopar') || efni.querySelector('.' + AUÐK + '-tafla');
    if (anker) anker.insertAdjacentHTML('beforebegin', siaHtml());
    beitaSiu(efni);
    uppfaeraHaus();
    if (aftur) aftur();
  }

  function tengjaAtburdi(gluggi) {
    // Ein vakt á glugganum öllum — lifir af endurteikningu efnisins.
    // Ein vistunarleið fyrir leitarreit OG ✓ Staðfesta: tengStr = „flokkur|lykill".
    async function vistaVal(tengStr, varaId, hnutur) {
      var hlutar = String(tengStr || '').split('|');
      var flokkur = hlutar.shift(), lykill = hlutar.join('|');
      if (!flokkur || !lykill) return;
      if (hnutur) hnutur.disabled = true;
      try {
        var auka = {};
        if (flokkur === 'slokkvitaeki') {
          var p = lykill.split('|');
          auka = { tegund: p[0], staerd: p[1], thjonusta: p[2] };
        }
        await vistaTengingu(flokkur, lykill, varaId, auka);
        segja('Tenging vistuð ✓');
        teikna();
      } catch (villa) {
        segja('Vistaðist EKKI: ' + ((villa && villa.message) || villa), true);
        if (hnutur) hnutur.disabled = false;
      }
    }

    // ── leitarreiturinn ──
    gluggi.addEventListener('focusin', function (e) {
      var inp = e.target.closest ? e.target.closest('.' + AUÐK + '-leit-inp') : null;
      if (!inp) return;
      // Fókus tæmir sýnitextann svo hægt sé að byrja að skrifa strax; felaLeitarlista
      // setur vistaða heitið aftur ef ekkert er valið.
      inp.dataset.fyrri = inp.value; inp.value = '';
      teiknaLeitarlista(inp.parentNode, '');
    });
    gluggi.addEventListener('input', function (e) {
      var inp = e.target.closest ? e.target.closest('.' + AUÐK + '-leit-inp') : null;
      if (inp) teiknaLeitarlista(inp.parentNode, inp.value);
    });
    gluggi.addEventListener('keydown', function (e) {
      var inp = e.target.closest ? e.target.closest('.' + AUÐK + '-leit-inp') : null;
      if (!inp) return;
      var rot = inp.parentNode, listi = rot.querySelector('.' + AUÐK + '-leit-listi');
      if (e.key === 'Escape') { felaLeitarlista(rot); inp.blur(); return; }
      if (!listi || listi.hidden) return;
      var kostir = Array.prototype.slice.call(listi.querySelectorAll('.' + AUÐK + '-leit-kostur'));
      var i = kostir.findIndex(function (k) { return k.classList.contains('virk'); });
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (i >= 0) kostir[i].classList.remove('virk');
        i = e.key === 'ArrowDown' ? Math.min(kostir.length - 1, i + 1) : Math.max(0, i - 1);
        if (kostir[i]) { kostir[i].classList.add('virk'); kostir[i].scrollIntoView({ block: 'nearest' }); }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        // Enter án örva: ein niðurstaða (fyrir utan „engin tenging") → hún er meint.
        var mark = i >= 0 ? kostir[i] : (kostir.length === 2 ? kostir[1] : null);
        if (mark) { listi.hidden = true; vistaVal(rot.dataset.teng, mark.dataset.id, inp); }
      }
    });
    // mousedown, ekki click: blur á reitnum kæmi á undan click og fældi listann.
    gluggi.addEventListener('mousedown', function (e) {
      var k = e.target.closest ? e.target.closest('.' + AUÐK + '-leit-kostur') : null;
      if (!k) return;
      e.preventDefault();
      var rot = k.closest('.' + AUÐK + '-leit');
      rot.querySelector('.' + AUÐK + '-leit-listi').hidden = true;
      vistaVal(rot.dataset.teng, k.dataset.id, rot.querySelector('.' + AUÐK + '-leit-inp'));
    });
    gluggi.addEventListener('focusout', function (e) {
      var inp = e.target.closest ? e.target.closest('.' + AUÐK + '-leit-inp') : null;
      if (!inp) return;
      var rot = inp.parentNode;
      setTimeout(function () { if (!rot.contains(document.activeElement)) felaLeitarlista(rot); }, 120);
    });
    // Listinn er fixed — skrun í efninu færir reitinn en ekki listann; fela hann þá.
    gluggi.addEventListener('scroll', function () {
      gluggi.querySelectorAll('.' + AUÐK + '-leit-listi:not([hidden])').forEach(function (l) {
        var rot = l.parentNode; felaLeitarlista(rot);
        var inp = rot.querySelector('.' + AUÐK + '-leit-inp'); if (inp) inp.blur();
      });
    }, true);

    // ── ✓ Staðfesta + röðunarhausar ──
    gluggi.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.' + AUÐK + '-stadfesta') : null;
      if (b) { vistaVal(b.dataset.teng, b.dataset.vara, b); return; }
      if (e.target.id === AUÐK + '-tt-vista') {
        var tt = (document.getElementById(AUÐK + '-tt-tegund') || {}).value || '';
        var ts = (document.getElementById(AUÐK + '-tt-staerd') || {}).value || '';
        if (!String(tt).trim()) { segja('Skrifaðu tegund', true); return; }
        e.target.disabled = true;
        skraTegund(tt, ts).then(function () {
          segja('Skráð: ' + tt.trim() + (ts.trim() ? ' ' + ts.trim() : '') + ' ✓');
          return hlada(true);
        }).then(function () { teikna(); fokusaLinu(tt, ts); })
          .catch(function (v) { segja('Vistaðist EKKI: ' + ((v && v.message) || v), true); e.target.disabled = false; });
        return;
      }
      var x = e.target.closest ? e.target.closest('.' + AUÐK + '-eyda') : null;
      if (x) {
        var hl = String(x.dataset.linu || '').split('|');
        var lina = null;
        G.tegundir.forEach(function (t) { if (t.tegund === hl[0] && t.staerd === (hl[1] || '')) lina = t; });
        if (!lina) return;
        if (!window.confirm('Fjarlægja „' + lina.tegund + (lina.staerd ? ' ' + lina.staerd : '') + '" úr skránni og tengingar hennar?')) return;
        x.disabled = true;
        eydaLinu(lina).then(function () { segja('Fjarlægt ✓'); return hlada(true); }).then(teikna)
          .catch(function (v) { segja('Tókst EKKI: ' + ((v && v.message) || v), true); x.disabled = false; });
        return;
      }
      var th = e.target.closest ? e.target.closest('.' + AUÐK + '-haus') : null;
      if (th) {
        var d = th.dataset.rodun;
        if (RODUN.dalkur === d) RODUN.upp = !RODUN.upp;
        else { RODUN.dalkur = d; RODUN.upp = d !== 'taeki'; }   // texti: A→Ö; tæki: flest efst
        teikna();
      }
    });

    gluggi.addEventListener('click', async function (e) {
      if (e.target.id !== AUÐK + '-n-vista') return;
      var nafn = (document.getElementById(AUÐK + '-n-nafn') || {}).value || '';
      var verd = (document.getElementById(AUÐK + '-n-verd') || {}).value || '';
      var vsk = (document.getElementById(AUÐK + '-n-vsk') || {}).value || 24;
      if (!String(nafn).trim()) { segja('Skrifaðu heiti á þjónustulínunni', true); return; }
      if (!(Number(verd) > 0)) { segja('Skrifaðu verð', true); return; }
      e.target.disabled = true;
      try {
        var ný = await nyThjonusta(nafn, verd, vsk);
        segja('„' + ný.nafn + '" stofnuð ✓ — nú valanleg í listunum');
        teikna();
      } catch (villa) {
        segja('Stofnaðist EKKI: ' + ((villa && villa.message) || villa), true);
      }
      e.target.disabled = false;
    });
  }

  // Lýsa upp línu (t.d. þegar 128 sendir hingað úr fjölda-glugganum með „Reykskynjari / Batterís").
  function fokusaLinu(tegund, staerd) {
    var k = fjolskylda(tegund) + '|' + String(staerd || '').trim().replace(/^—$/, '');
    var radir = document.querySelectorAll('#' + AUÐK + '-efni tr[data-linu]');
    var fyrsta = null;
    radir.forEach(function (tr) {
      if (tr.dataset.linu === k) { tr.classList.add(AUÐK + '-fokus'); if (!fyrsta) fyrsta = tr; }
    });
    if (fyrsta) fyrsta.scrollIntoView({ block: 'center' });
    return !!fyrsta;
  }

  // 11.11.2026: AUKATAKKAR í haus allra þriggja flokka — aðrir pappar skrá þá hér (504 „Verkferill", 505 „Verð samkeppnisaðila").
  // o = { texti, titill, smellur(flokkur) }. Takkarnir sitja framan við takka flokksins og ✕.
  var _aukaHaus = [];
  function hausTakki(o) { if (o && typeof o.smellur === 'function') _aukaHaus.push(o); }

  // `fokus` = { tegund, staerd } — línan sem sendandinn var að skoða lýsist upp.
  async function opna(flokkur, fokus) {
    _flokkur = FLOKKAR[flokkur] ? flokkur : 'slokkvitaeki';
    // slökkvitæki: verðlistinn er sjálfgefin sýn; sendi 128/129 línu (fokus) opnast tengingar-sýnin þar sem línan lýsist upp
    _syn = (_flokkur === 'slokkvitaeki' && fokus && fokus.tegund) ? 'tengingar' : 'verd';
    VL.items = null;   // vinnuliðir: lesa ferskt af þjóni við hverja opnun
    _sia = '';
    stilar();
    loka();
    var f = FLOKKAR[_flokkur];
    var bak = document.createElement('div');
    bak.id = AUÐK + '-bak';
    bak.innerHTML =
      '<div id="' + AUÐK + '-gluggi" role="dialog" aria-modal="true">' +
        '<div id="' + AUÐK + '-haus">' +
          '<span style="font-size:24px;line-height:1">' + f.tákn + '</span>' +
          '<div><h2>' + esc(f.titill) + '</h2><p>' + esc(f.undir) + '</p></div>' +
          _aukaHaus.map(function (t, i) { return '<button type="button" class="' + AUÐK + '-aukat" data-ht="' + i + '" title="' + esc(t.titill || '') + '">' + esc(t.texti || '') + '</button>'; }).join('') +
          // 14.10.2026 (Agnar: „Það er eitthvað þar. En get ekki breytt neinu þar" · „setja hann bara efst í hornið á
          // núverandi lista"): brunakerfis-glugginn SÝNIR verðlistann; ritillinn er í 273 (sami og í Brunakerfis skoðun).
          // Ekkert spjald má vera blindgata — takkinn í horninu fer beint í ritilinn.
          (_flokkur === 'brunakerfi' ? '<button id="' + AUÐK + '-breyta" type="button" title="Breyta verðlistanum — heiti, verð og tengingar, vistast fyrir allar vélar">✎ Breyta verðlista</button>' +
            '<button id="' + AUÐK + '-tilbod" type="button" title="Opna Tilboð — Brunaviðvörunarkerfi með verðunum úr þessum lista (magn, afsláttur á línu, eigin línur)">Búa til tilboð</button>' +
            '<button id="' + AUÐK + '-prenta" type="button" title="Prenta verðlistann á A4 með haus Slökkvitækis — verð án og með vsk">Prenta verðlista</button>' : '') +
          // slökkvitæki: ✎ Tengingar ↔ ← Verðlisti (texti og titill settir í uppfaeraHaus)
          (_flokkur === 'slokkvitaeki' ? '<button id="' + AUÐK + '-tengingar" type="button">✎ Tengingar</button>' : '') +
          '<button id="' + AUÐK + '-loka" type="button" aria-label="Loka">✕</button>' +
        '</div>' +
        '<div id="' + AUÐK + '-stada"></div>' +
        '<div id="' + AUÐK + '-efni"><div style="padding:40px;text-align:center;color:#94a3b8">Sæki…</div></div>' +
      '</div>';
    document.body.appendChild(bak);
    // Sími/öpp: 333 gefur glugganum eigin stærð og ramma milli app-hauss og botnstiku — strax, ekki eftir 700 ms vaktina
    if (window.AppPageZoom && AppPageZoom.endurmeta) AppPageZoom.endurmeta();
    bak.addEventListener('click', function (e) { if (e.target === bak) loka(); });
    document.getElementById(AUÐK + '-loka').addEventListener('click', loka);
    Array.prototype.forEach.call(bak.querySelectorAll('.' + AUÐK + '-aukat'), function (b) {
      b.addEventListener('click', function () { var t = _aukaHaus[+b.getAttribute('data-ht')]; if (t) t.smellur(_flokkur); });
    });
    uppfaeraHaus();
    var synTakki = document.getElementById(AUÐK + '-tengingar');
    if (synTakki) synTakki.addEventListener('click', function () {
      if (!G.hlaðið) return;
      skiptaSyn(_syn === 'tengingar' ? 'verd' : 'tengingar');
    });
    var breyta = document.getElementById(AUÐK + '-breyta');
    if (breyta) breyta.addEventListener('click', function () {
      loka();
      if (window.BrunakerfiSkyrsla && BrunakerfiSkyrsla.openPriceEditor) BrunakerfiSkyrsla.openPriceEditor(null);
      else if (window.Toast && Toast.show) Toast.show('Verðlistaritillinn (273) er ekki hlaðinn');
    });
    var prenta = document.getElementById(AUÐK + '-prenta');
    if (prenta) prenta.addEventListener('click', prentaBrunakerfi);
    // Búa til tilboð (Agnar 02.11.2026: „að maður geti opnað það úr verðlistanum inní Vörur og þjónusta"): 200 á
    // tilboðsgluggann og les sama verðlista — þessi gluggi lokast svo tilboðið standi eitt ofan á síðunni.
    var tilbod = document.getElementById(AUÐK + '-tilbod');
    if (tilbod) tilbod.addEventListener('click', function () {
      if (!(window.BrunakerfiTilbod && BrunakerfiTilbod.open)) { segja('Tilboðsglugginn (200) er ekki hlaðinn', true); return; }
      loka(); BrunakerfiTilbod.open(null);
    });
    document.addEventListener('keydown', escLoka);
    tengjaAtburdi(bak);
    // verðreitir brunakerfis-listans: change (blur / Enter) vistar; Enter fer úr reitnum svo change kvikni
    bak.addEventListener('input', function (e) {
      var t = e.target; if (t && t.classList && t.classList.contains(AUÐK + '-sia')) { _sia = t.value; var ef = document.getElementById(AUÐK + '-efni'); if (ef) beitaSiu(ef); }
      if (t && t.dataset && (t.dataset.varaVerd || t.dataset.svd)) mvskUppfaera(t);   // verðlisti slökkvitækja: „m/vsk" undir reitnum fylgir innslættinum
    });
    bak.addEventListener('change', function (e) {
      var t = e.target; if (!t || !t.classList) return;
      if (t.classList.contains(AUÐK + '-vl-nafn') && !t.classList.contains(AUÐK + '-nafn')) { vinnulidurBreyting(bak, 'nafn', t); return; }   // -nafn = heitareitir verðlistanna (sjá hér að neðan)
      if (t.classList.contains(AUÐK + '-vl-verd')) { vinnulidurBreyting(bak, 'verd', t); return; }
      if (t.id === AUÐK + '-vl-nyr-nafn' || t.id === AUÐK + '-vl-nyr-verd') return;   // nýi liðurinn vistast með takkanum / Enter
      if (t.dataset && t.dataset.varaVerd) { vistaVoruVerd(t); return; }
      if (t.dataset && t.dataset.svd) { vistaSvd(t, 'verd'); return; }                 // Akstur / Skýrslugerð: verð → app_settings.slokk_visit_defaults
      if (t.dataset && t.dataset.svdHeiti) { vistaSvd(t, 'heiti'); return; }           // …og heiti á reikningslínu
      if (t.dataset && t.dataset.varaNafn) { vistaVoruNafn(t); return; }               // heiti þjónustulínu → vorur.nafn
      if (t.dataset && t.dataset.bkNafn != null) { vistaBkNafn(t); return; }           // heiti liðar í brunakerfislistanum → 273   // slökkvitækja-verðlistinn → vorur.verd_an_vsk
      // aðeins reitir brunakerfis-listans bera data-vi — nýju-línu reitirnir (-nyr-verd, -n-verd, -n-vsk) vistast með takka/Enter
      // og áttu aldrei að fara hingað (gáfu „Fann ekki liðinn" og rauðan ramma við hvert blur)
      var inp = t.closest && t.closest('.' + AUÐK + '-verd'); if (inp && inp.dataset.vi != null) vistaVerd(inp);
    });
    bak.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || !e.target || !e.target.classList) return;
      if (e.target.closest && e.target.closest('#' + AUÐK + '-vl-nyr')) { e.preventDefault(); vinnulidurBreyting(bak, 'baeta'); return; }
      if (e.target.closest && e.target.closest('#' + AUÐK + '-nyr')) { e.preventDefault(); baetaVidLid(bak); return; }   // Enter í nýja liðnum = Bæta við
      if (e.target.classList.contains(AUÐK + '-verd') || e.target.classList.contains(AUÐK + '-nafn')) { e.preventDefault(); e.target.blur(); }
    });
    bak.addEventListener('click', function (e) {
      var b = e.target && e.target.closest && e.target.closest('#' + AUÐK + '-nyr-baeta'); if (b) { baetaVidLid(bak); return; }
      var vlb = e.target && e.target.closest && e.target.closest('#' + AUÐK + '-vl-baeta'); if (vlb) { vinnulidurBreyting(bak, 'baeta'); return; }
      var vle = e.target && e.target.closest && e.target.closest('[data-vl-eyda]'); if (vle) { vinnulidurBreyting(bak, 'eyda', vle); return; }
      // „Tengja" í Þarf að skoða → tengingar-sýnin, línan lýst upp (data-tengja = tegund|stærð eins og data-linu)
      var tj = e.target && e.target.closest && e.target.closest('[data-tengja]');
      if (tj) {
        var tk = tj.getAttribute('data-tengja');
        skiptaSyn('tengingar');
        var tr = Array.prototype.filter.call(bak.querySelectorAll('tr[data-linu]'), function (x) { return x.getAttribute('data-linu') === tk; })[0];
        if (tr) { tr.classList.add(AUÐK + '-fokus'); tr.scrollIntoView({ block: 'center' }); }
        return;
      }
      // flýtihnappar milli hópa í verðlistunum: skruna hópahausnum efst í listann (undir fasta dálkahausnum)
      var hb = e.target && e.target.closest && e.target.closest('[data-hopur-id]');
      if (hb) {
        var hr = Array.prototype.filter.call(bak.querySelectorAll('tr.' + AUÐK + '-hopur'), function (x) { return x.getAttribute('data-hopur') === hb.getAttribute('data-hopur-id'); })[0];
        if (hr && !hr.hidden) hr.scrollIntoView({ block: 'start' });
        return;
      }
      var ny = e.target && e.target.closest && e.target.closest('[data-ny-vara]');
      if (ny) { loka(); if (window.VorurOgThjonusta && VorurOgThjonusta.ny) VorurOgThjonusta.ny(); else segja('Vöruritillinn er ekki hlaðinn', true); return; }
      var v = e.target && e.target.closest && e.target.closest('[data-vara-opna]');
      if (v) {   // ✎ Vara: loka glugganum og opna vöruna í ritlinum á Vörur og þjónusta (vorur.js VorurOgThjonusta.opna)
        var id = v.getAttribute('data-vara-opna'); loka();
        if (window.VorurOgThjonusta && VorurOgThjonusta.opna) VorurOgThjonusta.opna(id);
        else segja('Vöruritillinn er ekki hlaðinn', true);
      }
    });
    try {
      await hlada(true);
      teikna();
      if (fokus && fokus.tegund && !fokusaLinu(fokus.tegund, fokus.staerd)) {
        // Línan er ekki til — forfylla „Ný tegund eða stærð" svo eitt „+ Bæta við" nægi.
        var it = document.getElementById(AUÐK + '-tt-tegund'), is = document.getElementById(AUÐK + '-tt-staerd');
        if (it) it.value = fokus.tegund;
        if (is) is.value = fokus.staerd && fokus.staerd !== '—' ? fokus.staerd : '';
        segja('„' + fokus.tegund + (fokus.staerd ? ' ' + fokus.staerd : '') + '" er ekki í skránni — bættu henni við neðst.', true);
        if (it) it.scrollIntoView({ block: 'center' });
      }
    } catch (villa) {
      var efni = document.getElementById(AUÐK + '-efni');
      if (efni) efni.innerHTML = '<div style="padding:30px;color:#991b1b;font-size:13px">' +
        'Gögn sóttust ekki: ' + esc((villa && villa.message) || villa) + '</div>';
    }
  }

  function escLoka(e) { if (e.key === 'Escape' && !document.getElementById('vf4-bak') && !document.getElementById('sk5-bak')) loka(); }   // gluggi ofan á (504/505) lokast fyrst
  function loka() {
    var b = document.getElementById(AUÐK + '-bak');
    if (b) b.remove();
    document.removeEventListener('keydown', escLoka);
    if (b && window.AppPageZoom && AppPageZoom.endurmeta) AppPageZoom.endurmeta();
  }

  // ── opinbert API — `vorur.js` á takkana, þessi pappi á gluggana ──────────
  window.ThjonustuTengingar = {
    opna: opna,
    hausTakki: hausTakki,
    fjolskylda: fjolskylda,
    // Fyrir 128 o.fl.: skráð vara fyrir tegund+stærð+þjónustu (yfirferd/hledsla),
    // 'ekki_rukka', eða null. Sami lykill og 129 les — fjölskylduheiti + trimmuð stærð.
    async skradVara(tegund, staerd, kind) {
      await hlada(false);
      var t = teng('slokkvitaeki', fjolskylda(tegund) + '|' + String(staerd || '').trim().replace(/^—$/, '') + '|' + kind);
      if (!t) return null;
      if (t.ekki_rukka) return 'ekki_rukka';
      return t.vara_id ? vara(t.vara_id) : null;
    },
    loka: loka,
    // Lesið af reikningsflæðunum: skráð tenging gengur ALLTAF fyrir nafnaleit.
    async tengingFyrir(flokkur, lykill) {
      await hlada(false);
      var t = teng(flokkur, lykill);
      if (!t || t.ekki_rukka) return null;
      return t.vara_id ? vara(t.vara_id) : null;
    },
    endurhlada: function () { return hlada(true); }
  };
})();
