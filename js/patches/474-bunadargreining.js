/* 474 — BÚNAÐARGREINING Á PRÓFÍLNUM (Agnar 19.10.2026, Álfhella 9)
 *
 * „Þetta er í raun alveg nýr feature — Búnaðargreining … reyna að stilla automatic greiningartakka fyrir þetta inn í
 * company profile" og „vista þessar niðurstöður á Álfhellu 9, svo þetta sé fast og þurfi ekki að leita aftur".
 *
 * Búnaður lesinn af samþykktum aðaluppdráttum (SLT/S/BS/BRSL …) + brunavarnatexti hönnuðar, VISTAÐ FAST í töflunni
 * `bunadargreining` (ein virk röð á fyrirtæki, sql/bunadargreining.sql). Spjaldið situr undir hæðaspjöldum Teikningar
 * (456, #co-fp-hdir) og sýnir: samantekt, athugasemdir, heimildir (gildandi / eldri útgáfa), brunavarnatextann orðrétt,
 * Skýrslu (PDF í Viðhengi, 111) og Prenta. Listinn yfir búnað hverrar hæðar er í 456 (merkin bera audkenni + stadur).
 *
 * TAKKI Í TAKKARÖÐINNI (20.10.2026): „Búnaðargreining" fyrir framan Teikning (Þjónustusamningur fór í ⋯-valmyndina, 405) — opnar greininguna í
 * glugga (prentun, skýrsla) eða setur hana af stað sé hún ekki til; grænt hak þegar hún er tilbúin. Greina búnað les táknin (SL/BS/R/ÚT/BO)
 * úr textalagi aðaluppdráttar hæðanna þegar engin merki eru komin (lesaUrTeikningu).
 *
 * „Greina búnað" (ekkert vistað) / „Greina aftur": tekur merkin sem eru á hæðum Teikningar (Nýtt-tillögur úr
 * SLT/BRSL-lestri TurboPaint, skráð tæki), gefur þeim auðkenni (S1…, BS1…) og stað (næsta rýmisheiti úr textalagi
 * vigur-PDF), dregur brunavarnir úr byggingarlýsingu (fasteign_greining, 468) og vistar nýja röð — sú gamla fær
 * fjarlaegt_at (saga helst, ekkert harðeytt). Merki sem bera audkenni/stadur halda þeim (handlesið vinnur).
 */
(function () {
  'use strict';
  if (window.__bunadargreining474) return;
  window.__bunadargreining474 = true;

  var ID = 'co-bgr';
  var ROT = '.bgr-rot';     // sama útlit á spjaldinu undir hæðunum (#co-bgr) og í glugganum (#bgr-glugga)
  var st = document.createElement('style');
  st.id = 'bunadargreining-474';
  st.textContent = [
    ROT + '{margin:0 12px 12px;background:#fff;border:1px solid #e3e1dc;border-radius:10px;font:500 12.5px/1.45 system-ui,sans-serif;color:#2b2a27}',
    'html[data-teikning="fellt"] #co-fp-section #' + ID + '{display:none!important}',
    ROT + ' .bgr-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 12px;border-bottom:1px solid #efede8}',
    ROT + ' .bgr-h strong{font:700 13px system-ui,sans-serif;letter-spacing:.02em}',
    ROT + ' small{font-size:12px}',
    ROT + ' .bgr-h small{color:#7a766d}',
    ROT + ' .bgr-h em{font-style:normal;font:700 12px/18px system-ui,sans-serif;padding:0 7px;border-radius:9px;background:#fff3e0;color:#9a4a00;border:1px solid #f3c99a}',
    ROT + ' .bgr-h em.bgr-ok{background:#e8f5e9;color:#2e6b34;border-color:#a5d6a7}',
    ROT + ' .bgr-h i{flex:1}',
    ROT + ' .bgr-t{height:28px;padding:0 11px;border:1px solid #d6d3cc!important;border-radius:6px!important;background:#fff!important;color:#2b2a27!important;font:600 12px system-ui,sans-serif!important;cursor:pointer;box-shadow:none!important;text-shadow:none!important}',
    ROT + ' .bgr-t:hover{border-color:#2b2a27}',
    ROT + ' label.bgr-hak-ut{display:inline-flex;align-items:center;gap:6px;line-height:26px}',
    ROT + ' label.bgr-hak-ut input{margin:0;width:15px;height:15px}',
    ROT + ' .bgr-t.bgr-adal{background:#2b2a27!important;border-color:#2b2a27;color:#fff!important}',
    ROT + ' .bgr-t[disabled]{opacity:.55;cursor:default}',
    ROT + ' .bgr-t.bgr-turbo-t{border-color:#b71c1c!important;color:#b71c1c!important}',
    ROT + ' .bgr-turbo{margin:0;padding:9px 12px;border-bottom:1px solid #efede8;background:#fffaf5}',
    ROT + ' .bgr-turbo b{font:700 12px system-ui,sans-serif;color:#b71c1c}',
    ROT + ' .bgr-turbo ol{display:flex;flex-wrap:wrap;gap:4px 14px;margin:6px 0 4px;padding:0;list-style:none;font:600 12px system-ui,sans-serif;color:#a29d92}',
    ROT + ' .bgr-turbo ol li.gert{color:#2e6b34}',
    ROT + ' .bgr-turbo ol li.nuna{color:#b71c1c;text-decoration:underline}',
    ROT + ' .bgr-turbo small{display:block;color:#7a766d}',
    ROT + ' .bgr-turbo.bgr-villa b{color:#a00}',
    ROT + ' .bgr-b{padding:10px 12px 12px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px 18px}',
    '@container (max-width:700px){' + ROT + ' .bgr-b{grid-template-columns:minmax(0,1fr)}}',
    ROT + ' .bgr-s{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap}',
    ROT + ' .bgr-s b{display:inline-flex;align-items:baseline;gap:5px;padding:5px 10px;border:1px solid #e3e1dc;border-radius:8px;background:#faf9f6;font-weight:500}',
    ROT + ' .bgr-s b strong{font:700 17px/1 Georgia,serif}',
    ROT + ' h5{margin:0 0 4px;font:700 12px system-ui,sans-serif;letter-spacing:.07em;text-transform:uppercase;color:#7a766d}',
    ROT + ' ul{margin:0;padding-left:17px}',
    ROT + ' li{margin:0 0 3px}',
    ROT + ' .bgr-ath li{max-width:80ch;margin:0 0 8px;line-height:1.55}',
    ROT + ' .bgr-ath summary{cursor:pointer;list-style:none}',
    ROT + ' .bgr-ath summary::-webkit-details-marker{display:none}',
    ROT + ' .bgr-ath summary::after{content:"Lesa allt";display:inline-block;margin-left:6px;font-weight:700;color:#1d4ed8;text-decoration:underline}',
    ROT + ' .bgr-ath details[open] summary span{display:none}',
    ROT + ' .bgr-ath details[open] summary::after{content:"Loka";margin:0 0 3px}',
    ROT + ' .bgr-hf li.bgr-urelt{color:#8a857b;text-decoration:line-through;text-decoration-color:#c9c4ba}',
    ROT + ' .bgr-hf li small{display:block;color:#7a766d;text-decoration:none}',
    ROT + ' .bgr-tx{grid-column:1/-1;border-top:1px solid #efede8;padding-top:8px}',
    ROT + ' .bgr-tx[hidden]{display:none}',
    ROT + ' .bgr-tx section{margin:0 0 10px}',
    ROT + ' .bgr-tx h6{margin:8px 0 1px;font:700 12px system-ui,sans-serif;color:#7f0000}',
    ROT + ' .bgr-tx p{margin:0 0 3px;white-space:pre-line}',
    ROT + ' .bgr-tx p.bgr-lyk{background:#fff3e0;border-left:3px solid #e65100;padding:3px 7px}',
    ROT + ' .bgr-tx small{color:#7a766d}',
    ROT + ' .bgr-ut{grid-column:1/-1}',
    ROT + ' .bgr-ut ol{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:3px 18px}',
    ROT + ' .bgr-ut li{display:flex;gap:7px;align-items:baseline;min-width:0;margin:0}',
    ROT + ' .bgr-ut strong{flex:none;min-width:34px;padding:0 4px;border-radius:4px;background:#fff;border:1.5px solid #c93c1d;color:#c93c1d;font:700 12px/15px system-ui,sans-serif;text-align:center}',
    ROT + ' .bgr-ut strong.bgr-bs{border-color:#1f5fbf;color:#1f5fbf}',
    ROT + ' .bgr-ut small{font:inherit;min-width:0}',
    ROT + ' .bgr-ut em{font-style:normal;color:#7a766d}',
    // Teikning greiningarinnar („sér teikning", Agnar 19.10.2026): blöðin sem greiningin las, merkt — aðskilið Teikningu
    ROT + ' .bgr-bl{grid-column:1/-1}',
    ROT + ' .bgr-yl{grid-column:1/-1}',
    ROT + ' .bgr-yl h5{margin:0 0 6px;font:700 12px system-ui,sans-serif}',
    ROT + ' .bgr-yl-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}',
    '@container (max-width:900px){' + ROT + ' .bgr-yl-g{grid-template-columns:repeat(3,minmax(0,1fr))}}',
    '@container (max-width:640px){' + ROT + ' .bgr-yl-g{grid-template-columns:repeat(2,minmax(0,1fr))}}',
    '@container (max-width:300px){' + ROT + ' .bgr-yl-g{grid-template-columns:minmax(0,1fr)}}',
    ROT + ' .bgr-yl a{display:block;border:1px solid #d6d3cc;border-radius:8px;overflow:hidden;background:#fff;text-decoration:none;color:#2b2a27;min-width:0}',
    ROT + ' .bgr-yl a:hover{border-color:#2b2a27}',
    ROT + ' .bgr-yl .im{aspect-ratio:4/3;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden}',
    ROT + ' .bgr-yl img{display:block;width:100%;height:100%;object-fit:contain}',
    ROT + ' .bgr-yl b{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:5px 9px;font:700 12px system-ui,sans-serif;background:#fff;border-top:1px solid #e3e1dc}',
    ROT + ' .bgr-yl b small{font-weight:600;color:#7a766d;text-align:right}',
    ROT + ' .bgr-bl-d{grid-column:1/-1}',
    ROT + ' .bgr-bl-d>summary{margin:0 0 6px;font:700 12px system-ui,sans-serif;cursor:pointer}',
    ROT + ' .bgr-3d{grid-column:1/-1}',
    ROT + ' .bgr-3d h5{margin:0 0 6px;font:700 12px system-ui,sans-serif}',
    ROT + ' .bgr-3d-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}',
    ROT + ' .bgr-3d a{display:block;border:1px solid #d6d3cc;border-radius:8px;overflow:hidden;background:#e9ebee;text-decoration:none;color:#2b2a27}',
    ROT + ' .bgr-3d a:hover{border-color:#2b2a27}',
    ROT + ' .bgr-3d img{display:block;width:100%;height:auto}',
    ROT + ' .bgr-3d b{display:block;padding:5px 9px;font:700 12px system-ui,sans-serif;background:#fff;border-top:1px solid #e3e1dc}',
    ROT + ' .bgr-bl-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}',
    '@container (max-width:700px){' + ROT + ' .bgr-bl-g{grid-template-columns:minmax(0,1fr)}}',
    ROT + ' .bgr-k{border:1px solid #e3e1dc;border-radius:9px;overflow:hidden;background:#fff;cursor:pointer;min-width:0}',
    ROT + ' .bgr-k:hover{border-color:#2b2a27}',
    ROT + ' .bgr-kh{display:flex;justify-content:space-between;gap:6px;padding:6px 9px;border-bottom:1px solid #efede8;font:600 12px system-ui,sans-serif}',
    ROT + ' .bgr-kh small{font-weight:500;color:#7a766d;white-space:nowrap}',
    ROT + ' .bgr-km{position:relative;aspect-ratio:4/3;background:#f1f0ec}',
    ROT + ' .bgr-km canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}',
    ROT + ' .bgr-km .cfh-t{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:500 12px system-ui,sans-serif;color:#8a857b}',
    ROT + ' .bgr-s b.bgr-fl{border-color:#a5d6a7;background:#f1f8f1}',
    ROT + ' .bgr-s b.bgr-bk{border-color:#ce93d8;background:#f8f1fa}',
    '#cfh-stort .cfh-s-l h4.bgr-fh{padding-top:14px}',
    ROT + ' .bgr-m{padding:10px 12px;color:#4a4740}',
    ROT + ' .bgr-m.bgr-villa{color:#a3261a}'
  ].join('\n');
  document.head.appendChild(st);

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var dags = function (iso) { var d = new Date(iso); return isNaN(d) ? '' : String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); };
  var dagsTexti = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(s || ''); };
  var SB = function () { return window.DB && DB.sb; };

  /* LÆSILEGUR TEXTI (16.12.2026, verk „varla hægt að skilja hana“): allt sem BIRTIST (spjald, stór sýn, prentun) er lesið úr
   * hreinsuðu afriti (js/bgr-malfar.js); frumritið (S.rod) er notað í öll skrif, svo grunnurinn er ósnertur. */
  var hreinar = new WeakMap();
  function birt(r) {
    if (!r || !window.BgrMal) return r;
    var h = hreinar.get(r);
    if (!h) { h = BgrMal.rod(r); hreinar.set(r, h); }
    return h;
  }
  // Langar athugasemdir (veggur af texta) sýna fyrirsögn sem opnast með smelli; ekkert er fellt út. Prentun sýnir allt.
  function athLi(a) {
    var t = String(a);
    if (t.length <= 240) return '<li>' + esc(t) + '</li>';
    var f = t.split(/[.!?] (?=[A-ZÁÉÍÓÚÝÞÆÖ„])/)[0];
    var h = f.length <= 160 ? f + '.' : t.slice(0, t.lastIndexOf(' ', 150)) + ' …';
    return '<li><details><summary><span>' + esc(h) + '</span></summary>' + esc(t) + '</details></li>';
  }
  // „Claude (Arnold) — verkhringrás: …“ → „Claude“: vinnulínan sjálf birtist ekki
  function hofundur(af) {
    var t = String(af || '').split(/\s+—\s+|:\s/)[0].replace(/\s*\(Arnold\)/, '').trim();
    return t === 'Búnaðargreining (sjálfvirk)' ? 'Sjálfvirk greining' : t;
  }
  var TURBOPAINT = 'https://kjarni.vercel.app/kjarni/turbopaint';   // sama og 383 turboPaintSlod

  function saekja(cid) {
    return SB().from('bunadargreining').select('*').eq('company_id', cid).is('fjarlaegt_at', null).order('id', { ascending: false }).limit(1)
      .then(function (r) { if (r.error) throw r.error; return (r.data && r.data[0]) || null; });
  }

  // 3D-myndir af greiningunni (Blender, Turbo → stigið „3D-myndir"): ein á hverja hæð með veggjavinnu; smellur opnar myndina í fullri stærð
  function render3dHtml(r) {
    var L = (r.render || []).filter(function (x) { return x && x.url; });
    if (!L.length) return '';
    return '<div class="bgr-3d"><h5>3D-mynd af greiningunni</h5><div class="bgr-3d-g">' + L.map(function (x) {
      return '<a href="' + esc(x.url) + '" target="_blank" rel="noopener" title="Opna í fullri stærð"><img loading="lazy" src="' + esc(x.url) + '" alt="' + esc(x.nafn || '') + '"><b>' + esc(x.nafn || '') + '</b></a>';
    }).join('') + '</div></div>';
  }
  // HÆÐIR MEÐ GREININGUNNI (22.10.2026, Agnar: „setja allar þessar myndir inn á company profiles … mest 4 í röð"): ein mynd á hæð, greiningin teiknuð
  // ofan á (bunadargreining.yfirlag, vistað í turbopaint/bgr-yfirlag) — hlaðast strax, óháð því hvort PDF-ið náist í vafranum. Smellur opnar í fullri stærð.
  function yfirlagHtml(r) {
    var L = (r.yfirlag || []).filter(function (x) { return x && x.url; });
    if (!L.length) return '';
    return '<div class="bgr-yl"><h5>Hæðir með greiningunni</h5><div class="bgr-yl-g">' + L.map(function (x) {
      var t = [x.sl ? x.sl + ' tæki' : '', x.bs ? x.bs + ' slöngur' : '', x.ut ? x.ut + ' ÚT' : '', x.r ? x.r + ' R' : ''].filter(Boolean).join(' · ');
      return '<a href="' + esc(x.url) + '" target="_blank" rel="noopener" title="Opna í fullri stærð"><div class="im"><img loading="lazy" src="' + esc(x.url) + '" alt="' + esc(x.haed || '') + '"></div><b>' + esc(x.haed || '') + '<small>' + esc(t) + '</small></b></a>';
    }).join('') + '</div></div>';
  }
  function samantektHtml(r) {
    var s = r.samantekt || {}, tki = (r.tki || []).filter(function (t) { return !t.upplysingar; });
    var sl = s.slokkvitaeki != null ? s.slokkvitaeki : tki.filter(erSlokkvitaeki).length;
    var bs = s.slongur != null ? s.slongur : tki.filter(function (t) { return /slang|kefli/i.test(t.bunadur || ''); }).length;
    var utan = tki.filter(function (t) { return t.x == null; }).length;
    var m2 = function (v) {   // 3381.7 → 3.381,7 (íslenskt snið, án toLocaleString-gildrunnar)
      var n = Number(v); if (!isFinite(n)) return esc(v);
      var p = (Math.round(n * 10) / 10).toFixed(n % 1 ? 1 : 0).split('.');
      return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (p[1] ? ',' + p[1] : '');
    };
    var hus = (s.mhl || []).map(function (m) { return '<b>Mhl ' + esc(m.mhl) + ' <strong>' + m2(m.m2) + '</strong> m² · ' + esc(m.haedir || '') + '</b>'; }).join('');
    // útgangar (ÚT) og brunaviðvörunarkerfi (Agnar 19.10.2026: „merkja inn neyðarútganga … brunakerfisteikningar/upplýsingar")
    var fl = s.utgangar != null && sjaUt() ? '<b class="bgr-fl"><strong>' + s.utgangar + '</strong> útidyr' + (s.flottaleidir ? ' · ' + s.flottaleidir + ' flóttaleiðir innanhúss' : '') + '</b>' : '';
    var bk = [[s.reykskynjarar, 'reykskynjarar'], [s.hitaskynjarar, 'hitaskynjarar'], [s.handbodar, 'handboðar']].filter(function (x) { return x[0]; })
      .map(function (x) { return '<b class="bgr-bk"><strong>' + x[0] + '</strong> ' + x[1] + '</b>'; }).join('');
    return '<div class="bgr-s"><b><strong>' + sl + '</strong> handslökkvitæki</b><b><strong>' + bs + '</strong> slöngukefli</b>' + fl + bk +
      (utan ? '<b><strong>' + utan + '</strong> án staðsetningar á teikningu — finna á staðnum</b>' : '') + hus + '</div>';
  }

  // flokkar staða: slökkvibúnaður (sjálfgefið), flotti (ÚT-merki), brunakerfi (skynjarar, handboðar, stjórnstöð)
  var FLOKKAR = [['slokkvibunadur', 'Slökkvibúnaður'], ['flotti', 'Útgangar (ÚT)'], ['brunakerfi', 'Brunaviðvörunarkerfi']];
  function flokkur(t) { return t.flokkur || 'slokkvibunadur'; }
  function kindAf(t) {
    var f = flokkur(t), n = t.bunadur || '';
    return f === 'flotti' ? 'ut' : f === 'brunakerfi' ? (/reykskynjari/i.test(n) ? 'r' : /hita/i.test(n) ? 'hiti' : /handbo/i.test(n) ? 'hb' : 'st') : /slang|kefli/i.test(n) ? 'bs' : /slökkvitæki/i.test(n) ? 'sl' : 'an';   // 'an' = annar búnaður (stigleiðsla, eldvarnarteppi): taldist áður slökkvitæki
  }
  // Litir flokkanna — sömu á merkjum, auðkennum og í listanum (Agnar 02.11.2026: fjólublár reykskynjari, bleikur hitaskynjari, appelsínugulur handboði)
  var LITUR_K = { sl: '#c93c1d', bs: '#1f5fbf', ut: '#2e7d32', r: '#8e24aa', hb: '#f57c00', hiti: '#e91e63', st: '#4527a0', an: '#475569' };
  function litur(t) { return LITUR_K[kindAf(t)]; }
  // Útlit merkisins á teikningunni (456 → 434): brunakerfið sem punktar í lit flokksins, slökkvitæki og slöngur sem lítil raunsæ
  // tákn (takn ræður lyklinum í 434: duft/co2/lettvatn/slanga), útgangar sem grænt ÚT-skilti. Áður vantaði lykilinn og allt
  // teiknaðist sem rauði kúturinn (Agnar 02.11.2026: „Sama mynd af öllu þarna").
  function merkiTakn(k, tegund) {
    if (window.TeiknTakn && TeiknTakn.flokkaMerki) return TeiknTakn.flokkaMerki(k, tegund);   // eitt útlit alls staðar (434)
    var t = String(tegund || '').toLowerCase().replace('₂', '2');
    if (k === 'sl') return { takn: /co2|kols[yý]r/.test(t) ? 'co2' : /l[eé]ttvatn|abf|fro[ðd]/.test(t) ? 'lettvatn' : 'duft' };
    if (k === 'bs') return { takn: 'slanga' };
    if (k === 'ut') return { takn: 'ut' };
    return { punktur: LITUR_K[k] };
  }

  /* ── ÚTGANGAR (ÚT) AF OG Á (Agnar 10.12.2026, Bríetartún: „væri fínt ef ég gæti afhakað útgangshurðirnar yfirlitið")
   * Eitt hak á spjaldinu ræður teikningunum, yfirlitstöflunni og prentuninni. Valið er samstillt milli véla (472 Vidmot). */
  var UT_KEY = 'bunadargreining.sja_ut', utMinni = true;
  function sjaUt() { try { return window.Vidmot ? Vidmot.lesa(UT_KEY, true) !== false : utMinni; } catch (_) { return utMinni; } }
  function setjaUt(v) { utMinni = !!v; try { if (window.Vidmot) Vidmot.setja(UT_KEY, !!v); } catch (_) {} }
  /* HRINGIR UM TÆKIN (Agnar 27.12.2026, skjáskot: hakreitur teiknaður við hlið „Útgangar (ÚT)" og bláir hringir á teikninguna):
   * merkin sjást illa á litlu blöðunum. Hakið setur bláan hring um hvert tæki á þeim; stóra sýnin og prentunin eru óbreytt. */
  var HRING_KEY = 'bunadargreining.hringir', hringMinni = true;
  function sjaHringi() { try { return window.Vidmot ? Vidmot.lesa(HRING_KEY, true) !== false : hringMinni; } catch (_) { return hringMinni; } }
  function setjaHringi(v) { hringMinni = !!v; try { if (window.Vidmot) Vidmot.setja(HRING_KEY, !!v); } catch (_) {} }
  function syndTki(r) { var allt = sjaUt(); return (r.tki || []).filter(function (t) { return allt || flokkur(t) !== 'flotti'; }); }
  // hæð af Teikningu (ekki blað greiningarinnar): ÚT-skiltin tekin af merkjunum
  function anUt(h) { return sjaUt() ? h : Object.assign({}, h, { markers: (h.markers || []).filter(function (m) { return !(m && m.kind === 'sign' && m.sign === 'ut'); }) }); }

  function textiHtml(r) {
    return (r.texti || []).map(function (t) {
      return '<section><h5>' + esc(t.titill || ('Mhl ' + t.mhl)) + '</h5>' + (t.kaflar || []).map(function (k) {
        return (k.fyrirsogn ? '<h6>' + esc(k.fyrirsogn) + '</h6>' : '') + String(k.texti || '').split('\n').map(function (p) {
          return '<p' + (k.lykill ? ' class="bgr-lyk"' : '') + '>' + esc(p) + '</p>';
        }).join('');
      }).join('') + '<small>' + esc(t.heimild || '') + '</small></section>';
    }).join('');
  }

  function teikna(el, cid, r) {
    if (!r) {
      el.innerHTML = '<div class="bgr-h"><strong>Búnaðargreining</strong><small>engin vistuð greining</small><i></i>' +
        '<button type="button" class="bgr-t bgr-turbo-t" data-a="turbo" title="Kerfið sækir teikningarnar, les táknin, vistar greininguna og býr til skýrslu. Allt gerist í bakgrunni.">Turbo</button>' +
        '<button type="button" class="bgr-t bgr-adal" data-a="greina">Greina búnað</button></div>' +
        '<div class="bgr-m">Kerfið les búnaðinn af samþykktum teikningum hússins, eða af merkjunum sem eru þegar komin á Teikningu. Hvert tæki fær númer og staðarlýsingu. Greiningin er vistuð á fyrirtækinu ásamt brunavarnakaflanum úr byggingarlýsingunni.</div>';
      return;
    }
    r = birt(r);
    var ok = r.stada === 'yfirfarin';
    el.innerHTML = '<div class="bgr-h"><strong>Búnaðargreining</strong><em' + (ok ? ' class="bgr-ok"' : '') + '>' + (ok ? 'Yfirfarin' : 'Tillaga') + '</em>' +
      '<small>' + esc(dags(r.created_at)) + ' · ' + esc(hofundur(r.af)) + '</small><i></i>' +
      (r.skyrsla && r.skyrsla.path ? '<button type="button" class="bgr-t" data-a="skyrsla">Skýrsla (PDF)</button>' : '') +
      ((r.texti || []).length ? '<button type="button" class="bgr-t" data-a="texti">Brunavarnatexti</button>' : '') +
      '<label class="bgr-t bgr-hak-ut" title="Sýna útganga (ÚT) á teikningunum, í yfirlitinu og í prentun"><input type="checkbox" data-a="sja-ut"' + (sjaUt() ? ' checked' : '') + '>Útgangar (ÚT)</label>' +
      '<label class="bgr-t bgr-hak-ut" title="Blár hringur um hvert tæki á teikningunum hér fyrir neðan"><input type="checkbox" data-a="sja-hringi"' + (sjaHringi() ? ' checked' : '') + '>Hringir um tæki</label>' +
      '<button type="button" class="bgr-t bgr-adal" data-a="prenta-1" title="Vinnublað til útprentunar: hver hæð hússins fyllir sitt blað (A4 þversum), með tækjalista og auðum línum">Prenta · ein hæð á blaði</button>' +
      '<button type="button" class="bgr-t" data-a="prenta-3" title="Vinnublað til útprentunar: yfirlit fremst, svo allar hæðir hússins, þrjár á hverju blaði (A4 þversum)">Prenta · 3 hæðir á blaði</button>' +
      '<button type="button" class="bgr-t" data-a="prenta" title="Samantekt, húsmynd og allar hæðir á einni síðu">Prenta · ein síða</button>' +
      '<button type="button" class="bgr-t" data-a="prenta-haedir" title="Skýrslan: samantekt fremst, svo allar hæðir hússins hver á sínu blaði (A4 þversum), listinn og brunavarnatextinn aftast">Prenta · skýrsla með texta</button>' +
      '<button type="button" class="bgr-t bgr-turbo-t" data-a="turbo" title="Kerfið les teikningarnar aftur og býr til nýja greiningu og skýrslu. Eldri greiningin er geymd.">Turbo</button>' +
      '<button type="button" class="bgr-t" data-a="greina" title="Ný greining út frá merkjunum á Teikningu. Eldri greiningin er geymd.">Greina aftur</button></div>' +
      '<div class="bgr-b">' + samantektHtml(r) + yfirlagHtml(r) + blodHtml(r) + render3dHtml(r) +
      ((r.athugasemdir || []).length ? '<div class="bgr-ath"><h5>Athugasemdir</h5><ul>' + r.athugasemdir.map(athLi).join('') + '</ul></div>' : '') +
      ((r.heimildir || []).length ? '<div class="bgr-hf"><h5>Heimildir</h5><ul>' + r.heimildir.map(function (h) {
        return '<li' + (h.gildir === false ? ' class="bgr-urelt"' : '') + '>' + (h.slod ? '<a href="' + esc(h.slod) + '" target="_blank" rel="noopener">' + esc(h.titill) + '</a>' : esc(h.titill)) +
          (h.dags ? ' · ' + esc(dagsTexti(h.dags)) : '') + (h.athugasemd ? '<small>' + esc(h.athugasemd) + '</small>' : '') + '</li>';
      }).join('') + '</ul></div>' : '') +
      utanHtml(r) +
      '<div class="bgr-tx" hidden>' + textiHtml(r) + '</div></div>';
    var dl = (r.yfirlag || []).length ? el.querySelector('.bgr-bl-d') : null;
    if (dl) dl.addEventListener('toggle', function () { if (dl.open && !dl._teiknad) { dl._teiknad = 1; teiknaBlod(el, r); } });
    else { teiknaBlod(el, r); if (cid) saman(el, cid, r); }
  }

  /* ── EIN GREINING Á PRÓFÍLNUM (Agnar 23.10.2026, ProLan Suðurhella 5: „virðist vera með 2 mismunandi greiningar … geturðu kannski bara haft eina greiningu"):
   * Teikning-spjaldið (456, hæðirnar með staðsetningum) og „Teikning greiningarinnar" hér undir sýndu SÖMU blöðin tvisvar, með mismunandi merkjum
   * (annað S/B-staðsetningar, hitt líka ÚT og skynjarar). Séu allar hæðir greiningarinnar þegar á Teikningu staðarins (sama mynd) fellur seinni
   * útgáfan saman í „details" — opnast með smelli, teiknuð eins og áður, engu eytt. */
  var BORD_SKYNDI = {};
  function bordMyndir(cid) {
    if (!BORD_SKYNDI[cid]) BORD_SKYNDI[cid] = Promise.resolve(SB().from('teikning_bord').select('haedir,image_url').eq('company_id', cid).limit(1)).then(function (q) {
      var row = q && q.data && q.data[0], u = {};
      ((row && row.haedir) || []).forEach(function (h) { if (h && h.image_url && (h.markers || []).length) u[String(h.image_url).split('?')[0]] = 1; });
      return u;
    }, function () { return {}; });
    return BORD_SKYNDI[cid];
  }
  function saman(el, cid, r) {
    var bl = (r.teikningar || []).filter(function (b) { return b && b.mynd; });
    if (!bl.length) return;
    bordMyndir(cid).then(function (u) {
      if (!el.isConnected || !bl.every(function (b) { return u[String(b.mynd).split('?')[0]]; })) return;
      var d = el.querySelector('.bgr-bl:not(.bgr-bl-d)'), g = d && d.querySelector('.bgr-bl-g'); if (!d || !g) return;
      var det = document.createElement('details'); det.className = 'bgr-bl bgr-bl-d';
      var sm = document.createElement('summary'); sm.textContent = 'Sömu teikningar og hér að ofan, líka með útgöngum og brunakerfi'; det.appendChild(sm); det.appendChild(g);
      d.parentNode.replaceChild(det, d);
    });
  }

  /* ── TEIKNING GREININGARINNAR — sér teikning (Agnar 19.10.2026: „að það merkist líka inn á sér teikningu" og „að svona
   * búnaðargreining sé svoldið sér, úr því sem stendur í gögnum/teikningum"). Blöðin sem greiningin las (r.teikningar:
   * {id, nafn, mynd, frum, skurdur}) með ÖLLUM stöðum hennar (tki[].blad + bx/by) — óháð því hvað er á Teikningu staðarins.
   * Teiknað með sama falli og hæðaspjöldin (456 TeiknForskodun.teikna). */
  // merkimidar: auðkenni brunakerfis (R1, HB3 …) teiknuð — aðeins í stóru sýninni (tugir skynjara kaffæra lítið spjald)
  function blodin(r, merkimidar, medOllu) {   // medOllu: stóra sýnin á sína eigin síu og fær því ÚT líka
    var grunnur = medOllu ? (r.tki || []) : syndTki(r);
    return (r.teikningar || []).filter(function (b) { return b && b.mynd; }).map(function (b) {
      var tki = grunnur.filter(function (t) { return t.blad === b.id && t.bx != null && isFinite(+t.bx); });
      return {
        id: b.id, nafn: b.nafn, heimild: b.heimild, image_url: b.mynd, frum: b.frum, skurdur: b.skurdur, varpa: b.varpa || null, tki: tki,
        markers: tki.map(function (t) {
          return Object.assign({ x: +t.bx, y: +t.by, audkenni: flokkur(t) === 'brunakerfi' && !merkimidar ? null : t.audkenni, tegund: t.bunadur, litur: litur(t) }, merkiTakn(kindAf(t), t.tegund));
        })
      };
    });
  }
  function fjoldiTexti(tki) {
    var n = {}; tki.forEach(function (t) { n[flokkur(t)] = (n[flokkur(t)] || 0) + 1; });
    return [[n.slokkvibunadur, 'tæki'], [n.flotti, 'ÚT'], [n.brunakerfi, 'brunakerfi']].filter(function (x) { return x[0]; }).map(function (x) { return x[0] + ' ' + x[1]; }).join(' · ');
  }
  function blodHtml(r) {
    var bl = blodin(r);
    if (!bl.length) return '';
    var grid = '<div class="bgr-bl-g">' + bl.map(function (b, i) {
      return '<div class="bgr-k" data-bl="' + i + '" title="Stækka"><div class="bgr-kh"><b>' + esc(b.nafn) + '</b><small>' + fjoldiTexti(b.tki) + '</small></div>' +
        '<div class="bgr-km"><div class="cfh-t">…</div></div></div>';
    }).join('') + '</div>';
    // myndasafn hæða til: lifandi teikningarnar (blöð, aðdráttur, síur) fella sig saman og teiknast ekki fyrr en þær eru opnaðar
    if ((r.yfirlag || []).length) return '<details class="bgr-bl bgr-bl-d"><summary>Teikningarnar sem greiningin las — opna til að stækka og sía</summary>' + grid + '</details>';
    return '<div class="bgr-bl"><h5>Teikningarnar sem greiningin las</h5>' + grid + '</div>';
  }
  function teiknaBlod(el, r) {
    var tf = window.TeiknForskodun, bl = blodin(r);
    el.querySelectorAll('.bgr-k').forEach(function (k) {
      var b = bl[+k.getAttribute('data-bl')], m = k.querySelector('.bgr-km');
      if (!b || !m) return;
      if (!tf) { m.innerHTML = '<div class="cfh-t">Teikningin náðist ekki</div>'; return; }
      var c = document.createElement('canvas');
      if (sjaHringi()) b.markers.forEach(function (x) { if (x.takn !== 'ut') x.hringur = true; });
      tf.teikna(b, c, 1100).then(function () { if (m.isConnected) { m.innerHTML = ''; m.appendChild(c); } },
        function () { if (m.isConnected) m.innerHTML = '<div class="cfh-t">Teikningin náðist ekki</div>'; });
    });
  }
  function listiBlads(b) {
    return FLOKKAR.map(function (f, i) {
      var tki = b.tki.filter(function (t) { return flokkur(t) === f[0]; });
      if (!tki.length) return '';
      return (i ? '<h4 class="bgr-fh">' + esc(f[1]) + ' (' + tki.length + ')</h4>' : '') + '<ul class="cfh-l">' + tki.map(function (t) {
        return '<li><strong style="background:' + litur(t) + '">' + esc(t.audkenni || '•') + '</strong><small>' +
          (t.stadur ? esc(t.stadur) + ' <em>' + esc(t.tegund || t.bunadur || '') + (t.unitId ? ' · á Teikningu' : '') + '</em>' : esc(t.bunadur || t.tegund || '')) + '</small></li>';
      }).join('') + '</ul>';
    }).join('');
  }
  // stór sýn — sama umgjörð og stóra sýn hæðaspjaldanna (456 #cfh-stort; Esc lokar þar).
  // 20.10.2026 (Agnar: „enable zoom á scroll á músinni … filter til að slökkva á útgöngum merkingunum, default kveikt á öllum"):
  // músarhjól þysjar að bendlinum, dráttur færir (einnig tveir fingur á snertiskjá), tvísmellur núllstillir; sía á hvern flokk
  // (Slökkvibúnaður · ÚT · Brunakerfi) — sýnin er tímabundin (ekkert vistað), allt kveikt í hvert sinn sem glugginn opnast.
  function stortBlad(b, cid, rod) {
    var gamalt = document.getElementById('cfh-stort'); if (gamalt) gamalt.remove();
    var o = document.createElement('div');
    o.id = 'cfh-stort';
    // 21.10.2026 (Agnar: „semi filterað/svissað milli búnaðargreiningarinnar og raunverulegra tækja sem við setjum inn — eru stundum ekki
    // á sama stað eða eftir að færa"): lag (Búnaðargreining · Raunveruleg tæki á Teikningu · Bæði) og sía á hverja gerð (t.d. án reykskynjara
    // og ÚT). Raunveruleg tæki = merki hæðarinnar á Teikningu, varpað á blað greiningarinnar með hnitum sem bæði kerfin eiga (x,y ↔ bx,by).
    var SIA_H = { sl: 'Slökkvitæki', bs: 'Slöngukefli', ut: 'ÚT', r: 'Reykskynjarar', hb: 'Handboðar', hiti: 'Hitaskynjarar', st: 'Stjórnstöð', an: 'Annar búnaður' };
    var SIA_L = LITUR_K;
    var SIA = Object.keys(SIA_H).filter(function (k) { return b.tki.some(function (t) { return kindAf(t) === k; }); });
    var kveikt = {}; Object.keys(SIA_H).forEach(function (k) { kveikt[k] = true; });
    kveikt.ut = sjaUt();
    var lag = 'greining', raun = null, raunVilla = '';
    var sjaTki = function () { return b.tki.filter(function (t) { return kveikt[kindAf(t)] !== false; }); };
    var sjaB = function () {
      return Object.assign({}, b, { tki: sjaTki(), markers: b.markers.filter(function (m, i) { return kveikt[kindAf(b.tki[i])] !== false; }) });
    };
    // Blender-mynd þessarar hæðar (Turbo → 3D-myndir): hrein mynd + varpa + öll tæki — síað og teiknað hér
    var haedNafn0 = (b.tki[0] && b.tki[0].haed) || '', haedId0 = (b.tki[0] && b.tki[0].haed_id) || b.id;
    var bln = ((rod && rod.render) || []).filter(function (x) { return x && (x.hrein || x.url) && x.varpa && x.varpa.length === 16 && x.kort && x.taeki && (x.haed === haedId0 || x.nafn === haedNafn0); })[0] || null;
    if (bln) Object.keys(SIA_H).forEach(function (k) { if (SIA.indexOf(k) < 0 && bln.taeki.some(function (q) { return q.k === k; })) SIA.push(k); });
    var siuHtml = SIA.length > 1 ? '<span class="bgr-sia" role="group" aria-label="Sía"><span class="bgr-pre"><button type="button" data-sia-pre="slokk">Slökkvibúnaður</button><button type="button" data-sia-pre="allt">Allt</button></span>' + SIA.map(function (k) {
      return '<label><input type="checkbox" data-sia="' + k + '"' + (kveikt[k] !== false ? ' checked' : '') + '><i style="background:' + SIA_L[k] + '"></i>' + esc(SIA_H[k]) + '</label>';
    }).join('') + '</span>' : '';
    var hamHtml = cid ? '<span class="bgr-lag bgr-ham" role="radiogroup" aria-label="Sýn"><label><input type="radio" name="bgr-ham" value="2d" checked>Teikning</label><label><input type="radio" name="bgr-ham" value="3d">3D</label>' + (bln ? '<label><input type="radio" name="bgr-ham" value="blender">Blender</label>' : '') + '</span>' : '';
    var ham = '2d';
    var lagHtml = cid ? '<span class="bgr-lag" role="radiogroup" aria-label="Lag"><label><input type="radio" name="bgr-lag" value="greining" checked>Búnaðargreining</label><label><input type="radio" name="bgr-lag" value="raun">Raunveruleg tæki</label><label><input type="radio" name="bgr-lag" value="bada">Bæði</label></span>' : '';
    o.innerHTML = '<div class="cfh-s-k" role="dialog" aria-modal="true" aria-label="' + esc(b.nafn) + '"><div class="cfh-s-h"><strong>' + esc(b.nafn) + '</strong><small>' + esc(b.heimild || '') + ' · teikning greiningarinnar</small>' +
      hamHtml + lagHtml + siuHtml + '<span style="flex:1"></span><span class="bgr-zk" aria-label="Aðdráttur"><button type="button" data-z="-" title="Minnka (músarhjól niður)">−</button><button type="button" data-z="0" title="Núllstilla (tvísmella)">100%</button><button type="button" data-z="+" title="Stækka (músarhjól upp)">+</button></span>' +
      '<button type="button" class="cfh-s-x" aria-label="Loka" title="Loka (Esc)">✕</button></div>' +
      '<div class="cfh-s-b"><div class="cfh-s-m bgr-zm"><div class="bgr-zl"><div class="cfh-t">…</div></div></div><div class="cfh-s-l"></div></div></div>';
    document.body.appendChild(o);
    o.addEventListener('click', function (e) { if (e.target === o) o.remove(); });
    o.querySelector('.cfh-s-x').addEventListener('click', function () { o.remove(); });
    var m = o.querySelector('.cfh-s-m'), zl = o.querySelector('.bgr-zl'), lis = o.querySelector('.cfh-s-l');
    var Z = { s: 1, x: 0, y: 0 };
    var beita = function () {
      var r = m.getBoundingClientRect();
      Z.x = Math.min(0, Math.max(r.width - r.width * Z.s, Z.x)); Z.y = Math.min(0, Math.max(r.height - r.height * Z.s, Z.y));
      if (Z.s <= 1.0001) { Z.s = 1; Z.x = 0; Z.y = 0; }
      zl.style.transform = 'translate(' + Z.x + 'px,' + Z.y + 'px) scale(' + Z.s + ')';
      var nu = o.querySelector('[data-z="0"]'); if (nu) nu.textContent = Math.round(Z.s * 100) + '%';
    };
    var thysja = function (f, px, py) {   // þysja um f að punkti (px, py) í m
      var ns = Math.min(12, Math.max(1, Z.s * f)); if (ns === Z.s) return;
      Z.x = px - (px - Z.x) * (ns / Z.s); Z.y = py - (py - Z.y) * (ns / Z.s); Z.s = ns; beita();
    };
    m.addEventListener('wheel', function (e) {
      e.preventDefault();
      var r = m.getBoundingClientRect();
      thysja(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    m.addEventListener('dblclick', function () { Z.s = 1; Z.x = 0; Z.y = 0; beita(); });
    o.querySelector('.bgr-zk').addEventListener('click', function (e) {
      var b2 = e.target.closest && e.target.closest('[data-z]'); if (!b2) return;
      var r = m.getBoundingClientRect(), z = b2.getAttribute('data-z');
      if (z === '0') { Z.s = 1; Z.x = 0; Z.y = 0; beita(); } else thysja(z === '+' ? 1.4 : 1 / 1.4, r.width / 2, r.height / 2);
    });
    // dráttur (ein hönd) + klípa (tveir fingur)
    var bendlar = {}, fyrriDist = 0;
    m.addEventListener('pointerdown', function (e) { bendlar[e.pointerId] = { x: e.clientX, y: e.clientY }; try { m.setPointerCapture(e.pointerId); } catch (_) {} fyrriDist = 0; m.classList.add('bgr-dregur'); });
    m.addEventListener('pointermove', function (e) {
      var p = bendlar[e.pointerId]; if (!p) return;
      var ids = Object.keys(bendlar);
      if (ids.length >= 2) {
        var a = bendlar[ids[0]], c = bendlar[ids[1]];
        if (e.pointerId == ids[0]) a = { x: e.clientX, y: e.clientY }; else if (e.pointerId == ids[1]) c = { x: e.clientX, y: e.clientY };
        var d = Math.hypot(a.x - c.x, a.y - c.y), r = m.getBoundingClientRect();
        if (fyrriDist) thysja(d / fyrriDist, (a.x + c.x) / 2 - r.left, (a.y + c.y) / 2 - r.top);
        fyrriDist = d;
      } else if (Z.s > 1) { Z.x += e.clientX - p.x; Z.y += e.clientY - p.y; beita(); }
      bendlar[e.pointerId] = { x: e.clientX, y: e.clientY };
    });
    var sleppa = function (e) { delete bendlar[e.pointerId]; fyrriDist = 0; if (!Object.keys(bendlar).length) m.classList.remove('bgr-dregur'); };
    m.addEventListener('pointerup', sleppa); m.addEventListener('pointercancel', sleppa);
    // teikning + listi (endurteiknað við síubreytingu; þysjunin helst)
    var seinast = 0;
    // Raunveruleg tæki hæðarinnar (merki á Teikningu) á blaði greiningarinnar. Sama blað → óbreytt hnit; annars aðhvarf
    // (kvarði + hliðrun á ás) úr atriðum sem eiga bæði hnitin (x,y á Teikningu ↔ bx,by á blaðinu).
    var haedId = (b.tki[0] && b.tki[0].haed_id) || b.id;
    var bladuVarpa = (function () {
      var v0 = b.varpa;   // blað → borð (borð = k·blað + c); hér þarf borð → blað
      if (v0 && v0.fx && v0.fy && v0.fx.k && v0.fy.k) return { fx: { k: 1 / v0.fx.k, c: -v0.fx.c / v0.fx.k }, fy: { k: 1 / v0.fy.k, c: -v0.fy.c / v0.fy.k } };
      if (b.id === haedId) return { fx: { k: 1, c: 0 }, fy: { k: 1, c: 0 } };
      var pr = b.tki.filter(function (t) { return t.x != null && t.bx != null && isFinite(+t.x) && isFinite(+t.bx); });
      if (pr.length < 3) return null;
      var ft = function (a, c) {
        var n = a.length, ma = a.reduce(function (x, y) { return x + y; }, 0) / n, mc = c.reduce(function (x, y) { return x + y; }, 0) / n, sxx = 0, sxy = 0;
        a.forEach(function (v, i) { sxx += (v - ma) * (v - ma); sxy += (v - ma) * (c[i] - mc); });
        if (!sxx) return null; var k2 = sxy / sxx; return { k: k2, c: mc - k2 * ma };
      };
      var fx = ft(pr.map(function (t) { return +t.x; }), pr.map(function (t) { return +t.bx; })), fy = ft(pr.map(function (t) { return +t.y; }), pr.map(function (t) { return +t.by; }));
      return fx && fy ? { fx: fx, fy: fy } : null;
    })();
    var raunMerki = function () {
      if (!raun || !raun.fl || !bladuVarpa) return [];
      var skurW = (b.skurdur && b.skurdur.w) || 2000, mork = 0.04 * skurW, ut = [];
      (raun.fl.markers || []).forEach(function (m) {
        if (!isFinite(+m.x) || !isFinite(+m.y)) return;
        var k, typ = raun.ut[String(m.unitId)] || m.tegund || '';
        if (m.kind === 'sign' || (typeof m.unitId === 'string' && m.unitId.indexOf('s:') === 0)) { if (/^(ut|neydarutgangur)$/i.test(m.sign || '')) k = 'ut'; else return; }
        else k = /slang|kefli/i.test(typ) ? 'bs' : /skynjar/i.test(typ) ? 'r' : 'sl';
        if (kveikt[k] === false) return;
        var x = bladuVarpa.fx.k * +m.x + bladuVarpa.fx.c, y = bladuVarpa.fy.k * +m.y + bladuVarpa.fy.c, naest = null;
        b.tki.forEach(function (t) {
          if (kindAf(t) !== k) return;
          var d = Math.hypot(+t.bx - x, +t.by - y); if (naest === null || d < naest.d) naest = { d: d, t: t };
        });
        ut.push(Object.assign(merkiTakn(k, typ), { x: x, y: y, u: +m.x, v: +m.y, audkenni: m.audkenni || null, tegund: typ || SIA_H[k], litur: '#111827', k: k, stadur: window.BgrMal ? BgrMal.ord(m.stadur || '') : m.stadur || '', frav: naest ? naest.d > mork : null, naest: naest && naest.t.audkenni }));
      });
      return ut;
    };
    var raunListi = function (rm) {
      if (!cid) return '';
      if (raunVilla) return '<h4>Raunveruleg tæki</h4><p class="bgr-m">' + esc(raunVilla) + '</p>';
      if (!raun) return '<h4>Raunveruleg tæki</h4><p class="bgr-m">Sæki tækin…</p>';
      if (!bladuVarpa) return '<h4>Raunveruleg tæki</h4><p class="bgr-m">Greiningin notar annað teikniblað en Teikning staðarins, svo ekki er hægt að sýna raunverulegu tækin hér.</p>';
      var fj = rm.filter(function (m) { return m.frav; }).length;
      return '<h4 class="bgr-fh">Raunveruleg tæki á Teikningu (' + rm.length + (fj ? ' · ' + fj + ' víkja frá hönnun' : '') + ')</h4>' + (rm.length ? '<ul class="cfh-l">' + rm.map(function (m) {
        return '<li><strong style="background:#111827">' + esc(m.audkenni || '•') + '</strong><small>' + esc(m.stadur || SIA_H[m.k]) + ' <em>' + esc(SIA_H[m.k]) + (m.frav === true ? ' · ⚠ víkur frá hönnunarstað' + (m.naest ? ' (næst ' + esc(m.naest) + ')' : '') : m.frav === false ? ' · ✓ við hönnunarstað' : ' · enginn hönnunarstaður') + '</em></small></li>';
      }).join('') + '</ul>' : '<p class="bgr-m">Engin tæki af þessari gerð á Teikningu þessarar hæðar.</p>');
    };
    // 3D-sýn: vistaða 3D-vinnumynd hæðarinnar (veggir · hurðir · gler, Blender) + merkin sem upprétt prik — sama vörpun og 445 varpa
    // (rammahnit borðsins → heimur → cam → mynd). Greining: litað eftir gerð · raunveruleg tæki: svört. Lagaskipti og sía virka eins og á teikningunni.
    var teikna3D = function (stefna, rm, sjaGr) {
      var vm = raun && raun.fl && raun.fl.vinnumynd;
      if (!raun && cid) { zl.innerHTML = '<div class="cfh-t">Sæki 3D-myndina…</div>'; return; }
      if (!(vm && Array.isArray(vm.cam) && vm.cam.length === 16 && vm.url && vm.kort && Array.isArray(vm.heild) && Array.isArray(vm.rammi) && vm.b > 0)) { zl.innerHTML = '<div class="cfh-t">Engin 3D-mynd er til af þessari hæð. Búðu hana til í Teikningu: „3D“ og svo „Festa“.</div>'; return; }
      if (!bladuVarpa) { zl.innerHTML = '<div class="cfh-t">Ekki er hægt að setja merkin á 3D-myndina því greiningin notar annað teikniblað.</div>'; return; }
      var img = new Image();
      img.onload = function () {
        if (stefna !== seinast || !zl.isConnected) return;
        var k = Math.min(1, 2600 / Math.max(vm.b, vm.h)), c = document.createElement('canvas'); c.width = Math.round(vm.b * k); c.height = Math.round(vm.h * k);
        var x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
        var e = vm.cam, kk = vm.kort, M = (vm.veggH || 18) / 3, sc = c.width / 2187 * 1.45;
        var varp = function (u, v, hh) {
          var wx = (u - kk.sx) * kk.f - kk.gw / 2, wz = (v - kk.sy) * kk.f - kk.gh / 2, y = hh || 0;
          var cx = e[0] * wx + e[4] * y + e[8] * wz + e[12], cy = e[1] * wx + e[5] * y + e[9] * wz + e[13], cw = e[3] * wx + e[7] * y + e[11] * wz + e[15];
          return [((cx / cw + 1) / 2 * vm.heild[0] - vm.rammi[0]) * k, ((1 - cy / cw) / 2 * vm.heild[1] - vm.rammi[1]) * k];
        };
        var HM = { sl: 1.45, bs: 1.3, ut: 2.35, r: 2.9, hb: 1.4, hiti: 2.9, st: 1.5 }, pts = [];
        if (sjaGr) sjaTki().forEach(function (t) {
          if (t.bx == null || !isFinite(+t.bx)) return;
          var uv = [(+t.bx - bladuVarpa.fx.c) / bladuVarpa.fx.k, (+t.by - bladuVarpa.fy.c) / bladuVarpa.fy.k], kd = kindAf(t);
          pts.push({ u: uv[0], v: uv[1], k: kd, lit: SIA_L[kd], id: (kd === 'sl' || kd === 'bs') ? t.audkenni : '', raun: false });
        });
        rm.forEach(function (m) { pts.push({ u: m.u, v: m.v, k: m.k, lit: '#111827', id: m.audkenni || '', raun: true }); });
        pts.forEach(function (q) { q.f = varp(q.u, q.v, 0); q.h = varp(q.u, q.v, (HM[q.k] || 1.5) * M * (q.raun ? 1.12 : 1)); });
        pts.sort(function (a, c2) { return a.f[1] - c2.f[1]; });
        pts.forEach(function (q) {
          x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.ellipse(q.f[0], q.f[1], 8 * sc, 3.2 * sc, 0, 0, 6.2832); x.fill();
          x.strokeStyle = 'rgba(70,70,76,.9)'; x.lineWidth = 1.6 * sc; x.beginPath(); x.moveTo(q.f[0], q.f[1]); x.lineTo(q.h[0], q.h[1]); x.stroke();
          var X = q.h[0], Y = q.h[1], r = (q.raun ? 7.5 : q.k === 'ut' ? 0 : q.k === 'r' || q.k === 'hiti' ? 4.8 : 6.5) * sc;
          x.fillStyle = q.lit; x.strokeStyle = '#fff'; x.lineWidth = 1.5 * sc;
          if (q.k === 'ut' && !q.raun) { x.beginPath(); x.rect(X - 9 * sc, Y - 5.5 * sc, 18 * sc, 11 * sc); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.font = '700 ' + (7.5 * sc) + 'px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ÚT', X, Y + 0.5 * sc); }
          else if (q.k === 'hb' && !q.raun) { x.beginPath(); x.rect(X - r, Y - r, r * 2, r * 2); x.fill(); x.stroke(); }
          else if (q.k === 'st' && !q.raun) { x.beginPath(); x.moveTo(X, Y - r * 1.5); x.lineTo(X + r * 1.5, Y); x.lineTo(X, Y + r * 1.5); x.lineTo(X - r * 1.5, Y); x.closePath(); x.fill(); x.stroke(); }
          else if (q.k === 'sl') { x.beginPath(); if (x.roundRect) x.roundRect(X - 5 * sc, Y - 12 * sc, 10 * sc, 15 * sc, 3.5 * sc); else x.rect(X - 5 * sc, Y - 12 * sc, 10 * sc, 15 * sc); x.fill(); x.stroke(); }
          else { x.beginPath(); x.arc(X, Y, r, 0, 6.2832); x.fill(); x.stroke(); }
          if (q.id) { x.font = '700 ' + (11 * sc) + 'px system-ui'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.lineWidth = 3 * sc; x.strokeStyle = '#1b1b1f'; x.strokeText(q.id, X + 10 * sc, Y - 3 * sc); x.fillStyle = '#fff'; x.fillText(q.id, X + 10 * sc, Y - 3 * sc); }
        });
        zl.innerHTML = ''; zl.appendChild(c);
      };
      img.onerror = function () { if (stefna === seinast && zl.isConnected) zl.innerHTML = '<div class="cfh-t">3D-myndin náðist ekki</div>'; };
      img.src = vm.url;
    };
    // ── Blender-sýn ──
    var BL_SP = { sl: ['slett', 1.95], bs: ['slanga_rod', 1.45], r: ['reykskynjari', 0.95], hiti: ['hitaskynjari', 0.95], ut: ['skilti_ut', 0], hb: ['skilti_bjalla', 0], st: ['skilti_rafmagn', 0] };
    var BL_IMG = {};
    var blMynd = function (nafn) {
      if (!BL_IMG[nafn]) BL_IMG[nafn] = new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = '/img/taeki/' + nafn + '.png'; });
      return BL_IMG[nafn];
    };
    var blSkra = function (q) {
      if (q.k !== 'sl') return BL_SP[q.k][0];
      var tt = String(q.tegund || '').toLowerCase().replace('₂', '2');
      return q.stimpill === 'co2' || /co2|kolsýr/.test(tt) ? 'co2' : /abc/.test(tt) ? 'abc' : q.stimpill === 'duft' || /duft/.test(tt) ? 'duft' : q.stimpill === 'lettvatn' ? 'l' : 'slett';
    };
    var teiknaBlender = function (stefna, rm, sjaGr) {
      var slod = bln.hrein || bln.url, img = new Image();
      img.onload = function () {
        if (stefna !== seinast || !zl.isConnected) return;
        var W = img.naturalWidth, H = img.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
        var x = c.getContext('2d'); x.drawImage(img, 0, 0);
        var M = bln.varpa, kt = bln.kort, g = kt.golf, sk = kt.skurdur, vh = kt.vh || 3, plata = Math.max(26, Math.round(0.026 * Math.max(W, H)));
        var pr = function (px, py, pz) {
          var cx = M[0] * px + M[4] * py + M[8] * pz + M[12], cy = M[1] * px + M[5] * py + M[9] * pz + M[13], cw = M[3] * px + M[7] * py + M[11] * pz + M[15];
          return [(cx / cw + 1) / 2 * W, (1 - cy / cw) / 2 * H];
        };
        var pts = [];
        if (sjaGr) bln.taeki.forEach(function (q) { if (kveikt[q.k] !== false) pts.push({ k: q.k, X: q.x, Z: q.z, id: q.id, q: q, raun: false }); });
        // raunveruleg tæki (merki Teikningar, ramma borðsins) → metrar senunnar með sömu golf/skurð og Blender-senan
        rm.forEach(function (m2) { pts.push({ k: m2.k, X: g.x + ((m2.u - sk.x) / sk.w - 0.5) * g.w, Z: g.z + ((m2.v - sk.y) / sk.h - 0.5) * g.h, id: m2.audkenni || '', q: { k: m2.k, tegund: m2.tegund, stimpill: '' }, raun: true }); });
        pts.forEach(function (q) { q.f = pr(q.X, 0, q.Z); });
        pts.sort(function (a, c2) { return a.f[1] - c2.f[1]; });
        var lykill = function (q) { return q.k === 'sl' ? blSkra(q.q) : BL_SP[q.k][0]; };
        Promise.all(pts.map(function (q) { return blMynd(lykill(q)); })).then(function (imgs) {
          pts.forEach(function (q, i) {
            var im = imgs[i], sp = BL_SP[q.k], fl = q.f[0], fy = q.f[1], aOpp = (q.raun || lag !== 'bada') ? 1 : 0.55;
            x.save(); x.globalAlpha = aOpp;
            if (q.raun) { x.lineWidth = Math.max(2, plata * 0.07); x.strokeStyle = '#111827'; x.setLineDash([plata * 0.14, plata * 0.1]); x.beginPath(); x.ellipse(fl, fy, plata * 0.46, plata * 0.17, 0, 0, 6.2832); x.stroke(); x.setLineDash([]); }
            if (!im) { x.restore(); return; }
            if (sp[1] > 0) {                                  // slökkvitæki / slöngukefli / skynjari: mynd með skugga og pinna
              var hpx = sp[1] * plata, wpx = hpx * im.naturalWidth / im.naturalHeight, skynj = q.k === 'r' || q.k === 'hiti';
              var hm = skynj ? Math.max(1.8, vh - 0.55) : q.k === 'sl' ? 0.75 : 0.85, b2 = pr(q.X, hm, q.Z);
              if (!skynj) { x.fillStyle = 'rgba(0,0,0,.22)'; x.beginPath(); x.ellipse(fl, fy, plata * 0.34, plata * 0.12, 0, 0, 6.2832); x.fill(); }
              var yb = skynj ? b2[1] + hpx * 0.5 : b2[1];
              x.strokeStyle = 'rgba(70,70,76,.85)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(fl, fy); x.lineTo(b2[0], skynj ? yb - hpx * 0.5 : yb - hpx * 0.04); x.stroke();
              x.drawImage(im, b2[0] - wpx / 2, yb - hpx, wpx, hpx);
              if (q.id && (q.k === 'sl' || q.k === 'bs')) { x.font = '800 ' + Math.round(plata * 0.3) + 'px system-ui,sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.lineWidth = 3; x.strokeStyle = '#fff'; x.lineJoin = 'round'; x.strokeText(q.id, b2[0] + wpx * 0.55, yb - hpx * 0.5); x.fillStyle = SIA_L[q.k]; x.fillText(q.id, b2[0] + wpx * 0.55, yb - hpx * 0.5); }
            } else { var sz = plata * 224 / 160 * 0.8; x.drawImage(im, fl - sz / 2, fy - sz / 2, sz, sz); }   // skilti: tákn á gólfpunktinum
            x.restore();
          });
          if (stefna === seinast && zl.isConnected) { zl.innerHTML = ''; zl.appendChild(c); }
        });
      };
      img.onerror = function () { if (stefna === seinast && zl.isConnected) zl.innerHTML = '<div class="cfh-t">Blender-myndin náðist ekki</div>'; };
      img.src = slod;
    };
    var teiknaAftur = function () {
      var bb = sjaB(), stefna = ++seinast, rm = lag === 'greining' ? [] : raunMerki(), sjaGr = lag !== 'raun';
      var tb = Object.assign({}, bb, { markers: (sjaGr ? bb.markers : []).concat(rm) });
      o.querySelector('.cfh-s-h strong').nextElementSibling.textContent = (b.heimild || '') + (lag === 'greining' ? ' · teikning greiningarinnar' : lag === 'raun' ? ' · raunveruleg tæki á Teikningu' : ' · greining og raunveruleg tæki');
      lis.innerHTML = (sjaGr ? '<h4>Samkvæmt teikningu — ' + esc(fjoldiTexti(bb.tki)) + '</h4>' + listiBlads(bb) : '') + (lag === 'greining' ? '' : raunListi(rm));
      if (ham === '3d') { teikna3D(stefna, rm, sjaGr); return; }
      if (ham === 'blender' && bln) { teiknaBlender(stefna, rm, sjaGr); return; }
      if (!window.TeiknForskodun) { zl.innerHTML = '<div class="cfh-t">Teikningin náðist ekki</div>'; return; }
      var c = document.createElement('canvas');
      TeiknForskodun.teikna(tb, c, 2600).then(function () { if (stefna === seinast && zl.isConnected) { zl.innerHTML = ''; zl.appendChild(c); } },
        function () { if (stefna === seinast && zl.isConnected) zl.innerHTML = '<div class="cfh-t">Teikningin náðist ekki</div>'; });
    };
    if (cid) {
      Promise.all([SB().from('teikning_bord').select('haedir').eq('company_id', cid).limit(1), DB.fetchAll(function (from, to) { return SB().from('uttaeki').select('id,type').eq('fyrirtaeki_id', cid).order('id').range(from, to); }).then(function (d) { return { data: d }; })]).then(function (rs) {
        var hs = (rs[0].data && rs[0].data[0] && rs[0].data[0].haedir) || [], u = {};
        ((rs[1] && rs[1].data) || []).forEach(function (x) { u[String(x.id)] = x.type || ''; });
        raun = { fl: hs.filter(function (h) { return h.id === haedId; })[0] || hs.filter(function (h) { return b.tki[0] && h.nafn === b.tki[0].haed; })[0] || null, ut: u };   // brunakerfisblöð bera aðeins heiti hæðar
        if (!raun.fl) raunVilla = 'Hæðin fannst ekki á Teikningu staðarins.';
        if ((lag !== 'greining' || ham === '3d') && o.isConnected) teiknaAftur();
      }, function () { raunVilla = 'Náði ekki í tækin á Teikningu.'; if (lag !== 'greining' && o.isConnected) teiknaAftur(); });
    }
    o.addEventListener('click', function (e) {
      var pre = e.target && e.target.getAttribute && e.target.getAttribute('data-sia-pre'); if (!pre) return;
      Object.keys(SIA_H).forEach(function (k) { kveikt[k] = pre === 'allt' || k === 'sl' || k === 'bs'; });
      o.querySelectorAll('input[data-sia]').forEach(function (i) { i.checked = kveikt[i.getAttribute('data-sia')] !== false; });
      teiknaAftur();
    });
    o.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'bgr-lag') { lag = e.target.value; teiknaAftur(); return; }
      if (e.target && e.target.name === 'bgr-ham') { ham = e.target.value; teiknaAftur(); return; }
      var k = e.target && e.target.getAttribute && e.target.getAttribute('data-sia'); if (!k) return;
      kveikt[k] = !!e.target.checked; teiknaAftur();
    });
    teiknaAftur();
  }

  // Búnaður greiningarinnar sem er EKKI á Teikningu (enginn unitId): hönnunarstaðir án tækis, eða tæki sem textinn nefnir
  // en teikningin sýnir ekki. Það sem er á Teikningu sést í listanum við hverja hæð (456).
  function utanHtml(r) {
    var ut = (r.tki || []).filter(function (t) { return !t.unitId && !t.upplysingar; });
    if (!ut.length) return '';
    var allt = (r.tki || []).filter(function (t) { return !t.upplysingar; }).length;
    return '<div class="bgr-ut"><h5>Ekki á Teikningu — ' + ut.length + ' af ' + allt + (ut.length === allt ? ' (enginn búnaður kominn á teikninguna)' : '') + '</h5><ol>' + ut.map(function (t) {
      return '<li><strong' + (/slang|kefli/i.test(t.bunadur || '') ? ' class="bgr-bs"' : '') + '>' + esc(t.audkenni || '•') + '</strong><small>' +
        esc(t.stadur || '') + ' <em>' + esc([t.haed, t.tegund].filter(Boolean).join(' · ')) + '</em></small></li>';
    }).join('') + '</ol></div>';
  }

  /* ── FJÖLDI Á HÆÐ OG Í HEILD (forsíða skýrslunnar) ─────────────────────────────────────────────────────────── */
  function fjoldaTafla(r, allarH) {   // allarH: allar hæðir hússins (vinnublaðið) — líka þær sem bera engan búnað
    var tki = syndTki(r), haedir = (allarH || []).slice();
    tki.forEach(function (t) { if (t.haed && haedir.indexOf(t.haed) < 0) haedir.push(t.haed); });
    if (!haedir.length) haedir = [''];
    var FL = [
      ['Handslökkvitæki', '#c93c1d', function (t) { return !t.upplysingar && erSlokkvitaeki(t); }],
      ['Brunaslöngur / slöngukefli', '#1f5fbf', function (t) { return !t.upplysingar && /slang|kefli/i.test(t.bunadur || ''); }],
      ['Annar slökkvibúnaður', '#475569', function (t) { return !t.upplysingar && kindAf(t) === 'an'; }],
      ['Útgangar (ÚT)', '#2e7d32', function (t) { return flokkur(t) === 'flotti'; }],
      ['Reykskynjarar', '#8e24aa', function (t) { return /reykskynjari/i.test(t.bunadur || ''); }],
      ['Hitaskynjarar', '#e65100', function (t) { return /hitaskynjari/i.test(t.bunadur || ''); }],
      ['Handboðar', '#6a1b9a', function (t) { return /handboði/i.test(t.bunadur || ''); }],
      ['Stjórnstöð / útstöð („!“)', '#6a1b9a', function (t) { return flokkur(t) === 'brunakerfi' && /stjórnstöð|útstöð|„!“/i.test(t.bunadur || ''); }]
    ];
    var rod = FL.map(function (f) {
      var tal = haedir.map(function (h) { return tki.filter(function (t) { return (t.haed || '') === h && f[2](t); }).length; });
      return { nafn: f[0], litur: f[1], tal: tal, sam: tal.reduce(function (a, b) { return a + b; }, 0) };
    }).filter(function (x) { return x.sam > 0; });
    var sl = function (i) { return (rod[0] && rod[0].nafn === 'Handslökkvitæki' ? rod[0].tal[i] : 0) + ((rod[1] && /Brunaslöngur/.test(rod[1].nafn)) ? rod[1].tal[i] : 0); };
    return { haedir: haedir, rod: rod, sl: haedir.map(function (h, i) { return sl(i); }) };
  }
  function forsidaHtml(r, myndir, hus, ham, allarH) {
    var ft = fjoldaTafla(r, allarH), gild = (r.heimildir || []).filter(function (h) { return h.gildir !== false; })[0];
    var th = ft.haedir.length > 1 ? ft.haedir.map(function (h) { return '<th>' + esc(allarH ? String(h).replace(/ hæð$/, '').replace(/^Kjallari/, 'Kj.') : h) + '</th>'; }).join('') : '';
    var slSam = ft.sl.reduce(function (a, b) { return a + b; }, 0);
    var tafla = !ft.rod.length ? '<p class="ath">Enginn slökkvibúnaður fannst á teikningunum.</p>' : '<table class="sam' + (ft.haedir.length > 3 ? ' sam-m' : '') + '"><thead><tr><th>Búnaður</th>' + th + '<th>Samtals</th></tr></thead><tbody>' + ft.rod.map(function (x) {
      return '<tr><td><i style="background:' + x.litur + '"></i>' + esc(x.nafn) + '</td>' + (ft.haedir.length > 1 ? x.tal.map(function (n) { return '<td>' + (n || '–') + '</td>'; }).join('') : '') + '<td><b>' + x.sam + '</b></td></tr>';
    }).join('') + (slSam ? '<tr class="sl"><td>Slökkvibúnaður (tæki + slöngur)</td>' + (ft.haedir.length > 1 ? ft.sl.map(function (n) { return '<td>' + n + '</td>'; }).join('') : '') + '<td>' + slSam + '</td></tr>' : '') + '</tbody></table>';
    // brunakerfið er oft af öðru blaði en aðaluppdrættinum (séruppdráttur rafhönnuðar, jafnvel eldri) — heimildin stendur þá á forsíðunni
    var bkH = (r.tki || []).filter(function (t) { return flokkur(t) === 'brunakerfi' && t.heimild && !/aðaluppdr/i.test(t.heimild); })[0];
    var bkLina = bkH ? '<p class="ath">Skynjarar og handboðar: ' + esc(String(bkH.heimild).replace(/.$/, '')) + '.</p>' : '';
    var till = (r.tki || []).filter(function (t) { return !t.upplysingar && /^Tillaga/i.test(t.heimild || ''); }).length;
    var tillLina = till ? '<p class="ath" style="color:#b71c1c"><b>' + till + ' handslökkvitæki eru TILLAGA</b> — ekki teiknuð á gildandi teikningu; staðfesta á staðnum.</p>' : '';
    var ath = (r.athugasemdir || []).filter(function (a) { return String(a).length <= 170; }).slice(0, 2).map(function (a) { return esc(a); }).join(' ');
    var adal = (myndir || []).filter(function (m) { return m && !m.bk; });
    var mynd1 = function (m) { return '<div class="fl"><img src="' + m.src + '" alt="' + esc(m.nafn) + '"></div>'; };
    var radir = [], k = 0;
    var oll_ha = adal.length >= 3 && adal.length <= 4 && adal.every(function (m) { return m.ar > 0.7; });
    if (oll_ha) { radir.push('<div class="fl-g" style="grid-template-columns:repeat(' + adal.length + ',minmax(0,1fr))">' + adal.map(mynd1).join('') + '</div>'); k = adal.length; }   // 3–4 há blöð (t.d. fjórar hæðir í stigahúsi) hlið við hlið — allt á einni síðu
    while (k < adal.length) {   // tvö há blöð (hlutfall > 0,7) hlið við hlið, breið blöð hvert undir öðru
      if (adal[k].ar > 0.7 && adal[k + 1] && adal[k + 1].ar > 0.7) { radir.push('<div class="fl-g" style="grid-template-columns:repeat(2,minmax(0,1fr))">' + mynd1(adal[k]) + mynd1(adal[k + 1]) + '</div>'); k += 2; }
      else { radir.push(mynd1(adal[k])); k++; }
    }
    var fl = ham === 'haedir' ? '' : radir.join('');
    return '<section class="fors"><div class="fors-h' + (ft.haedir.length > 5 ? ' fors-morg' : '') + '"><div class="fors-t"><h1>' + esc(r.heimilisfang || '') + ' — búnaður</h1>' +
      '<div class="und">Samantekt' + (gild && gild.dags ? ' úr gildandi teikningu (' + esc(dagsTexti(gild.dags)) + ')' : '') + ' — lesið úr skjalinu sjálfu · ' + esc(dags(r.created_at)) + '</div>' + tafla +
      tillLina + (ath ? '<p class="ath">' + ath + '</p>' : '') + bkLina + '</div>' + (hus ? '<div class="fors-m"><img src="' + esc(hus) + '" alt="Húsið"></div>' : '') + '</div>' + fl + '</section>' +
      (ham === 'haedir' ? adal.map(function (m) {
        return '<section class="hae"><h2>' + esc(r.heimilisfang || '') + ' — ' + esc(m.nafn) + (m.fj ? ' <small>' + esc(m.fj) + '</small>' : '') + '</h2><img src="' + m.src + '" alt="' + esc(m.nafn) + '"></section>';
      }).join('') : '');
  }

  /* ── PRENTA: sama efni og vistaða skýrslan — tafla, hæðirnar með auðkennum, textinn ──────────────────────────── */
  var PRENT_CSS = 'body{font:10pt/1.4 system-ui,Segoe UI,Arial,sans-serif;color:#1a1a1a;margin:0}h1{font:700 18pt Georgia,serif;margin:0}' +
        '.y{color:#b71c1c;font:600 8.5pt system-ui;letter-spacing:.08em;text-transform:uppercase}.haus{border-bottom:2.5px solid #b71c1c;padding-bottom:6px;margin-bottom:10px}' +
        'table{width:100%;border-collapse:collapse;font-size:9pt}th{background:#263238;color:#fff;text-align:left;padding:4px}td{border-bottom:1px solid #ddd;padding:3px 4px;vertical-align:top}' +
        'h2{font:700 13pt Georgia,serif;margin:14px 0 6px}h3{font-size:10pt;color:#7f0000;margin:8px 0 2px}p{margin:0 0 4px}.lyk{background:#fff3e0;border-left:3px solid #e65100;padding:3px 6px}' +
        '.mynd{break-inside:avoid;margin:10px 0;text-align:center}.mynd h2{text-align:left}.mynd img{max-width:100%;max-height:230mm;width:auto;height:auto;border:1px solid #ccc}small{color:#666}.dalkar{column-count:2;column-gap:7mm}' +
        '.fors{break-after:page}.fors-h{display:flex;gap:7mm;align-items:flex-start}.fors-t{flex:1 1 0;min-width:0}.fors-m{flex:0 0 35%}.fors-m img{width:100%;border:1px solid #888;display:block}' +
        '.fors h1{font:800 17pt system-ui,Segoe UI,Arial,sans-serif;margin:0 0 1mm}.fors .und{color:#666;font-size:8.5pt;margin-bottom:3mm}.sam{font-size:10pt;width:100%}.sam th{background:none;color:#111;border-bottom:2px solid #888;font-size:10pt;white-space:nowrap}.sam td{border:0;padding:2px 4px}.sam td:first-child{white-space:nowrap}.sam td i{display:inline-block;width:3.4mm;height:3.4mm;border-radius:50%;margin-right:2.2mm;vertical-align:-0.5mm}.sam tr.sl td{border-top:2px solid #888;font-weight:700;color:#b71c1c;font-size:10.5pt;padding-top:3px;white-space:nowrap}.sam td b{font-size:10.5pt}.fors-morg .fors-m{flex-basis:26%}.fors-morg .sam,.fors-morg .sam th{font-size:8pt}.fors-morg .sam th{white-space:normal}.fors-morg .sam td:first-child{white-space:normal}.sam-m,.sam-m th{font-size:9pt}.sam-m td,.sam-m th{padding:2px 3px}.sam-m th:not(:first-child),.sam-m td:not(:first-child){text-align:center}.sam tr.sl td:first-child{white-space:normal}.fors .ath{font-size:8pt;color:#555;margin:2mm 0 0}.fl{break-inside:avoid;margin-top:3mm}@page haed{size:A4 landscape;margin:9mm}.hae{page:haed;break-before:page;break-after:page}.hae h2{font:800 13pt system-ui,Segoe UI,Arial,sans-serif;margin:0 0 3mm}.hae h2 small{font:500 9pt system-ui;color:#666;margin-left:6px}.hae img{display:block;max-width:100%;max-height:178mm;width:auto;height:auto;margin:0 auto;border:1px solid #bbb}.fl-g{display:grid;gap:3mm;margin-top:3mm}.fl-g .fl{margin-top:0}.fl img{width:100%;border:1px solid #bbb;display:block}';

  // húsmyndin sem gagnaslóð — prentglugginn (about:blank) hleður ekki alltaf mynd af öðru léni áður en prentað er
  function husMynd() {
    var el = document.querySelector('#companies-main .co-banner img'), hus = el ? (el.currentSrc || el.src || '') : '';
    if (!hus) return Promise.resolve('');
    return fetch(hus).then(function (x) { return x.ok ? x.blob() : Promise.reject(); }).then(function (bl) {
      return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { res(hus); }; fr.readAsDataURL(bl); });
    }).then(function (d) { return d; }, function () { return hus; });
  }

  // prentað þegar allar myndir blaðsins eru afkóðaðar — fast 600 ms gat prentað auðan ramma með stórum teikningum
  function prentaThegarTilbuid(w) {
    var bida = Promise.all([].slice.call(w.document.images).map(function (i) { return i.decode ? i.decode().catch(function () {}) : null; }));
    Promise.race([bida, new Promise(function (res) { setTimeout(res, 15000); })]).then(function () {
      setTimeout(function () { try { w.focus(); w.print(); } catch (_) {} }, 300);
    });
  }

  function prenta(cid, r, ham) {
    var w = window.open('', '_blank');
    if (!w) { alert('Vafrinn lokaði glugganum — leyfðu sprettiglugga fyrir síðuna.'); return; }
    var husData = '';
    var husP = husMynd().then(function (d) { husData = d; });
    w.document.write('<!doctype html><meta charset="utf-8"><title>Búnaðargreining</title><p style="font:14px system-ui;padding:20px">Teikna hæðirnar…</p>');
    leturSnemma();
    // blöð greiningarinnar sjálfrar ef til (sér teikning), annars hæðir Teikningar
    var bl = blodin(r, true);
    (bl.length && ham !== 'haedir' ? Promise.resolve({ data: [{ haedir: bl }] }) : SB().from('teikning_bord').select('haedir').eq('company_id', cid).limit(1)).then(function (q) {
      var hs = (q && q.data && q.data[0] && q.data[0].haedir) || [];
      var tf = window.TeiknForskodun;
      // „hver hæð á sínu blaði": ALLAR hæðir hússins, líka þær sem greiningin las ekki (28.12.2026)
      if (ham === 'haedir') return teiknaHaedir(allarHaedir(r, hs), 3400, 0.8).then(function (L) {
        return husP.then(function () { return L.filter(function (x) { return x.src; }).map(function (x) { return { nafn: x.nafn, src: x.src, ar: x.ar, bk: false, fj: x.fj }; }); });
      });
      return Promise.all(hs.map(function (h) {
        if (!tf || !h.image_url) return null;
        var c = document.createElement('canvas');
        return tf.teikna(bl.length ? h : anUt(h), c, 2400).then(function () { return { nafn: h.nafn, src: c.toDataURL('image/png'), ar: c.height / (c.width || 1), bk: /brunakerfi/i.test(h.nafn || ''), fj: h.tki ? fjoldiTexti(h.tki) : '' }; }, function () { return null; });
      })).then(function (m) { return husP.then(function () { return m; }); });
    }).then(function (myndir) {
      iGlugga(w, greiningSkjal(cid, r, myndir, husData, ham), function () { return gamlaPrentHtml(r, myndir, husData, ham); }, 'búnaðargreining ' + cid);
    }).catch(function (e) { try { w.document.body.textContent = 'Villa: ' + ((e && e.message) || e); } catch (_) {} });
  }
  // Gamla útlitið, óbreytt (30.12.2026: fært orðrétt úr prenta() svo það geti tekið við þegar skjalasniðið vantar eða bregst).
  function gamlaPrentHtml(r, myndir, husData, ham) {
      var tki = syndTki(r);
      var linur = function (L) {
        return L.map(function (t) {
          return '<tr' + (t.upplysingar && flokkur(t) === 'slokkvibunadur' ? ' style="color:#888;font-style:italic"' : '') + '><td><b style="color:' + litur(t) + '">' + esc(t.audkenni || '') + '</b></td><td>' + esc(t.bunadur || '') + '</td><td>' + esc(t.haed || '') + '</td><td>' + esc(t.stadur || '') + '</td><td>' + esc(t.tegund || '') + '</td><td style="text-align:center">' + (t.upplysingar ? '' : '☐') + '</td></tr>';
        }).join('');
      };
      var haus = '<table><thead><tr><th>Merki</th><th>Búnaður</th><th>Hæð</th><th>Staðsetning</th><th>Tegund</th><th>Uppsett</th></tr></thead><tbody>';
      var rod = linur(tki.filter(function (t) { return flokkur(t) === 'slokkvibunadur'; }));
      // Útgangarnir fá engan textalista í prentun (Agnar 10.12.2026: „taka textann út með útgangar"): þeir sjást á teikningunum og í yfirlitstöflunni
      var bk = tki.filter(function (t) { return flokkur(t) === 'brunakerfi'; });
      var SKYNJ = /^(Reykskynjari|Hitaskynjari|Brunahandboði)$/;
      // brunakerfið: stakir hlutir (stjórnstöð, útstöð …) í línum, skynjarar/handboðar talin eftir hæð — ekki 70 línur
      var bkTal = {}; bk.filter(function (t) { return SKYNJ.test(t.bunadur || ''); }).forEach(function (t) { var k = t.haed + '|' + t.bunadur; bkTal[k] = (bkTal[k] || 0) + 1; });
      var bkHtml = bk.length ? '<h2>Brunaviðvörunarkerfi</h2>' + (bk.some(function (t) { return !SKYNJ.test(t.bunadur || ''); }) ? haus + linur(bk.filter(function (t) { return !SKYNJ.test(t.bunadur || ''); })) + '</tbody></table>' : '') +
        (Object.keys(bkTal).length ? '<table style="margin-top:6px"><thead><tr><th>Hæð</th><th>Búnaður</th><th>Fjöldi á teikningu</th></tr></thead><tbody>' + Object.keys(bkTal).sort().map(function (k) {
          return '<tr><td>' + esc(k.split('|')[0]) + '</td><td>' + esc(k.split('|')[1]) + '</td><td>' + bkTal[k] + '</td></tr>';
        }).join('') + '</tbody></table><small>' + esc((bk.find(function (t) { return SKYNJ.test(t.bunadur || ''); }) || {}).heimild || '') + '</small>' : '') : '';
      var html = '<!doctype html><html lang="is"><head><meta charset="utf-8"><title>Búnaðargreining — ' + esc(r.heimilisfang || '') + '</title><style>' +
        '@page{size:A4;margin:14mm}' + PRENT_CSS +
        '</style></head><body>' + forsidaHtml(r, myndir, husData, ham) + '<div class="haus"><div class="y">Búnaðargreining · brunavarnir og staðsetning búnaðar</div><h1>' + esc(r.heimilisfang || '') + '</h1><small>' +
        esc(dags(r.created_at)) + ' · ' + esc(hofundur(r.af)) + ' · ' + (r.stada === 'yfirfarin' ? 'Yfirfarin' : 'Tillaga') + '</small></div>' +
        (rod ? haus + rod + '</tbody></table>' : '') +
        bkHtml +
        ((r.athugasemdir || []).length ? '<h2>Athugasemdir</h2><ul>' + r.athugasemdir.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' : '') +
        (myndir || []).filter(function (m) { return m && m.bk; }).map(function (m) { return '<div class="mynd"><h2>' + esc(m.nafn) + '</h2><img src="' + m.src + '"></div>'; }).join('') +
        (r.texti || []).map(function (t) {
          return '<h2>' + esc(t.titill || '') + '</h2><div class="dalkar">' + (t.kaflar || []).map(function (k) {
            return (k.fyrirsogn ? '<h3>' + esc(k.fyrirsogn) + '</h3>' : '') + String(k.texti || '').split('\n').map(function (p) { return '<p' + (k.lykill ? ' class="lyk"' : '') + '>' + esc(p) + '</p>'; }).join('');
          }).join('') + '</div><small>' + esc(t.heimild || '') + '</small>';
        }).join('') +
        '<p style="margin-top:14px"><small>Staðsetningar lesnar af samþykktum aðaluppdráttum og eru leiðbeinandi; endanlegt samþykki brunavarna er hjá hönnuði og slökkviliði.</small></p>' +
        '</body></html>';
      return html;
  }

  /* ── VINNUBLAÐ: 3 HÆÐIR Á BLAÐI (Agnar 10.12.2026, Bríetartún 9–11: „3 hæðir á blaði" og „en koma bara 2 hæðir")
   * Allar hæðir Teikningar í sinni röð; hæð sem greiningin las fær blað greiningarinnar (sama heiti), hinar teikninguna
   * eins og hún er — svo prófíll með greiningu á tveimur hæðum prentar samt allt húsið. */
  function haedNafn(n) { return String(n || '').split(' — ')[0].trim(); }
  function allarHaedir(r, bord) {
    var bl = blodin(r, true), notad = {};
    var blad = function (b) { notad[b.id] = 1; return { h: b, nafn: haedNafn(b.nafn), undir: String(b.nafn || '').split(' — ').slice(1).join(' — ') }; };
    var ut = (bord || []).filter(function (h) { return h && h.image_url && !/brunakerfi|snið|útlit|^rangt hús/i.test(h.nafn || ''); }).map(function (h) {
      var b = bl.filter(function (x) { return !notad[x.id] && haedNafn(x.nafn) === haedNafn(h.nafn); })[0];
      return b ? blad(b) : { h: anUt(h), nafn: haedNafn(h.nafn), undir: bl.length ? 'ekki hluti greiningarinnar' : '' };
    });
    bl.forEach(function (b) { if (!notad[b.id]) ut.push(blad(b)); });
    return ut;
  }
  function skradTaeki(rows) {
    var n = {};
    (rows || []).forEach(function (u) { if (!/urelt|úrelt|eytt|ónýt/i.test(u.status || '')) { var k = u.type || 'Óþekkt'; n[k] = (n[k] || 0) + 1; } });
    return Object.keys(n).sort().map(function (k) { return k + ' ' + n[k]; }).join(' · ');
  }
  var VB_CSS = '@page{size:A4 landscape;margin:9mm}body{font:9pt/1.35 system-ui,Segoe UI,Arial,sans-serif;color:#111;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.skrad{margin:4mm 0 0;font-size:11pt}.blad{height:190mm;overflow:hidden;break-before:page}' +
    '.bh{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #b71c1c;padding-bottom:1mm;margin-bottom:2mm;font:800 11pt system-ui,Segoe UI,Arial,sans-serif}.bh small{font:500 8pt system-ui;color:#555}' +
    '.dalkar3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4mm}.dalkur{min-width:0}' +
    '.dalkur h2{font:800 12pt system-ui,Segoe UI,Arial,sans-serif;margin:0;white-space:nowrap}.dalkur h2 small{font:500 8pt system-ui;color:#555;margin-left:2mm}' +
    '.dalkur .u{font-size:7.5pt;color:#555;height:3.8mm;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.teikn{height:120mm;display:flex;align-items:center;justify-content:center;border:1px solid #aaa}.teikn img{max-width:100%;max-height:100%;display:block}.teikn span{color:#888}' +
    'table.vb{width:100%;border-collapse:collapse;margin-top:2mm;font-size:8pt;table-layout:fixed}.vb th,.vb td{border:1px solid #888;height:5.4mm;padding:0 1.5mm;text-align:left;vertical-align:middle;color:#111}.vb th{background:#eee;font-weight:700}' +
    '.annad{border-bottom:1px solid #888;height:6.5mm;font-size:8pt;display:flex;align-items:flex-end}';
  var VB_RADIR = ['Léttvatn', 'Duft', 'CO₂', 'Slöngukefli', 'Reykskynjari'];
  function vinnubladHtml(r, haedir, hus, skrad) {
    // blaðið nær yfir allt húsið: svigi greiningarinnar („(… kjallari og jarðhæð)") á ekki heima í fyrirsögninni
    r = Object.assign({}, r, { heimilisfang: String(r.heimilisfang || '').replace(/\s*\([^()]*\)\s*$/, '') });
    var dags0 = dags(new Date().toISOString()), blod = Math.ceil(haedir.length / 3), sidur = '';
    var vb = '<table class="vb"><colgroup><col style="width:29%"><col style="width:14%"><col style="width:10%"><col></colgroup><tr><th>Búnaður</th><th>Fjöldi</th><th>✓</th><th>Athugasemd</th></tr>' +
      VB_RADIR.map(function (n) { return '<tr><td>' + n + '</td><td></td><td></td><td></td></tr>'; }).join('') + '</table>';
    for (var i = 0; i < haedir.length; i += 3) {
      sidur += '<section class="blad"><div class="bh"><span>' + esc(r.heimilisfang || '') + '</span><small>Dags. skoðunar: ____________ · Skoðað af: ____________ · blað ' + (i / 3 + 1) + ' af ' + blod + '</small></div><div class="dalkar3">' +
        haedir.slice(i, i + 3).map(function (x) {
          return '<div class="dalkur"><h2>' + esc(x.nafn) + (x.fj ? '<small>' + esc(x.fj) + '</small>' : '') + '</h2><div class="u">' + esc(x.undir || '') + '</div>' +
            '<div class="teikn">' + (x.src ? '<img src="' + x.src + '" alt="' + esc(x.nafn) + '">' : '<span>Teikningin náðist ekki</span>') + '</div>' + vb + '<div class="annad">Annað:</div><div class="annad"></div></div>';
        }).join('') + '</div></section>';
    }
    return '<!doctype html><html lang="is"><head><meta charset="utf-8"><title>Vinnublað — ' + esc(r.heimilisfang || '') + '</title><style>' + PRENT_CSS + VB_CSS + '.fors{break-after:auto}</style></head><body>' +
      forsidaHtml(r, [], hus, 'haedir', haedir.map(function (x) { return x.nafn; })) +
      '<p class="skrad"><b>Skráð tæki á staðnum í kerfinu:</b> ' + (skrad ? esc(skrad) : 'engin') + '</p><p class="skrad" style="font-size:8pt;color:#555">Vinnublað prentað ' + esc(dags0) + '. Merkin á teikningunum eru ' + (r.stada === 'yfirfarin' ? 'yfirfarin greining' : 'tillaga úr aðaluppdráttum') + ' — staðfesta á staðnum.</p>' +
      sidur + '</body></html>';
  }
  /* ── VINNUBLAÐ: EIN HÆÐ Á BLAÐI (Agnar 28.12.2026, Tjarnarvellir 3: „get ekki prentað almennilegt blað með eina hæð á hverju blaði")
   * A4 þversum. Teikningin fær eins mikið pláss og hún getur nýtt: breið hæð (hótelgangur) fyllir breiddina og taflan er undir,
   * hærri hæð fyllir hæðina og taflan er við hliðina. Auðar línur fylla afganginn svo skrifa megi hvert tæki. Mál í mm. */
  var BL = { b: 279, h: 177, bil: 4, hlid: 74, undir: 56, lina: 5.6 };
  function uppsetning(ar) {
    var bH = Math.min(BL.b - BL.bil - BL.hlid, BL.h / ar), bU = Math.min(BL.b, (BL.h - BL.undir) / ar), hlid = bH >= bU, b = hlid ? bH : bU;
    return { hlid: hlid, b: b, h: b * ar, taflaB: hlid ? BL.b - BL.bil - b : BL.b, taflaH: hlid ? BL.h : BL.h - b * ar - 2 };
  }
  // tækin á hæðinni: listi greiningarinnar, annars merkin á Teikningu
  function taekiHaedar(x, units) {
    var L = x.h.tki ? x.h.tki.filter(function (t) { return flokkur(t) === 'slokkvibunadur'; }).map(function (t) {
      return { nr: t.audkenni, nafn: t.tegund || t.bunadur, stadur: t.stadur, k: kindAf(t) };
    }) : (x.h.markers || []).filter(function (m) { return m && m.sign !== 'ut' && m.takn !== 'ut' && m.kind !== 'sign'; }).map(function (m) {
      var u = units[String(m.unitId)], b = bunadurMerkis(m, u);
      return { nr: m.audkenni, nafn: (u && u.type) || m.tegund || b[0], stadur: m.stadur, k: b[2] === 'BS' ? 'bs' : b[2] === 'S' ? 'sl' : 'an', bk: b[1] === 'brunakerfi' };
    }).filter(function (t) { return !t.bk; });
    return L;
  }
  function haedarBlad(x, r, nr, alls, units, skrad) {
    var U = uppsetning(x.ar || 0.7), L = taekiHaedar(x, units);
    var tal = '<table class="vb"><colgroup><col style="width:40%"><col style="width:18%"><col style="width:12%"><col></colgroup><tr><th>Búnaður</th><th>Fjöldi</th><th>✓</th><th>Athugasemd</th></tr>' +
      VB_RADIR.map(function (n) { return '<tr><td>' + n + '</td><td></td><td></td><td></td></tr>'; }).join('') + '</table>';
    var rum = Math.max(3, Math.floor((U.hlid ? U.taflaH - (VB_RADIR.length + 1) * BL.lina - 4 : U.taflaH - 1) / BL.lina) - 1);
    // fleiri tæki en komast fyrir: listinn heldur áfram á næsta blaði, engu sleppt
    var rod = function (t) { return '<tr><td><b style="color:' + (LITUR_K[t.k] || '#111') + '">' + esc(t.nr || '•') + '</b></td><td>' + esc([t.nafn, t.stadur].filter(Boolean).join(' — ')) + '</td><td></td><td></td></tr>'; };
    var listi = function (hluti, linur) {
      return '<table class="vb vb-l"><colgroup><col style="width:9mm"><col><col style="width:7mm"><col style="width:' + (U.hlid ? '22%' : '30%') + '"></colgroup><tr><th>Nr.</th><th>Tæki og staður</th><th>✓</th><th>' + (U.hlid ? 'Ath.' : 'Athugasemd') + '</th></tr>' + hluti.map(rod).join('') +
        new Array(Math.max(0, linur - hluti.length) + 1).join('<tr><td></td><td></td><td></td><td></td></tr>') + '</table>';
    };
    // langur staður brotnar í línur og þarf meira en eina línu: metið af stafafjölda dálksins
    var stafir = Math.max(14, Math.floor((U.hlid ? (U.taflaB - 16) * 0.72 : (U.taflaB * 0.64 - 16) * 0.68) / 1.45));
    var haed = function (t) { return Math.max(1, Math.ceil(([t.nafn, t.stadur].filter(Boolean).join(' — ').length + 1) / stafir) * 0.66); };
    var fyrst = [], notad = 0, i = 0;
    for (; i < L.length && notad + haed(L[i]) <= rum; i++) { fyrst.push(L[i]); notad += haed(L[i]); }
    var haus = function (vidb) {
      return '<div class="bh bh1"><span>' + esc(x.nafn) + '<small>' + esc([r.heimilisfang, vidb || x.fj].filter(Boolean).join(' · ')) + '</small></span><small>Dags. skoðunar: ____________ · Skoðað af: ____________ · blað ' + nr + ' af ' + alls + '</small></div>';
    };
    var mynd = '<div class="t1" style="width:' + U.b.toFixed(1) + 'mm;height:' + U.h.toFixed(1) + 'mm">' + (x.src ? '<img src="' + x.src + '" alt="' + esc(x.nafn) + '">' : '<span>Teikningin náðist ekki</span>') + '</div>';
    var ut = '<section class="blad blad1">' + haus() + '<div class="' + (U.hlid ? 'vid' : 'undir') + '">' + mynd +
      '<div class="toflur" style="width:' + U.taflaB.toFixed(1) + 'mm">' + tal + listi(fyrst, fyrst.length + Math.floor(rum - notad)) + '</div></div>' +
      (skrad ? '<div class="sk1">Skráð á staðnum í kerfinu, allar hæðir: ' + esc(skrad) + '</div>' : '') + '</section>';
    for (; i < L.length; i += 28) ut += '<section class="blad blad1">' + haus('tækjalisti, framhald') + listi(L.slice(i, i + 28), Math.min(28, L.length - i)) + '</section>';
    return ut;
  }
  function vinnublad1Html(r, haedir, hus, skrad, units) {
    r = Object.assign({}, r, { heimilisfang: String(r.heimilisfang || '').replace(/\s*\([^()]*\)\s*$/, '') });
    return '<!doctype html><html lang="is"><head><meta charset="utf-8"><title>Vinnublað — ' + esc(r.heimilisfang || '') + '</title><style>' + PRENT_CSS + VB_CSS + VB1_CSS + '</style></head><body>' +
      haedir.map(function (x, i) { return haedarBlad(x, r, i + 1, haedir.length, units, skrad); }).join('') + '</body></html>';
  }
  var VB1_CSS = '.blad1{position:relative;height:191mm}.blad1:first-child{break-before:auto}.bh1{height:9mm;box-sizing:border-box;align-items:flex-end}.bh1 span{font-size:15pt;line-height:1}.bh1 span small{font-size:9.5pt;margin-left:3mm}' +
    '.t1{display:flex;align-items:center;justify-content:center;flex:none}.t1 img{width:100%;height:100%;object-fit:contain;display:block}.t1 span{color:#888}' +
    '.vid{display:flex;gap:4mm;align-items:flex-start}.vid table.vb:first-child{margin-top:0}.undir .toflur{display:grid;grid-template-columns:minmax(0,34fr) minmax(0,64fr);gap:4mm;align-items:start}' +
    '.vb-l td{line-height:1.15}.vb tr{height:5.6mm}.vb th,.vb td{height:auto;box-sizing:border-box}.sk1{position:absolute;left:0;bottom:0;font-size:7.5pt;color:#555}';

  // Hæðirnar teiknaðar ein í einu: 15 stórir strigar samtímis sprengja minnið í síma
  function teiknaHaedir(haedir, px, merkiK) {
    var tf = window.TeiknForskodun, simi = window.TeiknLett && TeiknLett.simi && TeiknLett.simi();
    return haedir.reduce(function (rod, x) {
      return rod.then(function () {
        x.fj = x.h.tki ? fjoldiTexti(x.h.tki) : '';
        if (!tf || !x.h.image_url) return null;
        // ÚT-númerin sleppt á vinnublaðinu: enginn listi vísar í þau og þau þrengja að tækjunum, græna skiltið stendur
        var h = Object.assign({}, x.h, { markers: (x.h.markers || []).map(function (m) {
          return /^útgang/i.test(m.tegund || '') || m.sign === 'ut' || m.takn === 'ut' ? Object.assign({}, m, { audkenni: null }) : m;
        }) });
        // skorin hæð er aðeins hluti blaðsins: blaðið teiknað það stórt að hæðin sjálf fái px díla (mest 6000, í síma 3600)
        var f = h.frum || {}, sk = h.skurdur, hluti = sk && sk.w > 8 && f.b > 0 ? Math.max(sk.w, sk.h) / Math.max(f.b, f.h || 0) : 1;
        var hlid = px > 2400 ? Math.min(simi ? 3600 : 6000, Math.round(px / Math.max(0.2, hluti))) : 0;
        var c = document.createElement('canvas');
        return tf.teikna(h, c, simi ? Math.min(px, 2600) : px, merkiK, hlid).then(function () { x.ar = c.height / (c.width || 1); x.src = c.toDataURL('image/jpeg', 0.88); c.width = c.height = 1; }, function () {});
      });
    }, Promise.resolve()).then(function () { try { if (tf && tf.losaStora) tf.losaStora(); } catch (_) {} return haedir; });
  }
  function prentaVinnublad(cid, r, aBladi) {   // aBladi: 1 = ein hæð á blaði, 3 = þrjár
    var w = window.open('', '_blank');
    if (!w) { alert('Vafrinn lokaði glugganum — leyfðu sprettiglugga fyrir síðuna.'); return; }
    w.document.write('<!doctype html><meta charset="utf-8"><title>Vinnublað</title><p style="font:14px system-ui;padding:20px">Teikna hæðirnar…</p>');
    leturSnemma();
    Promise.all([
      SB().from('teikning_bord').select('haedir').eq('company_id', cid).limit(1),
      SB().from('uttaeki').select('id,type,status').eq('fyrirtaeki_id', cid).limit(1000),
      aBladi === 1 ? '' : husMynd()
    ]).then(function (rs) {
      if (rs[0].error) throw rs[0].error;
      var bord = allarHaedir(r, (rs[0].data && rs[0].data[0] && rs[0].data[0].haedir) || []);
      var units = {}; ((!rs[1].error && rs[1].data) || []).forEach(function (u) { units[String(u.id)] = u; });
      return teiknaHaedir(bord, aBladi === 1 ? 3400 : 2200, aBladi === 1 ? 0.8 : 1.7).then(function (haedir) {
        if (!haedir.some(function (h) { return !!h.src; })) throw new Error('Engin teikning hlóðst. Reyndu aftur þegar teikningin er tiltæk.');
        var skrad = rs[1].error ? '' : skradTaeki(rs[1].data);
        iGlugga(w, vinnubladSkjal(cid, r, haedir, rs[2], skrad, units, aBladi), function () { return aBladi === 1 ? vinnublad1Html(r, haedir, rs[2], skrad, units) : vinnubladHtml(r, haedir, rs[2], skrad); }, 'vinnublað ' + cid);
      });
    }).catch(function (e) { try { w.document.body.textContent = 'Villa: ' + ((e && e.message) || e); } catch (_) {} });
  }

  /* ══ NÝTT ÚTLIT: SKJALASNIÐ (604) — 30.12.2026 ════════════════════════════════════════════════════════════════════════════
   * Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum". Búnaðargreiningin og vinnublöðin tvö eru
   * smíðuð í sama útliti og önnur skjöl kerfisins. EFNIÐ er það sama og gömlu smiðirnir skrifa: sömu föll telja og sömu skilyrði ráða.
   * Gömlu smiðirnir standa óbreyttir og taka við þegar sniðið vantar, neyðarrofinn (app_settings.skjalasnid.gamalt) er á, smíðin
   * bregst eða efnið kemst ekki á blað.
   * Skjalið fer í SAMA glugga og áður, ekki í falinn prentramma (Skjalasnid.prenta): glugginn verður að opnast við smellinn sjálfan
   * (sprettigluggavörn), og skýrslusmiður Turbo (.claude/skills/arnold/scripts/bunadargreining) bíður eftir glugganum, eftir töflu eða
   * p.ath í honum, og býr til PDF-ið í Viðhengjum úr honum. Vistaða PDF-ið fær því nýja útlitið um leið og prentunin. */
  function snid() { try { var SN = window.Skjalasnid; return SN && SN.virkt() ? SN : null; } catch (_) { return null; } }
  function skraBrest(hvad, e) {
    var t = hvad + ': ' + String((e && e.message) || e).slice(0, 160);
    try { if (window.logProblem) window.logProblem('skjalasnid_smidi_brast', t); else console.warn('skjalasnid_smidi_brast: ' + t); } catch (_) {}
  }
  // Letrið fellt inn í skjalið (602 sækir það einu sinni og geymir): prentglugginn þarf þá ekki netið, og skýrslusmiðurinn, sem bíður
  // aðeins 1,5 sek. eftir að myndirnar eru komnar, fær rétt letur. Sótt strax við smellinn, á meðan hæðirnar eru teiknaðar.
  function leturSnemma() {
    try { var B = window.BrunavarnaSamningur; return snid() && B && B.leturInnfellt ? Promise.resolve(B.leturInnfellt()).then(function (l) { return l || ''; }, function () { return ''; }) : Promise.resolve(''); }
    catch (_) { return Promise.resolve(''); }
  }

  // Stílar sem sniðið á ekki sjálft (forskeyti bg-): litadoppa, hakreitur, myndreitir, skriflínur, þriggja dálka röð og textatöflur.
  var BG_CSS =
    '.kort>.tf:first-child th:first-child{border-top-left-radius:4px}.kort>.tf:first-child th:last-child{border-top-right-radius:4px}' +
    '.kort>.tf:last-child tbody tr:last-child td:first-child{border-bottom-left-radius:7px}.kort>.tf:last-child tbody tr:last-child td:last-child{border-bottom-right-radius:7px}' +
    '.bg-d{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px}' +
    '.tf.bg-thr th,.tf.bg-thr td{padding-left:4px;padding-right:4px}.tf.bg-thr th:first-child,.tf.bg-thr td:first-child{padding-left:16px}.tf.bg-thr th{white-space:normal;letter-spacing:.02em}' +
    '.tf .da td{font-style:italic}' +
    '.bg-bx{display:inline-block;width:14px;height:14px;border:1.5px solid #0b2851;border-radius:4px;background:#fff;vertical-align:-3px}' +
    '.bg-r{display:grid;gap:12px}.bg-r>*{min-width:0}' +
    // myndreitur: myndin fyllir reitinn án þess að skekkjast eða skerast (contain), svo merkin standa á sama stað á teikningunni
    // heiti hæðarinnar í horni teikningarinnar á forsíðunni: annars sést ekki hvaða hæð hver mynd er
    '.bg-midi{position:absolute;left:6px;top:6px;padding:1px 8px;border-radius:5px;background:#0b1c3d;color:#fff;font-size:10.5px;font-weight:600;line-height:1.6}' +
    '.bg-m{position:relative;background:#fff;border:1px solid #cdd9ea;border-radius:8px;box-shadow:0 1px 3px rgba(8,30,65,.07);overflow:hidden}' +
    '.bg-mi{position:relative;margin:10px 12px 8px;border:1px solid #d6e0ef;border-radius:7px;background:#fff;overflow:hidden}' +
    '.bg-m>img,.bg-mi>img{position:absolute;left:6px;top:6px;width:calc(100% - 12px);height:calc(100% - 12px);object-fit:contain}' +
    '.bg-m.bg-n{padding:6px}.bg-m.bg-n>img{position:static;display:block;width:100%;height:auto;max-height:300px}' +
    '.bg-tom{display:flex;align-items:center;justify-content:center;border:1.5px dashed #b9c8de;background:#f6faff;box-shadow:none;color:#6b7a95;font-size:11.5px}' +
    // reitur sem tekur það pláss sem eftir er á síðunni; hann skreppur ekki saman, svo sniðið sér ef efnið kemst ekki fyrir
    'main>.bg-vex{flex:1 0 auto}' +
    '.bg-r3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.bg-r3>.kort{display:flex;flex-direction:column;min-width:0}.bg-r3>.kort>*{flex:none}.bg-r3>.kort>.bg-mi{flex:1 0 auto;min-height:150px}' +
    '.bg-u{padding:5px 16px 0;font-size:10.5px;color:#4a5b7a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.bg-st{display:flex;flex-direction:column;gap:calc(7px + 7px*var(--k));min-width:0}.bg-st>.kort:last-child{flex:1 0 auto}' +
    '.bg-st>.kort:last-child,.bg-jafn>.kort{display:flex;flex-direction:column}.bg-st>.kort:last-child>.tf,.bg-jafn>.kort>.tf{flex:1 0 auto}.bg-jafn{align-items:stretch}' +
    '.tf.bg-rit td{height:calc(22px + 4px*var(--k));border-right:1px solid #e3ebf6;overflow-wrap:anywhere}.tf.bg-rit td:last-child{border-right:0}.tf.bg-rit td:first-child b{white-space:nowrap}' +
    '.bg-lin{margin:0 16px;height:calc(21px + 4px*var(--k));border-bottom:1px solid #9aa6ba;display:flex;align-items:flex-end;padding-bottom:2px;color:#4a5b7a;font-size:11.5px}' +
    // athugasemdir og brunavarnatexti standa í töflu með einni röð á málsgrein: sniðið skiptir korti milli síðna á línumörkum töflu
    '.tf.bg-li td{border-bottom:0;position:relative;padding:calc(1.5px + 1.5px*var(--k)) 16px calc(1.5px + 1.5px*var(--k)) 31px;overflow-wrap:anywhere}' +
    '.tf.bg-li td::before{content:"";position:absolute;left:18px;top:calc(7px + 1.5px*var(--k));width:5px;height:5px;border-radius:50%;background:#ff6702}' +
    '.tf.bg-li tr:first-child td{padding-top:calc(7px + 3px*var(--k))}.tf.bg-li tr:first-child td::before{top:calc(12.5px + 3px*var(--k))}.tf.bg-li tr:last-child td{padding-bottom:calc(9px + 3px*var(--k))}' +
    '.tf.bg-tx td{border-bottom:0;padding:1.5px 16px 2.5px;line-height:1.45;overflow-wrap:anywhere}' +
    '.tf.bg-tx .fy td{padding:calc(6px + 2px*var(--k)) 16px 0;color:#0b1c3d;font-weight:600;font-size:12px;letter-spacing:0;text-transform:none;border-bottom:0}' +
    '.tf.bg-tx tr:first-child td{padding-top:calc(7px + 3px*var(--k))}.tf.bg-tx tr:last-child td{padding-bottom:calc(8px + 3px*var(--k))}' +
    '.tf.bg-tx .bg-lyk td{background:#fff4ea;box-shadow:inset 3px 0 0 #ff6702}';
  var BG_BX = '<i class="bg-bx"></i>', BG_AUTT = '<span class="autt"></span>';
  // Breidd efnisins á síðu í dílum (96 á tommu): upprétt 794 − 2 × 40, langsnið 1123 − 2 × 40.
  var BG_B = { u: 714, l: 1043 };
  // Mál forsíðunnar (upprétt, k = 0,7), mæld í vafra 30.12.2026: hæð efnisflatar með einnar línu titli, aukalína í titli, og hlutar
  // samantektarkortsins (rammi, inngangslína, töfluhaus í einni og tveimur línum, röð, samtöluröð, smáletur). Stafabreiddir eru meðaltöl.
  // framhald: efnisflötur framhaldssíðu (enginn titill). Notað til að ÁÆTLA hvað kemst á hverja síðu; sniðið (604) mælir svo
  // raunverulega og færir á næstu síðu ef áætlunin brást. minnst / minnstFl: minnsti kvarði teikninga á einni síðu / á fleiri síðum.
  var NF = { efni: 955, titill: 31, kort: 5, inn: 18.2, lina: 16.2, th: 27, th2: 41.1, rod: 29.1, al: 32.7, alAuka: 12.1, sm: 18.1, smL: 15.2, bil: 11.9, lok: 43.4, hus: 180,
    stafur: 6.9, smStafur: 5.9, thStafur: 7.4, h1Stafur: 16, h1Breidd: 393, minnst: 0.62, framhald: 1010, minnstFl: 0.8 };

  // Teikningin er sama myndin (gagnaslóð) og gamla skjalið ber: merkin eru bökuð í hana. Reiturinn fær fasta hæð, reiknaða af hlutfalli
  // myndarinnar, svo sniðið geti raðað á síður áður en myndin er afkóðuð.
  function myndReitur(src, alt, still, kl, midi) { return '<div class="bg-m' + (kl ? ' ' + kl : '') + '"' + (still ? ' style="' + still + '"' : '') + '><img src="' + src + '" alt="' + esc(alt || '') + '">' + (midi && alt ? '<span class="bg-midi">' + esc(alt) + '</span>' : '') + '</div>'; }
  function reitHaed(breidd, ar, hamark) { return Math.max(120, Math.min(hamark, Math.round((breidd - 14) * (ar > 0 ? ar : 0.7)) + 14)); }

  // Samantektin (fjöldi á hæð og í heild) í einu korti. Sama talning og sömu línur og forsidaHtml(); allarH: hæðir vinnublaðsins, stytt heiti.
  function nySamantekt(SN, r, allarH, breidd, mat) {
    var e = SN.esc, ft = fjoldaTafla(r, allarH), gild = (r.heimildir || []).filter(function (h) { return h.gildir !== false; })[0];
    var margar = ft.haedir.length > 1, slSam = ft.sl.reduce(function (a, b) { return a + b; }, 0), tafla, hausar = [], lengdir = [];
    var n = margar ? ft.haedir.length : 0, dalkur = Math.max(38, Math.min(104, Math.floor((breidd - 238) / (n + 1))));
    if (!ft.rod.length) tafla = '<p class="inn ath">Enginn slökkvibúnaður fannst á teikningunum.</p>';
    else {
      // hæðadálkarnir jafnbreiðir; margar hæðir þrengja þá svo taflan komist á blaðið
      var breiddir = [''], j;
      for (j = 0; j <= n; j++) breiddir.push(dalkur + 'px');
      hausar = margar ? ft.haedir.map(function (h) { return allarH ? String(h).replace(/ hæð$/, '').replace(/^Kjallari/, 'Kj.') : String(h); }) : [];
      var radir = ft.rod.map(function (x) {
        return [{ h: '<i class="bg-d" style="background:' + x.litur + '"></i><b>' + e(x.nafn) + '</b>' }].concat(margar ? x.tal.map(function (t) { return t ? String(t) : '–'; }) : [], [{ h: '<b>' + x.sam + '</b>' }]);
      });
      if (slSam) radir.push({ kl: 'al', c: ['Slökkvibúnaður (tæki + slöngur)'].concat(margar ? ft.sl.map(function (t) { return String(t); }) : [], [{ h: '<span class="sx">' + slSam + '</span>' }]) });
      tafla = SN.tafla(['Búnaður'].concat(hausar.map(function (h) { return [h, 'c']; }), [['Samtals', 'c']]), radir, { kl: dalkur < 84 ? 'bg-thr' : '', breiddir: breiddir });
    }
    var linur = [], till = (r.tki || []).filter(function (t) { return !t.upplysingar && /^Tillaga/i.test(t.heimild || ''); }).length;
    if (till) { linur.push('<span class="ek">' + till + ' handslökkvitæki eru TILLAGA</span> — ekki teiknuð á gildandi teikningu; staðfesta á staðnum.'); lengdir.push(90); }
    var ath = (r.athugasemdir || []).filter(function (a) { return String(a).length <= 170; }).slice(0, 2).map(function (a) { return e(a); }).join(' ');
    if (ath) { linur.push(ath); lengdir.push(ath.length); }
    // brunakerfið er oft af öðru blaði en aðaluppdrættinum: heimildin stendur þá á forsíðunni (sama regla og áður)
    var bkH = (r.tki || []).filter(function (t) { return flokkur(t) === 'brunakerfi' && t.heimild && !/aðaluppdr/i.test(t.heimild); })[0];
    if (bkH) { linur.push('Skynjarar og handboðar: ' + e(String(bkH.heimild).replace(/.$/, '')) + '.'); lengdir.push(25 + String(bkH.heimild).length); }
    var und = 'Samantekt' + (gild && gild.dags ? ' úr gildandi teikningu (' + dagsTexti(gild.dags) + ')' : '') + ' — lesið úr skjalinu sjálfu · ' + dags(r.created_at);
    if (mat) {   // áætluð hæð kortsins í dílum: línufjöldi texta metinn af stafafjölda
      var tb = Math.max(120, breidd - 32), lin = function (stafir, st) { return Math.max(1, Math.ceil(stafir * st / tb)); };
      var h = NF.kort + NF.inn + lin(und.length, NF.stafur) * NF.lina;
      if (!ft.rod.length) h += NF.inn + NF.lina;
      else {
        var brotinn = hausar.some(function (t) { return t.indexOf(' ') > 0 && t.length * NF.thStafur > dalkur - (dalkur < 84 ? 8 : 32); });
        h += (brotinn ? NF.th2 : NF.th) + ft.rod.length * NF.rod + (slSam ? NF.al + (31 * NF.stafur + 32 > breidd - (n + 1) * dalkur ? NF.alAuka : 0) : 0);
      }
      if (linur.length) h += NF.sm + lengdir.reduce(function (a, b) { return a + lin(b, NF.smStafur); }, 0) * NF.smL;
      mat.h = h;
    }
    return SN.kort('', '<p class="inn">' + e(und) + '</p>' + tafla + (linur.length ? '<div class="sm" style="padding-top:7px">' + linur.join('<br>') + '</div>' : ''));
  }

  // Myndaraðir forsíðunnar. Grunnurinn er sömu reglur og áður: tvö há blöð (hlutfall > 0,7) hlið við hlið, breið blöð hvert undir öðru
  // í fullri breidd, 3–4 há í einni röð. Tvennt bætist við í nýja útlitinu, svo síðan standi ekki hálfauð með smáar teikningar:
  //  · há blöð fara tvö og tvö í stað 3–4 í röð þegar þau komast þannig á fyrstu síðuna. Séu þau oddatala (þrjú eða fleiri) tekur
  //    húsmyndin auða sætið (húsið og fyrsta hæðin saman, eins og á prufusíðunni), og án húsmyndar stendur síðasta háa blaðið í
  //    hálfri breidd eins og hin. Annars stendur húsmyndin við hlið samantektarinnar eins og áður.
  //  · vanti lítið upp á að allar raðirnar komist á fyrstu síðuna (kvarði ≥ 0,62) eru þær lækkaðar jafnt svo þær geri það.
  //  · komist þær ekki á eina síðu eru þær lækkaðar jafnt, mest um fimmtung, ef það sparar heila síðu (sex breið blöð: 2 + 4 í stað
  //    2 + 3 + 1, þar sem síðasta blaðið stóð eitt á annars auðri síðu).
  // laust(husVidHlid): áætluð laus hæð á fyrstu síðunni undir samantektinni.
  function nyMyndaradir(adal, hus, laust) {
    var ha = function (m) { return !!m && m.ar > 0.7; }, n = adal.length, fremst = 0;
    while (ha(adal[fremst])) fremst++;
    var ollHa = n >= 3 && n <= 4 && fremst === n, odda = fremst % 2 === 1 && fremst >= 3, oddaHus = !!hus && odda;
    var rada = function (por) {
      var R = [], k = 0;
      if (por && oddaHus) { R.push([{ hus: true, src: esc(hus), nafn: 'Húsið' }, adal[0]]); k = 1; }
      else if (!por && ollHa) { R.push(adal.slice()); k = n; }
      while (k < n) {
        if (ha(adal[k]) && ha(adal[k + 1])) { R.push([adal[k], adal[k + 1]]); k += 2; }
        else if (por && odda && k === fremst - 1) { R.push([adal[k], null]); k++; }   // síðasta háa blaðið: hálf breidd, hitt sætið autt
        else { R.push([adal[k]]); k++; }
      }
      return R;
    };
    var breidd = function (L) { return (BG_B.u - 12 * (L.length - 1)) / L.length; };
    var haedir = function (R) { return R.map(function (L) { var b = breidd(L); return Math.max.apply(null, L.map(function (m) { return !m || m.hus ? 0 : reitHaed(b, m.ar, L.length > 1 ? 620 : 900); })); }); };
    // kvarðinn sem kemur öllum röðunum á fyrstu síðuna (1 = þær komast fyrir í fullri stærð); 14 dílar í hverjum reit eru rammi, ekki teikning
    var kvardi = function (H, F) {
      var alls = H.reduce(function (a, b) { return a + b; }, 0), bilin = NF.bil * H.length;
      return !H.length || alls + bilin <= F ? 1 : (F - bilin - 14 * H.length) / (alls - 14 * H.length);
    };
    var R = rada(false), H = haedir(R), F = laust(!!hus), s = kvardi(H, F), par = false;
    if (ollHa || odda) {
      var R2 = rada(true), H2 = haedir(R2), F2 = laust(!!hus && !oddaHus), s2 = kvardi(H2, F2);
      if (!ollHa || s2 >= NF.minnst) { R = R2; H = H2; F = F2; s = s2; par = oddaHus; }
    }
    if (s < NF.minnst) {
      // síðufjöldi raðanna með kvarðanum k: fyrsta síðan rúmar F, framhaldssíður NF.framhald
      var sidur = function (k) {
        var fj = 1, eftir = F + NF.bil, i, h;
        for (i = 0; i < H.length; i++) { h = Math.round((H[i] - 14) * k) + 14 + NF.bil; if (h > eftir) { fj++; eftir = NF.framhald + NF.bil; } eftir -= h; }
        return fj;
      };
      var fullt = sidur(1), k;
      for (s = 1, k = 0.98; k > NF.minnstFl - 0.001; k -= 0.02) if (sidur(k) < fullt) { s = k; break; }
    }
    if (s < 1) H = H.map(function (h) { return Math.round((h - 14) * s) + 14; });
    return { radir: R.map(function (L, i) {
      return L.length > 1 ? '<div class="bg-r" style="grid-template-columns:repeat(' + L.length + ',minmax(0,1fr));height:' + H[i] + 'px">' + L.map(function (m) { return m ? myndReitur(m.src, m.nafn, '', '', m.nafn !== 'Húsið') : ''; }).join('') + '</div>'
        : myndReitur(L[0].src, L[0].nafn, 'height:' + H[i] + 'px', '', L[0].nafn !== 'Húsið');
    }), husVidHlid: !!hus && !par };
  }
  // Samantektin með húsmyndina við hliðina (þegar hún á ekki sæti í myndaröð). hb: breidd húsmyndarinnar í prósentum.
  function nyEfst(SN, r, allarH, hus, breidd, hb) {
    if (!hus) return nySamantekt(SN, r, allarH, breidd - 2);
    return '<div class="bg-r" style="grid-template-columns:minmax(0,1fr) ' + hb + '%;align-items:start">' + nySamantekt(SN, r, allarH, Math.round(breidd * (100 - hb) / 100) - 14) + myndReitur(esc(hus), 'Húsið', '', 'bg-n') + '</div>';
  }

  // Búnaðarlistinn, brunakerfið, athugasemdir, brunakerfisblöð og brunavarnatextinn: hvert í sínu korti, í sömu röð og áður.
  function nyListar(SN, r, myndir) {
    var e = SN.esc, tki = syndTki(r), ut = [];
    var H6 = ['Merki', 'Búnaður', 'Hæð', 'Staðsetning', 'Tegund', ['Uppsett', 'c']], B6 = ['72px', '', '84px', '', '170px', '84px'];
    var lina = function (t) {
      var c = [{ h: '<b style="color:' + litur(t) + '">' + e(t.audkenni || '') + '</b>' }, t.bunadur || '', t.haed || '', t.stadur || '', t.tegund || '', { h: t.upplysingar ? '' : BG_BX }];
      return t.upplysingar && flokkur(t) === 'slokkvibunadur' ? { kl: 'da', c: c } : c;
    };
    var listi = function (L) { return SN.tafla(H6, L.map(lina), { kl: 'tt', breiddir: B6 }); };
    var sl = tki.filter(function (t) { return flokkur(t) === 'slokkvibunadur'; });
    if (sl.length) ut.push(SN.kort('', listi(sl)));
    // Útgangarnir fá engan textalista (Agnar 10.12.2026): þeir sjást á teikningunum og í yfirlitstöflunni
    var bk = tki.filter(function (t) { return flokkur(t) === 'brunakerfi'; }), SKYNJ = /^(Reykskynjari|Hitaskynjari|Brunahandboði)$/;
    if (bk.length) {
      // stakir hlutir (stjórnstöð, útstöð …) í línum, skynjarar og handboðar taldir eftir hæð
      var stok = bk.filter(function (t) { return !SKYNJ.test(t.bunadur || ''); }), tal = {};
      bk.filter(function (t) { return SKYNJ.test(t.bunadur || ''); }).forEach(function (t) { var k = t.haed + '|' + t.bunadur; tal[k] = (tal[k] || 0) + 1; });
      var lyklar = Object.keys(tal).sort(), heim = (bk.find(function (t) { return SKYNJ.test(t.bunadur || ''); }) || {}).heimild || '';
      var talT = lyklar.length ? SN.tafla(['Hæð', 'Búnaður', ['Fjöldi á teikningu', 'c']], lyklar.map(function (k) { return [k.split('|')[0], k.split('|')[1], String(tal[k])]; }), { kl: 'tt', breiddir: ['156px', '', '190px'] }) +
        (heim ? '<div class="sm" style="padding-top:6px">' + e(heim) + '</div>' : '') : '';
      // sniðið skiptir korti aðeins á SÍÐUSTU töflu þess: langur listi stakra hluta fær því eigið kort og talningin það næsta
      if (stok.length > 12 && talT) { ut.push(SN.kort('Brunaviðvörunarkerfi', listi(stok))); ut.push(SN.kort('', talT)); }
      else ut.push(SN.kort('Brunaviðvörunarkerfi', (stok.length ? listi(stok) : '') + talT));
    }
    if ((r.athugasemdir || []).length) ut.push(SN.kort('Athugasemdir', '<table class="tf bg-li"><tbody>' + r.athugasemdir.map(function (a) { return '<tr><td>' + e(a) + '</td></tr>'; }).join('') + '</tbody></table>'));
    // Brunakerfisblöðin, hvert í sínu korti. Klasinn „mynd" stendur áfram: skriftur Arnolds telja „.mynd img" og lesa „.mynd h2" úr glugganum.
    (myndir || []).filter(function (m) { return m && m.bk; }).forEach(function (m) {
      ut.push('<div class="kort mynd"><div class="kh"><h2>' + e(m.nafn || '') + '</h2></div><div class="bg-mi" style="height:' + reitHaed(BG_B.u - 26, m.ar, 760) + 'px"><img src="' + m.src + '" alt="' + esc(m.nafn || '') + '"></div></div>');
    });
    (r.texti || []).forEach(function (t) {
      var radir = (t.kaflar || []).map(function (k) {
        return (k.fyrirsogn ? '<tr class="fy"><td>' + e(k.fyrirsogn) + '</td></tr>' : '') + String(k.texti || '').split('\n').filter(function (p) { return p.trim(); }).map(function (p) { return '<tr' + (k.lykill ? ' class="bg-lyk"' : '') + '><td>' + e(p) + '</td></tr>'; }).join('');
      }).join('');
      if (!t.titill && !radir && !t.heimild) return;
      ut.push(SN.kort(t.titill || '', (radir ? '<table class="tf bg-tx"><tbody>' + radir + '</tbody></table>' : '') + (t.heimild ? '<div class="sm" style="padding-top:6px">' + e(t.heimild) + '</div>' : '')));
    });
    return ut;
  }

  /* ── BÚNAÐARGREINING í nýja útlitinu: forsíða (samantekt + teikningar), [hver hæð á sínu langsniðsblaði], listarnir ───────────── */
  function nyPrentHtml(SN, r, myndir, hus, ham) {
    SN.nytt();
    var e = SN.esc, hf = r.heimilisfang || '', dagur = dags(r.created_at);
    var haus = function (o) {
      return Object.assign({ pilla: dagur, eb: 'Búnaðargreining', titill: hf + ' — búnaður',
        haegri: '<b>Brunavarnir og staðsetning búnaðar</b>' + e(dagur) + ' · ' + e(hofundur(r.af)) + ' · ' + (r.stada === 'yfirfarin' ? 'Yfirfarin' : 'Tillaga') }, o);
    };
    var adal = (myndir || []).filter(function (m) { return m && !m.bk; });
    var listar = nyListar(SN, r, myndir);
    var lok = SN.athugasemd('Staðsetningar lesnar af samþykktum aðaluppdráttum og eru leiðbeinandi; endanlegt samþykki brunavarna er hjá hönnuði og slökkviliði.');
    var hb = fjoldaTafla(r).haedir.length > 5 ? 26 : 34;   // fleiri en fimm hæðir: minni húsmynd, breiðari tafla (sama regla og áður)
    // áætluð laus hæð undir samantektinni á fyrstu síðu (titill í tveimur línum og lokalínan taka sitt)
    var laust = function (vidHlid) {
      var mat = {}; nySamantekt(SN, r, null, vidHlid ? Math.round(BG_B.u * (100 - hb) / 100) - 14 : BG_B.u - 2, mat);
      return NF.efni - (Math.max(1, Math.ceil((hf.length + 10) * NF.h1Stafur / NF.h1Breidd)) - 1) * NF.titill - Math.max(mat.h, vidHlid ? NF.hus : 0) - (listar.length ? 0 : NF.lok) - 8;
    };
    var M = ham === 'haedir' ? { radir: [], husVidHlid: !!hus } : nyMyndaradir(adal, hus, laust);
    // án lista (engin tæki, engar athugasemdir, enginn texti) stendur lokalínan á forsíðunni í stað þess að fá auða síðu
    var sidur = [SN.sida(haus({ k: 0.7, efni: nyEfst(SN, r, null, M.husVidHlid ? hus : '', BG_B.u, hb) + M.radir.join('') + (listar.length ? '' : lok) }))];
    if (ham === 'haedir') adal.forEach(function (m) {
      sidur.push(SN.sida({ ls: true, k: 0.3, pilla: dagur, eb: 'Búnaðargreining', titill: hf + ' — ' + (m.nafn || ''), haegri: m.fj ? '<b>' + e(m.fj) + '</b>' : '', efni: myndReitur(m.src, m.nafn, 'min-height:240px', 'bg-vex') }));
    });
    if (listar.length) sidur.push(SN.sida(haus({ k: 0.6, efni: listar.join('') + lok })));
    return SN.skjal({ titill: 'Búnaðargreining — ' + hf, sidur: sidur, css: BG_CSS });
  }

  /* ── VINNUBLÖÐIN í nýja útlitinu, A4 langsnið ───────────────────────────────────────────────────────────────────────────── */
  var VB_HAEGRI = 'Dags. skoðunar: ' + BG_AUTT + ' · Skoðað af: ' + BG_AUTT;
  function vbTalning(SN, breiddir) {
    return SN.tafla(['Búnaður', 'Fjöldi', ['✓', 'c'], 'Athugasemd'], VB_RADIR.map(function (n) { return [{ h: '<b>' + n + '</b>' }, '', '', '']; }), { kl: 'tt bg-rit', breiddir: breiddir });
  }
  function nyVinnublad3Html(SN, r, haedir, hus, skrad) {
    SN.nytt();
    // blaðið nær yfir allt húsið: svigi greiningarinnar á ekki heima í fyrirsögninni (sama og í vinnubladHtml)
    r = Object.assign({}, r, { heimilisfang: String(r.heimilisfang || '').replace(/\s*\([^()]*\)\s*$/, '') });
    var e = SN.esc, hf = r.heimilisfang || '', dags0 = dags(new Date().toISOString()), blod = Math.ceil(haedir.length / 3), eb = 'Vinnublað · 3 hæðir á blaði';
    var tal = vbTalning(SN, ['31%', '19%', '13%', '']);
    // yfirlitið fremst: fjöldi á hæð (allar hæðir hússins), húsmyndin og skráðu tækin. buid: false = línan stendur undir töflunni, ekki neðst á blaði
    var sidur = [SN.sida({ ls: true, k: 0.4, buid: false, pilla: dags0, eb: eb, titill: hf + ' — búnaður',
      efni: nyEfst(SN, r, haedir.map(function (x) { return x.nafn; }), hus, BG_B.l, 34) +
        '<div class="at" style="text-align:left"><b style="color:#0b1c3d;font-weight:600">Skráð tæki á staðnum í kerfinu:</b> ' + (skrad ? e(skrad) : 'engin') + ' &nbsp;·&nbsp; Vinnublað prentað ' + e(dags0) +
        '. Merkin á teikningunum eru ' + (r.stada === 'yfirfarin' ? 'yfirfarin greining' : 'tillaga úr aðaluppdráttum') + ' — staðfesta á staðnum.</div>' })];
    for (var i = 0; i < haedir.length; i += 3) {
      var hluti = haedir.slice(i, i + 3), medUndir = hluti.some(function (x) { return !!x.undir; });
      sidur.push(SN.sida({ ls: true, k: 0.2, pilla: dags0, eb: eb, titill: hf, haegri: VB_HAEGRI + '<b>blað ' + (i / 3 + 1) + ' af ' + blod + '</b>',
        efni: '<div class="bg-r3 bg-vex"' + (hluti.length < 3 ? ' style="grid-template-columns:repeat(' + hluti.length + ',minmax(0,1fr))"' : '') + '>' + hluti.map(function (x) {
          // undirlínan (heiti blaðsins eða „ekki hluti greiningarinnar") stendur í öllum þremur kortum ef eitt ber hana, svo teikningarnar standi jafnt
          return SN.kort(x.nafn || '', (medUndir ? '<div class="bg-u">' + (x.undir ? e(x.undir) : '&nbsp;') + '</div>' : '') +
            (x.src ? '<div class="bg-mi"><img src="' + x.src + '" alt="' + esc(x.nafn) + '"></div>' : '<div class="bg-mi bg-tom"><span>Teikningin náðist ekki</span></div>') +
            tal + '<div class="bg-lin">Annað:</div><div class="bg-lin"></div><div style="height:9px"></div>', { nr: false, haegri: e(x.fj || '') });
        }).join('') + '</div>' }));
    }
    return SN.skjal({ titill: 'Vinnublað — ' + hf, sidur: sidur, css: BG_CSS });
  }

  // Mál langsniðssíðunnar í dílum, mæld í vafra 30.12.2026 með k = 0,3 (h: hæð efnisins undir haus; sk: línan „Skráð á staðnum" með bili;
  // tal: talningarkortið; bil: bil milli korta; kort: rammi korts + töfluhaus; lina: auð skriflína; linaT: lína með texta; letur: hver
  // aukalína texta; stafur: meðalbreidd stafs). Notað til að ákveða hve mörg tæki og auðar línur komast á blaðið.
  var NB = { h: 629, sk: 25, tal: 162, bil: 9.1, kort: 34, lina: 23.2, linaT: 26.5, letur: 16.2, stafur: 6.7, tMin: 340, tMax: 520 };
  function nyHaedarBlad(SN, x, r, nr, alls, units, skrad, dags0) {
    var e = SN.esc, ar = x.ar || 0.7, U = uppsetning(ar), L = taekiHaedar(x, units);
    var H = NB.h - (skrad ? NB.sk : 0);   // hæðin sem teikning og töflur skipta á milli sín
    var haus = function (vidb) {
      return { ls: true, k: 0.3, pilla: dags0, eb: 'Vinnublað — ' + [r.heimilisfang, vidb || x.fj].filter(Boolean).join(' · '), titill: x.nafn || '', haegri: VB_HAEGRI + '<b>blað ' + nr + ' af ' + alls + '</b>' };
    };
    var rod = function (t) { return [{ h: '<b' + (LITUR_K[t.k] ? ' style="color:' + LITUR_K[t.k] + '"' : '') + '>' + e(t.nr || '•') + '</b>' }, [t.nafn, t.stadur].filter(Boolean).join(' — '), '', '']; };
    // númeradálkurinn rúmar lengsta merkið á hæðinni (BS108 brotnaði í tvær línur í 54 dílum)
    var nrB = Math.min(120, Math.max(54, Math.round(26 + 7.6 * Math.max.apply(null, [0].concat(L.map(function (t) { return String(t.nr || '').length; }))))));
    var taekjatafla = function (hluti, audar, ath) {
      var radir = hluti.map(rod), j; for (j = 0; j < audar; j++) radir.push(['', '', '', '']);
      return SN.tafla(['Nr.', 'Tæki og staður', ['✓', 'c'], U.hlid ? 'Ath.' : 'Athugasemd'], radir, { kl: 'tt bg-rit', breiddir: [nrB + 'px', '', '42px', ath] });
    };
    // Sama skilyrði og áður ræður uppsetningunni (uppsetning()): há hæð fær töflurnar við hliðina, breið hæð (hótelgangur) undir.
    // Við hliðina: töfludálkurinn fær þá breidd sem teikningin nýtir ekki. Undir: teikningin fær hæðina sem hún þarf í fullri breidd, töflurnar rest.
    var tB = U.hlid ? Math.max(NB.tMin, Math.min(NB.tMax, Math.round(BG_B.l - 12 - ((H - 14) / ar + 14)))) : Math.round((BG_B.l - 12) * 64 / 98);
    var plass = U.hlid ? H - NB.tal - NB.bil - NB.kort : Math.max(NB.tal, H - NB.bil - (Math.round((BG_B.l - 14) * ar) + 14)) - NB.kort;
    // langur staður brotnar í línur og þarf meira en eina: metið af stafafjölda dálksins
    var stafir = Math.max(14, Math.floor(((tB - 2) * (U.hlid ? 0.8 : 0.7) - nrB - 42 - 16) / NB.stafur));
    var haed = function (t) { return NB.linaT + (Math.ceil(([t.nafn, t.stadur].filter(Boolean).join(' — ').length + 1) / stafir) - 1) * NB.letur; };
    var fyrst = [], notad = 0, i = 0;
    for (; i < L.length && notad + haed(L[i]) <= plass; i++) { fyrst.push(L[i]); notad += haed(L[i]); }
    var mynd = function (still, kl) {
      return x.src ? myndReitur(x.src, x.nafn, still, kl) : '<div class="bg-m bg-tom' + (kl ? ' ' + kl : '') + '"' + (still ? ' style="' + still + '"' : '') + '><span>Teikningin náðist ekki</span></div>';
    };
    var toflur = SN.kort('', vbTalning(SN, ['36%', '18%', '12%', ''])) + SN.kort('', taekjatafla(fyrst, Math.max(0, Math.floor((plass - notad) / NB.lina)), U.hlid ? '20%' : '30%'));
    var efni = U.hlid
      ? '<div class="bg-r bg-vex" style="grid-template-columns:minmax(0,1fr) ' + tB + 'px">' + mynd('', '') + '<div class="bg-st">' + toflur + '</div></div>'
      : mynd('min-height:140px', 'bg-vex') + '<div class="bg-r bg-jafn" style="grid-template-columns:minmax(0,34fr) minmax(0,64fr)">' + toflur + '</div>';
    if (skrad) efni += '<div class="at" style="text-align:left">Skráð á staðnum í kerfinu, allar hæðir: ' + e(skrad) + '</div>';
    var ut = [SN.sida(Object.assign(haus(), { efni: efni }))];
    // fleiri tæki en komast fyrir: listinn heldur áfram á næsta blaði, engu sleppt. Þar stendur hann einn í korti og sniðið skiptir honum á fleiri síður ef þarf.
    if (i < L.length) ut.push(SN.sida(Object.assign(haus('tækjalisti, framhald'), { efni: SN.kort('', taekjatafla(L.slice(i), 0, '30%')) })));
    return ut;
  }
  function nyVinnublad1Html(SN, r, haedir, skrad, units) {
    SN.nytt();
    r = Object.assign({}, r, { heimilisfang: String(r.heimilisfang || '').replace(/\s*\([^()]*\)\s*$/, '') });
    var dags0 = dags(new Date().toISOString()), sidur = [];
    haedir.forEach(function (x, i) { sidur = sidur.concat(nyHaedarBlad(SN, x, r, i + 1, haedir.length, units, skrad, dags0)); });
    return SN.skjal({ titill: 'Vinnublað — ' + (r.heimilisfang || ''), sidur: sidur, css: BG_CSS });
  }

  /* ── HVORT ÚTLITIÐ: nýja þegar sniðið er virkt og smíðin tekst, annars gamla skjalið óbreytt. Skila { html, nytt }. ───────────── */
  function greiningSkjal(cid, r, myndir, hus, ham) {
    var SN = snid();
    if (SN) { try { return { html: nyPrentHtml(SN, r, myndir, hus, ham), nytt: true }; } catch (e) { skraBrest('búnaðargreining ' + cid, e); } }
    return { html: gamlaPrentHtml(r, myndir, hus, ham), nytt: false };
  }
  function vinnubladSkjal(cid, r, haedir, hus, skrad, units, aBladi) {
    var SN = snid();
    if (SN) { try { return { html: aBladi === 1 ? nyVinnublad1Html(SN, r, haedir, skrad, units) : nyVinnublad3Html(SN, r, haedir, hus, skrad), nytt: true }; } catch (e) { skraBrest('vinnublað ' + cid, e); } }
    return { html: aBladi === 1 ? vinnublad1Html(r, haedir, hus, skrad, units) : vinnubladHtml(r, haedir, hus, skrad), nytt: false };
  }
  // Skjalið skrifað í prentgluggann og prentað. Nýja útlitið er sniðið (raðað á síður) héðan þegar myndirnar og letrið eru komin, og
  // komist efnið ekki á blað (eða bregðist eitthvað) fer gamla skjalið í sama glugga: prentun stöðvast aldrei á útlitinu.
  function iGlugga(w, s, gamalt, hvad) {
    var skrifa = function (html) { w.document.open(); w.document.write(html); w.document.close(); };
    if (!s.nytt) { skrifa(s.html); prentaThegarTilbuid(w); return; }
    var SN = window.Skjalasnid, fallid = false;
    var gamla = function (e) { if (fallid) return; fallid = true; skraBrest(hvad, e); try { skrifa(gamalt()); prentaThegarTilbuid(w); } catch (_) {} };
    var bid = function (p, ms) { return Promise.race([p, new Promise(function (res) { setTimeout(res, ms); })]); };
    leturSnemma().then(function (letur) {
      if (w.closed) return;
      skrifa(letur ? s.html.replace(/<link [^>]*>/, function () { return '<style>' + letur + '</style>'; }) : s.html);
      var d = w.document, myndir = [].slice.call(d.images);
      var snida = function () { SN.snida(d); if (d.querySelector('.sida[data-of]')) throw new Error('Efnið kemst ekki á blaðið: eitt kort er stærra en heil síða.'); };
      var hladid = function () { var n = 0; try { d.fonts.forEach(function (f) { if (f.status === 'loaded') n++; }); } catch (_) {} return n; };
      // Raðað á síður í SAMA verki og síðasta myndin skilar sér (stærð mynda ræður uppsetningu, afkóðun þeirra ekki). Skýrslusmiður Turbo
      // tekur PDF af þessum glugga 1,5 sek. eftir að hann sér töflu og allar myndir komnar: skjalið má aldrei sjást þannig óraðað.
      return bid(Promise.all(myndir.map(function (i) { return i.complete ? null : new Promise(function (res) { i.addEventListener('load', res); i.addEventListener('error', res); }); })), 15000).then(function () {
        if (w.closed) return;
        var fyrir = hladid();
        snida();
        return bid(new Promise(function (res) { if (d.readyState === 'complete') res(); else w.addEventListener('load', res); }), 6000).then(function () {
          var f = null; try { f = Promise.all(['400', '500', '600', '700'].map(function (v) { return d.fonts.load(v + ' 12px Poppins', 'Þjónusta'); })).catch(function () {}); } catch (_) {}
          return bid(Promise.resolve(f), 6000);
        }).then(function () {
          if (w.closed) return;
          if (hladid() !== fyrir) snida();   // letrið hlóðst eftir fyrstu röðun: raðað aftur með réttum breiddum
          // prentskipunin bíður eftir afkóðun mynda eins og áður (annars getur prentsýnin sýnt auða reiti)
          return bid(Promise.all(myndir.map(function (i) { return i.decode ? i.decode().catch(function () {}) : null; })), 15000);
        }).then(function () {
          if (w.closed) return;
          setTimeout(function () { try { w.focus(); w.print(); } catch (_) {} }, 300);
        });
      });
    }).catch(gamla);
  }

  /* ── GREINA: merki Teikningar → auðkenni + staður → ný vistuð röð ────────────────────────────────────────────── */
  /* 24.12.2026: EIN regla um hvað merki er (tegundin úr TeiknTakn.fjold, sama og ræður tákninu og litnum á teikningunni). Áður var allt sem var
   * hvorki slanga né skynjari kallað „Handslökkvitæki": handboði, bjalla, segulloki og eldvarnarteppi töldust þá slökkvitæki í greiningunni,
   * í skýrslunni og hjá viðskiptavininum í þjónustugáttinni. Óþekkt tegund heitir „Annar búnaður", hún er ekki giskuð. */
  var BUNADUR = {
    duft: ['Handslökkvitæki', '', 'S'], co2: ['Handslökkvitæki', '', 'S'], lettvatn: ['Handslökkvitæki', '', 'S'], slanga: ['Slöngukefli', '', 'BS'],
    reykskynjari: ['Reykskynjari', 'brunakerfi', 'R'], hitaskynjari: ['Hitaskynjari', 'brunakerfi', 'H'], handbodi: ['Handboði', 'brunakerfi', 'HB'],
    bjalla: ['Viðvörunarbjalla', 'brunakerfi', 'VB'], segull: ['Segulloki', 'brunakerfi', 'SG'], teppi: ['Eldvarnarteppi', '', 'ET'], annad: ['Annar búnaður', '', 'AN']
  };
  function bunadurMerkis(m, u) {
    var t = String((u && u.type) || m.tegund || m.takn || (/^n:([a-z0-9]+):/.exec(String(m.unitId || '')) || [])[1] || '');
    var k = window.TeiknTakn && TeiknTakn.fjold ? TeiknTakn.fjold({ tegund: t }) : 'annad';
    if (k === 'annad') k = /kefli/i.test(t) ? 'slanga' : /slökkvit|slokkvit/i.test(t) ? 'duft' : /teppi/i.test(t) ? 'teppi' : 'annad';
    return BUNADUR[k] || BUNADUR.annad;
  }
  function erSlokkvitaeki(t) { return /slökkvitæki/i.test((t && t.bunadur) || ''); }

  // Rýmisheiti úr textalagi vigur-PDF (blaðið um teikn-pdf, 435 pdfSlodUrMynd); skönnun skilar engum orðum. Hnitin í
  // frumdílum hæðarinnar (frum.b á breidd síðunnar — 6000 px langhlið í PDF-teikningu, 6006 px JPEG Reykjavíkur).
  function rymisheiti(h) {
    try {
      var slod = window.TeiknGaedi && TeiknGaedi.pdfSlodUrMynd ? TeiknGaedi.pdfSlodUrMynd(h.image_url) : '';
      if (!slod || !window.pdfjsLib) return Promise.resolve([]);
      var sida = 1; try { sida = parseInt(new URL(h.image_url, location.href).searchParams.get('sida'), 10) || 1; } catch (_) {}   // &sida=N: valin síða setts
      return pdfjsLib.getDocument(slod).promise.then(function (pdf) { return pdf.getPage(Math.min(pdf.numPages, Math.max(1, sida))); }).then(function (p) {
        var vp = p.getViewport({ scale: 1 }), k = h.frum && h.frum.b > 0 ? h.frum.b / vp.width : 6000 / Math.max(vp.width, vp.height);
        return p.getTextContent().then(function (tc) {
          try { if (window.TeiknEi && TeiknEi.afkodaTextalag) TeiknEi.afkodaTextalag(tc); } catch (_) {}   // hliðrað letur (+29) → læsilegt (434, 03.11.2026)
          return tc.items.map(function (it) {
            var t = String(it.str || '').trim(), x = it.transform[4], y = vp.height - it.transform[5];
            return { t: t, x: (x + (it.width || 0) / 2) * k, y: y * k };
          // rýmisheiti eru stutt („smiðja", „LAGER / GEYMSLA", „Lyfta") — setningar og athugasemdir („olíutunnar standa
          // á", „opið upp") og blaðtextar falla út
          }).filter(function (o) {
            return /[A-Za-zÁÉÍÓÚÝÞÆÖÐáéíóúýþæöð]{4,}/.test(o.t) && o.t.length <= 28 && o.t.split(/\s+/).length <= 3 &&
              !/^(slt|brsl|hsl|grunnmynd|teikning|mkv|dags|snið|útlit|afstöðumynd)/i.test(o.t) && !/opið|standa|grafin|skal |verður|sjá /i.test(o.t);
          });
        });
      }).catch(function () { return []; });
    } catch (_) { return Promise.resolve([]); }
  }

  /* ── LESA ÚR TEIKNINGUNNI (Agnar 20.10.2026, Suðurhella 5: „geturðu sett takka á profile sem gerir búnaðargreininguna") ──
   * Þegar engin tæki eru á hæðum Teikningar les takkinn táknin sjálf úr TEXTALAGI vigur-PDF aðaluppdráttarins (pdf.js):
   * SL/SLT/HSL/HST = handslökkvitæki, BS/BRSL = brunaslanga, R = reykskynjari, ÚT. Tákn sem skýringarnar
   * (legend) skilgreina ekki — SL, BS, R — eru aðeins lesin ef skýringin stendur á sama blaði („Handslökkvitæki",
   * „Brunaslanga" …), því sami stafur þýðir sitthvað eftir hönnuði (S = segulloki á sumum blöðum). Skýringarlínur sjálfar
   * (tákn með lýsingu hægra megin) eru ekki taldar. Skönnun án textalags skilar engu → tenglar á TurboPaint eins og áður.
   * Hæð án PDF-slóðar í image_url (hrein JPEG) fær h.pdf = {url, sida} svo textinn finnist. */
  var PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  function saekjaPdfJs() {
    if (window.pdfjsLib) return Promise.resolve();
    return new Promise(function (res, rej) {
      var sk = document.createElement('script'); sk.src = PDFJS + 'pdf.min.js';
      sk.onload = function () { try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; } catch (_) {} res(); };
      sk.onerror = function () { rej(new Error('pdf.js hlóðst ekki')); };
      document.head.appendChild(sk);
    });
  }
  function pdfHeimild(h) {
    var slod = '', sida = 1;
    try {
      if (h.source_pdf_url && /^https:\/\//.test(h.source_pdf_url)) { slod = '/.netlify/functions/teikn-pdf?url=' + encodeURIComponent(h.source_pdf_url); sida = parseInt(new URL(h.source_image_url || h.image_url || '', location.href).searchParams.get('sida'), 10) || (h.pdf && +h.pdf.sida) || 1; }
      else if (h.pdf && h.pdf.url) { slod = '/.netlify/functions/teikn-pdf?url=' + encodeURIComponent(h.pdf.url); sida = +h.pdf.sida || 1; }
      else if (h.image_url && window.TeiknGaedi && TeiknGaedi.pdfSlodUrMynd) {
        slod = TeiknGaedi.pdfSlodUrMynd(h.image_url);
        sida = parseInt(new URL(h.image_url, location.href).searchParams.get('sida'), 10) || 1;
      }
    } catch (_) {}
    return slod ? { slod: slod, sida: sida } : null;
  }
  // orð síðunnar með hnit í RAMMA hæðarinnar (frum.b á breidd síðunnar), snúningur síðunnar meðtalinn
  function ordSidu(src, frumB) {
    return saekjaPdfJs().then(function () { return pdfjsLib.getDocument(src.slod).promise; }).then(function (pdf) {
      return pdf.getPage(Math.min(pdf.numPages, Math.max(1, src.sida)));
    }).then(function (p) {
      var vp = p.getViewport({ scale: 1 }), k = frumB > 0 ? frumB / vp.width : 6000 / Math.max(vp.width, vp.height);
      return p.getTextContent().then(function (tc) {
        try { if (window.TeiknEi && TeiknEi.afkodaTextalag) TeiknEi.afkodaTextalag(tc); } catch (_) {}   // hliðrað letur (+29) → læsilegt (434, 03.11.2026)
        var ord = [];
        tc.items.forEach(function (it) {
          var s = String(it.str || ''), heil = s.trim(); if (!heil) return;
          var tx = pdfjsLib.Util.transform(vp.transform, it.transform), len = Math.hypot(tx[0], tx[1]) || 1, ux = tx[0] / len, uy = tx[1] / len;
          var w = (it.width || 0) * (vp.scale || 1), pos = 0;
          s.split(/(\s+)/).forEach(function (d) {
            if (d && d.trim()) { var f = ((pos + d.length / 2) / (s.length || 1)) * w; ord.push({ t: d.trim(), heil: heil, x: (tx[4] + ux * f) * k, y: (tx[5] + uy * f) * k }); }
            pos += d.length;
          });
        });
        return ord;
      });
    });
  }
  var KODI = /^(SLT|HSL|HST|SL|BRSL|BS|R|ÚT)$/;   // BO (björgunarop) ekki lesið — Agnar 20.10.2026: „þarf ekki að vera þarna“
  var RYMI_NAFN = /^(geymsla|lager|verkst|skrifst|smiðja|eldhús|kaffi|verslun|sýning|vörumót|þvotta|tækni|anddyri|gangur|salerni|snyrting|búnings|mötuneyti|fundar|móttaka|stigahús|bílageymsla|ræsting|smávörulager|vinnu)/i;
  function taknUrOrdum(ord) {
    var txt = ord.map(function (o) { return o.t; }).join(' ');
    var leg = { sl: /slökkvitæki/i.test(txt), slanga: /brunaslang|slöngukefli/i.test(txt), r: /reykskynjar/i.test(txt) };
    var lysing = ord.filter(function (o) { return /^(handslökkvitæki|slökkvitæki|brunaslanga|björgunarop|reykskynjari|merktur|útgangur)$/i.test(o.t); });
    var iSkyringu = function (o) { return lysing.some(function (l) { return Math.abs(l.y - o.y) < 22 && l.x > o.x && l.x - o.x < 600; }); };
    var rym = ord.filter(function (o) { return /^0\d{3}$/.test(o.t) || /^\d\d[.\-]\d\d$/.test(o.t); });
    var nofn = ord.filter(function (o) { return RYMI_NAFN.test(o.t) && o.t.length <= 28; });
    var stadurFyrir = function (o) {
      var r = null, bd = 1e9, n = null, nd = 1e9, p = [];
      rym.forEach(function (q) { var d = Math.abs(q.x - o.x) * 1.5 + Math.abs(q.y - o.y) * 0.5; if (d < bd) { bd = d; r = q; } });
      nofn.forEach(function (q) { var d = Math.hypot(q.x - o.x, q.y - o.y); if (d < nd) { nd = d; n = q; } });
      if (r && bd < 1800) p.push('rými ' + r.t);
      if (n && nd < 700) p.push(n.t.charAt(0).toUpperCase() + n.t.slice(1).toLowerCase());
      return p.length ? 'Nálægt: ' + p.join(' · ') : '';
    };
    var ut = [];
    ord.forEach(function (o) {
      if (!KODI.test(o.t) || !o.heil.split(/\s+/).every(function (w) { return KODI.test(w); }) || iSkyringu(o)) return;
      var f = /^(SLT|HSL|HST)$/.test(o.t) ? 'sl' : o.t === 'SL' ? (leg.sl ? 'sl' : null) : o.t === 'BRSL' ? 'slanga' : o.t === 'BS' ? (leg.slanga ? 'slanga' : null)
        : o.t === 'R' ? (leg.r ? 'r' : null) : 'ut';
      if (!f || ut.some(function (q) { return q.f === f && Math.hypot(q.x - o.x, q.y - o.y) < 12; })) return;
      ut.push({ f: f, kodi: o.t, x: o.x, y: o.y, stadur: stadurFyrir(o) });
    });
    // Rými: bilin eru jafnbreið og rýmisnúmerin standa í EINNI láréttri röð — taktu þá röð (≥ 3 númer) sem er næst miðgildi táknanna
    // og veldu númerið sem er næst í x. (Nálægasta númer í tvívídd valdi tæknirými í horni fyrir slöngu í öðru bili.)
    var rader = [];
    rym.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (q) {
      var r = rader[rader.length - 1];
      if (r && Math.abs(r.y - q.y) < 130) { r.l.push(q); r.y = (r.y * (r.l.length - 1) + q.y) / r.l.length; } else rader.push({ y: q.y, l: [q] });
    });
    var yMed = ut.length ? ut.map(function (t) { return t.y; }).sort(function (a, b) { return a - b; })[Math.floor(ut.length / 2)] : 0;
    var rod = null;
    rader.filter(function (r) { return r.l.length >= 3; }).forEach(function (r) { if (!rod || Math.abs(r.y - yMed) < Math.abs(rod.y - yMed)) rod = r; });
    if (rod) ut.forEach(function (t) {
      var q = null, bd = 1e9, n = null, nd = 1e9, p = [];
      rod.l.forEach(function (c) { var d = Math.abs(c.x - t.x); if (d < bd) { bd = d; q = c; } });
      nofn.forEach(function (c) { var d = Math.hypot(c.x - q.x, c.y - q.y); if (d < nd) { nd = d; n = c; } });
      p.push('rými ' + q.t);
      if (n && nd < 250) p.push(n.t.charAt(0).toUpperCase() + n.t.slice(1).toLowerCase());
      t.stadur = 'Nálægt: ' + p.join(' · ');
    });
    return { takn: ut, idnadur: /geymsl|lager|verkstæð|iðnað/i.test(txt) };
  }
  // tákn per hæð; sama síða á fleiri hæðum (t.d. tvær hæðir með ólíkan skurð) → táknið tilheyrir fyrstu hæð sem skurðurinn nær yfir
  function lesaUrTeikningu(hs) {
    var tekid = {};
    return hs.reduce(function (p, h, i) {
      return p.then(function (ut) {
        var src = pdfHeimild(h);
        if (!src) return ut.concat([{ i: i, takn: [], idnadur: false, utanPdf: true }]);
        return ordSidu(src, h.frum && h.frum.b).then(function (ord) {
          var r = taknUrOrdum(ord), s = h.skurdur, m = 60, key = src.slod + '#' + src.sida;
          r.takn = r.takn.filter(function (t) {
            if (s && (t.x < s.x - m || t.x > s.x + s.w + m || t.y < s.y - m || t.y > s.y + s.h + m)) return false;
            var id = key + '|' + t.f + '|' + Math.round(t.x) + '|' + Math.round(t.y); if (tekid[id]) return false; tekid[id] = 1; return true;
          });
          return ut.concat([{ i: i, takn: r.takn, idnadur: r.idnadur }]);
        }, function () { return ut.concat([{ i: i, takn: [], idnadur: false, villa: true }]); });
      });
    }, Promise.resolve([]));
  }

  function greinaUrTeikningu(el, cid, gamla, faerNy, bord, hs, villa) {
    var lesid;
    return lesaUrTeikningu(hs).then(function (rs) {
      lesid = rs;
      var fj = rs.reduce(function (n, r) { return n + r.takn.length; }, 0);
      if (!fj) {
        var e = new Error('Engin tákn fundust á teikningunni. Líklega er hún skönnuð mynd sem kerfið getur ekki lesið sjálfkrafa. Lestu búnaðinn af henni í TurboPaint („Búnaður af teikningu“ og svo „Vista í úttekt“) eða dragðu tækin inn í Teikningu. Ýttu svo aftur á „Greina búnað“.');
        e.notanda = true;
        e.tenglar = hs.filter(function (h) { return h && h.id && h.image_url && !/^(blob|data):/.test(h.image_url); }).map(function (h) {
          var q = ['uttekt=' + encodeURIComponent(cid), 'haed=' + encodeURIComponent(h.id)];
          if (h.frum && h.frum.b) q.push('b=' + h.frum.b, 'h=' + h.frum.h);
          return { nafn: h.nafn || 'Hæð', slod: TURBOPAINT + '?' + q.join('&') };
        });
        throw e;
      }
      // skráð tæki á staðnum → ekki Nýtt-merki (annars tvítalning); hönnunarstaðir fara þá aðeins í greininguna („Ekki á Teikningu")
      return SB().from('uttaeki').select('id', { count: 'exact', head: true }).eq('fyrirtaeki_id', cid).then(function (q) {
        // 24.12.2026: brugðist lestur er ekki „engin tæki". Þá bættust Nýtt-merki ofan á tækin sem eru þegar skráð.
        if (!q || q.error || q.count == null) throw Object.assign(new Error('Náði ekki í tækjaskrá staðarins, svo ekkert var greint. Reyndu aftur.'), { notanda: true });
        return q.count;
      });
    }).then(function (skrad) {
      var raun = [], rid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
      lesid.forEach(function (r) {
        var h = hs[r.i];
        r.takn.forEach(function (t) { raun.push({ i: r.i, h: h, t: t, idnadur: r.idnadur }); });
      });
      if (!skrad) {
        raun.forEach(function (o) {
          if (o.t.f !== 'sl' && o.t.f !== 'slanga') return;
          var teg = o.t.f === 'slanga' ? ['slanga', 'Brunaslanga'] : o.idnadur ? ['duft', 'Duft'] : ['lettvatn', 'Léttvatn'];
          o.m = { unitId: 'n:' + teg[0] + ':' + rid(), x: Math.round(o.t.x), y: Math.round(o.t.y), nytt: true, tegund: teg[1], stada: 'bid', stadur: o.t.stadur };
          (o.h.markers = o.h.markers || []).push(o.m);
        });
      }
      // auðkenni: S / BS í röð hæða og ofan frá; ÚT, R sér
      var tel = { sl: 0, slanga: 0, ut: 0, r: 0, bo: 0 }, FORSK = { sl: 'S', slanga: 'BS', ut: 'ÚT', r: 'R', bo: 'BO' };
      raun.slice().sort(function (a, b) { return a.i - b.i || a.t.y - b.t.y || a.t.x - b.t.x; }).forEach(function (o) { tel[o.t.f]++; o.audkenni = FORSK[o.t.f] + tel[o.t.f]; if (o.m) o.m.audkenni = o.audkenni; });
      var vistaBord = skrad ? Promise.resolve() : SB().from('teikning_bord').update({ haedir: hs, markers: (hs[0] && hs[0].markers) || [], updated_at: new Date().toISOString(), updated_by: 'Búnaðargreining' })
        .eq('company_id', cid).eq('updated_at', bord.updated_at).select('company_id').then(function (u) {
          if (u.error) throw u.error;
          if (!u.data || !u.data.length) throw Object.assign(new Error('Teikningunni var breytt á meðan — reyndu aftur.'), { notanda: true });
        });
      return vistaBord.then(function () { return { raun: raun, skrad: skrad, tel: tel }; });
    }).then(function (x) {
      return SB().from('fyrirtaeki').select('heimilisfang').eq('id', cid).maybeSingle().then(function (f) {
        var adr = (f && f.data && f.data.heimilisfang) || '';
        return SB().from('fasteign_greining').select('landnr,gogn').eq('tegund', 'eign').eq('gogn->>adr', adr).order('updated_at', { ascending: false }).limit(1)
          .then(function (g) { x.adr = adr; x.eign = (g && g.data && g.data[0]) || null; return x; }, function () { x.adr = adr; x.eign = null; return x; });
      });
    }).then(function (x) {
      var NAFN = { sl: 'Handslökkvitæki', slanga: 'Slöngukefli', ut: 'Útgangur (ÚT-merki)', r: 'Reykskynjari', bo: 'Björgunarop' };
      var tki = x.raun.map(function (o) {
        var e = { audkenni: o.audkenni, bunadur: NAFN[o.t.f], tegund: '', stadur: o.t.stadur || '', haed: o.h.nafn || '', haed_id: o.h.id || null, unitId: o.m ? o.m.unitId : null,
          x: Math.round(o.t.x), y: Math.round(o.t.y), bx: Math.round(o.t.x), by: Math.round(o.t.y), blad: o.h.id,
          heimild: 'Aðaluppdráttur (' + (o.h.nafn || 'hæð') + '), merkt „' + o.t.kodi + '“' };
        if (o.t.f === 'sl') e.tegund = (o.idnadur ? 'Duft 6 kg' : '6 L léttvatn') + ' (tillaga — teikningin tilgreinir ekki tegund)';
        else if (o.t.f === 'slanga') e.tegund = 'Slöngukefli (ÍST EN 671-1)';
        else { e.upplysingar = true; e.tegund = NAFN[o.t.f]; e.flokkur = o.t.f === 'r' ? 'brunakerfi' : 'flotti'; }
        return e;
      });
      var bv = x.eign && x.eign.gogn && x.eign.gogn.bygg && x.eign.gogn.bygg.brunavarnir, kaflar = [];
      if (bv && bv.efni) Object.keys(bv.efni).forEach(function (k) {
        var d = ((bv.efni[k] && bv.efni[k].daemi) || []).map(function (s) { return s && (s.setning || s); }).filter(function (s) { return typeof s === 'string' && s; });
        if (d.length) kaflar.push({ fyrirsogn: k.charAt(0).toUpperCase() + k.slice(1), texti: d.join('\n'), lykill: /slokkvi|slong/i.test(k) });
      });
      var med = x.raun.reduce(function (a, o) { a[o.i] = 1; return a; }, {});
      var rod = {
        company_id: cid, landnr: (x.eign && x.eign.landnr) || null, heimilisfang: x.adr, stada: 'tillaga', af: 'Sjálfvirk greining af aðaluppdrætti', tki: tki,
        texti: kaflar.length ? [{ mhl: '', titill: 'Brunavarnir úr byggingarlýsingu', heimild: (bv.heimild === 'textalag' ? 'Lesið sjálfkrafa úr texta teikningarinnar' : 'Lesið sjálfkrafa af skannaðri teikningu og getur innihaldið villur') + (bv.dags ? ', ' + dagsTexti(bv.dags) : ''), kaflar: kaflar }] : [],
        heimildir: bv && bv.slod ? [{ titill: 'Byggingarlýsing', dags: bv.dags || null, slod: bv.slod, gildir: true, athugasemd: 'Brunavarnatextinn' }] : [],
        athugasemdir: ['Kerfið las táknin sjálfkrafa af teikningunni, svo bera þarf staðsetningarnar saman við hana. Teikningin segir ekki hvaða gerð slökkvitækja á að vera; gerðin er því tillaga.']
          .concat(x.skrad ? ['Á staðnum eru þegar skráð tæki (' + x.skrad + '). Staðirnir af teikningunni eru því ekki settir inn sem ný merki, svo ekkert teljist tvisvar. Þeir eru taldir upp undir „Ekki á Teikningu“.'] : []),
        samantekt: { slokkvitaeki: x.tel.sl, slongur: x.tel.slanga, utgangar: x.tel.ut, reykskynjarar: x.tel.r, mhl: [] },
        teikningar: hs.filter(function (h, i) { return med[i] && h.image_url; }).map(function (h) {
          return { id: h.id, nafn: (h.nafn || 'Hæð') + ' — aðaluppdráttur', mynd: h.image_url, frum: h.frum, skurdur: h.skurdur, heimild: 'Lesið úr texta teikningarinnar' };
        })
      };
      if (gamla) beraGamla(rod, gamla);
      return skiptaUt(gamla, rod, 'Greina búnað (úr teikningu)');
    }).then(function (ny) {
      if (faerNy) faerNy(ny);
      teikna(el, cid, ny);
      try { if (window.TeiknForskodun && TeiknForskodun.endurnyja) TeiknForskodun.endurnyja(); } catch (_) {}
    }).catch(villa);
  }

  // „Greina aftur" má ekki henda því sem gamla röðin átti og nýja lesturinn býr ekki til: teiknuðu yfirlögin, 3D-myndirnar, tillögur Arnolds, raunstaðir úr
  // vinnublöðum og staður hvers tækis á blaðinu sem þjónustugáttin sýnir (bx/by/blad).
  function beraGamla(rod, gamla) {
    ['yfirlag', 'render', 'tillogur', 'stadsetningar', 'vegghjalp'].forEach(function (k) { if (gamla[k] != null && rod[k] == null) rod[k] = gamla[k]; });
    var blod = {}; (rod.teikningar || []).forEach(function (t) { if (t && t.id) blod[t.id] = 1; });
    var eftir = {}; (gamla.tki || []).forEach(function (t) { if (t && t.unitId != null) eftir[String(t.unitId)] = t; });
    (rod.tki || []).forEach(function (t) {
      var g = t.unitId != null && eftir[String(t.unitId)];
      if (!g || t.bx != null || g.bx == null || g.by == null || !blod[g.blad]) return;
      if (g.x === t.x && g.y === t.y) { t.bx = g.bx; t.by = g.by; t.blad = g.blad; }                 // merkið óhreyft: sami staður á blaðinu
    });
  }
  // Gamla röðin víkur og sú nýja kemur í staðinn. Bregðist innsetningin er sú gamla sett aftur í gildi, svo staðurinn standi aldrei eftir greiningarlaus.
  function skiptaUt(gamla, rod, af) {
    var fyrst = gamla ? SB().from('bunadargreining').update({ fjarlaegt_at: new Date().toISOString(), fjarlaegt_af: af }).eq('id', gamla.id) : Promise.resolve({});
    return fyrst.then(function (f) {
      if (f && f.error) throw f.error;
      return SB().from('bunadargreining').insert(rod).select('*').then(function (i) { if (i.error) throw i.error; return i.data[0]; }).catch(function (e) {
        if (!gamla) throw e;
        return SB().from('bunadargreining').update({ fjarlaegt_at: null, fjarlaegt_af: null }).eq('id', gamla.id).then(function () { throw e; }, function () { throw e; });
      });
    });
  }

  function greina(el, cid, gamla, faerNy) {
    var takki = el.querySelector('[data-a="greina"]');
    if (takki) { takki.disabled = true; takki.textContent = 'Greini…'; }
    var bord, taeki = {}, daudFjoldi = 0;
    var forskeyti = function (m) { return bunadurMerkis(m, taeki[String(m.unitId)])[2]; };
    var villa = function (e) {
      if (takki) { takki.disabled = false; takki.textContent = gamla ? 'Greina aftur' : 'Greina búnað'; }
      var m = el.querySelector('.bgr-m') || el.appendChild(document.createElement('div'));
      m.className = 'bgr-m' + (e && e.notanda ? '' : ' bgr-villa'); m.textContent = (e && e.notanda ? '' : 'Villa: ') + ((e && e.message) || e);
      if (e && e.tenglar && e.tenglar.length) {
        var t = document.createElement('div'); t.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-top:8px';
        e.tenglar.forEach(function (x) {
          var a = document.createElement('a'); a.className = 'bgr-t'; a.href = x.slod; a.target = '_blank'; a.rel = 'opener';   // opener: TurboPaint sækir tæki staðarins í þennan flipa (566)
         
          a.style.cssText = 'display:inline-flex;align-items:center;text-decoration:none'; a.textContent = 'Lesa búnað í TurboPaint · ' + x.nafn;
          t.appendChild(a);
        });
        m.appendChild(t);
      }
    };
    SB().from('teikning_bord').select('haedir,markers,updated_at').eq('company_id', cid).limit(1).then(function (q) {
      if (q.error) throw q.error;
      bord = q.data && q.data[0];
      var hs = (bord && bord.haedir) || [];
      var allt = [];
      hs.forEach(function (h, i) { (h.markers || []).forEach(function (m) { if (m && m.kind !== 'sign' && isFinite(+m.x)) allt.push({ m: m, h: h, i: i }); }); });
      if (!allt.length) throw { lesa: true, hs: hs };   // engin merki enn → lesa táknin úr textalagi teikningarinnar (greinaUrTeikningu); finnist ekkert → tenglar á TurboPaint
      // skráð tæki: tegund + stærð + raðnúmer úr uttaeki — FYRIR auðkennin (skráð brunaslanga er BS, ekki S)
      var ids = allt.map(function (o) { return o.m.unitId; }).filter(function (u) { return /^\d+$/.test(String(u)); });
      return (ids.length ? SB().from('uttaeki').select('id,type,size,serial').in('id', ids).then(function (q) {
        if (!q || q.error) throw Object.assign(new Error('Náði ekki í tækjaskrá staðarins, svo ekkert var greint. Reyndu aftur.'), { notanda: true });
        (q.data || []).forEach(function (u) { taeki[String(u.id)] = u; });
        // Merki sem vísa á tæki sem er ekki lengur til: þau standa áfram á teikningunni (enginn eyðir þeim sjálfkrafa) en teljast ekki sem tæki
        var daud = allt.filter(function (o) { return /^\d+$/.test(String(o.m.unitId)) && !taeki[String(o.m.unitId)]; });
        daudFjoldi = daud.length; if (daud.length) allt = allt.filter(function (o) { return daud.indexOf(o) < 0; });
        if (!allt.length) throw Object.assign(new Error('Merkin á teikningunni vísa á tæki sem eru ekki lengur á tækjaskrá.'), { notanda: true });
      }) : Promise.resolve()).then(function () { return { hs: hs, allt: allt }; });
    }).then(function (y) {
      var hs = y.hs, allt = y.allt;
      // auðkenni: haldið þar sem til, annars næsta laust númer per forskeyti, í röð hæða og svo ofan frá
      var naest = {};
      allt.forEach(function (o) { var mm = /^([A-Z]+)(\d+)$/.exec(String(o.m.audkenni || '')); if (mm) naest[mm[1]] = Math.max(naest[mm[1]] || 0, +mm[2]); });
      allt.slice().sort(function (a, b) { return a.i - b.i || a.m.y - b.m.y || a.m.x - b.m.x; }).forEach(function (o) {
        if (o.m.audkenni) return;
        var f = forskeyti(o.m); naest[f] = (naest[f] || 0) + 1; o.m.audkenni = f + naest[f];
      });
      return Promise.all(hs.map(function (h) {
        return (h.markers || []).some(function (m) { return m && m.kind !== 'sign' && !m.stadur; }) ? rymisheiti(h) : Promise.resolve([]);
      })).then(function (ordHaeda) {
        allt.forEach(function (o) {
          if (o.m.stadur) return;
          var bestur = null, bd = 1e9;
          (ordHaeda[o.i] || []).forEach(function (w) { var d = Math.hypot(w.x - o.m.x, w.y - o.m.y); if (d < bd) { bd = d; bestur = w; } });
          if (bestur && bd < 900) o.m.stadur = 'Nálægt: ' + bestur.t;
        });
        return allt;
      });
    }).then(function (allt) {
      // merkin fá auðkenni/stað — aðeins ef röðin er óbreytt síðan hún var lesin (ekkert yfirskrifað)
      var upd = { haedir: bord.haedir, markers: (bord.haedir[0] && bord.haedir[0].markers) || bord.markers || [], updated_at: new Date().toISOString(), updated_by: 'Búnaðargreining' };
      return SB().from('teikning_bord').update(upd).eq('company_id', cid).eq('updated_at', bord.updated_at).select('company_id').then(function (u) {
        if (u.error) throw u.error;
        if (!u.data || !u.data.length) throw Object.assign(new Error('Teikningunni var breytt á meðan — reyndu aftur.'), { notanda: true });
        return allt;
      });
    }).then(function (allt) {
      return SB().from('fyrirtaeki').select('heimilisfang').eq('id', cid).maybeSingle().then(function (f) {
        var adr = (f && f.data && f.data.heimilisfang) || '';
        return SB().from('fasteign_greining').select('landnr,gogn').eq('tegund', 'eign').eq('gogn->>adr', adr).order('updated_at', { ascending: false }).limit(1)
          .then(function (g) { return { adr: adr, eign: (g && g.data && g.data[0]) || null, allt: allt }; }, function () { return { adr: adr, eign: null, allt: allt }; });
      });
    }).then(function (x) {
      var lysa = function (m) {
        var u = taeki[String(m.unitId)];
        if (m.nytt) return (m.tegund || 'Nýtt') + ' · í bið';
        return u ? [u.type, u.size].filter(Boolean).join(' ') + (u.serial ? ' · #' + u.serial : '') : 'Skráð tæki';
      };
      var tki = x.allt.map(function (o) {
        var b = bunadurMerkis(o.m, taeki[String(o.m.unitId)]);
        var e = { audkenni: o.m.audkenni, bunadur: b[0], tegund: lysa(o.m),
          stadur: o.m.stadur || '', haed: o.h.nafn || '', haed_id: o.h.id || null, unitId: o.m.unitId, x: Math.round(o.m.x), y: Math.round(o.m.y), heimild: 'Teikning (' + (o.h.nafn || 'hæð') + ')' };
        if (b[1]) e.flokkur = b[1];
        return e;
      });
      // brunavarnir úr byggingarlýsingu (468: fasteign_greining 'eign' → gogn.bygg.brunavarnir.efni[k].daemi[].setning)
      var bv = x.eign && x.eign.gogn && x.eign.gogn.bygg && x.eign.gogn.bygg.brunavarnir;
      var kaflar = [];
      if (bv && bv.efni) Object.keys(bv.efni).forEach(function (k) {
        var d = ((bv.efni[k] && bv.efni[k].daemi) || []).map(function (s) { return s && (s.setning || s); }).filter(function (s) { return typeof s === 'string' && s; });
        if (d.length) kaflar.push({ fyrirsogn: k.charAt(0).toUpperCase() + k.slice(1), texti: d.join('\n'), lykill: /slokkvi|slong/i.test(k) });
      });
      var rod = {
        company_id: cid, landnr: (x.eign && x.eign.landnr) || null, heimilisfang: x.adr, stada: 'tillaga', af: 'Búnaðargreining (sjálfvirk)', tki: tki,
        texti: kaflar.length ? [{ mhl: '', titill: 'Brunavarnir úr byggingarlýsingu', heimild: (bv.heimild === 'textalag' ? 'Lesið sjálfkrafa úr texta teikningarinnar' : 'Lesið sjálfkrafa af skannaðri teikningu og getur innihaldið villur') + (bv.dags ? ', ' + dagsTexti(bv.dags) : ''), kaflar: kaflar }] : [],
        heimildir: bv && bv.slod ? [{ titill: 'Byggingarlýsing', dags: bv.dags || null, slod: bv.slod, gildir: true, athugasemd: 'Brunavarnatextinn' }] : [],
        athugasemdir: (tki.some(function (t) { return !t.stadur; }) ? ['Við sum tækin vantar staðarlýsingu því teikningin er skönnuð mynd. Staðurinn sést á teikningunni.'] : [])
          .concat(daudFjoldi ? [(daudFjoldi === 1 ? 'Eitt merki' : daudFjoldi + ' merki') + ' á teikningunni vísa á tæki sem er ekki lengur á tækjaskrá. Þau eru ekki talin með hér.'] : []),
        samantekt: { slokkvitaeki: tki.filter(erSlokkvitaeki).length, slongur: tki.filter(function (t) { return t.bunadur === 'Slöngukefli'; }).length, mhl: [] }
      };
      if (gamla) {   // „Greina aftur" heldur því sem merki Teikningar bera ekki: ÚT/brunakerfi, hönnunarstaði utan Teikningar, texta, heimildir, blöð og skýrslu
        var nyAud = {}; rod.tki.forEach(function (t) { nyAud[t.audkenni] = 1; });
        rod.tki = rod.tki.concat((gamla.tki || []).filter(function (t) { return (t.upplysingar || !t.unitId) && !(t.audkenni && nyAud[t.audkenni]); }));
        if (!rod.texti.length) rod.texti = gamla.texti || [];
        if (!rod.heimildir.length) rod.heimildir = gamla.heimildir || [];
        if (!rod.athugasemdir.length) rod.athugasemdir = gamla.athugasemdir || [];
        rod.teikningar = gamla.teikningar || null; rod.skyrsla = gamla.skyrsla || null;
        beraGamla(rod, gamla);
        rod.samantekt = Object.assign({}, gamla.samantekt || {}, rod.samantekt);
        var utanUppl = rod.tki.filter(function (t) { return !t.upplysingar; });
        rod.samantekt.slokkvitaeki = utanUppl.filter(erSlokkvitaeki).length;
        rod.samantekt.slongur = utanUppl.filter(function (t) { return /slang|kefli/i.test(t.bunadur || ''); }).length;
      }
      return skiptaUt(gamla, rod, 'Greina aftur');
    }).then(function (ny) {
      if (faerNy) faerNy(ny);
      teikna(el, cid, ny);
      try { if (window.TeiknForskodun && TeiknForskodun.endurnyja) TeiknForskodun.endurnyja(); } catch (_) {}   // spjöldin 456 með auðkennum
    }).catch(function (e) {
      if (e && e.lesa) return greinaUrTeikningu(el, cid, gamla, faerNy, bord, e.hs, villa);
      villa(e);
    });
  }

  /* ── SAMEIGINLEG TENGING spjalds og glugga ─────────────────────────────────────────────────────────────────── */
  function tengja(el, cid, S) {   // S.rod = núverandi vistuð greining (eða null)
    el.addEventListener('click', function (e) {
      var kort = e.target.closest && e.target.closest('.bgr-k[data-bl]');
      if (kort && el.contains(kort) && S.rod) { var bl = blodin(birt(S.rod), true, true)[+kort.getAttribute('data-bl')]; if (bl) stortBlad(bl, cid, birt(S.rod)); return; }
      var b = e.target.closest && e.target.closest('[data-a]');
      if (!b || !el.contains(b)) return;
      var a = b.getAttribute('data-a');
      if (a === 'texti') { var t = el.querySelector('.bgr-tx'); if (t) { t.hidden = !t.hidden; b.setAttribute('aria-pressed', String(!t.hidden)); } }
      else if (a === 'skyrsla' && S.rod && S.rod.skyrsla && window.CompanyAttachments) CompanyAttachments.openPreview(Object.assign({ content_type: 'application/pdf' }, S.rod.skyrsla));
      else if (a === 'sja-hringi') { setjaHringi(b.checked); teiknaBlod(el, birt(S.rod)); }
      else if (a === 'sja-ut') { setjaUt(b.checked); teikna(el, cid, S.rod); }
      else if (a === 'prenta-1' && S.rod) prentaVinnublad(cid, birt(S.rod), 1);
      else if (a === 'prenta-3' && S.rod) prentaVinnublad(cid, birt(S.rod), 3);
      else if (a === 'prenta' && S.rod) prenta(cid, birt(S.rod), 'ein');
      else if (a === 'prenta-haedir' && S.rod) prenta(cid, birt(S.rod), 'haedir');
      else if (a === 'greina') greina(el, cid, S.rod, function (ny) { S.rod = ny; uppfaert(cid, ny, el); });
      else if (a === 'turbo') turbo(el, cid, S);
    });
  }

  /* ── TURBO (21.10.2026, Agnar: „turbo takka sem setur bara allt heildar ferlið í gang") ─────────────────────────────────
   * Setur verk í biðröðina bunadargreining_verk (sql/bunadargreining_verk.sql). Verkhringrás Arnolds (tímasett verk / hvaða
   * Claude-lota sem er, scripts/bunadargreining/verk/bgr_verk.cjs) tekur það: finnur og sækir teikningarnar, les táknin,
   * sannreynir með yfirlagi, vistar greininguna og býr til PDF-skýrslurnar í Viðhengi. Takkinn sýnir hvar verkið er og
   * endurhleður spjaldið þegar því er lokið. Eitt opið verk á félag (einkvæm vísitala), svo tvíýtingar eru skaðlausar. */
  var TURBO_STIG = [['bida', 'Biðröð'], ['undirbuningur', 'Teikningar sóttar'], ['lestur', 'Tákn lesin'], ['sannreyning', 'Sannreynt'], ['vistun', 'Greining vistuð'], ['skyrsla', 'Skýrsla'], ['lokid', 'Lokið']];
  function turboPanel(el, v) {
    var p = el.querySelector('.bgr-turbo');
    if (!v) { if (p) p.remove(); return; }
    if (!p) { p = document.createElement('div'); var h = el.querySelector('.bgr-h'); if (h && h.nextSibling) el.insertBefore(p, h.nextSibling); else el.appendChild(p); }
    var i = 0; TURBO_STIG.forEach(function (x, k) { if (x[0] === v.stig) i = k; });
    var villa = v.status === 'villa', lokid = v.status === 'lokid';
    p.className = 'bgr-turbo' + (villa ? ' bgr-villa' : '');
    p.innerHTML = '<b>' + (villa ? 'Turbo stöðvaðist' : lokid ? 'Turbo lokið' : 'Turbo í gangi') + '</b>' +
      '<ol>' + TURBO_STIG.map(function (x, k) { return '<li class="' + (k < i || lokid ? 'gert' : k === i && !villa ? 'nuna' : '') + '">' + (k < i || lokid ? '✓ ' : '') + esc(x[1]) + '</li>'; }).join('') + '</ol>' +
      '<small>' + esc(v.skilabod || '') + (v.status === 'bida' ? '. Bíður eftir að tölva byrji á verkinu.' : '') + '</small>';
  }
  function turboFylgja(el, cid, S) {
    if (el._turbo) return;
    var tick = function () {
      if (!el.isConnected) { clearInterval(el._turbo); el._turbo = null; return; }
      SB().from('bunadargreining_verk').select('id,status,stig,skilabod,updated_at').eq('company_id', cid).order('id', { ascending: false }).limit(1).then(function (q) {
        var v = q && q.data && q.data[0];
        if (!v || v.status === 'afturkallad') { turboPanel(el, null); clearInterval(el._turbo); el._turbo = null; return; }
        turboPanel(el, v);
        var t = el.querySelector('[data-a="turbo"]'); if (t) { t.disabled = v.status === 'bida' || v.status === 'i_vinnslu'; }
        if (v.status === 'lokid' || v.status === 'villa') {
          clearInterval(el._turbo); el._turbo = null;
          if (v.status === 'lokid') saekja(cid).then(function (r) { S.rod = r; teikna(el, cid, r); turboPanel(el, v); merkjaTakka(cid, r); uppfaert(cid, r, el); });
        }
      });
    };
    el._turbo = setInterval(tick, 6000); tick();
  }
  function turbo(el, cid, S) {
    var t = el.querySelector('[data-a="turbo"]'); if (t) { t.disabled = true; t.textContent = 'Set í biðröð…'; }
    SB().from('bunadargreining_verk').insert({ company_id: +cid, status: 'bida', stig: 'bida', beidandi: 'Turbo-takki', skilabod: 'Sett í biðröð', framvinda: [{ at: new Date().toISOString(), stig: 'bida', texti: 'Sett í biðröð (Turbo-takki)' }] }).then(function (q) {
      if (q.error && !/duplicate|unique|23505/i.test((q.error.message || '') + (q.error.code || ''))) throw q.error;
      if (t) t.textContent = 'Turbo';
      turboFylgja(el, cid, S);
    }).catch(function (e) {
      if (t) { t.disabled = false; t.textContent = 'Turbo'; }
      var m = el.querySelector('.bgr-m') || el.appendChild(document.createElement('div')); m.className = 'bgr-m bgr-villa'; m.textContent = 'Villa: ' + ((e && e.message) || e);
    });
  }
  // spjaldið eða glugginn opnast meðan verk er í gangi → fylgja því áfram
  function turboAthuga(el, cid, S) {
    SB().from('bunadargreining_verk').select('id,status').eq('company_id', cid).in('status', ['bida', 'i_vinnslu']).limit(1).then(function (q) {
      if (q && q.data && q.data.length && el.isConnected) turboFylgja(el, cid, S);
    });
  }
  // greining varð til/breyttist (úr spjaldinu eða glugganum) → hitt og takkinn fylgja með
  function uppfaert(cid, ny, fra) {
    var inl = document.getElementById(ID);
    if (inl && inl !== fra && inl._cid === String(cid) && inl._S) { inl._S.rod = ny; teikna(inl, cid, ny); }
    merkjaTakka(cid, ny);
  }

  function smida(sec, cid) {
    var el = document.createElement('div');
    el.id = ID; el.className = 'bgr-rot';
    el.innerHTML = '<div class="bgr-h"><strong>Búnaðargreining</strong><small>sæki…</small></div>';
    var g = sec.querySelector('#co-fp-hdir');
    if (g && g.parentNode === sec) sec.insertBefore(el, g.nextSibling); else sec.appendChild(el);
    var S = { rod: null }; el._S = S;
    tengja(el, cid, S);
    saekja(cid).then(function (r) {
      if (String(window._currentCompanyId) !== String(cid) || !el.isConnected) return;
      S.rod = r; teikna(el, cid, r); merkjaTakka(cid, r); turboAthuga(el, cid, S);
    }, function () { el.innerHTML = '<div class="bgr-h"><strong>Búnaðargreining</strong><small>náðist ekki að sækja</small></div>'; });
  }

  /* ── TAKKI Í TAKKARÖÐ PRÓFÍLSINS + GLUGGI (Agnar 20.10.2026: „setja búnaðargreininguna í staðinn" fyrir Þjónustusamning,
   * „annaðhvort setur þá kerfið greininguna af stað eða opnar hana ef hún er til, grænt checkmark ef hún er tilbúin, síðan
   * opnast glugginn með þessu og maður getur prentað út"). Takkinn situr fyrir framan Teikning-takkann; Þjónustusamningur
   * er kominn í ⋯-valmyndina (405). Glugginn hýsir sama spjald og undir hæðunum (Skýrsla · Brunavarnatexti · Prenta · Greina aftur). */
  var TAKKI = 'bgr-takki', GLUGGI = 'bgr-glugga';
  var merktVinna = {};
  var vitad = {};   // cid → true/false: er virk greining til (fyllist þegar spjaldið eða takkinn hefur spurt)
  // 29.11.2026 (Agnar: „að opna í gegnum gamalt falið er bull“): glugginn er gefinn út svo nýi prófíllinn (500)
  // kalli beint á hann í stað þess að smella á #bgr-takki í földu gamla-prófíls-DOM-i.
  window.BunadargreiningGluggi = {
    opna: function (cid) { return glugga(String(cid)); },
    prentanlegt: function (r, bord) {
      return !!r && Array.isArray(r.tki) && (r.tki.length > 0 || r.stada === 'yfirfarin') &&
        allarHaedir(r, bord).some(function (x) { return /^(https?:\/\/|\/(?!\/))/i.test(x.h.image_url || ''); });
    },
    // 30.12.2026: smiðir skjalanna þriggja, fyrir próf og mælingar. greining/vinnublad skila { html, nytt }; nytt = false þýðir gamla útlitið.
    skjol: { greining: greiningSkjal, vinnublad: vinnubladSkjal, prenta: prenta, prentaVinnublad: prentaVinnublad }
  };
  function merkjaTakka(cid, r) {
    const kennt = vitad[String(cid)];
    const lykill = r && (r.id || (r.stada || '') + '|' + (r.teikningar || []).length + '|' + (r.tki || []).length);
    vitad[String(cid)] = !!r;
    const fyrst = !Object.prototype.hasOwnProperty.call(merktVinna, cid);   // fyrsti LESTUR, ekki vistun — 534 las þá sömu röð sjálfur rétt áður
    if (fyrst || merktVinna[cid] !== lykill || kennt !== !!r) {
      merktVinna[cid] = lykill;
      document.dispatchEvent(new CustomEvent('profill:verk-vistad', { detail: { companyId: cid, fyrst: fyrst } }));
    }
    var b = document.getElementById(TAKKI);
    if (b && b._cid === String(cid)) stillaTakka(b);
  }
  function stillaTakka(b) {
    var til = vitad[b._cid];
    var hak = b.querySelector('.bgr-hak'); if (hak) hak.hidden = !til;
    b.title = til ? 'Búnaðargreining tilbúin — opna (skoða, prenta)' : 'Búnaðargreining — lesa búnaðinn úr teikningunni og vista';
    b.setAttribute('data-til', til ? '1' : '0');
  }
  function ensureTakki() {
    var cid = window._currentCompanyId, main = document.getElementById('companies-main');
    if (!main || !cid || !window.DB || !DB.sb) return;
    var gamall = document.getElementById(TAKKI);
    if (gamall && gamall._cid === String(cid) && gamall.isConnected) return;
    if (gamall) gamall.remove();
    var teikn = Array.prototype.slice.call(main.querySelectorAll('button[onclick]')).filter(function (b) {
      var on = b.getAttribute('onclick') || '';
      return /FloorPlan\.open|opnaTeikningu/.test(on) && /^\s*\S*\s*Teikning\s*$/.test((b.textContent || '').replace(/\s+/g, ' ').trim());
    })[0];
    if (!teikn || !teikn.parentNode) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = TAKKI; b._cid = String(cid);
    b.className = teikn.className.replace(/\bb405-orig\b/, '').trim();
    var stil = teikn.getAttribute('style'); if (stil) b.setAttribute('style', stil);
    b.innerHTML = '<span class="bgr-tk-t">Búnaðargreining</span><i class="bgr-hak" hidden aria-label="tilbúin"></i>';
    b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); glugga(b._cid); });
    teikn.parentNode.insertBefore(b, teikn);
    stillaTakka(b);
    if (vitad[b._cid] === undefined) {
      SB().from('bunadargreining').select('id').eq('company_id', cid).is('fjarlaegt_at', null).limit(1).then(function (q) {
        if (!q.error) merkjaTakka(cid, (q.data && q.data[0]) || null);
      });
    }
  }

  function glugga(cid) {
    var gamalt = document.getElementById(GLUGGI); if (gamalt) gamalt.remove();
    var o = document.createElement('div'); o.id = GLUGGI;
    o.innerHTML = '<div class="bgr-g-k" role="dialog" aria-modal="true" aria-label="Búnaðargreining"><div class="bgr-g-h"><strong>Búnaðargreining</strong><span style="flex:1"></span>' +
      '<button type="button" class="bgr-g-x" aria-label="Loka" title="Loka (Esc)">Loka</button></div><div class="bgr-g-b"><div class="bgr-rot bgr-g-m"><div class="bgr-m">Sæki…</div></div></div></div>';
    document.body.appendChild(o);
    // bgr-opinn felur ☰ (z 9999, lá ofan á titlinum); 333 gefur glugganum símastærð og ramma milli króms í Öppum.
    var rot = document.documentElement, staerd = function () { try { if (window.AppPageZoom) AppPageZoom.endurmeta(); } catch (_) {} };
    rot.classList.add('bgr-opinn'); staerd();
    var loka = function () { o.remove(); rot.classList.remove('bgr-opinn'); staerd(); document.removeEventListener('keydown', esc, true); };
    var esc = function (e) { if (e.key === 'Escape' && !document.getElementById('cfh-stort')) { e.stopPropagation(); loka(); } };
    document.addEventListener('keydown', esc, true);
    o.addEventListener('click', function (e) { if (e.target === o) loka(); });
    o.querySelector('.bgr-g-x').addEventListener('click', loka);
    var m = o.querySelector('.bgr-g-m'), S = { rod: null };
    tengja(m, cid, S);
    saekja(cid).then(function (r) {
      if (!o.isConnected) return;
      S.rod = r; merkjaTakka(cid, r);
      teikna(m, cid, r); turboAthuga(m, cid, S);
      // engin greining enn → kerfið setur hana af stað strax (lesið úr teikningunni), glugginn sýnir svo útkomuna
      if (!r) { var t = m.querySelector('[data-a="greina"]'); if (t) t.click(); }
    }, function () { m.innerHTML = '<div class="bgr-m bgr-villa">Náðist ekki að sækja greininguna.</div>'; });
  }

  // CSS: takki + gluggi
  (function () {
    var s2 = document.createElement('style'); s2.id = 'bunadargreining-474-glugga';
    s2.textContent = [
      '#' + TAKKI + ' .bgr-hak{display:inline-block;width:14px;height:14px;border-radius:50%;background:#2e9d4f;margin-left:7px;position:relative;vertical-align:-2px;box-shadow:0 0 0 1px rgba(0,0,0,.35)}',
      '#' + TAKKI + ' .bgr-hak[hidden]{display:none}',
      '#' + TAKKI + ' .bgr-hak::after{content:"";position:absolute;left:4.5px;top:2px;width:3px;height:6px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}',
      '#' + GLUGGI + '{position:fixed;inset:0;z-index:9000;background:rgba(20,18,15,.72);display:flex;align-items:center;justify-content:center;padding:16px}',
      '#' + GLUGGI + ' .bgr-g-k{background:#fff;border-radius:12px;width:min(1180px,100%);max-height:min(94vh,1100px);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.35)}',
      '#' + GLUGGI + ' .bgr-g-h{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid #e3e1dc;font:700 14px system-ui,sans-serif;color:#2b2a27}',
      '#' + GLUGGI + ' .bgr-g-x{height:28px;padding:0 12px;border:1px solid #d6d3cc!important;border-radius:6px!important;background:#fff!important;color:#2b2a27!important;font:600 12px system-ui,sans-serif!important;cursor:pointer;box-shadow:none!important}',
      '#' + GLUGGI + ' .bgr-g-b{overflow:auto;container-type:inline-size;padding:12px}',
      '#' + GLUGGI + ' .bgr-g-m{margin:0!important;border:0!important;border-radius:0!important}',
      // Undir stjórn 333 (._sz-m: zoom og rammi) fyllir kortið rammann — vh stækkar ekki með zoominu.
      '#' + GLUGGI + '._sz-m .bgr-g-k{max-height:100%!important}',
      'html.bgr-opinn body #_mnav_btn{visibility:hidden!important}',
      // stór sýn teikningar greiningarinnar: þysjun, dráttur, sía
      '#cfh-stort .cfh-s-m.bgr-zm{overflow:hidden;cursor:grab;touch-action:none;user-select:none}',
      '#cfh-stort .cfh-s-m.bgr-dregur{cursor:grabbing}',
      '#cfh-stort .bgr-zl{position:absolute;inset:0;transform-origin:0 0;will-change:transform}',
      '#cfh-stort .bgr-sia{display:inline-flex;gap:12px;margin-left:12px;flex-wrap:wrap}',
      '#cfh-stort .bgr-sia label{display:inline-flex;align-items:center;gap:5px;font:600 12px system-ui,sans-serif;cursor:pointer;color:#2b2a27}',
      '#cfh-stort .bgr-sia i{width:10px;height:10px;border-radius:50%;display:inline-block}',
      '#cfh-stort .bgr-pre{display:inline-flex;gap:4px;margin-right:6px}',
      '#cfh-stort .bgr-pre button{height:24px;padding:0 9px;border:1px solid #d6d3cc;border-radius:6px;background:#fff;font:600 12px system-ui,sans-serif;cursor:pointer;color:#2b2a27}',
      '#cfh-stort .bgr-lag{display:inline-flex;gap:2px;margin-left:12px;padding:2px;border:1px solid #d6d3cc;border-radius:7px;background:#f4f2ee}',
      '#cfh-stort .bgr-lag label{display:inline-flex;align-items:center;padding:3px 9px;border-radius:5px;font:600 12px system-ui,sans-serif;cursor:pointer;color:#2b2a27}',
      '#cfh-stort .bgr-lag input{position:absolute;opacity:0;pointer-events:none}',
      '#cfh-stort .bgr-lag label:has(input:checked){background:#2b2a27;color:#fff}',
      '#cfh-stort .bgr-zk{display:inline-flex;gap:4px}',
      '#cfh-stort .bgr-zk button{min-width:30px;height:26px;padding:0 8px;border:1px solid #d6d3cc!important;border-radius:6px!important;background:#fff!important;color:#2b2a27!important;font:600 12px system-ui,sans-serif!important;cursor:pointer;box-shadow:none!important}'
    ].join('\n');
    document.head.appendChild(s2);
  })();

  // Spjaldið fer undir hæðaspjöldin (456) — bíður þess að þau séu komin; endursmíðað með borðanum
  function athuga() {
    try { ensureTakki(); } catch (e) { console.error('[474 takki]', e); }
    var sec = document.getElementById('co-fp-section');
    var cid = window._currentCompanyId;
    var g = sec && sec.querySelector('#co-fp-hdir');
    if (!sec || !cid || !window.DB || !DB.sb || !g) return;
    var til = sec.querySelector('#' + ID);
    if (til && til._cid === String(cid)) {
      // 456 endursmíðaði spjöldin (eftir greiningu) — spjaldið okkar á að vera beint á eftir þeim; aðeins okkar hnútur færist
      if (til.previousElementSibling !== g && g.parentNode === sec) sec.insertBefore(til, g.nextSibling);
      return;
    }
    if (til) til.remove();
    smida(sec, cid);
    var ny = sec.querySelector('#' + ID); if (ny) ny._cid = String(cid);
  }
  var bidur = null;
  new MutationObserver(function () { if (!bidur) bidur = setTimeout(function () { bidur = null; athuga(); }, 120); })
    .observe(document.documentElement, { childList: true, subtree: true });
  setInterval(athuga, 1500);
  athuga();
})();
